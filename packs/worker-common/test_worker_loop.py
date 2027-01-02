#!/usr/bin/env python3
"""The shared job loop (worker_loop.py). Run: python3 test_worker_loop.py — a fake channel, no broker."""

import contextlib
import io
import json
import logging
import os
import sys
from collections import OrderedDict
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import testkit  # noqa: E402
import worker_loop as loop  # noqa: E402


class FakeChannel:
    def __init__(self):
        self.published, self.acked, self.nacked = [], [], []

    def basic_publish(self, exchange, routing_key, body, properties):
        self.published.append((exchange, routing_key, json.loads(body)))

    def basic_ack(self, delivery_tag):
        self.acked.append(delivery_tag)

    def basic_nack(self, delivery_tag, requeue):
        self.nacked.append((delivery_tag, requeue))


def _deliver(handle, body, seen=None, message_id=None, limit=1000):
    channel = FakeChannel()
    on_message = loop.make_on_message(
        "test", handle, OrderedDict() if seen is None else seen, limit
    )
    on_message(
        channel,
        SimpleNamespace(delivery_tag=7, routing_key="job.test.do"),
        SimpleNamespace(message_id=message_id),
        body,
    )
    return channel


def test_the_routing_key_chooses_the_handler_and_an_unknown_key_is_refused():
    handle = loop.make_handle({"job.t.do": lambda payload: {"echo": payload}})
    result, consumption = handle("job.t.do", {"payload": {"a": 1}})
    assert (
        result == {"echo": {"a": 1}}
        and consumption["tokens"] == 0
        and consumption["gpuSeconds"] >= 0
    )
    try:
        handle("job.t.other", {})
    except ValueError:
        return
    raise AssertionError("an unknown routing key must be refused")


def test_a_handled_job_publishes_done_with_its_consumption_and_is_acknowledged():
    channel = _deliver(
        lambda key, job: ({"ok": True}, {"tokens": 0}),
        json.dumps({"jobId": "j1", "payload": {}}).encode(),
    )
    assert channel.published == [
        (
            "orazaka.events",
            "job.j1.done",
            {"jobId": "j1", "result": {"ok": True}, "consumption": {"tokens": 0}},
        )
    ]
    assert channel.acked == [7] and channel.nacked == []


class ReadingInvalid(loop.InvalidJobPayload):
    REASONS = frozenset({"READING_NOT_JSON"})


def test_an_unusable_payload_is_the_billable_cause_and_the_message_is_still_acknowledged():
    def refuse(key, job):
        raise ReadingInvalid("READING_NOT_JSON")

    channel = _deliver(refuse, json.dumps({"jobId": "j2"}).encode())
    assert channel.published[0][2] == {
        "jobId": "j2",
        "error": "READING_NOT_JSON",
        "cause": "INPUT_INVALID",
    }
    assert channel.acked == [7]


def test_any_other_failure_reaches_the_saga_without_its_message():
    def crash(key, job):
        raise RuntimeError("secret document text")

    channel = _deliver(crash, json.dumps({"jobId": "j3"}).encode())
    body = channel.published[0][2]
    assert (
        body["cause"] == "EXECUTOR_FAULT"
        and body["error"] == "RuntimeError"
        and "secret" not in json.dumps(body)
    )


def test_a_redelivered_message_is_acknowledged_and_not_run_twice():
    calls = []
    seen = OrderedDict()
    handle = lambda key, job: (calls.append(1) or {}, {})  # noqa: E731
    body = json.dumps({"jobId": "j4"}).encode()
    _deliver(handle, body, seen)
    channel = _deliver(handle, body, seen)
    assert len(calls) == 1 and channel.published == [] and channel.acked == [7]


def test_a_message_that_is_not_json_is_dead_lettered_not_requeued():
    channel = _deliver(lambda key, job: ({}, {}), b"{nope")
    assert channel.nacked == [(7, False)] and channel.published == []


def _job(job_id, **extra):
    return json.dumps({"jobId": job_id, **extra}).encode()


def test_seen_set_is_bounded():
    seen = OrderedDict()
    for number in range(7):
        _deliver(lambda key, job: ({}, {}), _job(f"b{number}"), seen, limit=3)
    assert list(seen) == ["b4", "b5", "b6"], list(seen)


def test_recent_redelivery_is_skipped():
    calls = []
    handle = lambda key, job: (calls.append(1) or {}, {})  # noqa: E731
    seen = OrderedDict()
    for number in range(3):
        _deliver(handle, _job(f"r{number}"), seen, limit=3)
    channel = _deliver(handle, _job("r2"), seen, limit=3)
    assert len(calls) == 3 and channel.published == [] and channel.acked == [7]


class _Records(logging.Handler):
    def __init__(self):
        super().__init__()
        self.lines = []

    def emit(self, record):
        self.lines.append(record.getMessage())


@contextlib.contextmanager
def _captured_logs():
    records, logger = _Records(), logging.getLogger("worker_loop")
    previous = logger.level
    logger.addHandler(records)
    logger.setLevel(logging.DEBUG)
    try:
        yield records.lines
    finally:
        logger.removeHandler(records)
        logger.setLevel(previous)


def test_log_lines_carry_only_the_job_id_and_the_routing_key():
    def crash(key, job):
        raise RuntimeError(testkit.MARK)

    body = _job("j9", payload={"text": testkit.MARK})
    with _captured_logs() as lines:
        _deliver(lambda key, job: ({"echo": testkit.MARK}, {}), body)
        _deliver(crash, body, OrderedDict())
    assert lines and all("j9" in line and "job.test.do" in line for line in lines), (
        lines
    )
    assert not any(testkit.MARK in line for line in lines), lines


def test_the_loop_never_prints():
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        _deliver(lambda key, job: ({}, {}), _job("p1"))

        def crash(key, job):
            raise RuntimeError("x")

        _deliver(crash, _job("p2"))
    assert out.getvalue() == "", out.getvalue()


if __name__ == "__main__":
    testkit.main(globals())
