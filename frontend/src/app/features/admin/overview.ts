import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SkeletonModule } from 'primeng/skeleton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ApiService } from '../../core/api.service';
import { AdminSummary, AdminTransaction, AdminUser, apiError, Category, TxType } from '../../core/models';
import { ThemeService, toIsoDate } from '../../core/theme';
import { ViewportService } from '../../core/viewport';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

@Component({
  selector: 'app-admin-overview',
  imports: [
    FormsModule, CurrencyPipe, DatePipe, DatePickerModule, ButtonModule, MessageModule, PaginatorModule, SelectModule,
    SelectButtonModule, SkeletonModule, TableModule,
  ],
  styles: `
    .totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 16px; margin-bottom: 16px; }
    .totals > * { min-width: 0; }
    @media (max-width: 640px) {
      .totals { grid-template-columns: 1fr 1fr; gap: 10px; } .totals .surface-pad { padding: 14px 16px; }
      .totals .value { font-size: 1.1rem; overflow-wrap: anywhere; }
    }
    .totals .label { color: var(--app-muted); font-size: 0.85rem; font-weight: 500; }
    .totals .value { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.01em; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .totals .value small { font-size: 0.85rem; font-weight: 500; color: var(--app-muted); }
    .categorias { margin-bottom: 16px; }
    .surface-head .sub { display: block; font-size: 0.8rem; color: var(--app-muted); font-weight: 500; margin-top: 2px; }
    ol.ranking { list-style: none; margin: 4px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 14px 32px; }
    ol.ranking li { display: grid; grid-template-columns: 1fr auto auto; align-items: baseline; gap: 4px 12px; font-size: 0.9rem; }
    ol.ranking .name { font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ol.ranking .pct { color: var(--app-muted); font-size: 0.8rem; width: 46px; text-align: right; font-variant-numeric: tabular-nums; }
    ol.ranking .track { grid-column: 1 / -1; height: 8px; border-radius: 99px; background: var(--serie-track); overflow: hidden; }
    ol.ranking .fill { height: 100%; border-radius: 99px; background: var(--serie-gastos); min-width: 4px; }
    .seccion { margin: 28px 0 12px; font-size: 1.1rem; font-weight: 600; }
    .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--app-border); }
    .filters .grow { flex: 1 1 200px; max-width: 260px; }
    .filters .spacer { flex: 1; }
    @media (max-width: 640px) { .filters { padding: 14px 16px; } .filters .grow { max-width: none; flex-basis: 100%; } }
    .cat { display: inline-flex; align-items: center; gap: 8px; font-weight: 500; }
    .nota { color: var(--app-muted); max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .quien { display: grid; line-height: 1.25; }
    .quien small { color: var(--app-muted); font-size: 0.78rem; }
    .monto { font-weight: 600; }
    .dia { margin: 0; padding: 14px 16px 6px; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--app-muted); }
    ul.lista { list-style: none; margin: 0; padding: 0; }
    ul.lista li {
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px;
      min-height: 60px; box-sizing: border-box; padding: 10px 16px; border-top: 1px solid var(--app-border);
    }
    ul.lista .txt { min-width: 0; display: grid; gap: 2px; }
    ul.lista .txt strong { font-weight: 500; font-size: 0.95rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ul.lista .txt small { color: var(--app-muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cargando { display: grid; gap: 10px; padding: 16px; }
  `,
  template: `
    <div class="page" [style.--serie-gastos]="colores().gastos" [style.--serie-track]="colores().track">
      <div class="page-header">
        <div>
          <h1>Resumen global</h1>
          <p>Todos los usuarios · {{ nombreMes() }}</p>
        </div>
        <p-datepicker [(ngModel)]="periodo" (ngModelChange)="cargarResumen()" view="month" dateFormat="MM yy" [readonlyInput]="true"
          [showIcon]="true" iconDisplay="input" [maxDate]="hoy" ariaLabel="Mes" />
      </div>

      @if (errorResumen()) {
        <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">
          {{ errorResumen() }} <p-button label="Reintentar" [text]="true" size="small" (onClick)="cargarResumen()" />
        </p-message>
      }

      @if (resumen(); as r) {
        <div class="totals">
          <div class="surface surface-pad">
            <div class="label">Usuarios activos</div>
            <div class="value">{{ r.usuarios.activos }} <small>de {{ r.usuarios.total }}</small></div>
          </div>
          <div class="surface surface-pad"><div class="label">Ingresos</div><div class="value">{{ r.ingresos | currency }}</div></div>
          <div class="surface surface-pad"><div class="label">Gastos</div><div class="value">{{ r.gastos | currency }}</div></div>
          <div class="surface surface-pad">
            <div class="label">Balance</div>
            <div class="value" [class.negativo]="+r.balance < 0">{{ r.balance | currency }}</div>
          </div>
          <div class="surface surface-pad"><div class="label">Movimientos</div><div class="value">{{ r.movimientos }}</div></div>
        </div>

        <section class="surface surface-pad categorias">
          <div class="surface-head">
            <h2>Gasto por categoría <span class="sub">Lo que gastaron todos los usuarios en {{ nombreMes() }}</span></h2>
          </div>
          @if (ranking().length) {
            <ol class="ranking">
              @for (i of ranking(); track i.categoryId) {
                <li>
                  <span class="name">{{ i.nombre }}</span>
                  <span class="num">{{ i.total | currency }}</span>
                  <span class="pct">{{ i.porcentaje }}%</span>
                  <span class="track" aria-hidden="true"><span class="fill" [style.width.%]="i.ancho" style="display:block"></span></span>
                </li>
              }
            </ol>
          } @else {
            <div class="empty"><i class="pi pi-chart-bar"></i>Nadie registró gastos en {{ nombreMes() }}.</div>
          }
        </section>
      } @else if (!errorResumen()) {
        <div class="totals">@for (n of [1, 2, 3, 4, 5]; track n) { <p-skeleton height="84px" /> }</div>
        <p-skeleton height="180px" styleClass="mb-3" />
      }

      <h2 class="seccion">Movimientos de todos los usuarios</h2>
      @if (error()) {
        <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">
          {{ error() }} <p-button label="Reintentar" [text]="true" size="small" (onClick)="load()" />
        </p-message>
      }
      <div class="surface">
        <div class="filters">
          <p-select class="grow" [options]="usuarios()" [(ngModel)]="usuario" (ngModelChange)="reload()" optionLabel="nombre" optionValue="id"
            placeholder="Todos los usuarios" [showClear]="true" [filter]="true" filterBy="nombre,email" [fluid]="true" ariaLabel="Usuario">
            <ng-template #item let-u><span class="quien">{{ u.nombre }}<small>{{ u.email }}</small></span></ng-template>
          </p-select>
          <p-datepicker class="grow" [(ngModel)]="rango" (ngModelChange)="rangoCambio()" selectionMode="range" dateFormat="dd/mm/yy"
            placeholder="Periodo" [showIcon]="true" iconDisplay="input" [showButtonBar]="true" [readonlyInput]="true" [fluid]="true"
            ariaLabel="Periodo" />
          <p-selectbutton [options]="tipos" [(ngModel)]="tipo" (ngModelChange)="reload()" optionLabel="label" optionValue="value"
            [allowEmpty]="false" aria-label="Tipo" />
          <p-select class="grow" [options]="categorias()" [(ngModel)]="categoria" (ngModelChange)="reload()" optionLabel="nombre"
            optionValue="id" placeholder="Todas las categorías" [showClear]="true" [filter]="true" filterBy="nombre" [fluid]="true"
            ariaLabel="Categoría">
            <ng-template #item let-c><span class="cat"><span class="dot" [style.background]="c.color"></span>{{ c.nombre }}</span></ng-template>
          </p-select>
          <span class="spacer"></span>
          @if (hayFiltros()) { <p-button label="Limpiar" icon="pi pi-filter-slash" [text]="true" severity="secondary" (onClick)="limpiar()" /> }
        </div>

        @if (viewport.movil()) {
          @if (loading() && !items().length) {
            <div class="cargando">@for (n of [1, 2, 3, 4, 5]; track n) { <p-skeleton height="48px" /> }</div>
          } @else if (!items().length) {
            <div class="empty"><i class="pi pi-inbox"></i>No hay movimientos con estos filtros.</div>
          } @else {
            @for (g of porDia(); track g.fecha) {
              <h3 class="dia">{{ g.fecha | date: 'EEEE d MMM' : 'UTC' }}</h3>
              <ul class="lista">
                @for (t of g.items; track t.id) {
                  <li>
                    <span class="dot" [style.background]="t.category.color"></span>
                    <span class="txt">
                      <strong>{{ t.category.nombre }}</strong>
                      <small>{{ t.user.nombre }}{{ t.nota ? ' · ' + t.nota : '' }}</small>
                    </span>
                    <span class="num monto" [class.ingreso]="t.tipo === 'INGRESO'" [class.gasto]="t.tipo === 'GASTO'">
                      {{ t.tipo === 'GASTO' ? '−' : '+' }}{{ t.monto | currency }}
                    </span>
                  </li>
                }
              </ul>
            }
          }
          @if (total() > rows) {
            <p-paginator [first]="first" [rows]="rows" [totalRecords]="total()" (onPageChange)="onPage($event)"
              [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} de {totalRecords}" [showPageLinks]="false"
              [showFirstLastIcon]="false" />
          }
        } @else {
          <p-table [value]="items()" [lazy]="true" (onLazyLoad)="onLazy($event)" [paginator]="true" [rows]="rows" [(first)]="first"
            [totalRecords]="total()" [loading]="loading()" [rowsPerPageOptions]="[10, 20, 50]" dataKey="id"
            [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} de {totalRecords}">
            <ng-template #header>
              <tr><th>Fecha</th><th>Usuario</th><th>Categoría</th><th>Nota</th><th class="num">Monto</th></tr>
            </ng-template>
            <ng-template #body let-t>
              <tr>
                <td>{{ t.fecha | date: 'dd MMM yyyy' : 'UTC' }}</td>
                <td><span class="quien">{{ t.user.nombre }}<small>{{ t.user.email }}</small></span></td>
                <td><span class="cat"><span class="dot" [style.background]="t.category.color"></span>{{ t.category.nombre }}</span></td>
                <td class="nota" [title]="t.nota ?? ''">{{ t.nota }}</td>
                <td class="num monto" [class.ingreso]="t.tipo === 'INGRESO'" [class.gasto]="t.tipo === 'GASTO'">
                  {{ t.tipo === 'GASTO' ? '−' : '+' }}{{ t.monto | currency }}
                </td>
              </tr>
            </ng-template>
            <ng-template #emptymessage>
              <tr><td colspan="5"><div class="empty"><i class="pi pi-inbox"></i>No hay movimientos con estos filtros.</div></td></tr>
            </ng-template>
          </p-table>
        }
      </div>
    </div>
  `,
})
export class AdminOverview {
  private api = inject(ApiService);
  private theme = inject(ThemeService);
  viewport = inject(ViewportService);

