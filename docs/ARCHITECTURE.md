# Architecture

## Authentication

The browser and API share an origin. Set `WEB_ORIGIN` to the exact frontend origin and route `/api` to Express. Vite already proxies this path in development.

Configure `DATABASE_URL` and generate a server-side `JWT_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Apply the database schema before registering. Use HTTPS and `NODE_ENV=production` in production so the cookie has the Secure flag.

Public registration creates client accounts. Passwords are hashed with Node's scrypt. The API issues a 24-hour JWT in an HttpOnly cookie and checks the request origin for authentication writes. The session endpoint loads the current user from MySQL.

## Stack

- npm workspaces monorepo with `apps/api` and `apps/web`.
- Node.js, TypeScript, Express 5, MySQL 8 through `mysql2/promise`, and Groq's server-side SDK.
- React, TypeScript, Vite, React Router, and Tailwind CSS.
- No ORM. The database schema is handwritten SQL in `database/schema.sql`.

## API boundaries

- `domain/<area>`: domain types, invariants, and repository contracts; framework- and provider-independent.
- `application/<area>`: use cases and narrow ports, including a future AI report-generation port.
- `infrastructure/config`: environment validation.
- `infrastructure/database`: shared MySQL pool and future SQL repository adapters.
- `infrastructure/groq`: factory for the server-side Groq SDK client. Set `GROQ_API_KEY` in the root `.env` or in the API hosting environment. `GROQ_MODEL` defaults to `openai/gpt-oss-20b`. Features that use Groq should create the client at their composition boundary. The key is required when creating the client.
- `infrastructure/email`: reserved for a future Resend adapter. Keep `RESEND_API_KEY` and `RESEND_FROM_EMAIL` server-side. No email client or send flow is configured yet.
- `presentation/http`: Express app, routes, controllers, and HTTP mapping.
- `main.ts`: composition and process entry point.

Dependencies point inward: presentation and infrastructure depend on application/domain; application depends on domain and declared ports; domain remains independent. Concrete adapters are wired at the composition boundary without a DI container.

## Web boundaries

- `app/`: route composition.
- `features/`: user-facing feature pages and state.
- `shared/api/`: typed HTTP calls and response handling.
- `shared/components/`, `shared/layout/`, `styles/`: reusable UI and presentation.

The browser calls the API through Vite's `/api` proxy in development. It never receives provider credentials or owns business rules.

## Data and privacy

The initial MySQL model follows `DATABASE.md`; SQL assets live only in the root `database/` directory. Timestamps representing appointment instants are stored as UTC by convention. The lead's marketing consent is distinct from the legal basis for processing assessment data. AI output is educational and requires application-level constraints and review before production use.

No migration runner, seed data, authentication, email provider, or business endpoints are included in the initial scaffold.
