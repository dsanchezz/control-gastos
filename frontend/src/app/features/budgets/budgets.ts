import { CurrencyPipe, formatCurrency } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageModule } from 'primeng/message';
import { ProgressBarModule } from 'primeng/progressbar';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ESTADOS } from '../../core/budget-status';
import { apiError, Budget, BudgetList, Category } from '../../core/models';
import { BudgetDialog } from './budget-dialog';

@Component({
  selector: 'app-budgets',
  imports: [
    CurrencyPipe, FormsModule, ButtonModule, DatePickerModule, ProgressBarModule, TagModule, TooltipModule, SkeletonModule,
    MessageModule, BudgetDialog,
  ],
  styles: `
    .head-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 16px; margin-bottom: 16px; }
    @media (max-width: 640px) { .totals { grid-template-columns: 1fr 1fr; gap: 10px; } .totals .surface-pad { padding: 14px 16px; } }
    .totals .label { color: var(--app-muted); font-size: 0.85rem; font-weight: 500; }
    .totals .value { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.01em; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 16px; }
    .budget .top { display: flex; align-items: center; gap: 12px; }
    .budget .swatch { width: 36px; height: 36px; border-radius: 10px; flex: none; }
    .budget .name { flex: 1; min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .budget .amounts { display: flex; justify-content: space-between; align-items: baseline; margin: 16px 0 8px; }
    .budget .gastado { font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .budget .de { color: var(--app-muted); font-size: 0.9rem; margin-left: 0.35rem; }
    .budget .pct { font-weight: 600; font-variant-numeric: tabular-nums; }
    .budget .foot { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; font-size: 0.85rem; color: var(--app-muted); }
    :host ::ng-deep .budget .p-progressbar { height: 8px; border-radius: 99px; }
    .acciones { display: flex; }
    .empty-state { text-align: center; padding: 48px 16px; }
    .empty-state i { font-size: 2rem; color: var(--p-primary-color); }
    .empty-state h2 { margin: 12px 0 4px; font-size: 1.1rem; }
    .empty-state p { margin: 0 0 20px; color: var(--app-muted); }
    .empty-state .btns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Presupuestos</h1>
          <p>Límite de gasto por categoría para {{ nombreMes() }}. Te avisamos al llegar al 80 %.</p>
        </div>
        <div class="head-actions">
          <p-datepicker [(ngModel)]="periodo" (ngModelChange)="load()" view="month" dateFormat="MM yy" [readonlyInput]="true"
            [showIcon]="true" iconDisplay="input" inputId="periodo" ariaLabel="Mes" />
          <p-button label="Nuevo presupuesto" icon="pi pi-plus" (onClick)="open()" [disabled]="!disponibles().length && !!data()"
            [pTooltip]="!disponibles().length && data() ? 'Todas tus categorías de gasto ya tienen presupuesto este mes' : ''" />
        </div>
      </div>

      @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">{{ error() }}</p-message> }

      @if (!data()) {
        <div class="list">@for (_ of [1, 2, 3]; track $index) { <p-skeleton height="170px" borderRadius="14px" /> }</div>
      } @else if (data()!.items.length) {
        <div class="totals">
          <div class="surface surface-pad"><div class="label">Presupuestado</div><div class="value">{{ totales().limite | currency }}</div></div>
          <div class="surface surface-pad"><div class="label">Gastado</div><div class="value">{{ totales().gastado | currency }}</div></div>
          <div class="surface surface-pad">
            <div class="label">Disponible</div>
            <div class="value" [class.negativo]="totales().restante < 0">{{ totales().restante | currency }}</div>
          </div>
          <div class="surface surface-pad">
            <div class="label">Alertas</div>
            <div class="value" [class.negativo]="data()!.alertas > 0">{{ data()!.alertas }}</div>
          </div>
        </div>

        <div class="list">
          @for (b of data()!.items; track b.id) {
            <article class="surface surface-pad budget">
              <div class="top">
                <span class="swatch" [style.background]="b.color"></span>
                <span class="name">{{ b.categoria }}</span>
                <p-tag [value]="estados[b.estado].label" [icon]="estados[b.estado].icon" [severity]="estados[b.estado].severity" [rounded]="true" />
              </div>
              <div class="amounts">
                <span><span class="gastado">{{ b.gastado | currency }}</span> <span class="de">de {{ b.limite | currency }}</span></span>
                <span class="pct">{{ b.porcentaje }}%</span>
              </div>
              <p-progressbar [value]="barra(b)" [showValue]="false" [color]="estados[b.estado].color"
                [attr.aria-label]="b.categoria + ': ' + b.porcentaje + '% del límite'" />
              <div class="foot">
                <span>{{ +b.restante >= 0 ? 'Quedan ' + (b.restante | currency) : 'Excedido por ' + (exceso(b) | currency) }}</span>
                <span class="acciones">
                  <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" severity="secondary" (onClick)="open(b)" ariaLabel="Editar límite" pTooltip="Editar límite" />
                  <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" (onClick)="remove(b)" ariaLabel="Eliminar" pTooltip="Eliminar" />
                </span>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="surface empty-state">
          <i class="pi pi-bullseye"></i>
          <h2>Sin presupuestos en {{ nombreMes() }}</h2>
          <p>Define cuánto quieres gastar como máximo en cada categoría y sigue tu avance durante el mes.</p>
          <div class="btns">
            @if (anterior()?.items?.length) {
              <p-button [label]="'Copiar los ' + anterior()!.items.length + ' del mes anterior'" icon="pi pi-copy" [outlined]="true"
                [loading]="copiando()" (onClick)="copiarAnterior()" />
            }
            <p-button label="Crear presupuesto" icon="pi pi-plus" (onClick)="open()" [disabled]="!disponibles().length" />
          </div>
        </div>
      }
    </div>

    <app-budget-dialog [(visible)]="dialogVisible" [budget]="editing()" [disponibles]="disponibles()" [mes]="mes()" [anio]="anio()"
      (saved)="onSaved()" />
  `,
})
export class Budgets {
  private api = inject(ApiService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);
  private locale = inject(LOCALE_ID);

