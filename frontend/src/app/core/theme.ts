import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** Aura con primario rosa, el color de la marca (el verde por defecto se confundía con el de los ingresos). */
export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{pink.50}', 100: '{pink.100}', 200: '{pink.200}', 300: '{pink.300}', 400: '{pink.400}',
      500: '{pink.500}', 600: '{pink.600}', 700: '{pink.700}', 800: '{pink.800}', 900: '{pink.900}',
      950: '{pink.950}',
    },
    // En claro, el primario por defecto (500) deja el texto blanco en 3.5:1; con 600 llega a 4.6:1 (WCAG AA).
    colorScheme: {
      light: {
        primary: { color: '{primary.600}', contrastColor: '#ffffff', hoverColor: '{primary.700}', activeColor: '{primary.800}' },
        highlight: { background: '{primary.50}', focusBackground: '{primary.100}', color: '{primary.700}', focusColor: '{primary.800}' },
      },
      // En oscuro se conserva el de Aura: primario claro (400) con texto oscuro.
      dark: {
        primary: { color: '{primary.400}', contrastColor: '{surface.900}', hoverColor: '{primary.300}', activeColor: '{primary.200}' },
        highlight: {
          background: 'color-mix(in srgb, {primary.400}, transparent 84%)', focusBackground: 'color-mix(in srgb, {primary.400}, transparent 76%)',
          color: 'rgba(255,255,255,.87)', focusColor: 'rgba(255,255,255,.87)',
        },
      },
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
