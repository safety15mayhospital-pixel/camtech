# CamTech Device Licensing

This function is a server-side foundation. It is **not active** until the database migrations are applied, the function is deployed, secrets are configured, and the desktop/mobile clients call it.

## Prerequisites

1. Create a Supabase project.
2. Apply these migrations in order:
   - `supabase/migrations/202612130001_camtech_multitenant_rls.sql`
   - `supabase/migrations/202612130002_device_licensing.sql`
3. Deploy the function:
   ```sh
   supabase functions deploy device-licensing
   ```

## Required function secrets

Configure these with Supabase Function Secrets (never in the app, GitHub source, or chat):

- `SUPABASE_URL`: project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: service-role key.
- `CAMTECH_OWNER_USER_IDS`: comma-separated Supabase Auth UUIDs for the CamTech owner account(s).
- `LICENSE_FINGERPRINT_PEPPER`: a long random secret used for HMAC-SHA256 fingerprint hashing.

The owner UUID allowlist is the only way to authorize owner-only actions. Do not use a client-supplied role or company membership as owner proof.

## API

Send authenticated POST requests with a Supabase access token to:

`/functions/v1/device-licensing`

All requests use JSON and an `action` field.

### Customer actions

- `request_activation`: `company_id`, `fingerprint`, optional `device_label`, optional `platform`.
- `check_status`: `company_id`, `fingerprint`.

The caller must be an active member of the company. The function stores only an HMAC hash, not the supplied fingerprint string. Clients should generate a stable, app-scoped identifier and must not send raw serial numbers, IMEI, MAC addresses, or other sensitive hardware identifiers.

### Owner-only actions

- `owner_list_devices`
- `owner_decide_device`: `device_id`, `decision` (`active`, `rejected`, or `revoked`).
- `owner_set_seats`: `company_id`, `included_devices`, `paid_extra_devices`.

Owner actions require the authenticated user's UUID to be present in the server-side `CAMTECH_OWNER_USER_IDS` secret.

## Important limitations before production

- The existing migration creates one license row per company. An owner must activate the license status before device approval.
- Included seats default to one; paid extra seats are configurable. The commercial price agreed for an extra device is EGP 1,000; billing period/payment collection has not been defined in code.
- This endpoint does not yet enforce licensing inside CamTech startup or cloud sync. Client integration and offline/online policy are still required.
- The current fingerprint input is an app-generated identifier, not proof of physical hardware identity. It can be copied by a determined user. Add platform-specific secure storage/attestation where supported, and provide an owner-controlled device replacement process.
- Review rate limits, audit logging, backup/restore, and production monitoring before launch.
- Never ship the Supabase service-role key or HMAC pepper in any client.