  estados = ESTADOS;
  periodo = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  private sel = signal(this.periodo);
  mes = computed(() => this.sel().getMonth() + 1);
  anio = computed(() => this.sel().getFullYear());
  nombreMes = computed(() => this.sel().toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }));

  data = signal<BudgetList | null>(null);
  anterior = signal<BudgetList | null>(null);
  categorias = signal<Category[]>([]);
  error = signal('');
  copiando = signal(false);

  dialogVisible = false;
  editing = signal<Budget | null>(null);

  /** Categorías de gasto sin presupuesto en el mes elegido. */
  disponibles = computed(() => {
    const usadas = new Set(this.data()?.items.map((b) => b.categoryId));
    return this.categorias().filter((c) => c.tipo === 'GASTO' && !usadas.has(c.id));
  });

  totales = computed(() => {
    const items = this.data()?.items ?? [];
    const limite = items.reduce((a, b) => a + Number(b.limite), 0);
    const gastado = items.reduce((a, b) => a + Number(b.gastado), 0);
    return { limite, gastado, restante: limite - gastado };
  });

  constructor() {
    this.api.categories().subscribe((c) => this.categorias.set(c));
    this.load();
  }

  load() {
    this.sel.set(this.periodo);
    this.data.set(null);
    this.anterior.set(null);
    this.error.set('');
    this.api.budgets(this.mes(), this.anio()).subscribe({
      next: (r) => {
        this.data.set(r);
        // Mes vacío: ofrece copiar los del mes anterior.
        if (!r.items.length) {
          const prev = new Date(this.anio(), this.mes() - 2, 1);
          this.api.budgets(prev.getMonth() + 1, prev.getFullYear()).subscribe((p) => this.anterior.set(p));
        }
      },
      error: () => this.error.set('No se pudieron cargar los presupuestos'),
    });
  }

  /** La barra se llena hasta 100 %; el exceso se indica con el estado y el texto. */
  barra(b: Budget) { return Math.min(b.porcentaje, 100); }
  exceso(b: Budget) { return Math.abs(Number(b.restante)); }

  open(b?: Budget) { this.editing.set(b ?? null); this.dialogVisible = true; }

  onSaved() {
    this.toast.add({ severity: 'success', summary: this.editing() ? 'Límite actualizado' : 'Presupuesto creado', life: 2500 });
    this.load();
  }

  copiarAnterior() {
    const prev = this.anterior()?.items ?? [];
    this.copiando.set(true);
    forkJoin(
      prev.map((b) => this.api.saveBudget({ categoryId: b.categoryId, mes: this.mes(), anio: this.anio(), limite: Number(b.limite) })),
    ).subscribe({
      next: () => {
        this.copiando.set(false);
        this.toast.add({ severity: 'success', summary: `Se copiaron ${prev.length} presupuestos`, life: 2500 });
        this.load();
      },
      error: (e) => {
        this.copiando.set(false);
        this.toast.add({ severity: 'error', summary: apiError(e, 'No se pudieron copiar todos los presupuestos'), life: 4000 });
        this.load();
      },
    });
  }

  remove(b: Budget) {
    this.confirm.confirm({
      header: 'Eliminar presupuesto',
      message: `¿Eliminar el presupuesto de ${b.categoria} (${formatCurrency(Number(b.limite), this.locale, '$')})? Tus movimientos no se borran.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () =>
        this.api.deleteBudget(b.id).subscribe({
          next: () => { this.toast.add({ severity: 'success', summary: 'Presupuesto eliminado', life: 2500 }); this.load(); },
          error: (e) => this.toast.add({ severity: 'error', summary: apiError(e, 'No se pudo eliminar'), life: 4000 }),
        }),
    });
  }
}
