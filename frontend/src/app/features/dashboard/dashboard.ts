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
import { RouterLink } from '@angular/router';
import { ProgressBarModule } from 'primeng/progressbar';
import { TagModule } from 'primeng/tag';
import { catchError, forkJoin, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ESTADOS } from '../../core/budget-status';
import { Budget, CategorySummary, MonthlySummary, Trend } from '../../core/models';
import { ThemeService } from '../../core/theme';
import { RegistroRapido } from '../../core/registro-rapido';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TooltipModule } from 'primeng/tooltip';

/** Meses que muestra la gráfica de tendencia. */
const MESES_TENDENCIA = 6;
/**
 * Paleta rosa de la marca, validada con validate_palette.js (banda de luminosidad,
 * separación con daltonismo ΔE ≥ 15 y visión normal ≥ 15) en cada modo.
 * Gastos es la serie protagonista: el rosa con más contraste contra la tarjeta.
 * Ingresos queda como referencia, más suave; queda por debajo de 3:1 de contraste,
 * así que sus valores siempre se leen en el tooltip y en la vista Tabla.
 */
const SERIES = {
  light: { ingresos: '#f472b6', gastos: '#be185d', track: '#fce7f3', ingresosFondo: 'rgba(244,114,182,0.14)', grid: 'rgba(0,0,0,0.05)', tick: '#71717a', surface: '#ffffff' },
  dark: { ingresos: '#be185d', gastos: '#ee64a7', track: 'rgba(236,72,153,0.12)', ingresosFondo: 'rgba(190,24,93,0.2)', grid: 'rgba(255,255,255,0.06)', tick: '#a1a1aa', surface: '#18181b' },
};
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, FormsModule, ChartModule, DatePickerModule, SkeletonModule, SelectButtonModule, ButtonModule, MessageModule, RouterLink, TagModule, ProgressBarModule, TooltipModule],
  styles: `
    .acciones-header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    @media (max-width: 900px) { .acciones-header p-button { display: none; } } /* en compacto lo cubre el botón flotante */
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { display: flex; gap: 14px; align-items: flex-start; }
    .stat .icon { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 1.1rem; flex: none; }
    .stat .label { color: var(--app-muted); font-size: 0.85rem; font-weight: 500; }
    .stat .value { font-size: 1.55rem; font-weight: 700; letter-spacing: -0.02em; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .icon.ing { background: color-mix(in srgb, var(--serie-ingresos) 16%, transparent); color: var(--serie-ingresos); }
    .icon.gas { background: color-mix(in srgb, var(--serie-gastos) 14%, transparent); color: var(--serie-gastos); }
    .icon.bal { background: var(--p-primary-100); color: var(--p-primary-700); }
    .icon.mov { background: var(--p-surface-100); color: var(--p-surface-600); }
    :host-context(.app-dark) .icon.bal { background: color-mix(in srgb, var(--p-primary-400) 18%, transparent); color: var(--p-primary-300); }
    :host-context(.app-dark) .icon.mov { background: var(--p-surface-800); color: var(--p-surface-300); }

    .alerts { margin-bottom: 16px; border-left: 4px solid #fbb315; }
    .alerts.has-excedido { border-left-color: #dc3c3d; }
    .alerts ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px 24px; }
    .alerts li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px 10px; }
    .alerts li .bar { grid-column: 1 / -1; }
    .alerts li .name { font-weight: 600; }
    .alerts li .pct { font-variant-numeric: tabular-nums; font-weight: 600; }
    .alerts li small { grid-column: 1 / -1; color: var(--app-muted); }
    :host ::ng-deep .alerts .p-progressbar { height: 6px; border-radius: 99px; }
    .alerts a { color: var(--p-primary-color); font-weight: 600; text-decoration: none; font-size: 0.9rem; }
    .charts { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 1.7fr); gap: 16px; }
    @media (max-width: 1000px) { .charts { grid-template-columns: 1fr; } }
    .surface-head .sub { display: block; font-size: 0.8rem; color: var(--app-muted); font-weight: 500; margin-top: 2px; }
    .total { text-align: right; }
    .total strong { display: block; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .total span { font-size: 0.75rem; color: var(--app-muted); }
    /* Gasto por categoría: barras horizontales ordenadas, un solo tono (categorías nominales). */
    ol.ranking { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 14px; }
    ol.ranking li { display: grid; grid-template-columns: 1fr auto auto; align-items: baseline; gap: 4px 12px; font-size: 0.9rem; }
    ol.ranking .name { font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ol.ranking .pct { color: var(--app-muted); font-size: 0.8rem; width: 46px; text-align: right; font-variant-numeric: tabular-nums; }
    ol.ranking .track { grid-column: 1 / -1; height: 10px; border-radius: 99px; background: var(--serie-track); overflow: hidden; }
    ol.ranking .fill {
      height: 100%; border-radius: 99px; background: var(--serie-gastos); min-width: 4px;
      transition: width 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    ol.ranking li:hover .fill { filter: brightness(1.08); }
    .trend { position: relative; height: 300px; }
    table.datos { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    table.datos th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--app-muted); font-weight: 600; }
    table.datos th, table.datos td { padding: 10px 8px; border-bottom: 1px solid var(--app-border); }
  `,
  template: `
    <div class="page" [style.--serie-ingresos]="colors().ingresos" [style.--serie-gastos]="colors().gastos" [style.--serie-track]="colors().track">
      <div class="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Resumen de {{ nombreMes() }}</p>
        </div>
        <div class="acciones-header">
          <p-datepicker [(ngModel)]="periodo" (ngModelChange)="load()" view="month" dateFormat="MM yy" [readonlyInput]="true"
            [showIcon]="true" iconDisplay="input" [maxDate]="hoy" inputId="periodo" ariaLabel="Mes" />
          <p-button label="Registrar movimiento" icon="pi pi-plus" (onClick)="registro.abrir()" pTooltip="Atajo: N"
            tooltipPosition="bottom" />
        </div>
      </div>

      @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">{{ error() }}</p-message> }

      <div class="stats">
        @for (s of stats(); track s.label) {
          <div class="surface surface-pad stat">
            <span class="icon" [class]="s.cls"><i [class]="'pi ' + s.icon"></i></span>
            <div>
              <div class="label">{{ s.label }}</div>
              @if (resumen()) {
                <div class="value" [class.gasto]="s.tone === 'negativo'">
                  {{ s.count ? s.value : (s.value | currency) }}
                </div>
              } @else { <p-skeleton width="8rem" height="1.8rem" styleClass="mt-1" /> }
            </div>
          </div>
        }
      </div>

      @if (alertas().length) {
        <section class="surface surface-pad alerts" [class.has-excedido]="hayExcedidos()" aria-labelledby="alertas-titulo">
          <div class="surface-head">
            <h2 id="alertas-titulo"><i class="pi pi-bell"></i> Alertas de presupuesto</h2>
            <a routerLink="/presupuestos">Ver presupuestos <i class="pi pi-arrow-right" style="font-size: 0.75rem"></i></a>
          </div>
          <ul>
            @for (b of alertas(); track b.id) {
              <li>
                <span class="name">{{ b.categoria }}</span>
                <p-tag [value]="estados[b.estado].label" [icon]="estados[b.estado].icon" [severity]="estados[b.estado].severity" [rounded]="true" />
                <p-progressbar class="bar" [value]="min100(b.porcentaje)" [showValue]="false" [color]="estados[b.estado].color"
                  [attr.aria-label]="b.categoria + ': ' + b.porcentaje + '% del límite'" />
                <small>{{ b.gastado | currency }} de {{ b.limite | currency }} · <span class="pct">{{ b.porcentaje }}%</span></small>
              </li>
            }
          </ul>
        </section>
      }

      <div class="charts">
        <section class="surface surface-pad" aria-labelledby="cat-titulo">
          <div class="surface-head">
            <h2 id="cat-titulo">Gasto por categoría<span class="sub">¿A dónde se fue tu dinero?</span></h2>
            @if (porCategoria(); as c) {
              <div class="total"><strong>{{ c.total | currency }}</strong><span>total gastado</span></div>
            }
          </div>
          @if (porCategoria(); as c) {
            @if (c.items.length) {
              <ol class="ranking">
                @for (i of ranking(); track i.categoryId) {
                  <li [title]="i.nombre + ': ' + (i.total | currency) + ' (' + i.porcentaje + '% del gasto)'">
                    <span class="name">{{ i.nombre }}</span>
                    <span class="num">{{ i.total | currency }}</span>
                    <span class="pct">{{ i.porcentaje }}%</span>
                    <div class="track" role="presentation"><div class="fill" [style.width.%]="i.ancho"></div></div>
                  </li>
                }
              </ol>
            } @else {
              <div class="empty"><i class="pi pi-chart-bar"></i>Sin gastos registrados en este periodo.</div>
            }
          } @else {
            @for (n of [1, 2, 3, 4]; track n) { <p-skeleton height="2.2rem" styleClass="mb-3" /> }
          }
        </section>

        <section class="surface surface-pad">
          <div class="surface-head">
            <h2>Ingresos vs. gastos<span class="sub">Últimos {{ mesesTendencia }} meses · la barra interior es lo que gastaste</span></h2>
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
  registro = inject(RegistroRapido);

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
  estados = ESTADOS;
  /** Presupuestos del mes en alerta o excedidos (la API ya los ordena por porcentaje). */
  alertas = signal<Budget[]>([]);
  hayExcedidos = computed(() => this.alertas().some((b) => b.estado === 'excedido'));
  min100 = (n: number) => Math.min(n, 100);
  private mesSel = signal(this.periodo);

  nombreMes = computed(() => `${MESES[this.mesSel().getMonth()].toLowerCase()} ${this.mesSel().getFullYear()}`);

  stats = computed(() => {
    const r = this.resumen();
    return [
      { label: 'Ingresos', icon: 'pi-arrow-down-left', cls: 'icon ing', tone: '', value: r?.ingresos ?? '0', count: false },
      { label: 'Gastos', icon: 'pi-arrow-up-right', cls: 'icon gas', tone: '', value: r?.gastos ?? '0', count: false },
      // El rojo se reserva para el balance negativo (estado), no para identificar series.
      { label: 'Balance', icon: 'pi-wallet', cls: 'icon bal', tone: r && +r.balance < 0 ? 'negativo' : '', value: r?.balance ?? '0', count: false },
      { label: 'Movimientos', icon: 'pi-list', cls: 'icon mov', tone: '', value: String(r?.movimientos ?? 0), count: true },
    ];
  });

  colors = computed(() => (this.theme.dark() ? SERIES.dark : SERIES.light));
  private money = (v: number) => formatCurrency(v, this.locale, '$');

  /** Categorías de mayor a menor; el ancho de cada barra es relativo a la mayor. */
  ranking = computed(() => {
    const items = [...(this.porCategoria()?.items ?? [])].sort((a, b) => Number(b.total) - Number(a.total));
    const max = Math.max(...items.map((i) => Number(i.total)), 1);
    return items.map((i) => ({ ...i, ancho: (Number(i.total) / max) * 100 }));
  });

  trendData = computed<ChartData<'bar'>>(() => {
    const items = this.tendencia()?.items ?? [];
    const c = this.colors();
    // El ingreso del mes es un "contenedor" (relleno tenue con borde del color de la serie)
    // y el gasto, más angosto, lo llena desde abajo. Si el gasto supera al ingreso, sobresale.
    // Un anillo del color de la tarjeta separa el gasto del borde del ingreso.
    const bar = { borderRadius: 4, borderSkipped: 'start' as const, grouped: false, categoryPercentage: 0.7 };
    return {
      labels: items.map((i) => `${MESES[i.mes - 1].slice(0, 3)} ${String(i.anio).slice(2)}`),
      datasets: [
        { ...bar, label: 'Gastos', data: items.map((i) => Number(i.gastos)), backgroundColor: c.gastos,
          barPercentage: 0.5, maxBarThickness: 20, borderColor: c.surface, borderWidth: { top: 2, left: 2, right: 2, bottom: 0 }, order: 1 },
        { ...bar, label: 'Ingresos', data: items.map((i) => Number(i.ingresos)), backgroundColor: c.ingresosFondo,
          borderColor: c.ingresos, borderWidth: { top: 2, left: 2, right: 2, bottom: 0 },
          barPercentage: 0.9, maxBarThickness: 40, order: 2 },
      ],
    };
  });

  trendOptions = computed<ChartOptions<'bar'>>(() => {
    const c = this.colors();
    return {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top', align: 'end', reverse: true,
          labels: { usePointStyle: true, pointStyle: 'rectRounded', color: c.tick, boxHeight: 8, padding: 16 },
        },
        tooltip: {
          itemSort: (a, b) => b.datasetIndex - a.datasetIndex,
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

  constructor() {
    this.load();
    this.registro.registrado$.pipe(takeUntilDestroyed()).subscribe(() => this.load());
  }

  load() {
    const mes = this.periodo.getMonth() + 1;
    const anio = this.periodo.getFullYear();
    this.mesSel.set(this.periodo);
    this.error.set('');
    this.resumen.set(null);
    this.porCategoria.set(null);
    this.tendencia.set(null);
    this.alertas.set([]);
    forkJoin([
      this.api.summary(mes, anio),
      this.api.summaryByCategory(mes, anio),
      this.api.trend(MESES_TENDENCIA, mes, anio),
      // Si fallan los presupuestos, el resto del dashboard sigue mostrándose.
      this.api.budgets(mes, anio).pipe(catchError(() => of(null))),
    ]).subscribe({
      next: ([r, c, t, b]) => {
        this.resumen.set(r);
        this.porCategoria.set(c);
        this.tendencia.set(t);
        this.alertas.set(b?.items.filter((i) => i.estado !== 'ok') ?? []);
      },
      error: () => this.error.set('No se pudo cargar el resumen'),
    });
  }
}
