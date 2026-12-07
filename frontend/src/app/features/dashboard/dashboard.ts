import { CurrencyPipe, formatCurrency } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ChartData, ChartOptions } from 'chart.js';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageModule } from 'primeng/message';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SkeletonModule } from 'primeng/skeleton';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CategorySummary, MonthlySummary, Trend } from '../../core/models';
import { ThemeService } from '../../core/theme';

/** Meses que muestra la gráfica de tendencia. */
const MESES_TENDENCIA = 6;
/** Series 1 y 2 de la paleta categórica validada (azul / naranja, seguras para daltonismo), por modo. */
const SERIES = {
  light: { ingresos: '#257de0', gastos: '#f47230', grid: 'rgba(0,0,0,0.06)', tick: '#71717a', surface: '#ffffff' },
  dark: { ingresos: '#338ced', gastos: '#e76624', grid: 'rgba(255,255,255,0.08)', tick: '#a1a1aa', surface: '#18181b' },
};
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, FormsModule, ChartModule, DatePickerModule, SkeletonModule, SelectButtonModule, ButtonModule, MessageModule],
  styles: `
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { display: flex; gap: 14px; align-items: flex-start; }
    .stat .icon { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 1.1rem; flex: none; }
    .stat .label { color: var(--app-muted); font-size: 0.85rem; font-weight: 500; }
    .stat .value { font-size: 1.55rem; font-weight: 700; letter-spacing: -0.02em; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .icon.ing { background: color-mix(in srgb, var(--app-ingreso) 14%, transparent); color: var(--app-ingreso); }
    .icon.gas { background: color-mix(in srgb, var(--app-gasto) 14%, transparent); color: var(--app-gasto); }
    .icon.bal { background: var(--p-primary-100); color: var(--p-primary-700); }
    .icon.mov { background: var(--p-surface-100); color: var(--p-surface-600); }
    :host-context(.app-dark) .icon.bal { background: color-mix(in srgb, var(--p-primary-400) 18%, transparent); color: var(--p-primary-300); }
    :host-context(.app-dark) .icon.mov { background: var(--p-surface-800); color: var(--p-surface-300); }

    .charts { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 1.7fr); gap: 16px; }
    @media (max-width: 1000px) { .charts { grid-template-columns: 1fr; } }
    .donut { position: relative; height: 220px; }
    .donut .center { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; pointer-events: none; }
    .donut .center strong { display: block; font-size: 1.1rem; }
    .donut .center span { font-size: 0.75rem; color: var(--app-muted); }
    ul.legend { list-style: none; padding: 0; margin: 16px 0 0; display: grid; gap: 4px; }
    ul.legend li { display: flex; align-items: center; gap: 10px; padding: 6px 0; font-size: 0.9rem; border-bottom: 1px dashed var(--app-border); }
    ul.legend li:last-child { border-bottom: none; }
    ul.legend .name { flex: 1; }
    ul.legend .pct { color: var(--app-muted); width: 52px; text-align: right; }
    .trend { position: relative; height: 300px; }
    table.datos { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    table.datos th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--app-muted); font-weight: 600; }
    table.datos th, table.datos td { padding: 10px 8px; border-bottom: 1px solid var(--app-border); }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Resumen de {{ nombreMes() }}</p>
        </div>
        <p-datepicker [(ngModel)]="periodo" (ngModelChange)="load()" view="month" dateFormat="MM yy" [readonlyInput]="true"
          [showIcon]="true" iconDisplay="input" [maxDate]="hoy" inputId="periodo" ariaLabel="Mes" />
      </div>

      @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">{{ error() }}</p-message> }

      <div class="stats">
        @for (s of stats(); track s.label) {
          <div class="surface surface-pad stat">
            <span class="icon" [class]="s.cls"><i [class]="'pi ' + s.icon"></i></span>
            <div>
              <div class="label">{{ s.label }}</div>
              @if (resumen()) {
                <div class="value" [class.ingreso]="s.tone === 'ing'" [class.gasto]="s.tone === 'gas'">
                  {{ s.count ? s.value : (s.value | currency) }}
                </div>
              } @else { <p-skeleton width="8rem" height="1.8rem" styleClass="mt-1" /> }
            </div>
          </div>
        }
      </div>

      <div class="charts">
        <section class="surface surface-pad">
          <div class="surface-head"><h2>Gasto por categoría</h2></div>
          @if (porCategoria(); as c) {
            @if (c.items.length) {
              <div class="donut">
                <p-chart type="doughnut" [data]="donutData()" [options]="donutOptions()" height="220px"
                  [attr.aria-label]="'Gasto por categoría: ' + c.items.length + ' categorías'" />
                <div class="center"><div><strong>{{ c.total | currency }}</strong><span>total gastado</span></div></div>
              </div>
              <ul class="legend">
                @for (i of c.items; track i.categoryId) {
                  <li>
                    <span class="dot" [style.background]="i.color"></span>
                    <span class="name">{{ i.nombre }}</span>
                    <span class="num">{{ i.total | currency }}</span>
                    <span class="pct">{{ i.porcentaje }}%</span>
                  </li>
                }
              </ul>
            } @else {
              <div class="empty"><i class="pi pi-chart-pie"></i>Sin gastos registrados en este periodo.</div>
            }
          } @else { <p-skeleton shape="circle" size="180px" styleClass="mx-auto" /> }
        </section>

        <section class="surface surface-pad">
          <div class="surface-head">
            <h2>Tendencia · últimos {{ mesesTendencia }} meses</h2>
            <p-selectbutton [options]="vistas" [(ngModel)]="vista" optionLabel="label" optionValue="value" [allowEmpty]="false" size="small" aria-label="Vista" />
          </div>
          @if (tendencia(); as t) {
            @if (vista === 'grafica') {
              <div class="trend">
                <p-chart type="bar" [data]="trendData()" [options]="trendOptions()" height="300px"
                  [attr.aria-label]="'Ingresos y gastos de los últimos ' + mesesTendencia + ' meses. Cambia a Tabla para leer los valores.'" />
              </div>
            } @else {
              <table class="datos">
                <thead><tr><th>Mes</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Balance</th></tr></thead>
                <tbody>
                  @for (i of t.items; track $index) {
                    <tr>
                      <td>{{ meses[i.mes - 1] }} {{ i.anio }}</td>
                      <td class="num">{{ i.ingresos | currency }}</td>
                      <td class="num">{{ i.gastos | currency }}</td>
                      <td class="num" [class.gasto]="+i.balance < 0">{{ i.balance | currency }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          } @else { <p-skeleton height="300px" /> }
        </section>
      </div>
    </div>
  `,
})
export class Dashboard {
  private api = inject(ApiService);
  private locale = inject(LOCALE_ID);
  private theme = inject(ThemeService);

