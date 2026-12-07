import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CategorySummary, MonthlySummary } from '../../core/models';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, FormsModule, MatCardModule, MatFormFieldModule, MatSelectModule, MatProgressBarModule, BaseChartDirective],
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
    forkJoin([this.api.summary(this.mes(), this.anio()), this.api.summaryByCategory(this.mes(), this.anio())]).subscribe({
      next: ([r, c]) => { this.resumen.set(r); this.porCategoria.set(c); this.loading.set(false); },
      error: () => { this.error.set('No se pudo cargar el resumen'); this.loading.set(false); },
    });
  }
}
