import { BudgetStatus } from './models';

export interface EstadoVisual {
  label: string;
  icon: string;
  /** Clase de la etiqueta (p-tag), definida en styles.scss. */
  clase: string;
  /** Color de la barra: rampa de rosas por urgencia (tokens --estado-*, con versión oscura). */
  color: string;
}

/** Cada estado lleva siempre etiqueta + ícono: el color nunca es la única señal. */
export const ESTADOS: Record<BudgetStatus, EstadoVisual> = {
  ok: { label: 'En orden', icon: 'pi pi-check-circle', clase: 'estado estado-ok', color: 'var(--estado-ok)' },
  alerta: { label: 'Cerca del límite', icon: 'pi pi-exclamation-triangle', clase: 'estado estado-alerta', color: 'var(--estado-alerta)' },
  excedido: { label: 'Excedido', icon: 'pi pi-times-circle', clase: 'estado estado-excedido', color: 'var(--estado-excedido)' },
};
