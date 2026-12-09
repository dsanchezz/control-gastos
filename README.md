# Control de Gastos

Aplicación web full stack para el control de gastos personales: registro de ingresos y gastos por categoría, resumen mensual con gráficas, presupuestos por categoría con alertas y un panel de administración. El acceso se controla con dos roles, `ADMIN` y `USUARIO`.

El contexto completo del proyecto (decisiones, modelo de datos y plan por etapas) está en [`CONTEXTO.md`](CONTEXTO.md).

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular (standalone components, signals), PrimeNG 22 con tema Aura, Chart.js |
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
cp backend/.env.example backend/.env  # cambia JWT_SECRET y ADMIN_PASSWORD
cp frontend/.env.example frontend/.env  # pon tu clave de PrimeNG en PRIMENG_LICENSE

# 2. Dependencias
npm --prefix backend install
npm --prefix frontend install

# 3. Base de datos
npm run db:up                                  # Postgres en localhost:5432
(cd backend && npx prisma migrate dev)         # aplica las migraciones
(cd backend && npx prisma db seed)             # crea el ADMIN inicial y el usuario de demostración

# 4. Servidores (en dos terminales)
npm run dev:backend    # http://localhost:3000/api
npm run dev:frontend   # http://localhost:4200
```

El frontend redirige `/api` al backend con `frontend/proxy.conf.json`. La documentación interactiva de la API está en http://localhost:3000/api/docs.

El usuario administrador inicial usa `ADMIN_EMAIL` y `ADMIN_PASSWORD` de `backend/.env`. Si `DEMO_PASSWORD` está definido, el seed también crea un usuario de demostración con rol `USUARIO` (`DEMO_EMAIL`, por defecto `usuario@gastos.local`), con seis meses de movimientos y tres presupuestos del mes actual: uno en orden, uno en alerta y uno excedido. Volver a correr el seed no duplica datos. Los usuarios que se registran desde la app siempre tienen rol `USUARIO`.

### Scripts de la raíz

| Script | Qué hace |
|---|---|
| `npm run db:up` / `npm run db:down` | Levanta o detiene la Postgres local (`docker-compose.local.yml`) |
| `npm run dev:backend` | Backend en modo watch |
| `npm run dev:frontend` | Frontend con `ng serve` |
| `npm run test:backend` | Pruebas unitarias del backend |

## Licencia de PrimeNG

PrimeNG 22 requiere una clave de licencia. Este proyecto usa la licencia **Community** (gratuita para personas, estudiantes y equipos pequeños; se renueva cada año): https://primeui.dev/licenses/community

- La clave va en `frontend/.env` como `PRIMENG_LICENSE=<datos>.<firma>` (las dos partes, separadas por un punto). Ese archivo está en `.gitignore`.
- `npm start`, `npm run build` y `npm test` ejecutan antes `scripts/env.mjs`, que la incrusta en `src/app/core/env.generated.ts` (también fuera de git). Si existe la variable de entorno `PRIMENG_LICENSE`, tiene prioridad (útil en Docker o CI).
- Sin clave, o si está incompleta, la app funciona pero PrimeNG muestra el aviso "Invalid PrimeUI License" y explica el motivo en la consola del navegador.
- La clave termina en el JavaScript que descarga el navegador: no es un secreto.

## App instalable (PWA)

El frontend es una PWA: se puede instalar en el escritorio o en el teléfono y abre aunque no haya conexión.

- El service worker de Angular (`@angular/service-worker`) solo se activa en el build de producción; con `ng serve` no corre. Para probarlo hay que servir `dist/frontend/browser` en `localhost` o con HTTPS: en cualquier otra dirección el navegador no lo registra y la app no se puede instalar.
- `ngsw-config.json` guarda en caché la app (JS, CSS, íconos y fuentes). Las respuestas de `/api` **no** se guardan, para que los datos financieros no queden en un equipo compartido después de cerrar sesión. Sin conexión, la app abre y avisa que no puede cargar ni guardar datos.
- Cuando se publica una versión nueva, aparece un aviso con el botón "Recargar". La app revisa si hay versión nueva al abrirse y cada 30 minutos.
- En Chrome, Edge y Android aparece el botón "Instalar app" en la barra lateral. En iOS se instala desde Compartir → Agregar a inicio.
- Íconos en `frontend/public/icons/` (normales, *maskable* para Android y `apple-touch-icon`) y logos en `frontend/public/brand/`, generados a partir de la mascota (`frontend/branding/cerdito-original.jpeg`) con `frontend/branding/generar-iconos.mjs`. El manifest está en `frontend/public/manifest.webmanifest`.
- La identidad es rosa: primario `pink` de Aura en `core/theme.ts` y `theme_color` `#db2777` en el manifest y en `index.html`.
- En producción, Nginx debe servir sin caché `index.html`, `ngsw-worker.js`, `ngsw.json` y `manifest.webmanifest`. Si no, las versiones nuevas no llegan. El resto de los archivos llevan hash en el nombre y pueden tener caché larga.

