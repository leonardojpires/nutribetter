# Work log

## Initial scaffold

- **Request:** Set up project dependencies, folder structure, and architecture, using `CODEX_SCAFFOLDING_PROMPTS.md`, `DATABASE.md`, and Groq for lead-report generation.
- **Scope:** Initial npm workspace scaffold, API/web entry points, MySQL schema and pool configuration, Groq configuration placeholder, and architecture/setup documentation. No lead, reservation, auth, email, or dashboard behavior.
- **Decisions:** TypeScript strict mode; Express 5 with manual composition; React 19/Vite/Tailwind; MySQL 8 with handwritten SQL; Groq credential stays server-side; API liveness does not imply database readiness. No migration runner or seed data.
- **Validation:** `npm install --prefer-online` completed (0 reported vulnerabilities); `npm run typecheck` passed for API and web; `npm run build` passed for API and web.
- **Limitations:** Schema has not been applied to a live MySQL instance. API/UI flows and the Groq integration are not implemented.
- **Follow-up:** Review this scaffold, then implement one approved vertical feature at a time.
