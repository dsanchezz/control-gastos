#!/bin/sh
# Arranque del contenedor del backend.
set -e

echo "[balance] Aplicando migraciones..."
npx prisma migrate deploy

# El seed es idempotente: crea el ADMIN y las categorías globales solo si faltan
# (y el usuario demo, si DEMO_PASSWORD está definido).
echo "[balance] Ejecutando seed..."
npx prisma db seed

echo "[balance] Iniciando API en el puerto ${PORT:-3000}..."
exec node dist/main