  readonly hoy = new Date();
  periodo = new Date(this.hoy.getFullYear(), this.hoy.getMonth(), 1);
  private mesSel = signal(this.periodo);
  nombreMes = computed(() => `${MESES[this.mesSel().getMonth()]} ${this.mesSel().getFullYear()}`);

  // Mismos tonos que el gasto por categoría del dashboard.
  colores = computed(() =>
    this.theme.dark() ? { gastos: '#ec66a6', track: 'rgba(236,102,166,0.14)' } : { gastos: '#9d174d', track: '#fce7f3' },
  );

  resumen = signal<AdminSummary | null>(null);
  errorResumen = signal('');
  ranking = computed(() => {
    const items = [...(this.resumen()?.gastoPorCategoria ?? [])].sort((a, b) => Number(b.total) - Number(a.total));
    const max = Math.max(...items.map((i) => Number(i.total)), 1);
    return items.map((i) => ({ ...i, ancho: (Number(i.total) / max) * 100 }));
  });

  tipos = [{ label: 'Todos', value: '' }, { label: 'Ingresos', value: 'INGRESO' }, { label: 'Gastos', value: 'GASTO' }];
  usuario: string | null = null;
  rango: Date[] | null = null;
  tipo: TxType | '' = '';
  categoria: string | null = null;
  first = 0;
  rows = 20;

