import { BudgetStatus } from './models';

export interface EstadoVisual {
  label: string;
  icon: string;
  /** Severidad de p-tag. */
  severity: 'success' | 'warn' | 'danger';
  /** Color de la barra: paleta de estados (good / warning / critical), reservada y distinta de las series. */
  color: string;
}

/** Cada estado lleva siempre etiqueta + ícono: el color nunca es la única señal. */
export const ESTADOS: Record<BudgetStatus, EstadoVisual> = {
  ok: { label: 'En orden', icon: 'pi pi-check-circle', severity: 'success', color: '#0aac23' },
  alerta: { label: 'Cerca del límite', icon: 'pi pi-exclamation-triangle', severity: 'warn', color: '#fbb315' },
  excedido: { label: 'Excedido', icon: 'pi pi-times-circle', severity: 'danger', color: '#dc3c3d' },
};
