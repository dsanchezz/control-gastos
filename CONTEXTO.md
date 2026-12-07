# Contexto del proyecto: Control de Gastos

## 1. Descripción

Aplicación web full stack para el control de gastos personales. Permite registrar ingresos y gastos, clasificarlos por categoría, definir presupuestos mensuales y consultar resúmenes y gráficas. La gestión de acceso se hace con **dos roles**: `ADMIN` y `USUARIO`.

## 2. Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | Angular (standalone components, signals) + TypeScript |
| UI | PrimeNG 22 con tema Aura (primario índigo), modo claro y oscuro |
| Gráficas | Chart.js mediante `p-chart` de PrimeNG |
| Formularios | Reactive Forms |
| Peticiones | `HttpClient` + interceptores |
| Backend | **NestJS** (Node.js + TypeScript) |
| ORM y migraciones | **Prisma** (`prisma migrate`) |
| Base de datos | PostgreSQL |
| Autenticación | `@nestjs/jwt` + Passport (JWT con el rol como claim) |
| Validación | `class-validator` + `class-transformer` |
| Documentación API | `@nestjs/swagger` |
| Pruebas | Vitest (backend) |
| Contenedores | Docker Compose (Postgres + backend + frontend) |
| Despliegue | **EC2 de AWS** con Docker Compose + Nginx |

> Decisiones previas descartadas: Spring Boot + Flyway (se prefirió no usar Java) y Next.js como frontend (se prefirió Angular).

## 3. Roles y permisos

| Función | USUARIO | ADMIN |
|---|:---:|:---:|
| Gestionar sus propios movimientos | ✅ | ✅ |
| Ver su dashboard y reportes | ✅ | ✅ |
| Crear sus categorías | ✅ | ✅ |
| Ver movimientos de todos los usuarios | ❌ | ✅ |
| Gestionar usuarios (alta, baja, cambio de rol) | ❌ | ✅ |
| Gestionar categorías globales | ❌ | ✅ |
| Reportes generales de la app | ❌ | ✅ |

**Regla de seguridad clave:** para el rol USUARIO, filtrar siempre por el `userId` extraído del token, nunca por un id recibido en la petición.

## 4. Funcionalidades

### MVP
- Registro e inicio de sesión (JWT).
- CRUD de movimientos: monto, tipo (ingreso/gasto), categoría, fecha, nota.
- Categorías propias.
- Resumen mensual: ingresos, gastos y balance.
- Filtros por rango de fechas, categoría y tipo.
- Panel de administración de usuarios (ADMIN).

### Siguiente nivel
- Presupuesto mensual por categoría con alertas.
- Gráficas: gasto por categoría (dona) y tendencia mensual.
- Gastos recurrentes (`@nestjs/schedule`).
- Múltiples cuentas (efectivo, débito, tarjeta).
- Exportar a Excel/PDF e importar desde CSV.

## 5. Modelo de datos

| Tabla | Campos principales |
|---|---|
| `users` | id, nombre, email, passwordHash, rol, activo, createdAt |
| `accounts` | id, userId, nombre, tipo, saldoInicial |
| `categories` | id, userId (nulo si es global), nombre, tipo (ingreso/gasto), color |
| `transactions` | id, userId, accountId, categoryId, monto, tipo, fecha, nota |
| `budgets` | id, userId, categoryId, mes, año, limite |
| `recurring` | id, userId, plantilla de transacción, frecuencia, proximaFecha |

Notas:
- Montos como `Decimal` en Prisma (`@db.Decimal(12,2)`). Nunca `Float`.
- El esquema se define en `schema.prisma` y las migraciones se generan con `prisma migrate dev`.
- Usuario ADMIN inicial creado con un script de seed (`prisma db seed`). La contraseña va con hash (bcrypt).

## 6. API (endpoints principales)

```
# Autenticación
POST   /api/auth/register
POST   /api/auth/login

# Usuario
GET    /api/transactions?desde=&hasta=&categoria=&tipo=&page=
POST   /api/transactions
PUT    /api/transactions/:id
DELETE /api/transactions/:id
GET    /api/categories            POST/PUT/DELETE
GET    /api/summary?mes=&anio=
GET    /api/summary/by-category?mes=
GET    /api/budgets               POST/PUT

# Administrador
GET    /api/admin/users
PUT    /api/admin/users/:id/role
PATCH  /api/admin/users/:id/status
GET    /api/admin/transactions
GET    /api/admin/summary
```

## 7. Seguridad (NestJS)

- `JwtAuthGuard` global para proteger todas las rutas, salvo las marcadas como públicas (`/api/auth/*`).
- `RolesGuard` + decorador `@Roles('ADMIN')` para las rutas de administración:

