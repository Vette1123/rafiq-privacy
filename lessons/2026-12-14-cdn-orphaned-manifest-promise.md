# The CDN Worker shares the manifest, never the read

## What

A Mac running the iPad build got an HTTP 500 from `rafiq-cdn` on a range request into
surah 18. Workers observability had the cause: "This promise was created by a request
that has since ended, so it can never settle." `sizesOf()` cached the manifest fetch as a
module-level promise. AVPlayer cancels range requests all the time. If the request that
started the read was cancelled before the read finished, every later request on that
isolate that awaited the promise threw. Now only the parsed manifest is cached, and a
request that races the first read makes its own read (it's a static asset, so it costs
nothing).

## Mistakes

- The promise cache came with a comment covering the *failed* read ("retried, not kept").
  An orphaned read was never considered, because Node has no per-request promise rule and
  the tests all ran in Node.
- cf:health had been reporting "1 invocation failed" without a cause. The dashboard view
  shows "Network connection lost." lines, which are only the player hanging up mid-stream
  and don't fail the invocation. That noise hid the one exception that mattered. The
  telemetry API (`workers/observability/telemetry/query`, level=error) gave the real
  message in one call.

## What worked

- A test that hands the first request a manifest read that never settles and requires the
  second request to answer. It went red on the old code (it timed out) and green on the fix.

## Rules

- In a Worker, never keep a pending promise in module scope across requests. Cache the
  value once it has resolved.
- A `scriptThrewException` count comes with its message: query the telemetry API before
  reading anything into the dashboard's log list.