  meses = MESES;
  mesesTendencia = MESES_TENDENCIA;
  hoy = new Date();
  periodo = new Date(this.hoy.getFullYear(), this.hoy.getMonth(), 1);
  vistas = [{ label: 'Gráfica', value: 'grafica' }, { label: 'Tabla', value: 'tabla' }];
  vista: 'grafica' | 'tabla' = 'grafica';

  error = signal('');
  resumen = signal<MonthlySummary | null>(null);
  porCategoria = signal<CategorySummary | null>(null);
  tendencia = signal<Trend | null>(null);
  private mesSel = signal(this.periodo);

  nombreMes = computed(() => `${MESES[this.mesSel().getMonth()].toLowerCase()} ${this.mesSel().getFullYear()}`);

  stats = computed(() => {
    const r = this.resumen();
    return [
      { label: 'Ingresos', icon: 'pi-arrow-down-left', cls: 'icon ing', tone: 'ing', value: r?.ingresos ?? '0', count: false },
      { label: 'Gastos', icon: 'pi-arrow-up-right', cls: 'icon gas', tone: 'gas', value: r?.gastos ?? '0', count: false },
      { label: 'Balance', icon: 'pi-wallet', cls: 'icon bal', tone: r && +r.balance < 0 ? 'gas' : '', value: r?.balance ?? '0', count: false },
      { label: 'Movimientos', icon: 'pi-list', cls: 'icon mov', tone: '', value: String(r?.movimientos ?? 0), count: true },
    ];
  });

  private colors = computed(() => (this.theme.dark() ? SERIES.dark : SERIES.light));
  private money = (v: number) => formatCurrency(v, this.locale, '$');

  donutData = computed<ChartData<'doughnut'>>(() => {
    const items = this.porCategoria()?.items ?? [];
    return {
      labels: items.map((i) => i.nombre),
      datasets: [{
        data: items.map((i) => Number(i.total)),
        backgroundColor: items.map((i) => i.color),
        borderColor: this.colors().surface, // separación de 2px entre segmentos
        borderWidth: 2,
        hoverOffset: 6,
      }],
    };
  });

  donutOptions = computed<ChartOptions<'doughnut'>>(() => ({
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${this.money(Number(ctx.parsed))}` } },
    },
  }));

  trendData = computed<ChartData<'bar'>>(() => {
    const items = this.tendencia()?.items ?? [];
    const c = this.colors();
    const bar = { borderRadius: 4, borderSkipped: 'start' as const, maxBarThickness: 26, categoryPercentage: 0.6, barPercentage: 0.9 };
    return {
      labels: items.map((i) => `${MESES[i.mes - 1].slice(0, 3)} ${String(i.anio).slice(2)}`),
      datasets: [
        { ...bar, label: 'Ingresos', data: items.map((i) => Number(i.ingresos)), backgroundColor: c.ingresos },
        { ...bar, label: 'Gastos', data: items.map((i) => Number(i.gastos)), backgroundColor: c.gastos },
      ],
    };
  });

  trendOptions = computed<ChartOptions<'bar'>>(() => {
    const c = this.colors();
    return {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', align: 'end', labels: { usePointStyle: true, pointStyle: 'rectRounded', color: c.tick, boxHeight: 8 } },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${this.money(ctx.parsed.y ?? 0)}`,
            footer: (items) => {
              const i = this.tendencia()?.items[items[0]?.dataIndex ?? -1];
              return i ? `Balance: ${this.money(Number(i.balance))}` : '';
            },
          },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: c.tick } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: c.grid },
          ticks: { color: c.tick, callback: (v) => this.money(Number(v)).replace(/\.00$/, '') },
        },
      },
    };
  });

  constructor() { this.load(); }

  load() {
    const mes = this.periodo.getMonth() + 1;
    const anio = this.periodo.getFullYear();
    this.mesSel.set(this.periodo);
    this.error.set('');
    this.resumen.set(null);
    this.porCategoria.set(null);
    this.tendencia.set(null);
    forkJoin([
      this.api.summary(mes, anio),
      this.api.summaryByCategory(mes, anio),
      this.api.trend(MESES_TENDENCIA, mes, anio),
    ]).subscribe({
      next: ([r, c, t]) => { this.resumen.set(r); this.porCategoria.set(c); this.tendencia.set(t); },
      error: () => this.error.set('No se pudo cargar el resumen'),
    });
  }
}