## Despliegue en integradora (AWS + Jenkins)

Balance se publica en la EC2 de integradora junto con otros proyectos, en dos entornos:

| Entorno | Rama | URL | Credencial de Jenkins |
|---|---|---|---|
| prod | `prod` | https://dsanchezz.duckdns.org/integradora/balance/ | `balance-prod-env` |
| test | `test` | https://dsanchezz.duckdns.org/integradora/test/balance/ | `balance-test-env` |

**Arquitectura**

```
navegador ──HTTPS──▶ Nginx central (~/environment, certificado Let's Encrypt)
                       ├─ /integradora/balance/      ─▶ balance-prod-cliente   (Angular + Nginx)
                       ├─ /integradora/balance/api/  ─▶ balance-prod-servicios (NestJS)
                       └─ /integradora/test/balance/… ─▶ balance-test-…
                 redes integradora-web (frontends) e integradora-api (backends)
balance-*-servicios ──▶ integradora-postgres (schema balance_prod / balance_test)
                                   red integradora-db (interna, sin salida a internet)
```

- Ningún contenedor de proyecto publica puertos: solo el Nginx central (80/443).
- Frontend y backend no comparten red: el navegador llama a la API por la URL pública.
- Una sola Postgres para todos los proyectos; cada proyecto y entorno tiene su usuario y su schema, y no ve los de los demás.
- La app se compila para su subruta (`ENV_BASE_HREF`) y guarda la sesión por subruta, así que test y prod no se mezclan aunque compartan dominio.

**Pipeline** (`Jenkinsfile`, jobs `integradora/balance-test` y `integradora/balance-prod`, disparados por push):

1. **Preparar**: toma el entorno de la rama (`test` o `prod`) y elige su credencial.
2. **Detener servicios** y **Eliminar imagenes** (`balance-*:<entorno>`; los datos viven en Postgres).
3. **Preparar base de datos**: crea o actualiza el usuario y el schema (`infra/integradora/postgres/preparar-esquema.sh`).
4. **Construir proyecto**: una imagen a la vez, sin caché.
5. **Levantar servicios**.
6. **Verificar**: espera a que la app y `api/docs` respondan por la URL pública; si no, muestra los logs del backend.

Las variables de cada entorno están en `.env.example`. La infraestructura compartida (Postgres, rutas del Nginx central y cómo sumar otro proyecto) está en [`infra/integradora/README.md`](infra/integradora/README.md).

## Variables de entorno del backend

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión a PostgreSQL |
| `JWT_SECRET` | Secreto para firmar los tokens. Cámbialo siempre. |
| `JWT_EXPIRES_IN` | Vigencia del token (por ejemplo `1d`) |
| `FRONTEND_ORIGIN` | Origen permitido por CORS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credenciales del ADMIN que crea el seed |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Usuario de demostración que crea el seed (opcional; sin `DEMO_PASSWORD` no se crea) |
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
| Categorías y presupuestos en el frontend, con alertas en el dashboard | ✅ |
| App instalable (PWA) | ✅ |
| Administración en el frontend: usuarios (rol y acceso) y resumen global con movimientos de todos | ✅ |
| Docker Compose completo y despliegue en EC2 (con HTTPS, requerido por la PWA) | Pendiente |
