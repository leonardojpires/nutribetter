# Codex project scaffolding prompt guide

This document is a reusable prompt sequence for starting a new project with Codex. It describes the technical conventions observed in this repository while leaving its bakery-specific business rules out. Supply the new project's own requirements, ER model, and decisions wherever indicated.

The intended workflow is incremental: Codex inspects and plans, implements one agreed stage, validates it, documents it, and stops for human review before moving to the next stage. To move quickly, prompts define clear deliverables and boundaries; they do not authorize Codex to invent later features.

## How to use this guide

1. Create the new repository and provide Codex with this guide and the new project's business requirements/ER model.
2. Paste **Prompt 1** first. It asks Codex to inspect the repository and prepare the plan, not make implementation changes.
3. Review and correct the proposed plan. Then paste **Prompt 2** to establish the technical scaffold.
4. Use **Prompt 3** for database setup, if the project needs MySQL, and **Prompt 4** for one vertical feature at a time.
5. Reuse **Prompt 5** for reviews and **Prompt 6** to close every approved stage with documentation.

Do not paste all prompts as a single request. The checkpoints are what keep the work reviewable while allowing each stage to be completed quickly.

## Technical reference for Codex

Treat these as the default architecture to copy unless the new project's requirements or the human explicitly change them. Keep the new project's domain vocabulary and business rules separate from this reference.

### Stack and repository layout

- Use Node.js with npm workspaces and a TypeScript monorepo.
- `apps/api` is a Node.js/Express 5 API using native ES modules and strict TypeScript.
- `apps/web` is a React 19 and TypeScript SPA built with Vite 8, React Router 7, and Tailwind CSS 4.
- Use MySQL 8 with `mysql2/promise`, a shared promise pool, and handwritten SQL. Do not add an ORM.
- Use npm workspace scripts for development, build, typecheck, tests, and project-specific database commands.
- Root `tsconfig.base.json` contains shared strict options. API TypeScript uses `NodeNext`; the browser app uses `Bundler` resolution and `react-jsx`.
- Keep application and business code in `apps/api`. A root `database/` directory is only for SQL assets such as `schema.sql`, explicit migrations, and optional seeds.
- Keep durable architecture/setup docs in `docs/`, with a chronological `docs/WORK_LOG.md`.

Expected shape (add domain folders as features require them; do not pre-create speculative modules):

```text
apps/
  api/
    src/
      domain/<area>/                 Entities/value types and repository contracts
      application/<area>/            Use cases/services and ports
      infrastructure/config/         Environment parsing and validation
      infrastructure/database/       MySQL pool and repository adapters
      infrastructure/<provider>/    External-service adapters, only when needed
      presentation/http/             Express app, routes, controllers, middleware, modules
      main.ts                         API process entry point
    tests/                            Node test-runner tests
  web/
    src/
      app/                            Router and app-level composition
      features/<feature>/             Feature pages/components/state
      shared/api/                     Typed HTTP client functions by resource
      shared/components/              Reusable UI controls
      shared/layout/                  Shared application shell
      styles/                         Tailwind entry and project styles
database/
  schema.sql
  migrations/                         Explicit SQL files, not an assumed runner
  seeds/                              Optional development data, kept separate
docs/
  ARCHITECTURE.md
  WORK_LOG.md
```

The actual repository currently has API domain/application/infrastructure/presentation layers and a feature-oriented frontend. Its structure has grown with implemented needs; treat the tree above as a starting shape, not a requirement to create empty folders or clone bakery feature names.

### Backend layer responsibilities and dependency direction

