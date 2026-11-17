# Database setup

The initial MySQL 8 schema is `database/schema.sql`. It creates the `plataforma_nutricao` database and the tables defined in the project `DATABASE.md` model. It is a one-time setup script; no migration runner or migration tracking is provided.

Configure `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, and `DATABASE_PASSWORD` from `.env.example`. The API creates a bounded `mysql2/promise` pool but does not connect or require database availability merely to start its HTTP server.

Appointment instants use UTC by convention. The fixed appointment duration and the transaction strategy that prevents overlapping bookings remain application decisions to establish before implementing reservations.
