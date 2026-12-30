"""The job loop every pack worker shares: declare the queue, consume, run the handler, publish ``done`` or ``error``.

A worker used to carry its own copy of this (queue declaration, dead-lettering, de-duplication by message id, the
``done`` / ``error`` events). New workers import it: they bring a ``handle(routing_key, job) -> (result, consumption)``
and their ``worker.yaml`` declaration, nothing else.

``handle`` raises :class:`InvalidJobPayload` (``worker_failure``: a worker subclasses it with its closed set of coded
reasons) when it checked the payload and found it unusable — the one cause that bills; any other exception is an
executor fault. A failure answers with the reason code or the exception's type name and logs the same: never a
message, never a payload.
"""

from __future__ import annotations

import json
import logging
import os
import time
from collections import OrderedDict
from typing import Callable

import pika

from worker_broker import connection_parameters, credentials_from_environment, describe
from worker_failure import (
    EXECUTOR_FAULT,
    INPUT_INVALID,
    InvalidJobPayload,
    failure_answer,
    failure_log,
)

JOBS_EXCHANGE = "orazaka.jobs"
EVENTS_EXCHANGE = "orazaka.events"
DLX_EXCHANGE = "orazaka.dlx"
SEEN_LIMIT_VARIABLE = "WORKER_SEEN_LIMIT"
DEFAULT_SEEN_LIMIT = 10_000

logger = logging.getLogger("worker_loop")

__all__ = [
    "EXECUTOR_FAULT",
    "INPUT_INVALID",
    "InvalidJobPayload",
    "emit",
    "make_handle",
    "make_on_message",
    "run",
]


def make_handle(handlers: dict) -> Callable[[str, dict], tuple]:
    """``handle(routing_key, job)`` from a table of handlers: the work is chosen by the ROUTING KEY the broker delivered under,
    never by a capability name. The consumption is a measurement only (CPU time): no tokens were spent and none are claimed."""

    def handle(routing_key: str, job: dict) -> tuple:
        handler = handlers.get(routing_key)
        if handler is None:
            raise ValueError(f"no handler for routing key '{routing_key}'")
        started = time.monotonic()
        result = handler(job.get("payload") or {})
        return result, {"tokens": 0, "gpuSeconds": round(time.monotonic() - started, 3)}

    return handle


def emit(channel, job_id: str, suffix: str, body: dict) -> None:
    channel.basic_publish(
        exchange=EVENTS_EXCHANGE,
        routing_key=f"job.{job_id}.{suffix}",
        body=json.dumps(body).encode(),
        properties=pika.BasicProperties(
            content_type="application/json", delivery_mode=2
        ),
    )


def seen_limit_from_environment() -> int:
    """How many answered message ids the loop remembers: ``WORKER_SEEN_LIMIT``, else the default; a bad value is refused."""
    raw = os.environ.get(SEEN_LIMIT_VARIABLE)
    limit = DEFAULT_SEEN_LIMIT if raw is None else int(raw)
    if limit < 1:
        raise ValueError(f"{SEEN_LIMIT_VARIABLE} must be at least 1")
    return limit


def make_on_message(
    label: str,
    handle: Callable[[str, dict], tuple],
    seen: OrderedDict,
    limit: int = DEFAULT_SEEN_LIMIT,
) -> Callable:
    """The consumer callback. ``seen`` holds the last ``limit`` message ids answered, in insertion order, the oldest
    leaving first (a recent redelivery is acknowledged, not rerun). A log line names the label, routing key and job id only."""

    def on_message(channel, method, properties, body) -> None:
        try:
            job = json.loads(body)
        except json.JSONDecodeError:
            channel.basic_nack(delivery_tag=method.delivery_tag, requeue=False)
            return
        job_id = job.get("jobId")
        message_id = properties.message_id or job_id
        if message_id in seen:
            channel.basic_ack(delivery_tag=method.delivery_tag)
            return
        logger.info("[%s] %s -> job %s", label, method.routing_key, job_id)
        try:
            result, consumption = handle(method.routing_key, job)
            emit(
                channel,
                job_id,
                "done",
                {"jobId": job_id, "result": result, "consumption": consumption},
            )
        except Exception as failure:  # noqa: BLE001 — any failure must reach the saga, not the log alone
            logger.warning(
                "%s", failure_log(label, method.routing_key, job_id, failure)
            )
            emit(channel, job_id, "error", failure_answer(job_id, failure))
        seen[message_id] = None
        while len(seen) > limit:
            seen.popitem(last=False)
        channel.basic_ack(delivery_tag=method.delivery_tag)

    return on_message


def run(label: str, declaration: dict, handle: Callable[[str, dict], tuple]) -> None:
    """Connect, declare ``orazaka.jobs.<family>`` with its dead-letter queue, and consume until stopped."""
    queue = f"orazaka.jobs.{declaration['family']}"
    dead = f"{queue}.dlq"
    params = connection_parameters(credentials_from_environment())
    logger.info("[%s] broker %s", label, describe(params))
    channel = pika.BlockingConnection(params).channel()
    channel.exchange_declare(
        exchange=JOBS_EXCHANGE, exchange_type="topic", durable=True
    )
    channel.exchange_declare(
        exchange=EVENTS_EXCHANGE, exchange_type="topic", durable=True
    )
    channel.exchange_declare(
        exchange=DLX_EXCHANGE, exchange_type="direct", durable=True
    )
    channel.queue_declare(
        queue=queue,
        durable=True,
        arguments={
            "x-dead-letter-exchange": DLX_EXCHANGE,
            "x-dead-letter-routing-key": queue,
        },
    )
    for binding in declaration["bindings"]:
        channel.queue_bind(queue=queue, exchange=JOBS_EXCHANGE, routing_key=binding)
    channel.queue_declare(queue=dead, durable=True)
    channel.queue_bind(queue=dead, exchange=DLX_EXCHANGE, routing_key=queue)
    channel.basic_qos(prefetch_count=declaration.get("concurrency", 1))
    channel.basic_consume(
        queue=queue,
        on_message_callback=make_on_message(
            label, handle, OrderedDict(), seen_limit_from_environment()
        ),
    )
    logger.info(
        "[%s] consuming %s (%s)", label, queue, " + ".join(declaration["bindings"])
    )
    channel.start_consuming()
