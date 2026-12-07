# Backend: Control de Gastos

API REST en NestJS con Prisma y PostgreSQL. La puesta en marcha, las variables de entorno y la lista de endpoints están en el [README de la raíz](../README.md).

## Comandos

```bash
npm install
npm run start:dev          # http://localhost:3000/api (Swagger en /api/docs)
npm test                   # pruebas unitarias (Vitest)
npm run build              # compila a dist/
npm run start:prod         # ejecuta dist/main

npx prisma migrate dev     # crea o aplica migraciones en desarrollo
npx prisma migrate deploy  # aplica migraciones en producción
npx prisma db seed         # crea el ADMIN inicial (ADMIN_EMAIL / ADMIN_PASSWORD) y el usuario demo (DEMO_EMAIL / DEMO_PASSWORD)
npx prisma studio          # explorador de la base de datos
```

## Estructura

```
src/
├── auth/          registro, login, estrategia JWT, guards globales y decoradores (@Public, @Roles, @CurrentUser)
├── users/         GET /users/me
├── accounts/      cuentas del usuario
├── categories/    categorías propias y globales
├── transactions/  movimientos con filtros y paginación
├── summary/       resumen mensual y por categoría (helper monthRange compartido)
├── budgets/       presupuestos por categoría con estado ok / alerta / excedido
├── admin/         usuarios, movimientos y resumen globales (solo ADMIN)
├── prisma/        PrismaService
└── main.ts        prefijo /api, CORS, ValidationPipe global y Swagger
prisma/
├── schema.prisma
├── migrations/
└── seed.ts
```

Cada módulo tiene su `controller`, `service`, `module`, `dto/` y sus pruebas `*.spec.ts` junto al código.

## Convenciones

- El proyecto es ESM: los imports relativos terminan en `.js`.
- Montos como `Decimal` (`@db.Decimal(12,2)`) y aritmética con `Prisma.Decimal`, nunca `Float`.
- `JwtAuthGuard` y `RolesGuard` son globales. Las rutas públicas llevan `@Public()`, y las de administración `@Roles('ADMIN')`.
- Para el rol `USUARIO`, el `userId` sale siempre del token (`@CurrentUser()`).
