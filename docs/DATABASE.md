# Database setup

## npm commands

Run these commands from the project root. Set `DATABASE_URL` in the root `.env` or in the shell using the connection string shown by Enzonic.

| Command | Operation |
| --- | --- |
| `npm run db:schema` | Creates the tables in the already selected Enzonic database. |
| `npm run db:migrate` | Runs all SQL files in `database/migrations/` in filename order against that database. |
| `npm run db:seed` | Runs all SQL files in `database/seeds/` in filename order. Requires `NODE_ENV=development`. |

Choose either the schema or the initial migration. Both use `CREATE TABLE IF NOT EXISTS`, so existing tables remain unchanged. The migration command has no history table and reruns every file on each invocation. Each command stops on the first error. Review partial changes before retrying.

## Manual setup

Enzonic provides managed MySQL 8.4 and requires TLS on every connection. The schema uses InnoDB and `utf8mb4`. Copy the full connection string from the Enzonic database console into `DATABASE_URL`.

- Run `SOURCE database/schema.sql` in the Enzonic SQL editor or a MySQL client connected to the target database.
- Alternatively, run `npm run db:migrate` against the target database.

The schema snapshot already includes migration 001. Apply each future migration once, in numerical order, and update the snapshot. Track applied files per environment. If a migration fails, inspect which statements succeeded before retrying. MySQL DDL can commit independently.

For a local development database, select it and run `SOURCE database/seeds/001_demo_users.sql`. The seed creates two fictional users without passwords and preserves existing records if those emails are already present.

The application uses the Enzonic `DATABASE_URL` and connects with TLS. The MySQL pool uses UTC conversion for date values.

The reservation feature still needs a fixed appointment duration and a transaction strategy to prevent overlapping bookings.
