import { PrismaClient, Role, TxType } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const GLOBALES: { nombre: string; tipo: TxType; color: string }[] = [
  { nombre: 'Salario', tipo: 'INGRESO', color: '#2e7d32' },
  { nombre: 'Otros ingresos', tipo: 'INGRESO', color: '#66bb6a' },
  { nombre: 'Alimentos', tipo: 'GASTO', color: '#ef6c00' },
  { nombre: 'Transporte', tipo: 'GASTO', color: '#1565c0' },
  { nombre: 'Vivienda', tipo: 'GASTO', color: '#6a1b9a' },
  { nombre: 'Salud', tipo: 'GASTO', color: '#c62828' },
  { nombre: 'Entretenimiento', tipo: 'GASTO', color: '#ad1457' },
  { nombre: 'Otros gastos', tipo: 'GASTO', color: '#546e7a' },
];

async function main() {
  const email = process.env.ADMIN_EMAIL ?? 'admin@gastos.local';
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error('ADMIN_PASSWORD no está definido');

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      nombre: 'Administrador',
      email,
      passwordHash: await bcrypt.hash(password, 10),
      rol: Role.ADMIN,
    },
  });

  // userId nulo no funciona en upsert con unique compuesto: se busca primero.
  for (const c of GLOBALES) {
    const existe = await prisma.category.findFirst({
      where: { userId: null, nombre: c.nombre, tipo: c.tipo },
    });
    if (!existe) await prisma.category.create({ data: c });
  }
  console.log('Seed completado:', email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
