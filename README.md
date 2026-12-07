# Control de Gastos

Aplicación web full stack para el control de gastos personales: registro de ingresos y gastos por categoría, resumen mensual con gráficas, presupuestos por categoría con alertas y un panel de administración. El acceso se controla con dos roles, `ADMIN` y `USUARIO`.

El contexto completo del proyecto (decisiones, modelo de datos y plan por etapas) está en [`CONTEXTO.md`](CONTEXTO.md).

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular (standalone components, signals), Angular Material, Chart.js (ng2-charts) |
| Backend | NestJS, Prisma, PostgreSQL |
| Autenticación | JWT con el rol como claim, contraseñas con bcrypt |
| Documentación API | Swagger (`@nestjs/swagger`) |
| Pruebas | Vitest (backend) |
| Contenedores | Docker Compose |
| Despliegue | EC2 de AWS (en configuración) |

## Estructura

```
.
├── backend/            API NestJS + Prisma (schema, migraciones y seed en backend/prisma)
├── frontend/           SPA Angular
├── docker-compose.yml  PostgreSQL para desarrollo
├── package.json        Scripts de atajo para todo el repo
└── CONTEXTO.md         Contexto y decisiones del proyecto
```

## Puesta en marcha (desarrollo)

Requisitos: Node.js LTS y Docker.

```bash
# 1. Variables de entorno
cp .env.example .env                  # credenciales de Postgres para Docker Compose
cp backend/.env.example backend/.env  # cambia JWT_SECRET y ADMIN_PASSWORD

# 2. Dependencias
npm --prefix backend install
npm --prefix frontend install

# 3. Base de datos
npm run db:up                                  # Postgres en localhost:5432
(cd backend && npx prisma migrate dev)         # aplica las migraciones
(cd backend && npx prisma db seed)             # crea el usuario ADMIN inicial

# 4. Servidores (en dos terminales)
npm run dev:backend    # http://localhost:3000/api
npm run dev:frontend   # http://localhost:4200
```

El frontend redirige `/api` al backend con `frontend/proxy.conf.json`. La documentación interactiva de la API está en http://localhost:3000/api/docs.

El usuario administrador inicial usa `ADMIN_EMAIL` y `ADMIN_PASSWORD` de `backend/.env`. Los usuarios que se registran desde la app siempre tienen rol `USUARIO`.

### Scripts de la raíz

| Script | Qué hace |
|---|---|
| `npm run db:up` / `npm run db:down` | Levanta o detiene Postgres con Docker Compose |
| `npm run dev:backend` | Backend en modo watch |
| `npm run dev:frontend` | Frontend con `ng serve` |
| `npm run test:backend` | Pruebas unitarias del backend |

## Variables de entorno del backend

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión a PostgreSQL |
| `JWT_SECRET` | Secreto para firmar los tokens. Cámbialo siempre. |
| `JWT_EXPIRES_IN` | Vigencia del token (por ejemplo `1d`) |
| `FRONTEND_ORIGIN` | Origen permitido por CORS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credenciales del ADMIN que crea el seed |
| `PORT` | Puerto del backend (3000 por defecto) |

## API

Todas las rutas llevan el prefijo `/api` y requieren `Authorization: Bearer <token>`, salvo las de `/auth`.

| Recurso | Endpoints |
|---|---|
| Autenticación | `POST /auth/register`, `POST /auth/login` |
| Usuario actual | `GET /users/me` |
| Cuentas | `GET /accounts`, `POST /accounts` |
| Categorías | `GET`, `POST /categories` (`global: true` solo ADMIN), `PUT`, `DELETE /categories/:id` |
| Movimientos | `GET /transactions?desde=&hasta=&categoria=&tipo=&page=&limit=`, `POST /transactions`, `PUT`, `DELETE /transactions/:id` |
| Resumen | `GET /summary?mes=&anio=`, `GET /summary/by-category?mes=&anio=&tipo=`, `GET /summary/trend?meses=&mes=&anio=` |
| Presupuestos | `GET /budgets?mes=&anio=`, `POST /budgets` (crea o actualiza el del mes), `PUT`, `DELETE /budgets/:id` |
| Administración (ADMIN) | `GET /admin/users`, `PUT /admin/users/:id/role`, `PATCH /admin/users/:id/status`, `GET /admin/transactions`, `GET /admin/summary` |

Reglas de seguridad principales:
- Para el rol `USUARIO`, los datos siempre se filtran por el `userId` del token, nunca por un id recibido en la petición.
- El rol y el estado del usuario se revisan en la base de datos en cada petición, así que desactivar a alguien o cambiarle el rol tiene efecto inmediato.
- Un ADMIN no puede quitarse su propio rol ni desactivarse.
- Las categorías globales las ven todos los usuarios, pero solo un ADMIN puede crearlas, editarlas o borrarlas. Una categoría con movimientos o presupuestos no se puede borrar.

La tendencia (`/summary/trend`) devuelve ingresos, gastos y balance de los últimos `meses` meses (6 por defecto, máximo 24) que terminan en `mes`/`anio` (por defecto, el mes actual), incluidos los meses sin movimientos.

Los presupuestos marcan su estado según lo gastado en el mes: `ok` por debajo del 80 % del límite, `alerta` desde el 80 % hasta el 100 %, y `excedido` por encima del límite.

## Pruebas

```bash
npm run test:backend
```

## Flujo de ramas

```
feat-… ──PR──▶ dev ──▶ test ──▶ prod
```

- Cada funcionalidad se desarrolla en una rama `feat-…` y entra a `dev` por pull request.
- `test` es la rama donde se prueba la funcionalidad integrada.
- `prod` es la rama de despliegue continuo hacia EC2 (pendiente de configurar).
- `main` no se usa.

## Estado

| Etapa | Estado |
|---|---|
| Backend base: auth con roles, movimientos, categorías, cuentas | ✅ |
| Resumen mensual y por categoría | ✅ |
| Frontend: login, registro, dashboard y movimientos | ✅ |
| Administración (backend) | ✅ |
| Presupuestos (backend) | ✅ |
| Categorías, presupuestos y administración en el frontend | En curso |
| Docker Compose completo y despliegue en EC2 | Pendiente |
