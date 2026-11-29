# 0002: Access + refresh token strategy

**Status:** accepted · 2026-11-29

## Decision
- The access token is a 15-minute HS256 JWT `{ sub, role }`, kept in JS memory only.
- The refresh token is 32 random bytes in base64url form, kept in an `rt` cookie (`httpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`) that lasts 7 days. The DB stores only its SHA-256 hash, together with a `family` id.
- Each refresh rotates the token. If a revoked token is presented again, the server revokes the whole family (token theft detection).
- Logout revokes the current token and clears the cookie.

## Why
Memory-only access tokens limit how much an XSS attack can steal. An httpOnly refresh cookie can't be read from JS, and SameSite=Strict blocks CSRF on the refresh endpoint. Rotation plus reuse detection limits how long a stolen refresh token stays useful.
