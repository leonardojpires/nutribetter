# Work log

## Resend diagnostics

Added server logs for missing configuration, rejected requests and accepted email IDs. Logs omit recipients, report content, credentials and raw provider messages.

## Questionnaire report email

The contact submission sends the complete report via Resend after saving it. The email has HTML and plain-text versions. The API returns whether Resend accepted the request and keeps the saved report if sending fails. Delivery requires a server API key and a verified sender domain.

## Resend base setup

Installed the official Resend Node SDK in the API workspace and added server-side environment placeholders for its API key and verified sender address. Email sending remains unconfigured.

## Questionnaire report preview

Groq receives only validated questionnaire choices and returns a preview and details. The API exposes the preview and holds the full draft in process memory for 15 minutes. Saving the contact persists the report in the existing assessment record. No mail delivery is configured. Drafts require the preview and save requests to reach the same API instance.

## Lead deletion

Added migration 004 to cascade lead deletions to their assessments and updated the dashboard confirmation to describe the effect.

## Questionnaire completion per account

Added migration 003 and exposed questionnaire completion in the session. Authenticated submissions update the account and save the lead in one transaction. Repeat submissions for the same account return 409. Guest submissions and existing leads are not linked retroactively.

## Public questionnaire submission

Connected the contact step to `POST /api/leads`. The API validates the submission and stores the contact and answers in one MySQL transaction using the existing tables. Marketing consent is optional. Report generation and delivery remain future work.

## Groq setup

Confirmed that the API workspace already had the Groq SDK installed and pinned in the lockfile. Added a server-side client factory and documented its environment variables. Existing API features can start without a Groq key. No requests were sent to Groq.

## Questionnaire landing flow

Reoriented the landing page around a short, free habits questionnaire. Added a hardcoded, client-only questionnaire route with progress, answer selection and a static completion summary. Responses stay in component state and are neither persisted nor sent.

## Dashboard feedback

Replaced the inline delete confirmation with a native accessible dialog and moved create, update, delete, and request error feedback into dismissible success/error toasts.

## Nutritionist dashboard

Added the role gated dashboard and connected all six administrative resources to the shared browser API gateway. The dashboard uses the existing session cookie and same origin API proxy. Availability requires migration 002.

## Administrative API

Added MySQL repositories, HTTP handlers and separate routes for clients, appointments, follow-ups, leads, lead assessments and availability. Requests require a nutritionist session, and scheduling writes check overlapping appointments within a transaction. Added a migration for availability windows. The migration was not applied to the remote database.

## Authentication and public pages

Added password registration and login, a cookie session and logout using the existing users schema. Connected the API to the Enzonic database URL and added the landing and authentication routes. No remote database changes were applied.

## Initial scaffold

- **Request:** Set up project dependencies, folder structure, and architecture, using `CODEX_SCAFFOLDING_PROMPTS.md`, `DATABASE.md`, and Groq for lead-report generation.
- **Scope:** Initial npm workspace scaffold, API/web entry points, MySQL schema and pool configuration, Groq configuration placeholder, and architecture/setup documentation. No lead, reservation, auth, email, or dashboard behavior.
- **Decisions:** TypeScript strict mode; Express 5 with manual composition; React 19/Vite/Tailwind; MySQL 8 with handwritten SQL; Groq credential stays server-side; API liveness does not imply database readiness. No migration runner or seed data.
- **Validation:** `npm install --prefer-online` completed (0 reported vulnerabilities); `npm run typecheck` passed for API and web; `npm run build` passed for API and web.
- **Limitations:** Schema has not been applied to a live MySQL instance. API/UI flows and the Groq integration are not implemented.
- **Follow-up:** Review this scaffold, then implement one approved vertical feature at a time.

## Database foundation and domain contracts

Added the initial SQL migration, a repeatable development seed for both user roles, and manual setup instructions. Kept the schema snapshot aligned with the migration and capped the connection pool queue at 50.

Added domain types and lookup contracts for users, appointments, follow-ups, leads, and lead assessments. Create and update contracts belong to the features that need them.

The MySQL client was unavailable in this workspace. SQL was reviewed statically and was not applied to a live database.

## SQL commands

Added `db:schema`, `db:migrate`, and `db:seed` using a dedicated MySQL connection and shared database configuration. Migration execution remains explicit, with no history table. No SQL was executed against a database during this change.

Updated database configuration and SQL execution for Enzonic managed MySQL. Enzonic documents MySQL 8.4, TLS-required connections, and `DATABASE_URL`; the pool and SQL runner now use that URL and TLS. Removed database creation and the assumed database name from the schema. Existing tables are preserved by `CREATE TABLE IF NOT EXISTS`.
