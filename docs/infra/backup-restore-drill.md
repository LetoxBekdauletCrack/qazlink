# Backup & Restore Drill (`db/schema.sql`)

## Automated Backup Configuration
- Managed PostgreSQL (`infra/terraform/main.tf`): `backup_retention_period = 7` days in `prod`.
- Schema migrations are idempotent (`create table if not exists` in `db/schema.sql`).

## Restore Verification Procedure
```bash
# 1. Dump active database
pg_dump "$DATABASE_URL" --format=custom --file=qazlink_backup.dump

# 2. Restore into a fresh verification database
createdb qazlink_restore_test
pg_restore --dbname="postgres://.../qazlink_restore_test" qazlink_backup.dump

# 3. Verify row counts across pages, links, clicks, leads, payments
psql "postgres://.../qazlink_restore_test" -c "SELECT count(*) FROM pages; SELECT count(*) FROM payments;"
```

> **Live Cloud Execution:** Record timestamped `pg_dump` / `pg_restore` output here after applying `infra/terraform/` on your chosen cloud account.
