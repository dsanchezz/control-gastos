/** Desplaza un mes/año `delta` meses (negativo hacia atrás). Devuelve [mes, anio]. */
export function shiftMonth(mes: number, anio: number, delta: number): [number, number] {
  const idx = anio * 12 + (mes - 1) + delta;
  return [(idx % 12) + 1, Math.floor(idx / 12)];
}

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