- **Domain:** represent domain concepts and invariants that genuinely belong in the domain. Define repository interfaces here. Do not import Express, MySQL, environment variables, provider SDKs, or infrastructure implementations.
- **Application:** coordinate one use case or a small cohesive service. Depend on domain contracts and narrow application ports, not concrete database/provider classes. Keep HTTP request/response concerns out.
- **Infrastructure:** implement ports using MySQL2, cryptography, email, payment, or other external clients. Map rows to domain objects here. Keep SQL and provider-specific errors/details here or translate them to safe application-level errors.
- **Presentation:** parse and validate untrusted HTTP input, call application services/use cases, map results to explicit response DTOs, choose HTTP status codes, and mount middleware/routes. Never return raw database rows or private fields.
- **Composition root:** `presentation/http/*-module.ts` functions create concrete adapters and application services, then inject them into route/controller factories. `createApp()` mounts the feature routers; `main.ts` starts the server. This is lightweight manual dependency injection; do not add a DI container.
- Dependencies point inward: presentation and infrastructure may depend on application/domain; application may depend on domain and declared ports; domain stays independent.
- Prefer constructor injection for classes and dependency objects for controller/router factories. Allow a narrow database executor to be injected into repositories for isolated tests. Defaults may use the shared pool at the infrastructure boundary.
- Do not instantiate database clients in domain/application code. Keep external clients lazy or create them in the composition boundary where appropriate.

### Simplicity and TypeScript conventions

- Use plain TypeScript conditionals for environment/input validation. Do not introduce Zod or a validation framework unless the human approves a concrete need.
- Prefer small classes/functions, explicit interfaces, and readable names over generic frameworks, speculative abstractions, or elaborate lifecycle machinery.
- Use strict TypeScript, `unknown` for untrusted values, type guards, and explicit return/input types where they clarify the boundary. Use `import type` for type-only imports and `.js` relative import suffixes in API ESM source.
- Domain objects use readonly properties where appropriate, normalize their own data, and validate invariants at construction. Repository methods describe persistence outcomes (for example, `null` for missing reads) rather than leaking SQL row types.
- Distinguish create inputs from update inputs when their requirements differ. Avoid mutating domain entities to attach database-generated IDs; return reconstructed persisted instances.
- Errors should be understandable to callers without exposing SQL, secrets, stack traces, or provider internals. Log only useful safe diagnostic information.
- Keep code formatting readable and consistent by hand. Do not run Prettier unless the human explicitly asks for it.
- Keep user-facing UI text in the new project's requested primary language. Keep developer documentation and project discussion in English unless directed otherwise.

### MySQL and query design

- Use one `mysql2/promise` pool configured from validated environment settings. Set `utf8mb4`, finite connection and queue limits, and do not require a live DB connection just to start the HTTP server unless a requirement calls for it.
- Use `execute` with placeholders for every user-controlled/value parameter. Never interpolate user input into SQL.
- SQL identifiers cannot be bound: if a reusable repository selects among table/column names, constrain those names to a closed TypeScript union or fixed mapping. Never build identifiers from request input.
- Select only the columns needed. Use deterministic ordering for lists and `LIMIT 1` for one-row lookups. Convert SQL names/types (including numeric DECIMAL strings and nullable fields) explicitly at the repository boundary.
- Use `INSERT` and generated insert IDs for creation; return a newly mapped object. Use `UPDATE`/`DELETE` with a bound ID. Check affected rows or follow with a targeted read when the use case needs to distinguish missing records/return canonical persisted data.
- Let database constraints enforce uniqueness and referential integrity, including races. Translate known constraint errors into safe, meaningful outcomes; allow unexpected DB failures to propagate to a boundary that can log safely and respond generically.
- Use a transaction only when a use case requires multiple writes to succeed or fail together. A single statement does not need a transaction. Be explicit about connection acquisition/release in transaction code.
- Keep schema and SQL files separate from API runtime code. Do not silently create an automatic migration runner, migration tracking table, seed data, or destructive reset path. Add those only when agreed.

### HTTP and configuration patterns

- Build the Express app in a `createApp()` factory so routes can be composed and app tests can avoid starting a process.
- Put each feature's route/controller/module in separate files. Routes declare middleware and HTTP methods; controllers parse input and orchestrate HTTP translation; modules wire dependencies.
- Apply baseline security middleware (Helmet), a modest JSON body limit, and any needed parsers centrally. Include a lightweight health endpoint that does not imply DB readiness unless it actually checks the DB.
- Validate environment values once at startup in `infrastructure/config/env.ts` using plain checks. Keep secrets out of logs. Maintain `.env.example` placeholders without real credentials; ignore local `.env` files.
- Add explicit CORS, CSRF protections, rate limiting, cookie auth, or shutdown hooks only when the selected client/deployment/security requirements call for them. Document the decision.

