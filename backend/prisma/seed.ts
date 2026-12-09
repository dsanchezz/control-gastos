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

  await seedDemo();
}

/** Días del mes en que caen los movimientos de ejemplo y su monto base. */
const MOVIMIENTOS: { categoria: string; tipo: TxType; dia: number; monto: number; nota: string }[] = [
  { categoria: 'Salario', tipo: 'INGRESO', dia: 1, monto: 18000, nota: 'Nómina' },
  { categoria: 'Vivienda', tipo: 'GASTO', dia: 2, monto: 6500, nota: 'Renta' },
  { categoria: 'Alimentos', tipo: 'GASTO', dia: 3, monto: 1450, nota: 'Súper' },
  { categoria: 'Transporte', tipo: 'GASTO', dia: 4, monto: 620, nota: 'Gasolina' },
  { categoria: 'Alimentos', tipo: 'GASTO', dia: 12, monto: 980, nota: 'Restaurante' },
  { categoria: 'Entretenimiento', tipo: 'GASTO', dia: 15, monto: 450, nota: 'Cine y streaming' },
  { categoria: 'Salud', tipo: 'GASTO', dia: 20, monto: 700, nota: 'Farmacia' },
  { categoria: 'Otros ingresos', tipo: 'INGRESO', dia: 25, monto: 1500, nota: 'Venta' },
];

/**
 * Presupuestos del mes actual: uno en orden, uno en alerta y uno excedido.
 * El límite se calcula sobre lo gastado para que el estado no dependa del día.
 */
const PRESUPUESTOS: { categoria: string; factor: number }[] = [
  { categoria: 'Entretenimiento', factor: 3 }, // ~33 %: ok
  { categoria: 'Transporte', factor: 1.1 }, // ~90 %: alerta
  { categoria: 'Alimentos', factor: 0.85 }, // ~118 %: excedido
];

/**
 * Usuario de demostración con rol USUARIO y seis meses de movimientos.
 * Solo se crea si DEMO_PASSWORD está definido, y los datos solo se
 * generan la primera vez, así que volver a correr el seed no duplica nada.
 */
async function seedDemo() {
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    console.log('DEMO_PASSWORD no está definido: se omite el usuario de demostración');
    return;
  }
  const email = (process.env.DEMO_EMAIL ?? 'usuario@gastos.local').toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) {
    console.log('Usuario de demostración ya existe:', email);
    return;
  }

  const user = await prisma.user.create({
    data: {
      nombre: 'Usuario Demo',
      email,
      passwordHash: await bcrypt.hash(password, 10),
      rol: Role.USUARIO,
      accounts: { create: { nombre: 'Efectivo', tipo: 'EFECTIVO' } },
    },
    include: { accounts: true },
  });
  const accountId = user.accounts[0].id;

  const globales = await prisma.category.findMany({ where: { userId: null } });
  const cat = (nombre: string) => {
    const c = globales.find((g) => g.nombre === nombre);
    if (!c) throw new Error(`Falta la categoría global ${nombre}`);
    return c.id;
  };

  const hoy = new Date();
  const anioActual = hoy.getUTCFullYear();
  const mesActual = hoy.getUTCMonth(); // 0-11
  const data: { userId: string; accountId: string; categoryId: string; tipo: TxType; monto: number; fecha: Date; nota: string }[] = [];
  for (let atras = 5; atras >= 0; atras--) {
    const base = new Date(Date.UTC(anioActual, mesActual - atras, 1));
    const [a, m] = [base.getUTCFullYear(), base.getUTCMonth()];
    // Variación fija por mes para que la tendencia no sea plana.
    const factor = 1 + ((m * 7) % 5 - 2) / 10;
    for (const mov of MOVIMIENTOS) {
      // En el mes actual ninguno pasa de hoy, para no crear movimientos futuros.
      const dia = atras === 0 ? Math.min(mov.dia, hoy.getUTCDate()) : mov.dia;
      const fijo = mov.tipo === 'INGRESO' || mov.categoria === 'Vivienda';
      data.push({
        userId: user.id,
        accountId,
        categoryId: cat(mov.categoria),
        tipo: mov.tipo,
        monto: fijo ? mov.monto : Math.round(mov.monto * factor),
        fecha: new Date(Date.UTC(a, m, dia, 12)),
        nota: mov.nota,
      });
    }
  }
  await prisma.transaction.createMany({ data });

  const inicioMes = new Date(Date.UTC(anioActual, mesActual, 1));
  const gastadoEnMes = (categoryId: string) =>
    data
      .filter((t) => t.categoryId === categoryId && t.fecha >= inicioMes)
      .reduce((s, t) => s + t.monto, 0);
  await prisma.budget.createMany({
    data: PRESUPUESTOS.map((p) => ({
      userId: user.id,
      categoryId: cat(p.categoria),
      mes: mesActual + 1,
      anio: anioActual,
      limite: Math.round(gastadoEnMes(cat(p.categoria)) * p.factor),
    })),
  });

  console.log(`Usuario de demostración creado: ${email} (${data.length} movimientos)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
