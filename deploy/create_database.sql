-- One-time setup of the production database in the umimaclean-postgres container (docs/SETUP.md §5).
-- The app's role owns its database but is not a superuser; the extensions are created here instead.
--   podman exec -i umimaclean-postgres psql -v ON_ERROR_STOP=1 -U postgres -d postgres < deploy/create_database.sql
SELECT 'CREATE ROLE umimaclean LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'umimaclean')\gexec
SELECT 'CREATE DATABASE umimaclean TEMPLATE template0 OWNER umimaclean' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'umimaclean')\gexec

\connect umimaclean
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
