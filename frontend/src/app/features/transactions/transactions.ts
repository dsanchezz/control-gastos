import { CurrencyPipe, DatePipe, formatCurrency } from '@angular/common';
import { Component, LOCALE_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageModule } from 'primeng/message';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SkeletonModule } from 'primeng/skeleton';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { ApiService } from '../../core/api.service';
import { Account, apiError, Category, Transaction, TxType } from '../../core/models';
import { toIsoDate } from '../../core/theme';
import { ViewportService } from '../../core/viewport';
import { RegistroRapido } from '../../core/registro-rapido';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TransactionDialog } from './transaction-dialog';

@Component({
  selector: 'app-transactions',
  imports: [
    FormsModule, CurrencyPipe, DatePipe, TableModule, ButtonModule, DatePickerModule, SelectModule, SelectButtonModule,
    TooltipModule, MessageModule, PaginatorModule, SkeletonModule, TransactionDialog,
  ],
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--app-border); }
    .filters .grow { flex: 1 1 220px; max-width: 280px; }
    .filters .spacer { flex: 1; }
    @media (max-width: 640px) { .filters { padding: 14px 16px; } .filters .grow { max-width: none; flex-basis: 100%; } }
    .cat { display: inline-flex; align-items: center; gap: 8px; font-weight: 500; }
    .nota { color: var(--app-muted); max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .monto { font-weight: 600; }
    .acciones { width: 96px; text-align: right; white-space: nowrap; }
    @media (max-width: 900px) { .registrar { display: none; } } /* en compacto lo cubre el botón flotante */

    /* Teléfono: lista agrupada por día; tocar una fila la edita. */
    .dia { margin: 0; padding: 14px 16px 6px; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--app-muted); }
    ul.lista { list-style: none; margin: 0; padding: 0; }
    .fila {
      all: unset; box-sizing: border-box; width: 100%; min-height: 60px; cursor: pointer;
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 10px 16px;
      border-top: 1px solid var(--app-border);
    }
    .fila:active { background: var(--p-content-hover-background); }
    .fila:focus-visible { outline: 2px solid var(--p-primary-color); outline-offset: -2px; border-radius: 8px; }
    .fila .txt { min-width: 0; display: grid; gap: 2px; }
    .fila .txt strong { font-weight: 500; font-size: 0.95rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fila .txt small { color: var(--app-muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fila .monto { font-size: 0.98rem; }
    .cargando { display: grid; gap: 10px; padding: 16px; }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Movimientos</h1>
          <p>{{ total() }} movimiento{{ total() === 1 ? '' : 's' }} con los filtros actuales</p>
        </div>
        <p-button class="registrar" label="Registrar movimiento" icon="pi pi-plus" (onClick)="registro.abrir()" pTooltip="Atajo: N"
          tooltipPosition="left" />
      </div>

      @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">{{ error() }}</p-message> }

      <div class="surface">
        <div class="filters">
          <p-datepicker class="grow" [(ngModel)]="rango" (ngModelChange)="rangoCambio()" selectionMode="range" dateFormat="dd/mm/yy"
            placeholder="Periodo" [showIcon]="true" iconDisplay="input" [showButtonBar]="true" [readonlyInput]="true" [fluid]="true"
            ariaLabel="Periodo" />
          <p-selectbutton [options]="tipos" [(ngModel)]="tipo" (ngModelChange)="reload()" optionLabel="label" optionValue="value"
            [allowEmpty]="false" aria-label="Tipo" />
          <p-select class="grow" [options]="categories()" [(ngModel)]="categoria" (ngModelChange)="reload()" optionLabel="nombre"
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
              <h2 class="dia">{{ g.fecha | date: 'EEEE d MMM' : 'UTC' }}</h2>
              <ul class="lista">
                @for (t of g.items; track t.id) {
                  <li>
                    <button type="button" class="fila" (click)="open(t)"
                      [attr.aria-label]="'Editar ' + t.category.nombre + ', ' + (t.tipo === 'GASTO' ? 'gasto' : 'ingreso') + ' de ' + (t.monto | currency)">
                      <span class="dot" [style.background]="t.category.color"></span>
                      <span class="txt">
                        <strong>{{ t.category.nombre }}</strong>
                        @if (t.nota) { <small>{{ t.nota }}</small> }
                      </span>
                      <span class="num monto" [class.ingreso]="t.tipo === 'INGRESO'" [class.gasto]="t.tipo === 'GASTO'">
                        {{ t.tipo === 'GASTO' ? '−' : '+' }}{{ t.monto | currency }}
                      </span>
                    </button>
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
          [totalRecords]="total()" [loading]="loading()" [rowsPerPageOptions]="[10, 20, 50]" [rowHover]="true" dataKey="id"
          [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} de {totalRecords}">
          <ng-template #header>
            <tr><th>Fecha</th><th>Categoría</th><th>Nota</th><th>Cuenta</th><th class="num">Monto</th><th class="acciones"></th></tr>
          </ng-template>
          <ng-template #body let-t>
            <tr>
              <td>{{ t.fecha | date: 'dd MMM yyyy' : 'UTC' }}</td>
              <td><span class="cat"><span class="dot" [style.background]="t.category.color"></span>{{ t.category.nombre }}</span></td>
              <td class="nota" [title]="t.nota ?? ''">{{ t.nota }}</td>
              <td class="muted">{{ t.account.nombre }}</td>
              <td class="num monto" [class.ingreso]="t.tipo === 'INGRESO'" [class.gasto]="t.tipo === 'GASTO'">
                {{ t.tipo === 'GASTO' ? '−' : '+' }}{{ t.monto | currency }}
              </td>
              <td class="acciones">
                <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" severity="secondary" (onClick)="open(t)" ariaLabel="Editar" pTooltip="Editar" />
                <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" (onClick)="remove(t)" ariaLabel="Eliminar" pTooltip="Eliminar" />
              </td>
            </tr>
          </ng-template>
          <ng-template #emptymessage>
            <tr><td colspan="6"><div class="empty"><i class="pi pi-inbox"></i>No hay movimientos con estos filtros.</div></td></tr>
          </ng-template>
        </p-table>
        }
      </div>
    </div>

    <app-transaction-dialog [(visible)]="dialogVisible" [tx]="editing()" [accounts]="accounts()" [categories]="categories()"
      (saved)="onSaved()" (eliminar)="remove($event)" />
  `,
})
export class Transactions {
  private api = inject(ApiService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);
  private locale = inject(LOCALE_ID);
  viewport = inject(ViewportService);
  registro = inject(RegistroRapido);

  tipos = [{ label: 'Todos', value: '' }, { label: 'Ingresos', value: 'INGRESO' }, { label: 'Gastos', value: 'GASTO' }];
  rango: Date[] | null = null;
  tipo: TxType | '' = '';
  categoria: string | null = null;
  first = 0;
  rows = 20;

  items = signal<Transaction[]>([]);
  total = signal(0);
  loading = signal(false);
  error = signal('');
  categories = signal<Category[]>([]);
  accounts = signal<Account[]>([]);

  dialogVisible = false;
  editing = signal<Transaction | null>(null);

  /** Movimientos de la página agrupados por fecha (ya vienen ordenados de más reciente a más antiguo). */
  porDia = computed(() => {
    const grupos: { fecha: string; items: Transaction[] }[] = [];
    for (const t of this.items()) {
      const fecha = t.fecha.slice(0, 10);
      const g = grupos.at(-1);
      if (g?.fecha === fecha) g.items.push(t); else grupos.push({ fecha, items: [t] });
    }
    return grupos;
  });

  constructor() {
    this.api.categories().subscribe((c) => this.categories.set(c));
    this.api.accounts().subscribe((a) => this.accounts.set(a));
    // En el teléfono no hay p-table que dispare la carga perezosa: se carga al entrar en ese modo.
    effect(() => { if (this.viewport.movil()) untracked(() => this.load()); });
    this.registro.registrado$.pipe(takeUntilDestroyed()).subscribe(() => this.load());
  }

  onPage(e: PaginatorState) {
    this.first = e.first ?? 0;
    this.load();
  }

  hayFiltros() { return !!(this.rango?.length || this.tipo || this.categoria); }

  onLazy(e: TableLazyLoadEvent) {
    this.first = e.first ?? 0;
    this.rows = e.rows ?? this.rows;
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    const [desde, hasta] = this.rango ?? [];
    this.api
      .transactions({
        desde: desde ? toIsoDate(desde) : undefined,
        hasta: hasta ? toIsoDate(hasta) : desde ? toIsoDate(desde) : undefined,
        tipo: this.tipo,
        categoria: this.categoria ?? undefined,
        page: Math.floor(this.first / this.rows) + 1,
        limit: this.rows,
      })
      .subscribe({
        next: (r) => { this.items.set(r.items); this.total.set(r.total); this.loading.set(false); },
        error: () => { this.error.set('No se pudieron cargar los movimientos'); this.loading.set(false); },
      });
  }

  /** Vuelve a la primera página con los filtros actuales. */
  reload() { this.first = 0; this.load(); }

  // En modo rango el calendario emite al elegir la primera fecha: espera a tener las dos (o a que se limpie).
  rangoCambio() { if (!this.rango || this.rango[1]) this.reload(); }

  limpiar() { this.rango = null; this.tipo = ''; this.categoria = null; this.reload(); }

  /** Edición (el alta va por el registro rápido del shell). */
  open(t: Transaction) { this.editing.set(t); this.dialogVisible = true; }

  onSaved() {
    this.toast.add({ severity: 'success', summary: 'Movimiento actualizado', life: 2500 });
    this.load();
  }

  remove(t: Transaction) {
    this.confirm.confirm({
      header: 'Eliminar movimiento',
      message: `¿Eliminar el movimiento de ${t.category.nombre} por ${formatCurrency(Number(t.monto), this.locale, '$')}? Esta acción no se puede deshacer.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () =>
        this.api.deleteTransaction(t.id).subscribe({
          next: () => {
            // Si era el último de la página, retrocede una.
            if (this.items().length === 1 && this.first > 0) this.first -= this.rows;
            this.toast.add({ severity: 'success', summary: 'Movimiento eliminado', life: 2500 });
            this.load();
          },
          error: (e) => this.toast.add({ severity: 'error', summary: apiError(e, 'No se pudo eliminar'), life: 4000 }),
        }),
    });
  }
}
