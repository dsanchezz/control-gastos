/** Rango [desde, hasta) de un mes en UTC; por defecto el mes actual. */
export function monthRange(mes?: number, anio?: number) {
  const now = new Date();
  const m = mes ?? now.getUTCMonth() + 1;
  const a = anio ?? now.getUTCFullYear();
  return {
    mes: m,
    anio: a,
    desde: new Date(Date.UTC(a, m - 1, 1)),
    hasta: new Date(Date.UTC(a, m, 1)),
  };
}