```ts
@Roles('ADMIN')
@UseGuards(JwtAuthGuard, RolesGuard)
@Get('admin/users')
findAllUsers() { ... }
```

- El `userId` y el rol se obtienen del token (decorador `@CurrentUser()`).
- Validaciones con DTOs y `ValidationPipe` global: monto > 0, fechas válidas, mensajes de error claros.
- Hash de contraseñas con bcrypt. Configurar CORS para el origen del frontend.

## 8. Estructura del frontend (Angular)

```
src/app/
├── core/          (auth.service, interceptor JWT, guards)
├── features/
│   ├── auth/          (login, registro)
│   ├── dashboard/
│   ├── transactions/
│   ├── categories/
│   ├── budgets/
│   └── admin/         (usuarios, reportes globales)
└── shared/        (componentes y pipes reutilizables)
```

- **Guards**: `authGuard` (sesión) y `adminGuard` (rol ADMIN).
- **Interceptor**: agrega el token a cada petición y maneja errores 401.
- Ocultar opciones en el menú según rol es solo comodidad; la seguridad real vive en el backend.

## 9. Estructura del backend (NestJS)

```
src/
├── auth/            (login, registro, estrategia JWT, guards, decoradores)
├── users/
├── transactions/
├── categories/
├── budgets/
├── summary/
├── admin/
├── prisma/          (PrismaService)
└── main.ts
prisma/
├── schema.prisma
├── migrations/
└── seed.ts
```

Cada módulo contiene su `controller`, `service`, `module` y `dto/`.

## 10. Estructura del repositorio

```
gastos-app/
├── backend/            (NestJS)
├── frontend/           (Angular)
├── docker-compose.yml
└── CONTEXTO.md
```

## 11. Comandos de inicio

```bash
# Requisito: Node.js LTS
node -v && npm -v

# Frontend
npm install -g @angular/cli
ng new gastos-frontend            # CSS/SCSS · SSR: no
cd gastos-frontend && ng serve    # http://localhost:4200

# Backend
npm install -g @nestjs/cli
nest new gastos-backend
cd gastos-backend
npm install @prisma/client @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt class-validator class-transformer @nestjs/swagger @nestjs/config
npm install -D prisma @types/passport-jwt @types/bcrypt
npx prisma init
npx prisma migrate dev --name init
npm run start:dev                 # http://localhost:3000
```

## 12. Plan por etapas

1. **Backend base**: `schema.prisma`, migración inicial, seed del ADMIN, auth con JWT y roles, CRUD de transacciones y categorías.
2. **Resumen**: consultas agregadas (`groupBy` / `aggregate` de Prisma) para el dashboard.
3. **Frontend**: login, guards, interceptor, dashboard y tabla de movimientos.
4. **Administración**: gestión de usuarios y reportes globales (ADMIN).
5. **Presupuestos y recurrentes**: alertas y tareas programadas.
6. **Pulido**: Swagger, pruebas de servicios, README, Docker Compose.
7. **Despliegue**: EC2 de AWS (configuración por definir).

## 13. Decisiones tomadas

- Frontend en **Angular** (standalone components + signals).
- Backend en **NestJS** con **PostgreSQL** y **Prisma** (reemplaza a Spring Boot + Flyway).
- Control de acceso con **dos roles** (ADMIN / USUARIO).
- Despliegue en **EC2 de AWS** (no Vercel/Render/Railway).
- Proyecto orientado a portafolio: sistema administrativo con roles, reportes y lógica de negocio.
- Roles definitivos: **ADMIN / USUARIO**.
- Librería de UI: **PrimeNG 22 con tema Aura** (reemplazó a Angular Material para un look más actual); gráficas con **Chart.js** vía `p-chart`. PrimeNG 22 requiere clave de licencia: se usa la **Community** (gratuita, renovación anual), configurada en `frontend/.env` (`PRIMENG_LICENSE`), fuera de git.
- Primera versión **sin gastos recurrentes** (quedan como extra; el modelo `Recurring` ya existe). Cuentas múltiples se mantienen mínimas (listar y crear), sin CRUD completo.
- Despliegue: una sola instancia EC2 con **Docker Compose** (Postgres + backend + frontend servido por **Nginx**, que también hace proxy de `/api`). Base de datos en la misma instancia, no RDS. HTTPS con Let's Encrypt cuando haya dominio.
- Flujo de ramas: `feat-…` → **`dev`** (integración) → **`test`** (pruebas) → **`prod`** (despliegue continuo). **`main` no se usa.**

## 14. Pendientes por definir

- Configurar el despliegue continuo desde la rama `prod` hacia EC2.
- Dominio y HTTPS.
