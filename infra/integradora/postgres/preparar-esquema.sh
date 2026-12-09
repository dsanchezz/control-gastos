#!/bin/sh
# Crea (o actualiza) el usuario y el schema de un proyecto en la Postgres de integradora.
# Idempotente: se puede correr en cada despliegue.
#
#   ENV_DB_USER=balance_test ENV_DB_PASS=... ENV_DB_SCHEMA=balance_test sh preparar-esquema.sh
#
# Se conecta por el socket local del contenedor como superusuario (no necesita su contraseña)
# y no imprime la contraseña del proyecto.
set -eu
: "${ENV_DB_USER:?Falta ENV_DB_USER}" "${ENV_DB_PASS:?Falta ENV_DB_PASS}" "${ENV_DB_SCHEMA:?Falta ENV_DB_SCHEMA}"
CONTENEDOR="${PG_CONTENEDOR:-integradora-postgres}"
BASE="${ENV_DB_NAME:-integradora}"

docker exec -i "$CONTENEDOR" psql -U postgres -d "$BASE" -v ON_ERROR_STOP=1 -q \
  -v rol="$ENV_DB_USER" -v clave="$ENV_DB_PASS" -v esquema="$ENV_DB_SCHEMA" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN', :'rol') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'rol') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', :'rol', :'clave') \gexec
SELECT format('CREATE SCHEMA IF NOT EXISTS %I AUTHORIZATION %I', :'esquema', :'rol') \gexec
SELECT format('ALTER SCHEMA %I OWNER TO %I', :'esquema', :'rol') \gexec
-- Cada proyecto solo ve su schema: nadie más puede usarlo ni crear objetos en public
SELECT format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', :'esquema') \gexec
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SQL
echo "Schema ${ENV_DB_SCHEMA} listo para el usuario ${ENV_DB_USER} en ${BASE}"
