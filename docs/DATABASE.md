# Database setup

Use MySQL 8 with InnoDB and `utf8mb4`. From a MySQL client opened at the project root, choose one setup path for an empty database.

- Run `SOURCE database/schema.sql` to create and populate the structure of `plataforma_nutricao`.
- To use migrations, create the database, select it with `USE plataforma_nutricao;` and run `SOURCE database/migrations/001_initial.sql`.

The schema snapshot already includes migration 001. Apply each future migration once, in numerical order, and update the snapshot. Track applied files per environment. If a migration fails, inspect which statements succeeded before retrying. MySQL DDL can commit independently.

For a local development database, select it and run `SOURCE database/seeds/001_demo_users.sql`. The seed creates two fictional users without passwords and preserves existing records if those emails are already present.

Export the `DATABASE_*` variables shown in `.env.example` before starting the API. Create one MySQL pool at the composition boundary when the first repository is wired. Configure MySQL sessions to use UTC for server generated timestamps. The driver's `timezone: 'Z'` controls date conversion in Node.

The reservation feature still needs a fixed appointment duration and a transaction strategy to prevent overlapping bookings.
