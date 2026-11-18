# Administrative API

The nutritionist dashboard is available at `/dashboard` via the account menu. The browser API gateway shares the existing session cookie across auth and admin calls. In production, route `/api` to Express from the same origin as the frontend and serve the SPA for deep links under `/dashboard`.

All resources use `/api/admin/<resource>`. Requests need the existing session cookie and a user whose database role is `NUTRITIONIST`. Writes need an `Origin` matching `WEB_ORIGIN`.

Use `GET /` to list, `GET /:id` to read, `POST /` to create, `PUT /:id` to replace and `DELETE /:id` to delete. Lists return up to 100 items. Pass the returned `nextAfter` as `?after=<id>` when it is non-null. Writes accept JSON.

| Resource | Body |
| --- | --- |
| `clients` | `name`, `email` |
| `appointments` | `clientId`, `scheduledAt`, `status` (default `PENDING`), optional `notes`, `rejectionReason` required when setting `REJECTED` |
| `follow-ups` | `appointmentId`, `notes`. The appointment must be completed. |
| `leads` | `name`, `email`, `status` (default `NEW`), `marketingConsent` (default `false`) |
| `lead-assessments` | `leadId`, `answers` JSON object, optional `aiReport` |
| `availability` | `startsAt`, `endsAt` |

Send UTC timestamps such as `2026-11-18T10:00:00Z`. PUT replaces writable fields, including optional fields and defaults. A scheduling conflict or a restrictive foreign key returns 409. Deleting a lead also deletes its assessments once migration 004 is applied.

The administrative booking defaults to a 60-minute duration. The nutritionist can reject a booking; only the client cancels it. Writes lock the nutritionist and the client before checking for overlapping active appointments. Availability is stored as dated windows and checked for overlaps independently. Manual administrative bookings can fall outside those windows.

Clients and leads are shared administrative records. Appointments, follow-ups and availability are scoped to the authenticated nutritionist. Creating a client through the dashboard creates a contact with no password. For the first administrator, a database operator can promote an existing registered account by setting its role to `NUTRITIONIST`.

Apply `database/migrations/002_availability_windows.sql` to an existing database via `npm run db:migrate` with the currently supplied migrations. New databases can use the current snapshot.
