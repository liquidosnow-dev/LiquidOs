# Secrets & Environment Isolation Gate

- Keep `firebase-applet-config.json` public client keys client-scoped; never store OAuth secrets, `BYOK` keys, or private signing keys in `firestore.rules` or browser URLs.
- Firestore connector docs store non-secret metadata only; rules reject any write containing `apiKey`, `accessToken`, `refreshToken`, or `clientSecret`.
- Express error payloads, chaos benchmark receipts, and Substrate bridge rejections redact bearer tokens, API keys (`AIza...`, `sk-...`, `pplx-...`), and raw credentials.