### Frontend patterns

- Keep `main.tsx` limited to React mounting and top-level providers. Keep route definitions in `app/` and feature pages/state/API-facing UI in `features/<feature>/`.
- Put shared layout, reusable UI, styles, and typed fetch wrappers in `shared/`. Keep each API wrapper responsible for URL, credentials, JSON encoding, status/error extraction, and typed response mapping for its resource.
- Prefer built-in React state/context and small feature hooks. Add a state library only for a demonstrated need.
- Keep forms and user-facing states complete: loading, empty, error, success, and disabled/in-progress where relevant. Include labels and accessible names, keyboard behavior, and visible focus styles.
- Do not duplicate server business rules in the browser. Treat browser data as untrusted; the API remains authoritative.
- Use the configured Vite `/api` proxy in development. Keep frontend API base/path conventions in the API wrapper rather than scattering fetch calls across page components.

### Tests and validation

- Use Node's built-in test runner (`node:test` through `tsx --test`) for API unit tests. Use `node:assert/strict`.
- Test domain normalization/invariants, application orchestration with fake ports, repository SQL mapping/parameters with a fake executor, and HTTP input/status behavior at the relevant boundary.
- A fake executor verifies query construction and mapping, not compatibility with a live database. State this limitation honestly; use a disposable DB only when available and requested/authorized.
- Do not add tests or run tests unless the human asks for tests/verification or the active project agreement requires them. For normal staged work here, use the validation commands agreed for the stage, and report exactly what ran.
- Typical commands are `npm run typecheck`, `npm run build`, and `npm run test -w <api-workspace>`. Do not run formatter as a validation shortcut.

### Stage and documentation discipline

- Before substantive work, summarize scope, approach, assumptions, and expected files/outcome. Ask only for decisions that materially affect architecture or scope; use sound defaults for reversible choices.
- Inspect the current repository and existing docs before editing. Do not overwrite or restructure existing code just to match this reference mechanically.
- Implement only the current approved stage. Keep each change small enough for the human to review, but complete all necessary work within that stage.
- At each stage's end, update `docs/WORK_LOG.md` with request, decisions, files/layers changed, validation, limitations, and follow-up. Keep architecture/setup docs aligned with what exists.
- Report completed work separately from proposed next steps. Stop at the stated checkpoint for human review.

## Prompt 1 — inspect and plan the new project

```text
I am starting a new project. You are the code writer; I am the human reviewing and approving each development stage. Use the attached `CODEX_SCAFFOLDING_PROMPTS.md` as the technical architecture reference. The new project's business rules and ER model are provided separately below/attached; treat those as the only source of domain requirements.

First inspect the entire existing repository, its instructions, package/tooling files, and current git state. Then compare it with the technical reference and identify what is already present. Do not edit files yet.

Produce a concise but complete implementation plan in stages. For each stage list scope, expected files, dependencies, architectural decisions, validation commands, and what is explicitly deferred. Separate confirmed requirements from assumptions. Ask only questions whose answer materially changes the schema, security, architecture, or feature scope. Do not re-ask questions answered in the supplied requirements.

Target stack: npm workspaces, Node.js/TypeScript/Express API, React/TypeScript/Vite/Tailwind frontend, and MySQL through mysql2/promise without an ORM. Follow the reference's layered architecture, manual dependency injection, SQL/query approach, and simplicity rules. Keep all application/business code inside `apps/api`; root `database/` is for SQL assets only.

Do not start a later stage or implement any business feature just because its requirements are visible. Wait for my review of the plan before changing files.

New project requirements and business rules:
[PASTE OR ATTACH THE NEW PROJECT REQUIREMENTS]

ER model/schema input (if applicable):
[PASTE OR ATTACH THE ER MODEL]
```

