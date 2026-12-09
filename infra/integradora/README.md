# Infraestructura compartida de integradora

En la EC2 conviven varios proyectos, cada uno con test y prod. Comparten:

| Pieza | En el servidor | En este repo |
|---|---|---|
| Redes Docker `integradora-web` (proxy ↔ frontends), `integradora-api` (proxy ↔ backends) e `integradora-db` (backends ↔ Postgres, interna) | creadas una vez | — |
| Postgres 16 `integradora-postgres`, base `integradora`, volumen `integradora-pgdata` | `~/integradora/postgres` | `postgres/` |
| Rutas del Nginx central (HTTPS de `dsanchezz.duckdns.org`) | `~/environment/nginx/integradora/` | `nginx/` |
| Carpeta de Jenkins `integradora` con un job por proyecto y entorno | `http://54.158.204.108:8080/job/integradora/` | — |

## Puesta en marcha (una sola vez)

```bash
docker network create integradora-web
docker network create integradora-api
docker network create --internal integradora-db

# Postgres compartida
mkdir -p ~/integradora/postgres && cd ~/integradora/postgres
# copiar docker-compose.yml y crear .env con PG_SUPERUSER_PASS=$(openssl rand -hex 24); chmod 600 .env
docker compose -p integradora-postgres up -d
```

El Nginx central (`~/environment/docker-compose.yml`) se une a `integradora-web` e `integradora-api`, monta `./nginx/integradora` en `/etc/nginx/integradora` y su `server` 443 incluye `include /etc/nginx/integradora/*.conf;`.

## Sumar un proyecto nuevo

Ejemplo: `proyecto2`, publicado en `/integradora/proyecto2/` (prod) y `/integradora/test/proyecto2/` (test).

1. **Contenedores**: en su `docker-compose.yml`, sin `ports`; nombres `proyecto2-<entorno>-cliente` y `proyecto2-<entorno>-servicios`; frontend solo en `integradora-web`, backend en `integradora-api` e `integradora-db` (así no comparten red); todas `external: true`.
2. **Base de datos**: `DATABASE_URL` hacia `integradora-postgres:5432/integradora` con su propio usuario y schema (`proyecto2_test`, `proyecto2_prod`). Su pipeline corre `preparar-esquema.sh` (cópialo) antes de levantar.
3. **Frontend**: compilado para su subruta y con las llamadas a la API relativas a ella (`api/...`), sin proxy interno al backend.
4. **Nginx**: copia `nginx/balance.conf` como `proyecto2.conf`, cambia nombres y rutas, súbelo a `~/environment/nginx/integradora/` y recarga: `docker exec nginx nginx -t && docker exec nginx nginx -s reload`.
5. **Jenkins**: en la carpeta `integradora`, jobs `proyecto2-test` (rama `test`) y `proyecto2-prod` (rama `prod`) tipo *Pipeline from SCM* con la credencial `GIT_TOKEN` y el disparador de push de GitHub; credenciales *Secret file* `proyecto2-test-env` y `proyecto2-prod-env`; webhook del repo hacia `http://54.158.204.108:8080/github-webhook/`.

## Respaldo de la base

```bash
docker exec integradora-postgres pg_dump -U postgres -d integradora -n balance_prod > balance_prod.sql
```
