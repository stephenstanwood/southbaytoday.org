import assert from "node:assert/strict";
import test from "node:test";

import { fetchJson, fetchText, fetchWithRetry } from "./http.mjs";

const quiet = () => {};

test("fetchText retries a transient 503 and then succeeds", async () => {
  const responses = [new Response("busy", { status: 503 }), new Response("ready")];
  const delays = [];
  let calls = 0;

  const result = await fetchText("https://example.com/events", {
    fetchImpl: async () => responses[calls++],
    sleep: async (delayMs) => delays.push(delayMs),
    baseDelayMs: 100,
    onRetry: quiet,
  });

  assert.equal(result, "ready");
  assert.equal(calls, 2);
  assert.deepEqual(delays, [100]);
});

test("fetchText does not retry a permanent 404", async () => {
  let calls = 0;

  await assert.rejects(
    fetchText("https://example.com/missing", {
      fetchImpl: async () => {
        calls += 1;
        return new Response("missing", { status: 404 });
      },
      sleep: async () => assert.fail("permanent responses must not sleep"),
      onRetry: quiet,
    }),
    /404/,
  );

  assert.equal(calls, 1);
});

test("fetchJson retries a network error with a fresh attempt", async () => {
  let calls = 0;

  const result = await fetchJson("https://example.com/data", {
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("connection reset");
      return Response.json({ ok: true });
    },
    sleep: async () => {},
    onRetry: quiet,
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls, 2);
});

test("fetchText stops after the configured attempt limit", async () => {
  const delays = [];
  let calls = 0;

  await assert.rejects(
    fetchText("https://example.com/busy", {
      attempts: 3,
      baseDelayMs: 100,
      fetchImpl: async () => {
        calls += 1;
        return new Response("busy", { status: 503 });
      },
      sleep: async (delayMs) => delays.push(delayMs),
      onRetry: quiet,
    }),
    /503/,
  );

  assert.equal(calls, 3);
  assert.deepEqual(delays, [100, 200]);
});

test("fetchJson retries a 429 before succeeding", async () => {
  const delays = [];
  let calls = 0;

  const result = await fetchJson("https://example.com/tm", {
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("rate limited", {
          status: 429,
          headers: { "Retry-After": "1" },
        });
      }
      return Response.json({ ok: true });
    },
    sleep: async (delayMs) => delays.push(delayMs),
    onRetry: quiet,
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls, 2);
  assert.deepEqual(delays, [1_000]);
});

// A server answering `retry-after: 0` under load used to get every remaining
// attempt fired at it inside a millisecond — the retries were free and useless.
test("fetchText will not retry faster than its own backoff", async () => {
  const delays = [];
  let calls = 0;

  const result = await fetchText("https://example.com/overloaded", {
    baseDelayMs: 500,
    fetchImpl: async () => {
      calls += 1;
      if (calls < 3) {
        return new Response("overloaded", { status: 529, headers: { "Retry-After": "0" } });
      }
      return new Response("ready");
    },
    sleep: async (delayMs) => delays.push(delayMs),
    onRetry: quiet,
  });

  assert.equal(result, "ready");
  assert.deepEqual(delays, [500, 1_000], "Retry-After can raise the wait, never lower it");
});

test("fetchText honors and caps Retry-After", async () => {
  const delays = [];
  let calls = 0;

  const result = await fetchText("https://example.com/rate-limited", {
    maxRetryDelayMs: 2_000,
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("slow down", {
          status: 429,
          headers: { "Retry-After": "10" },
        });
      }
      return new Response("ready");
    },
    sleep: async (delayMs) => delays.push(delayMs),
    onRetry: quiet,
  });

  assert.equal(result, "ready");
  assert.deepEqual(delays, [2_000]);
});

function interruptedResponse(error) {
  return new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("partial"));
    },
    pull(controller) {
      controller.error(error);
    },
  }));
}

for (const { read, body, expected } of [
  { read: fetchText, body: "complete", expected: "complete" },
  { read: fetchJson, body: '{"complete":true}', expected: { complete: true } },
]) {
  test(`${read.name} retries a timeout after receiving headers and a partial body`, async () => {
    const signals = [];
    const retries = [];
    const result = await read("https://example.com/calendar", {
      attempts: 2,
      fetchImpl: async (_url, { signal }) => {
        signals.push(signal);
        return signals.length === 1
          ? interruptedResponse(new DOMException("body timed out", "TimeoutError"))
          : new Response(body);
      },
      sleep: quiet,
      onRetry: (info) => retries.push(info),
    });

    assert.deepEqual(result, expected);
    assert.equal(signals.length, 2);
    assert.notEqual(signals[0], signals[1]);
    assert.equal(retries.length, 1);
    assert.match(retries[0].reason, /TimeoutError.*response body/);
  });
}

test("a disconnected body uses the same attempt limit as request failures", async () => {
  const failure = new TypeError("terminated");
  const retries = [];
  let calls = 0;

  await assert.rejects(fetchJson("https://example.com/data", {
    attempts: 2,
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("fetch failed");
      return interruptedResponse(failure);
    },
    sleep: quiet,
    onRetry: (info) => retries.push(info),
  }), (error) => error === failure);

  assert.equal(calls, 2);
  assert.equal(retries.length, 1);
});

test("a complete response with malformed JSON is not retried", async () => {
  await assert.rejects(fetchJson("https://example.com/data", {
    fetchImpl: async () => new Response("not JSON"),
    onRetry: () => assert.fail("malformed JSON must fail immediately"),
  }), SyntaxError);
});

test("a canceled body is not retried", async () => {
  const failure = new DOMException("canceled", "AbortError");
  await assert.rejects(fetchText("https://example.com/calendar", {
    fetchImpl: async () => interruptedResponse(failure),
    onRetry: () => assert.fail("cancellation must fail immediately"),
  }), (error) => error === failure);
});

test("raw response callers still own the body and permanent status", async () => {
  const response = new Response("missing", { status: 404 });
  const result = await fetchWithRetry("https://example.com/missing", {
    fetchImpl: async () => response,
    onRetry: () => assert.fail("permanent responses must not retry"),
  });
  assert.equal(result, response);
  assert.equal(result.status, 404);
  assert.equal(await result.text(), "missing");
});
