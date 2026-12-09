# Etapa 1: compilación de Angular
FROM node:24-bookworm-slim AS build

WORKDIR /app

# Cargar e instalar dependencias primero (aprovecha la caché si no cambian)
COPY package.json package-lock.json ./
RUN npm ci

# Clave de PrimeNG: se incrusta al compilar (scripts/env.mjs la lee del entorno).
# No es un secreto: termina en el JS que descarga el navegador.
ARG PRIMENG_LICENSE=""
ENV PRIMENG_LICENSE=${PRIMENG_LICENSE}

# Cargar código fuente y compilar para producción (incluye el service worker de la PWA)
# Subruta donde se publica la app (p. ej. /integradora/balance/). En local, la raíz.
ARG BASE_HREF=/

COPY . .
RUN npm run build -- --base-href ${BASE_HREF}

# Etapa 2: servidor web
FROM nginx:alpine

# Configuración: rutas de Angular y caché correcta para la PWA
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Sacar los archivos estáticos de la etapa de compilación
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80
