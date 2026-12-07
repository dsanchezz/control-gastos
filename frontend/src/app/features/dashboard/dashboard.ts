import { CurrencyPipe, formatCurrency } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CategorySummary, MonthlySummary, Trend } from '../../core/models';

/** Meses que muestra la gráfica de tendencia. */
const MESES_TENDENCIA = 6;
/** Serie 1 y 2 de la paleta categórica validada (azul / naranja, seguras para daltonismo). */
const COLOR_INGRESOS = '#257de0';
const COLOR_GASTOS = '#f47230';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatSelectModule, MatProgressBarModule, BaseChartDirective],
  styles: `
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .label { color: var(--mat-sys-on-surface-variant); font-size: 14px; }
    .value { font-size: 28px; margin-top: 4px; }
    .periodo { display: flex; gap: 12px; }
    .chart { max-width: 360px; margin: 0 auto; }
    .empty { text-align: center; color: var(--mat-sys-on-surface-variant); padding: 24px; }
    ul.legend { list-style: none; padding: 0; margin: 16px 0 0; }
    ul.legend li { display: flex; align-items: center; gap: 8px; padding: 4px 0; }
    .dot { width: 12px; height: 12px; border-radius: 50%; }
    .legend .name { flex: 1; }
    .trend-card { margin-top: 16px; }
    .trend-chart { position: relative; height: 280px; }
    .trend-head { display: flex; align-items: center; justify-content: space-between; width: 100%; }
    table.datos { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 14px; }
    table.datos th, table.datos td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--mat-sys-outline-variant); }
    table.datos td.num, table.datos th.num { text-align: right; white-space: nowrap; }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Dashboard</h1>
        <div class="periodo">
          <mat-form-field subscriptSizing="dynamic">
            <mat-label>Mes</mat-label>
            <mat-select [ngModel]="mes()" (ngModelChange)="mes.set($event); load()">
              @for (m of meses; track $index) { <mat-option [value]="$index + 1">{{ m }}</mat-option> }
            </mat-select>
          </mat-form-field>
          <mat-form-field subscriptSizing="dynamic">
            <mat-label>Año</mat-label>
            <mat-select [ngModel]="anio()" (ngModelChange)="anio.set($event); load()">
              @for (a of anios; track a) { <mat-option [value]="a">{{ a }}</mat-option> }
            </mat-select>
          </mat-form-field>
        </div>
      </div>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (error()) { <p class="gasto">{{ error() }}</p> }

      @if (resumen(); as r) {
        <div class="stats">
          <mat-card><mat-card-content>
            <div class="label">Ingresos</div>
            <div class="value ingreso">{{ r.ingresos | currency }}</div>
          </mat-card-content></mat-card>
          <mat-card><mat-card-content>
            <div class="label">Gastos</div>
            <div class="value gasto">{{ r.gastos | currency }}</div>
          </mat-card-content></mat-card>
          <mat-card><mat-card-content>
            <div class="label">Balance</div>
            <div class="value" [class.ingreso]="+r.balance >= 0" [class.gasto]="+r.balance < 0">{{ r.balance | currency }}</div>
          </mat-card-content></mat-card>
        </div>
      }

      <mat-card>
        <mat-card-header><mat-card-title>Gasto por categoría</mat-card-title></mat-card-header>
        <mat-card-content>
          @if (porCategoria(); as c) {
            @if (c.items.length) {
              <div class="chart"><canvas baseChart [data]="chartData()" [type]="'doughnut'" [options]="chartOptions"></canvas></div>
              <ul class="legend">
                @for (i of c.items; track i.categoryId) {
                  <li>
                    <span class="dot" [style.background]="i.color"></span>
                    <span class="name">{{ i.nombre }}</span>
                    <span>{{ i.total | currency }} · {{ i.porcentaje }}%</span>
                  </li>
                }
              </ul>
            } @else {
              <p class="empty">Sin gastos registrados en este periodo.</p>
            }
          }
        </mat-card-content>
      </mat-card>

      <mat-card class="trend-card">
        <mat-card-header>
          <div class="trend-head">
            <mat-card-title>Tendencia de los últimos {{ mesesTendencia }} meses</mat-card-title>
            <button mat-button (click)="verTabla.set(!verTabla())">{{ verTabla() ? 'Ver gráfica' : 'Ver tabla' }}</button>
          </div>
        </mat-card-header>
        <mat-card-content>
          @if (tendencia(); as t) {
            @if (verTabla()) {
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
            } @else {
              <div class="trend-chart">
                <canvas baseChart [data]="trendData()" [type]="'bar'" [options]="trendOptions"
                  role="img" [attr.aria-label]="'Ingresos y gastos de los últimos ' + mesesTendencia + ' meses. Usa Ver tabla para leer los valores.'"></canvas>
              </div>
            }
          }
        </mat-card-content>
      </mat-card>
    </div>
  `,
})
export class Dashboard {
  private api = inject(ApiService);

