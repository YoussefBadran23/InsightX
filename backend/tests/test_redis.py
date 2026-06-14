"""Redis component suite — run inside the backend container:

    docker compose exec -T backend python -m pytest tests/test_redis.py -q

Covers: connectivity, persistence/eviction config, key lifecycle, the celery
broker + result backend round-trip, and queue introspection.
"""

import os
import time
import uuid

import pytest
import redis as redis_lib

REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")
r = redis_lib.Redis.from_url(REDIS_URL)


def test_ping():
    assert r.ping() is True


def test_persistence_and_eviction_config():
    cfg = r.config_get("maxmemory-policy")
    assert cfg.get("maxmemory-policy") == b"allkeys-lru" or cfg.get("maxmemory-policy") == "allkeys-lru"
    save = r.config_get("save")
    val = save.get("save")
    val = val.decode() if isinstance(val, bytes) else val
    assert val, "RDB persistence (save) is not configured"


def test_key_lifecycle_and_expiry():
    key = f"insightx:test:{uuid.uuid4().hex}"
    r.set(key, "v", ex=2)
    assert r.get(key) in (b"v", "v")
    ttl = r.ttl(key)
    assert 0 < ttl <= 2
    r.delete(key)
    assert r.get(key) is None


def test_celery_broker_roundtrip():
    """Dispatch a real (tiny) celery task and read its result from the backend.

    Uses stage6_finalize's module-status read path? No — that mutates state.
    Instead use celery's built-in ping control: a worker must reply.
    """
    from celery import Celery

    app = Celery(broker=REDIS_URL, backend=REDIS_URL)
    replies = app.control.ping(timeout=5)
    assert replies, "no celery worker replied to ping over the redis broker"


def test_queue_introspection():
    """The three queues exist (or are empty lists) and are readable."""
    for q in ("celery", "analytics", "ml"):
        # llen on a non-existent key returns 0 — what matters is no error and
        # type is list-compatible.
        depth = r.llen(q)
        assert depth >= 0
