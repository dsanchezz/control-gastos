import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** Aura con primario índigo (el verde por defecto se confundía con el color de los ingresos). */
export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{indigo.50}', 100: '{indigo.100}', 200: '{indigo.200}', 300: '{indigo.300}', 400: '{indigo.400}',
      500: '{indigo.500}', 600: '{indigo.600}', 700: '{indigo.700}', 800: '{indigo.800}', 900: '{indigo.900}',
      950: '{indigo.950}',
    },
  },
});

/** Clase que activa el modo oscuro de PrimeNG y de los estilos propios. */
export const DARK_CLASS = 'app-dark';
const KEY = 'gastos.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private doc = inject(DOCUMENT);
  readonly dark = signal<boolean>(
    localStorage.getItem(KEY) ? localStorage.getItem(KEY) === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches,
  );

  constructor() {
    effect(() => {
      this.doc.documentElement.classList.toggle(DARK_CLASS, this.dark());
      localStorage.setItem(KEY, this.dark() ? 'dark' : 'light');
    });
  }

  toggle() { this.dark.update((d) => !d); }
}

/** Textos de PrimeNG en español (calendario, tablas, diálogos). */
export const PRIMENG_ES = {
  dayNames: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  dayNamesShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
  dayNamesMin: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
  monthNames: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  monthNamesShort: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  firstDayOfWeek: 1,
  today: 'Hoy',
  clear: 'Limpiar',
  accept: 'Sí',
  reject: 'No',
  emptyMessage: 'Sin resultados',
  emptyFilterMessage: 'Sin resultados',
  chooseYear: 'Elegir año',
  chooseMonth: 'Elegir mes',
  chooseDate: 'Elegir fecha',
  prevYear: 'Año anterior',
  nextYear: 'Año siguiente',
  prevMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  weekHeader: 'Sem',
};

/** Fecha local a 'YYYY-MM-DD' (sin pasar por UTC, que la movería un día). */
export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD…' a Date local. */
export function fromIsoDate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
