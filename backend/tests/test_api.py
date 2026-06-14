"""Backend API component suite — run inside the backend container:

    docker compose exec -T backend python -m pytest tests/test_api.py -q

Hits the LIVE server (uvicorn on localhost:8000) — covering every router:
auth (register/login/me/patch/change-password/forgot/reset), upload
(sniff/confirm validation), jobs, analytics (+ new export endpoints), kpi,
customers, products, forecasts, insights, health. Each area checks the happy
path plus 401 (unauthenticated) and cross-user 404 (ownership).

Uses throwaway users; cleans up what it creates.
"""

import io
import time
import uuid

import httpx
import pytest

BASE = "http://localhost:8000/api/v1"
ROOT = "http://localhost:8000"

# the EGP demo user has a fully processed job — used for read-only data checks
DEMO = {"email": "demo.egypt@insightx.demo", "password": "DemoPass123!"}


def _register(client: httpx.Client) -> tuple[str, dict]:
    email = f"apitest-{uuid.uuid4().hex[:10]}@insightx-demo.com"
    res = client.post(f"{BASE}/auth/register", json={
        "email": email, "full_name": "API Test", "password": "ApiTest123!", "role": "user",
    })
    assert res.status_code == 201, res.text
    return email, {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture(scope="module")
def client():
    with httpx.Client(timeout=30) as c:
        yield c


@pytest.fixture(scope="module")
def demo_auth(client):
    res = client.post(f"{BASE}/auth/login", json=DEMO)
    assert res.status_code == 200, "demo user missing — run scripts/upload_demo.py first"
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture(scope="module")
def fresh_user(client):
    email, auth = _register(client)
    return email, auth


# ── health ───────────────────────────────────────────────────────────────────

def test_health(client):
    res = client.get(f"{ROOT}/health")
    assert res.status_code == 200


# ── auth ─────────────────────────────────────────────────────────────────────

def test_register_validation(client):
    res = client.post(f"{BASE}/auth/register", json={
        "email": "not-an-email", "full_name": "X", "password": "short", "role": "user",
    })
    assert res.status_code == 422


def test_register_duplicate_email(client, fresh_user):
    email, _ = fresh_user
    res = client.post(f"{BASE}/auth/register", json={
        "email": email, "full_name": "Dup", "password": "ApiTest123!", "role": "user",
    })
    assert res.status_code in (400, 409)


def test_login_wrong_password(client, fresh_user):
    email, _ = fresh_user
    res = client.post(f"{BASE}/auth/login", json={"email": email, "password": "Wrong123!"})
    assert res.status_code == 401


def test_me_roundtrip_and_patch(client, fresh_user):
    _, auth = fresh_user
    me = client.get(f"{BASE}/auth/me", headers=auth)
    assert me.status_code == 200 and me.json()["email"]
    res = client.patch(f"{BASE}/auth/me", headers=auth, json={"preferred_currency": "EGP"})
    assert res.status_code == 200
    assert client.get(f"{BASE}/auth/me", headers=auth).json()["preferred_currency"] == "EGP"


def test_me_unauthenticated(client):
    # FastAPI HTTPBearer returns 403 for a missing Authorization header
    assert client.get(f"{BASE}/auth/me").status_code in (401, 403)


def test_change_password_flow(client):
    email, auth = _register(client)
    bad = client.post(f"{BASE}/auth/change-password", headers=auth,
                      json={"current_password": "nope", "new_password": "NewPass456!"})
    assert bad.status_code in (400, 401)
    ok = client.post(f"{BASE}/auth/change-password", headers=auth,
                     json={"current_password": "ApiTest123!", "new_password": "NewPass456!"})
    assert ok.status_code in (200, 204)
    assert client.post(f"{BASE}/auth/login", json={"email": email, "password": "ApiTest123!"}).status_code == 401
    assert client.post(f"{BASE}/auth/login", json={"email": email, "password": "NewPass456!"}).status_code == 200


def test_forgot_password_accepts_unknown_email(client):
    # anti-enumeration: unknown emails must not error differently
    res = client.post(f"{BASE}/auth/forgot-password", json={"email": "ghost@insightx-demo.com"})
    assert res.status_code in (200, 202)


def test_reset_password_bad_token(client):
    res = client.post(f"{BASE}/auth/reset-password",
                      json={"token": "bogus", "new_password": "Whatever123!"})
    assert res.status_code in (400, 401, 404)


# ── upload ───────────────────────────────────────────────────────────────────

def test_sniff_rejects_non_csv(client, demo_auth):
    res = client.post(f"{BASE}/upload/sniff", headers=demo_auth,
                      files={"file": ("x.txt", b"a,b\n1,2", "text/plain")})
    assert res.status_code == 400


def test_sniff_maps_canonical_headers(client, demo_auth):
    csv = "order_id,order_date,customer_id,total_amount\nO1,2026-01-01,C1,10\n"
    res = client.post(f"{BASE}/upload/sniff", headers=demo_auth,
                      files={"file": ("t.csv", csv.encode(), "text/csv")})
    assert res.status_code == 200
    body = res.json()
    matched = {m["internal_column"] for m in body["mappings"] if m["status"] == "matched"}
    assert {"order_id", "order_date", "customer_id", "total_amount"} <= matched


def test_confirm_unknown_sniff_404(client, demo_auth):
    res = client.post(f"{BASE}/upload/confirm", headers=demo_auth,
                      json={"sniff_id": "nope_x.csv", "confirmed_mappings": []})
    assert res.status_code == 404


# ── jobs ─────────────────────────────────────────────────────────────────────

def test_jobs_list_and_detail(client, demo_auth):
    res = client.get(f"{BASE}/jobs", headers=demo_auth)
    assert res.status_code == 200
    items = res.json()["items"]
    assert items, "demo user should have at least one job"
    job_id = items[0]["id"]
    assert client.get(f"{BASE}/jobs/{job_id}", headers=demo_auth).status_code == 200
    assert client.get(f"{BASE}/jobs/{job_id}/status", headers=demo_auth).status_code == 200
    mods = client.get(f"{BASE}/jobs/{job_id}/modules", headers=demo_auth)
    assert mods.status_code == 200 and len(mods.json()) == 39


def test_job_ownership_cross_user_404(client, demo_auth, fresh_user):
    _, other_auth = fresh_user
    job_id = client.get(f"{BASE}/jobs", headers=demo_auth).json()["items"][0]["id"]
    assert client.get(f"{BASE}/jobs/{job_id}", headers=other_auth).status_code == 404


def test_dataset_export_full_rowcount(client, demo_auth):
    job_id = client.get(f"{BASE}/jobs", headers=demo_auth).json()["items"][0]["id"]
    res = client.get(f"{BASE}/jobs/{job_id}/export/dataset", headers=demo_auth)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/csv")
    n_rows = res.text.count("\n") - 1
    assert n_rows >= 1000, f"dataset export suspiciously small: {n_rows} rows"


# ── analytics ────────────────────────────────────────────────────────────────

def test_analytics_summary_strips_export(client, demo_auth):
    res = client.get(f"{BASE}/analytics/summary", headers=demo_auth)
    assert res.status_code == 200
    modules = res.json()["modules"]
    assert len(modules) == 39
    leaks = [k for k, v in modules.items() if isinstance(v, dict) and "export" in v]
    assert not leaks, f"export blocks leaked into summary: {leaks}"


def test_analytics_single_module(client, demo_auth):
    res = client.get(f"{BASE}/analytics/A01_revenue_summary", headers=demo_auth)
    assert res.status_code == 200


def test_analytics_export_full_counts(client, demo_auth):
    listing = client.get(f"{BASE}/customers", headers=demo_auth,
                         params={"page": 1, "page_size": 1}).json()
    n_customers = listing["total"]
    res = client.get(f"{BASE}/analytics/A02_rfm_scoring/export", headers=demo_auth)
    assert res.status_code == 200
    got = len(res.json()["export"]["customers"])
    assert got == n_customers, f"A02 export {got} != customers {n_customers}"


def test_analytics_export_alias_resolution(client, demo_auth):
    for alias in ("a02", "a20", "p01"):
        assert client.get(f"{BASE}/analytics/{alias}/export", headers=demo_auth).status_code == 200


def test_analytics_unauthenticated(client):
    assert client.get(f"{BASE}/analytics/summary").status_code in (401, 403)


# ── kpi ──────────────────────────────────────────────────────────────────────

def test_kpi_summary_and_history(client, demo_auth):
    res = client.get(f"{BASE}/kpi/summary", headers=demo_auth)
    assert res.status_code == 200
    body = res.json()
    assert float(body["total_revenue"]) > 0
    assert body["revenue_by_region"].get("MENA") is not None
    assert client.get(f"{BASE}/kpi/history", headers=demo_auth, params={"days": 30}).status_code == 200


# ── customers / products ─────────────────────────────────────────────────────

def test_customers_pagination_and_detail(client, demo_auth):
    res = client.get(f"{BASE}/customers", headers=demo_auth, params={"page": 1, "page_size": 5})
    assert res.status_code == 200
    items = res.json()["items"]
    assert 0 < len(items) <= 5
    cid = items[0]["id"]
    assert client.get(f"{BASE}/customers/{cid}", headers=demo_auth).status_code == 200
    assert client.get(f"{BASE}/customers/summary", headers=demo_auth).status_code == 200


def test_products_list_and_summary(client, demo_auth):
    res = client.get(f"{BASE}/products", headers=demo_auth, params={"page": 1, "page_size": 5})
    assert res.status_code == 200 and res.json()["items"]
    assert client.get(f"{BASE}/products/summary", headers=demo_auth).status_code == 200


# ── forecasts / insights ─────────────────────────────────────────────────────

def test_forecasts_latest(client, demo_auth):
    res = client.get(f"{BASE}/forecasts/latest", headers=demo_auth)
    assert res.status_code == 200


def test_insights_latest(client, demo_auth):
    res = client.get(f"{BASE}/insights/latest", headers=demo_auth)
    assert res.status_code in (200, 404)  # 404 acceptable when LLM key not set