  meses = MESES;
  anios = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);
  mes = signal(new Date().getMonth() + 1);
  anio = signal(new Date().getFullYear());

  loading = signal(false);
  error = signal('');
  resumen = signal<MonthlySummary | null>(null);
  porCategoria = signal<CategorySummary | null>(null);

  private locale = inject(LOCALE_ID);
  mesesTendencia = MESES_TENDENCIA;
  tendencia = signal<Trend | null>(null);
  verTabla = signal(false);

  private money = (v: number) => formatCurrency(v, this.locale, '$');

  trendOptions: ChartConfiguration<'bar'>['options'] = {
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', align: 'end', labels: { usePointStyle: true, pointStyle: 'rectRounded' } },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${this.money(ctx.parsed.y ?? 0)}`,
          footer: (items) => {
            const i = this.tendencia()?.items[items[0]?.dataIndex ?? -1];
            return i ? `Balance: ${this.money(Number(i.balance))}` : '';
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: 'rgba(0, 0, 0, 0.06)' },
        ticks: { callback: (v) => this.money(Number(v)).replace(/\.00$/, '') },
      },
    },
  };

  trendData = computed<ChartConfiguration<'bar'>['data']>(() => {
    const items = this.tendencia()?.items ?? [];
    const bar = { borderRadius: 4, borderSkipped: 'start' as const, maxBarThickness: 28, categoryPercentage: 0.6, barPercentage: 0.9 };
    return {
      labels: items.map((i) => `${MESES[i.mes - 1].slice(0, 3)} ${String(i.anio).slice(2)}`),
      datasets: [
        { ...bar, label: 'Ingresos', data: items.map((i) => Number(i.ingresos)), backgroundColor: COLOR_INGRESOS },
        { ...bar, label: 'Gastos', data: items.map((i) => Number(i.gastos)), backgroundColor: COLOR_GASTOS },
      ],
    };
  });

  chartOptions: ChartConfiguration<'doughnut'>['options'] = { plugins: { legend: { display: false } } };
  chartData = computed<ChartConfiguration<'doughnut'>['data']>(() => {
    const items = this.porCategoria()?.items ?? [];
    return {
      labels: items.map((i) => i.nombre),
      datasets: [{ data: items.map((i) => Number(i.total)), backgroundColor: items.map((i) => i.color) }],
    };
  });

  constructor() { this.load(); }

  load() {
    this.loading.set(true);
    this.error.set('');
    forkJoin([
      this.api.summary(this.mes(), this.anio()),
      this.api.summaryByCategory(this.mes(), this.anio()),
      this.api.trend(MESES_TENDENCIA, this.mes(), this.anio()),
    ]).subscribe({
      next: ([r, c, t]) => {
        this.resumen.set(r);
        this.porCategoria.set(c);
        this.tendencia.set(t);
        this.loading.set(false);
      },
      error: () => { this.error.set('No se pudo cargar el resumen'); this.loading.set(false); },
    });
  }
}