  usuarios = signal<AdminUser[]>([]);
  categorias = signal<Category[]>([]);
  items = signal<AdminTransaction[]>([]);
  total = signal(0);
  loading = signal(false);
  error = signal('');

  porDia = computed(() => {
    const grupos: { fecha: string; items: AdminTransaction[] }[] = [];
    for (const t of this.items()) {
      const fecha = t.fecha.slice(0, 10);
      const g = grupos.at(-1);
      if (g?.fecha === fecha) g.items.push(t); else grupos.push({ fecha, items: [t] });
    }
    return grupos;
  });

  constructor() {
    this.cargarResumen();
    // Solo categorías globales: las personales de cada usuario no aparecen en este filtro.
    this.api.categories().subscribe((c) => this.categorias.set(c.filter((x) => x.userId === null)));
    this.api.adminUsers('', 1, 100).subscribe((r) => this.usuarios.set(r.items));
    effect(() => { if (this.viewport.movil()) untracked(() => this.load()); });
  }

  cargarResumen() {
    this.mesSel.set(this.periodo);
    this.resumen.set(null);
    this.errorResumen.set('');
    this.api.adminSummary(this.periodo.getMonth() + 1, this.periodo.getFullYear()).subscribe({
      next: (r) => this.resumen.set(r),
      error: (e) => this.errorResumen.set(apiError(e, 'No se pudo cargar el resumen')),
    });
  }

  hayFiltros() { return !!(this.usuario || this.rango?.length || this.tipo || this.categoria); }

  onLazy(e: TableLazyLoadEvent) {
    this.first = e.first ?? 0;
    this.rows = e.rows ?? this.rows;
    this.load();
  }

  onPage(e: PaginatorState) { this.first = e.first ?? 0; this.load(); }

  load() {
    this.loading.set(true);
    this.error.set('');
    const [desde, hasta] = this.rango ?? [];
    this.api
      .adminTransactions({
        userId: this.usuario ?? undefined,
        desde: desde ? toIsoDate(desde) : undefined,
        hasta: hasta ? toIsoDate(hasta) : desde ? toIsoDate(desde) : undefined,
        tipo: this.tipo,
        categoria: this.categoria ?? undefined,
        page: Math.floor(this.first / this.rows) + 1,
        limit: this.rows,
      })
      .subscribe({
        next: (r) => { this.items.set(r.items); this.total.set(r.total); this.loading.set(false); },
        error: (e) => { this.error.set(apiError(e, 'No se pudieron cargar los movimientos')); this.loading.set(false); },
      });
  }

  reload() { this.first = 0; this.load(); }
  rangoCambio() { if (!this.rango || this.rango[1]) this.reload(); }
  limpiar() { this.usuario = null; this.rango = null; this.tipo = ''; this.categoria = null; this.reload(); }
}
