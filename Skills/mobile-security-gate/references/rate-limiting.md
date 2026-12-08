# Rate Limiting, Abuse & Replay Controls Gate

- State-mutating `/api/*` endpoints enforce `assertSameOriginMutation(req, res)`.
- Cross-runtime replay protection verifies deterministic nonces, bounded clock-skew tolerance, and circuit-breaker recovery on upstream 401/429/5xx failures.
- Request cancellation, provider timeouts, and bounded queues prevent resource exhaustion under concurrent fault injection (`npm run chaos`).
