"""Worker component suite — run inside the worker container:

    docker compose exec -T worker python -m pytest tests/ -q

Covers: all 39 analytics modules as pure functions over the real processed
parquets (the three demo brands), export-completeness invariants (full result
counts == entity counts in the data), schema eligibility, the shared coercers,
and degenerate-input behavior.
"""

import glob
import importlib
import os
import pkgutil

import pandas as pd
import pyarrow.parquet as pq
import pytest

import schema
import tasks.analytics as analytics_pkg

# Import every module file so the registry is fully populated.
for m in pkgutil.iter_modules(analytics_pkg.__path__):
    importlib.import_module(f"tasks.analytics.{m.name}")

from tasks.analytics._base import ANALYTICS_REGISTRY, coerce_numeric, coerce_date  # noqa: E402

# newest 3 by mtime = the three demo-brand jobs (older mock parquets may linger)
PARQUETS = sorted(glob.glob("/app/uploads/cleaned/*.parquet"), key=os.path.getmtime)[-3:]


@pytest.fixture(scope="module", params=PARQUETS or ["MISSING"])
def df(request):
    if request.param == "MISSING":
        pytest.skip("no cleaned parquets — upload the demo CSVs first")
    return pq.read_table(request.param).to_pandas()


# ── Registry / schema agreement ──────────────────────────────────────────────

def test_registry_complete():
    assert len(ANALYTICS_REGISTRY) == 39
    assert set(ANALYTICS_REGISTRY) == set(schema.MODULES)


def test_all_modules_have_fn():
    for key, mod in schema.MODULES.items():
        assert callable(getattr(mod, "fn", None)), f"{key} has no run function attached"


# ── Every module runs on every demo parquet ──────────────────────────────────

@pytest.mark.parametrize("key", sorted(ANALYTICS_REGISTRY))
def test_module_runs_clean(key, df):
    spec = ANALYTICS_REGISTRY[key]
    ok, missing = spec.can_run(set(df.columns))
    assert ok, f"{key} ineligible on demo data — missing {missing}"
    out = spec.fn(df.copy())
    assert isinstance(out, dict) and "summary" in out, f"{key} output malformed"
    # output must survive JSON sanitization (what stage5 stores)
    from tasks.analytics._base import sanitize_json
    sanitize_json(out)


# ── Export completeness: "N entities in → N rows out" ────────────────────────

EXPORT_INVARIANTS = {
    # module key → (export array, lambda df → expected count)
    "A02_rfm_scoring":           ("customers", lambda d: d["customer_id"].nunique()),
    "A19_customer_segmentation": ("customers", lambda d: d["customer_id"].nunique()),
    "A20_churn_prediction":      ("customers", lambda d: d["customer_id"].nunique()),
    "A10_customer_lifetime":     ("customers", lambda d: d["customer_id"].nunique()),
    "C02_top_customers":         ("customers", lambda d: d["customer_id"].nunique()),
    "C06_activity_timeline":     ("customers", lambda d: d["customer_id"].nunique()),
    "A07_abc_classification":    ("products",  lambda d: d["product_id"].nunique()),
    "A09_top_n_products":        ("products",  lambda d: d["product_id"].nunique()),
    "A21_return_rate":           ("products",  lambda d: d["product_id"].nunique()),
    "A23_product_lifecycle":     ("products",  lambda d: d["product_id"].nunique()),
    "P01_product_ranking":       ("products",  lambda d: d["product_id"].nunique()),
    "P06_return_heatmap":        ("products",  lambda d: d["product_id"].nunique()),
    "P07_price_volume":          ("products",  lambda d: d["product_id"].nunique()),
    "A22_fulfillment_sla":       ("orders",    lambda d: len(d.dropna(subset=["delivery_days"]))),
}


@pytest.mark.parametrize("key", sorted(EXPORT_INVARIANTS))
def test_export_covers_every_entity(key, df):
    array_name, expected_fn = EXPORT_INVARIANTS[key]
    out = ANALYTICS_REGISTRY[key].fn(df.copy())
    exp = out.get("export", {})
    assert array_name in exp, f"{key} export missing '{array_name}'"
    got, expected = len(exp[array_name]), int(expected_fn(df))
    assert got == expected, f"{key}: export has {got} rows, data has {expected} entities"


def test_a04_export_covers_all_loss_lines(df):
    out = ANALYTICS_REGISTRY["A04_gross_margin"].fn(df.copy())
    n_loss = out["loss_makers_ledger"]["n_loss_making"]
    assert len(out["export"]["loss_lines"]) == n_loss


# ── Shared coercers (stage3 building blocks) ─────────────────────────────────

def test_coerce_numeric_currency_aware():
    s = pd.Series(["$1,234.56", "EGP 99", "12", None, "abc"])
    out = coerce_numeric(s)
    assert out.iloc[0] == pytest.approx(1234.56)
    assert out.iloc[2] == 12
    assert pd.isna(out.iloc[3]) and pd.isna(out.iloc[4])


def test_coerce_date_mixed_formats():
    s = pd.Series(["2026-05-11", "5/11/2026", "May 11, 2026", "garbage"])
    out = coerce_date(s)
    assert out.notna().sum() == 3
    assert pd.isna(out.iloc[3])


# ── Degenerate inputs don't crash ────────────────────────────────────────────

@pytest.mark.parametrize("key", ["A01_revenue_summary", "A02_rfm_scoring", "P01_product_ranking"])
def test_modules_survive_tiny_input(key):
    tiny = pd.DataFrame({
        "order_id": ["O1"], "order_date": ["2026-01-01"], "customer_id": ["C1"],
        "total_amount": [10.0], "product_id": ["P1"],
    })
    out = ANALYTICS_REGISTRY[key].fn(tiny)
    assert isinstance(out, dict)


def test_eligibility_blocks_missing_required():
    spec = ANALYTICS_REGISTRY["A22_fulfillment_sla"]
    ok, missing = spec.can_run({"total_amount", "order_date"})
    assert not ok and "delivery_days" in missing
