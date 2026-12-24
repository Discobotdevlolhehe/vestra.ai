# Security

Vestra.ai is an early-stage project and has not been security-audited. Do not
deploy it with real user data without a security review and production
hardening.

## Protect secrets and data

- Keep `JWT_SECRET`, `DATABASE_URL`, and `GEMINI_API_KEY` server-side in a
  protected environment or secret manager. Never commit `.env` files or put
  secrets in the web/mobile bundle.
- Use unique, strong production secrets and production-grade database
  credentials; Compose credentials are development-only.
- Do not share the local Gemini credentials file. If a key was exposed, revoke
  and rotate it with the provider.
- Avoid real personal data in development and test databases. Account exports
  contain private profile, wardrobe, chat, and notification data.
- Account deletion is permanent. Export needed data before deletion.

## Known production gaps

The current project has no rate limiting, email verification, password reset,
refresh-token/session revocation, production-grade browser token storage,
private image storage, automated backup/restore, or security audit. The Gemini
provider receives the user prompt and selected wardrobe/profile context. Review
provider retention and privacy terms before enabling chat for real users.

The notification scheduler runs inside the API process and is not a hardened
distributed worker. Do not assume its timing, deduplication, or quiet-hour
behavior is production-safe.

## Reporting a vulnerability

Do not open a public issue with exploit details or sensitive user data. Contact
the repository owner privately once a security contact or GitHub security
advisory process has been configured. There is no private reporting channel
configured in this workspace yet.
