FROM mysql:8.0

COPY database/full_database.sql /docker-entrypoint-initdb.d/01-full-database.sql
COPY database/initial_setup.sql /docker-entrypoint-initdb.d/02-initial-setup.sql