## Prompt 2 — create the approved technical scaffold

```text
Implement only the approved initial scaffold from the reviewed plan. Re-read the project instructions and the `CODEX_SCAFFOLDING_PROMPTS.md` technical reference before editing.

Create the npm workspace structure and minimal configurations for `apps/api` and `apps/web`: package scripts/dependencies, shared strict TypeScript settings, API NodeNext ESM settings and build output, Vite React/Tailwind setup, and development `/api` proxy. Add `.gitignore` and safe `.env.example` files. Use the versions supported by the current environment and record them through the package lockfile.

For the API, add only startup/configuration scaffolding, `createApp()`, baseline middleware, and a simple liveness route. Validate environment values with plain TypeScript. Do not connect to MySQL yet unless that was explicitly included in this approved stage. For the web, add only the React entry point, app router, and a minimal placeholder page using the required UI language.

Create `docs/ARCHITECTURE.md` with actual layer boundaries and dependency direction, and initialize `docs/WORK_LOG.md`. Keep implementation minimal: no domain/business features, ORM, DI container, schema migrations/seeds, auth, provider SDKs, or speculative modules.

Do not run Prettier. Run only the validation commands approved in the plan. Update the work log with exact changes and results. End with a summary and stop for review; do not continue into the database or first feature stage.
```

## Prompt 3 — add MySQL groundwork (when approved)

```text
Implement the approved database foundation stage only, using the supplied ER model and confirmed schema decisions. Keep the technical architecture consistent with `CODEX_SCAFFOLDING_PROMPTS.md`.

Add the minimal MySQL configuration and one shared `mysql2/promise` pool under `apps/api/src/infrastructure`. Validate required DB host/port/name/user with plain TypeScript checks; never print passwords. The server must not require a successful DB connection at startup unless the approved requirements explicitly say otherwise.

Translate the reviewed ER model into a clear initial `database/schema.sql` using the agreed MySQL version, engine, charset/collation, keys, constraints, and indexes. Put no application/business TypeScript under root `database/`. Do not add ORM, automatic migration runner, migration tracker, seed data, or destructive reset SQL unless separately approved.

If a SQL CLI is in scope, put its TypeScript runner under `apps/api/scripts` and make it use the same validated database configuration, a dedicated connection, safe path resolution for trusted SQL assets, and guaranteed connection close. Keep SQL execution explicit and document that it does not provide transactional rollback or migration tracking unless implemented.

Update `.env.example`, `docs/DATABASE.md`, `docs/ARCHITECTURE.md`, and `docs/WORK_LOG.md` as applicable. Validate TypeScript/build and statically review the schema. Do not claim live database verification unless a disposable database was actually used. Stop for review before implementing domain behavior or feature routes.
```

## Prompt 4 — implement one vertical feature at a time

```text
Implement the single feature/stage I specify below. Before editing, inspect the relevant files and docs, state the narrow scope and intended layer-by-layer changes, then proceed without waiting if there is no material unanswered decision. Follow `CODEX_SCAFFOLDING_PROMPTS.md` and the new project's approved business rules.

For a backend feature, implement only the needed parts of this path:
1. Domain entity/value type and repository contract, if the feature needs domain state/invariants.
2. Application use case/service depending on contracts/ports, with orchestration and feature rules.
3. Infrastructure MySQL/provider adapter implementing those contracts, using parameterized `execute` queries and explicit row mapping.
4. Presentation controller and routes that validate untrusted input, call the application layer, return explicit DTOs/status codes, and map safe errors.
5. A small feature module/composition function that constructs concrete adapters and injects them into the HTTP layer.
6. Frontend API wrapper and feature UI only if this stage includes frontend work; do not put business decisions in the browser.

Do not skip layers when they add a real boundary, but also do not create pass-through layers, generic frameworks, or empty folders without a concrete need. Keep SQL identifiers fixed or selected from a closed union; bind all values. Use transactions only for genuinely atomic multi-statement work. Respect schema constraints and do not modify unrelated features.

Use the project's existing language for all visible UI text. Cover appropriate loading/error/empty/success states and accessibility for UI work. Keep types explicit at boundaries and use small fakes for isolated tests when tests are in scope.

Feature and approved scope:
[DESCRIBE ONE FEATURE AND ITS ACCEPTANCE CRITERIA]

Out of scope for this stage:
[LIST LATER OR UNAPPROVED WORK]

Update relevant technical docs and `docs/WORK_LOG.md`. Do not run Prettier. Run the approved validation commands and state their exact results and limits. Summarize files/layers changed, key decisions, and proposed next stage, then stop for my review.
```

