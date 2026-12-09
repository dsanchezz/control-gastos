# Etapa 1: compilación (dependencias, cliente de Prisma y build de Nest)
FROM node:24-bookworm-slim AS build

# Prisma necesita OpenSSL para detectar el motor correcto
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Cargar e instalar dependencias primero (aprovecha la caché si no cambian)
COPY package.json package-lock.json ./
RUN npm ci

# Generar el cliente de Prisma a partir del esquema
COPY prisma ./prisma
RUN npx prisma generate

# Cargar el código fuente y compilar
COPY . .
RUN npm run build

# Etapa 2: runtime
FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production

# node_modules completo: el CLI de Prisma (migraciones) y tsx (seed) son dependencias de desarrollo
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY package.json docker-entrypoint.sh ./

# Puerto configurado en main.ts (PORT)
EXPOSE 3000

# Aplica migraciones, corre el seed (idempotente) y arranca la API
ENTRYPOINT ["sh", "docker-entrypoint.sh"]
