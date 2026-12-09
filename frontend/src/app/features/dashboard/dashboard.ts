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
 * Ingresos y gastos en la misma familia rosa de la marca, separados por luminosidad y por forma:
 * el ingreso es un contenedor ancho (relleno tenue con borde) y el gasto una barra sólida más angosta.
 * Gastos es la serie protagonista, la de más contraste contra la tarjeta en cada modo.
 * Pares validados con validate_palette.js:
 * - Claro (#f472b6 / #9d174d): todo PASS; daltonismo ΔE 26.5, visión normal 27.0.
 * - Oscuro (#a8215f / #ec66a6): todo PASS; daltonismo ΔE 20.1, visión normal 20.3.
 * La serie suave queda bajo 3:1 contra la tarjeta: sus valores se leen en el tooltip, la leyenda y la vista Tabla.
 * Los textos usan --app-ingreso / --app-gasto (con 4.5:1), no estos colores.
 */
const SERIES = {
  light: { ingresos: '#f472b6', gastos: '#9d174d', track: '#fce7f3', ingresosFondo: 'rgba(244,114,182,0.14)', grid: 'rgba(0,0,0,0.05)', tick: '#71717a', surface: '#ffffff' },
  dark: { ingresos: '#a8215f', gastos: '#ec66a6', track: 'rgba(236,102,166,0.14)', ingresosFondo: 'rgba(168,33,95,0.22)', grid: 'rgba(255,255,255,0.06)', tick: '#a1a1aa', surface: '#18181b' },
};
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, FormsModule, ChartModule, DatePickerModule, SkeletonModule, SelectButtonModule, ButtonModule, MessageModule, RouterLink, TagModule, ProgressBarModule, TooltipModule],
  styles: `
    .acciones-header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    @media (max-width: 900px) { .acciones-header p-button { display: none; } } /* en compacto lo cubre el botón flotante */
    /* Resumen del mes: una frase protagonista ("¿me alcanza?") y las cifras de apoyo a un lado. */
    .resumen { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(240px, 1fr); gap: 28px; padding: 24px 28px; margin-bottom: 16px; }
    .frase { margin: 0; font-size: 1.3rem; line-height: 1.35; font-weight: 500; letter-spacing: -0.01em; text-wrap: balance; }
    .frase strong { display: block; font-size: 2.4rem; line-height: 1.1; font-weight: 700; letter-spacing: -0.03em; margin: 2px 0 4px; font-variant-numeric: tabular-nums; }
    .detalle { margin: 6px 0 0; color: var(--app-muted); font-size: 0.92rem; }
    .medidor { margin-top: 18px; }
    .medidor .barra { height: 10px; border-radius: 99px; background: var(--serie-track); overflow: hidden; }
    .medidor .lleno { height: 100%; border-radius: 99px; background: var(--serie-gastos); transition: width 0.5s cubic-bezier(0.2, 0.8, 0.2, 1); }
    .medidor small { display: block; margin-top: 8px; color: var(--app-muted); font-size: 0.82rem; }
    dl.cifras { margin: 0; display: grid; align-content: center; gap: 2px; padding-left: 28px; border-left: 1px solid var(--app-border); }
    dl.cifras div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px dashed var(--app-border); }
    dl.cifras div:last-child { border-bottom: none; }
    dl.cifras dt { display: flex; align-items: center; gap: 8px; color: var(--app-muted); font-size: 0.9rem; }
    dl.cifras dt i { font-size: 0.8rem; }
    dl.cifras dd { margin: 0; font-weight: 600; font-size: 1.05rem; font-variant-numeric: tabular-nums; }
    @media (max-width: 760px) {
      .resumen { grid-template-columns: 1fr; gap: 16px; padding: 20px; }
      .frase { font-size: 1.1rem; }
      .frase strong { font-size: 2rem; }
      dl.cifras { padding-left: 0; border-left: none; border-top: 1px solid var(--app-border); padding-top: 6px; grid-template-columns: 1fr 1fr; column-gap: 20px; }
      dl.cifras div { flex-direction: column; align-items: flex-start; gap: 2px; border-bottom: none; padding: 6px 0; }
    }

    .alerts { margin-bottom: 16px; border-left: 4px solid var(--estado-alerta); }
    .alerts.has-excedido { border-left-color: var(--estado-excedido); }
    .alerts ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 12px 24px; }
    .alerts li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px 10px; }
    .alerts li .bar { grid-column: 1 / -1; }
    .alerts li .name { font-weight: 600; }
    .alerts li .pct { font-variant-numeric: tabular-nums; font-weight: 600; }
    .alerts li small { grid-column: 1 / -1; color: var(--app-muted); }
    :host ::ng-deep .alerts .p-progressbar { height: 6px; border-radius: 99px; }
    .alerts a { color: var(--p-primary-color); font-weight: 600; text-decoration: none; font-size: 0.9rem; padding: 12px 0; margin: -12px 0; }
    .charts { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 1.7fr); gap: 16px; }
    @media (max-width: 1000px) { .charts { grid-template-columns: minmax(0, 1fr); } }
    .surface-head .sub { display: block; font-size: 0.8rem; color: var(--app-muted); font-weight: 500; margin-top: 2px; }
    .total { text-align: right; margin-left: auto; }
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
    .trend { position: relative; height: 300px; }
    table.datos { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    table.datos th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--app-muted); font-weight: 600; }
    table.datos th, table.datos td { padding: 10px 8px; border-bottom: 1px solid var(--app-border); }
    .tabla-scroll { overflow-x: auto; }
    .corto { display: none; }

    /* Teléfono: encabezado en una fila, gráfica más baja y tabla compacta. */
    @media (max-width: 640px) {
      .page-header { align-items: center; margin-bottom: 16px; }
      .page-header p { display: none; } /* el mes ya está en el selector */
      :host ::ng-deep .acciones-header .p-datepicker { width: 170px; }
      .alerts .surface-head { flex-wrap: nowrap; }
      .trend { height: 230px; }
      table.datos { font-size: 0.8rem; }
      table.datos th, table.datos td { padding: 8px 4px; }
      table.datos th { font-size: 0.68rem; }
      .largo { display: none; }
      .corto { display: inline; }
    }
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

      <section class="surface resumen" aria-labelledby="resumen-titulo">
        @if (resumen(); as r) {
          <div>
            <h2 id="resumen-titulo" class="frase">
              @switch (frase().tipo) {
                @case ('quedan') {
                  Te quedan <strong>{{ r.balance | currency }}</strong>
                  {{ frase().dias === 1 ? 'para hoy, el último día de ' + mesCorto() + '.' : 'para los ' + frase().dias + ' días que faltan de ' + mesCorto() + '.' }}
                }
                @case ('ahorraste') { En {{ mesCorto() }} ahorraste <strong>{{ r.balance | currency }}</strong> }
                @case ('sobregiro') {
                  {{ frase().actual ? 'Este mes llevas' : 'En ' + mesCorto() + ' gastaste' }}
                  <strong class="negativo">{{ -r.balance | currency }}</strong> más de lo que {{ frase().actual ? 'has ingresado.' : 'ingresaste.' }}
                }
                @case ('sinIngresos') {
                  {{ frase().actual ? 'Llevas' : 'En ' + mesCorto() + ' gastaste' }} <strong>{{ r.gastos | currency }}</strong>
                  y aún no hay ingresos registrados.
                }
                @case ('vacio') { Aún no hay movimientos en {{ mesCorto() }}. }
              }
            </h2>
            @if (frase().tipo === 'quedan' && frase().dias > 1) {
              <p class="detalle">Alrededor de {{ frase().porDia | currency }} al día.</p>
            }
            @if (+r.ingresos > 0) {
              <div class="medidor">
                <div class="barra" role="meter" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="usoIngreso()"
                  [attr.aria-valuetext]="usoIngreso() + '% del ingreso gastado'">
                  <div class="lleno" [style.width.%]="min100(usoIngreso())"></div>
                </div>
                <small>Has gastado el {{ usoIngreso() }}% de lo que {{ frase().actual ? 'has ingresado' : 'ingresaste' }} este mes.</small>
              </div>
            }
          </div>
          <dl class="cifras">
            <div><dt><i class="pi pi-arrow-down-left ingreso" aria-hidden="true"></i>Ingresos</dt><dd>{{ r.ingresos | currency }}</dd></div>
            <div><dt><i class="pi pi-arrow-up-right gasto" aria-hidden="true"></i>Gastos</dt><dd>{{ r.gastos | currency }}</dd></div>
            <div><dt><i class="pi pi-wallet" aria-hidden="true"></i>Ahorro del mes</dt><dd [class.negativo]="+r.balance < 0">{{ r.balance | currency }}</dd></div>
            <div><dt><i class="pi pi-list" aria-hidden="true"></i>Movimientos</dt><dd>{{ r.movimientos }}</dd></div>
          </dl>
        } @else {
          <div><p-skeleton width="70%" height="1.4rem" /><p-skeleton width="50%" height="2.6rem" styleClass="mt-1" /><p-skeleton height="10px" styleClass="mt-1" /></div>
          <div><p-skeleton height="9rem" /></div>
        }
      </section>

      @if (alertas().length) {
        <section class="surface surface-pad alerts" [class.has-excedido]="hayExcedidos()" aria-labelledby="alertas-titulo">
          <div class="surface-head">
            <h2 id="alertas-titulo"><i class="pi pi-bell"></i> Alertas de presupuesto</h2>
            <a routerLink="/presupuestos" aria-label="Ver todos los presupuestos">Ver todos <i class="pi pi-arrow-right" style="font-size: 0.75rem"></i></a>
          </div>
          <ul>
            @for (b of alertas(); track b.id) {
              <li>
                <span class="name">{{ b.categoria }}</span>
                <p-tag [value]="estados[b.estado].label" [icon]="estados[b.estado].icon" [class]="estados[b.estado].clase" [rounded]="true" />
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
                <p-chart type="bar" [data]="trendData()" [options]="trendOptions()" height="100%"
                  [attr.aria-label]="'Ingresos y gastos de los últimos ' + mesesTendencia + ' meses. Cambia a Tabla para leer los valores.'" />
              </div>
            } @else {
              <div class="tabla-scroll"><table class="datos">
                <thead><tr><th>Mes</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Balance</th></tr></thead>
                <tbody>
                  @for (i of t.items; track $index) {
                    <tr>
                      <td><span class="largo">{{ meses[i.mes - 1] }} {{ i.anio }}</span><span class="corto">{{ meses[i.mes - 1].slice(0, 3) }} {{ i.anio % 100 }}</span></td>
                      <td class="num">{{ i.ingresos | currency }}</td>
                      <td class="num">{{ i.gastos | currency }}</td>
                      <td class="num" [class.negativo]="+i.balance < 0">{{ i.balance | currency }}</td>
                    </tr>
                  }
                </tbody>
              </table></div>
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

  mesCorto = computed(() => MESES[this.mesSel().getMonth()].toLowerCase());

  /** Qué frase contesta "¿me alcanza?" según el mes elegido y sus cifras. */
  frase = computed(() => {
    const r = this.resumen();
    const sel = this.mesSel();
    const actual = sel.getFullYear() === this.hoy.getFullYear() && sel.getMonth() === this.hoy.getMonth();
    const diasMes = new Date(sel.getFullYear(), sel.getMonth() + 1, 0).getDate();
    const dias = actual ? diasMes - this.hoy.getDate() + 1 : 0; // incluye hoy
    const balance = Number(r?.balance ?? 0);
    const base = { actual, dias, porDia: dias > 0 ? Math.max(balance, 0) / dias : 0 };
    if (!r || (!r.movimientos && !Number(r.ingresos))) return { ...base, tipo: 'vacio' as const };
    if (!Number(r.ingresos)) return { ...base, tipo: 'sinIngresos' as const };
    if (balance < 0) return { ...base, tipo: 'sobregiro' as const };
    return { ...base, tipo: actual ? ('quedan' as const) : ('ahorraste' as const) };
  });

  /** Porcentaje del ingreso del mes que ya se gastó. */
  usoIngreso = computed(() => {
    const r = this.resumen();
    const ing = Number(r?.ingresos ?? 0);
    return ing > 0 ? Math.round((Number(r!.gastos) / ing) * 100) : 0;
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