## Prompt 5 — focused review of a stage

```text
Review the current uncommitted changes for the stage we just completed. Do not make edits yet. Check correctness against the approved scope and business requirements, layer boundaries, dependency direction, DI seams, SQL safety/query behavior, input validation, error mapping, TypeScript strictness, UI language/accessibility if applicable, and documentation/work-log accuracy.

Report findings by severity with file/line references and concrete impact. Distinguish definite defects from questions or optional improvements. Check that no later-stage feature, unrelated refactor, ORM, unapproved dependency, unsafe secret, or business code in root `database/` was introduced. Do not request broad rewrites for stylistic preference.

If you find issues, propose the smallest corrections and wait for me to choose which to apply. If there are no material issues, say so and identify any validation not performed. Do not run Prettier or add/run tests unless I explicitly request that verification.
```

## Prompt 6 — close and document an approved stage

```text
Close out the current approved stage. Inspect the diff and current docs, then make only documentation/work-log corrections needed to accurately record the implementation. Do not add new behavior.

Ensure `docs/WORK_LOG.md` records the request, scope, important decisions, layers/files changed, exact validation commands/results, what was not verified, and open follow-up. Update architecture/setup docs only where they are now inaccurate. Keep business rules out of generic architecture documentation unless needed to explain a boundary; put project-specific rules in the appropriate domain/feature documentation.

Do not run Prettier. Do not claim tests, builds, DB queries, or browser checks passed unless they were actually run. Return a concise handoff: completed, validation, limitations, and the next stage awaiting my direction.
```

## Prompt 7 — fast but controlled continuation

Use this after the workflow is established when the stage is well specified and no architecture decision is outstanding.

```text
Continue with exactly one next stage from the approved roadmap: [STAGE NAME]. Use the existing repository patterns and `CODEX_SCAFFOLDING_PROMPTS.md`; inspect current code before editing. Implement all work necessary to complete this stage, but do not start the following stage or refactor unrelated code.

Acceptance criteria:
[LIST CONCRETE OUTCOMES]

Update the work log and relevant docs. Run only these validation commands: [COMMANDS]. Do not run Prettier. Report exact results, limitations, and changed files, then stop for my review.
```

## Repository-specific notes for adapting the reference

- This repository's backend is organized by technical layer and then feature area; use the new project's own terminology instead of `catalog`, `orders`, `auth`, or any bakery-specific names.
- The current Express app uses route factories and feature module functions for manual composition. Auth is also composed as a shared module whose dependencies are passed to other modules. This is a useful pattern when features share a small service, not a reason to build a global service locator.
- The MySQL repositories accept a narrow `Pick<Pool, 'execute'>` dependency defaulting to the shared pool. This enables deterministic fake-executor tests without a live database.
- The API uses explicit SQL row interfaces extending `RowDataPacket`; DECIMAL values are converted to numbers at mapping time. Dynamic catalog tables are limited to a union of known table names.
- The frontend uses resource-specific API modules with a small shared request helper per resource area, `credentials: 'include'` where the API requires cookie auth, and explicit route composition in `AppRouter`.
- Avoid copying incidental current details as universal requirements: package versions will age, frontend visual styling belongs to its own product, this project's feature set and Portuguese copy are project-specific, and existing implementation rough edges are not architectural standards.
- The current repository's docs contain project-specific domain/schema history. For a new project, preserve the documentation workflow but create new docs from that project's approved facts rather than copying those rules.
