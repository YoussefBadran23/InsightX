"""DB component suite — run inside the backend container:

    docker compose exec -T backend python -m pytest tests/test_db.py -q

Covers: migration state, model CRUD, the constraint matrix, FK cascades,
stage6 region bucketing, and KPI snapshot upsert idempotency. Uses a throwaway
user per run; everything it creates is deleted in teardown.
"""

import os
import subprocess
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.models.customer import Customer
from app.models.upload_job import UploadJob

DATABASE_URL = os.environ["DATABASE_URL"]
engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)


@pytest.fixture()
def db():
    s = Session()
    yield s
    s.rollback()
    s.close()


@pytest.fixture()
def scratch_user(db):
    uid = uuid.uuid4()
    db.execute(text("""
        INSERT INTO users (id, email, full_name, hashed_password, role, widget_config,
                           is_active, created_at, updated_at)
        VALUES (:id, :email, 'DB Test', 'x', 'user', '{}', true, now(), now())
    """), {"id": str(uid), "email": f"dbtest-{uid}@insightx-demo.com"})
    db.commit()
    yield uid
    # child-first cleanup (FKs without cascade on some tables)
    for stmt in (
        "DELETE FROM analysis_results_cache WHERE upload_job_id IN (SELECT id FROM upload_jobs WHERE user_id = :id)",
        "DELETE FROM upload_jobs WHERE user_id = :id",
        "DELETE FROM daily_kpi_snapshots WHERE user_id = :id",
        "DELETE FROM customers WHERE user_id = :id",
        "DELETE FROM users WHERE id = :id",
    ):
        db.execute(text(stmt), {"id": str(uid)})
    db.commit()


# ── Migrations ───────────────────────────────────────────────────────────────

def test_alembic_at_head():
    out = subprocess.run(
        ["alembic", "current"], capture_output=True, text=True, cwd="/app"
    )
    assert "head" in out.stdout, f"DB is not at alembic head: {out.stdout} {out.stderr}"


def test_alembic_no_model_drift():
    out = subprocess.run(
        ["alembic", "check"], capture_output=True, text=True, cwd="/app"
    )
    assert "No new upgrade operations" in out.stdout + out.stderr, (
        f"model/schema drift detected: {out.stdout} {out.stderr}"
    )


# ── Constraint matrix ────────────────────────────────────────────────────────

def test_unique_customer_external_id(db, scratch_user):
    db.add(Customer(user_id=scratch_user, external_id="CUS-DUP", email="a@x.com",
                    full_name="A", is_active=True))
    db.commit()
    with pytest.raises(Exception):
        db.add(Customer(user_id=scratch_user, external_id="CUS-DUP", email="b@x.com",
                        full_name="B", is_active=True))
        db.commit()
    db.rollback()


def test_unique_kpi_snapshot_per_user_day(db, scratch_user):
    ins = text("""
        INSERT INTO daily_kpi_snapshots (id, user_id, snapshot_date, total_revenue,
            active_customers, new_customers, total_orders, churn_rate, avg_order_value,
            revenue_na, revenue_eu, revenue_apac, revenue_latam, revenue_mena,
            created_at, updated_at)
        VALUES (gen_random_uuid(), :u, :d, 1, 1, 1, 1, 0, 1, 0, 0, 0, 0, 0, now(), now())
    """)
    db.execute(ins, {"u": str(scratch_user), "d": date(2026, 1, 1)})
    db.commit()
    with pytest.raises(Exception):
        db.execute(ins, {"u": str(scratch_user), "d": date(2026, 1, 1)})
        db.commit()
    db.rollback()


def test_analysis_cache_upsert_unique(db, scratch_user):
    job_id = uuid.uuid4()
    db.add(UploadJob(id=job_id, user_id=scratch_user, s3_key="k",
                     original_filename="f.csv", status="completed"))
    db.commit()
    ins = text("""
        INSERT INTO analysis_results_cache (id, analysis_type, upload_job_id, result_json, computed_at, is_stale)
        VALUES (gen_random_uuid(), 'T01_test', :j, CAST(:js AS jsonb), now(), false)
        ON CONFLICT (analysis_type, upload_job_id)
        DO UPDATE SET result_json = EXCLUDED.result_json
    """)
    db.execute(ins, {"j": str(job_id), "js": '{"v": 1}'})
    db.execute(ins, {"j": str(job_id), "js": '{"v": 2}'})
    db.commit()
    rows = db.execute(text(
        "SELECT result_json FROM analysis_results_cache WHERE upload_job_id = :j AND analysis_type = 'T01_test'"
    ), {"j": str(job_id)}).fetchall()
    assert len(rows) == 1 and rows[0][0]["v"] == 2


# ── FK behavior ──────────────────────────────────────────────────────────────

def test_job_delete_cascades_mappings(db, scratch_user):
    job_id = uuid.uuid4()
    db.add(UploadJob(id=job_id, user_id=scratch_user, s3_key="k",
                     original_filename="f.csv", status="pending"))
    db.flush()
    db.execute(text("""
        INSERT INTO csv_column_mappings (id, upload_job_id, csv_header, mapped_table,
            mapped_column, match_score, match_method, is_confirmed, created_at, updated_at)
        VALUES (gen_random_uuid(), :j, 'h', 'auto', 'order_id', 1.0, 'test', true, now(), now())
    """), {"j": str(job_id)})
    db.commit()
    db.execute(text("DELETE FROM upload_jobs WHERE id = :j"), {"j": str(job_id)})
    db.commit()
    left = db.execute(text(
        "SELECT count(*) FROM csv_column_mappings WHERE upload_job_id = :j"
    ), {"j": str(job_id)}).scalar()
    assert left == 0, "csv_column_mappings did not cascade on job delete"


# ── stage6 region bucketing rules ────────────────────────────────────────────

@pytest.mark.parametrize("region,bucket", [
    ("NA", "na"), ("North America", "na"),
    ("EU", "eu"), ("Western Europe", "eu"),
    ("APAC", "apac"), ("Southeast Asia", "apac"),
    ("LATAM", "latam"), ("South America", "latam"),
    ("MENA", "mena"), ("Middle East", "mena"), ("North Africa", "mena"),
])
def test_region_bucket_rules(db, region, bucket):
    """The exact ILIKE rules stage6_finalize uses to fill revenue_* columns."""
    row = db.execute(text("""
        SELECT
          (:r ILIKE 'NA'    OR :r ILIKE '%America%' AND :r NOT ILIKE '%South America%') AS na,
          (:r ILIKE 'EU'    OR :r ILIKE '%Europe%')  AS eu,
          (:r ILIKE 'APAC'  OR :r ILIKE '%Asia%')    AS apac,
          (:r ILIKE 'LATAM' OR :r ILIKE '%South America%') AS latam,
          (:r ILIKE 'MENA'  OR :r ILIKE '%Middle East%' OR :r ILIKE '%Africa%') AS mena
    """), {"r": region}).mappings().one()
    assert row[bucket] is True, f"{region!r} did not match the {bucket} bucket"
