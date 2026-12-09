import { Component, computed, inject, signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { apiError, Category, TxType } from '../../core/models';
import { CategoryDialog } from './category-dialog';

@Component({
  selector: 'app-categories',
  imports: [ButtonModule, TagModule, TooltipModule, MessageModule, SkeletonModule, CategoryDialog],
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); gap: 16px; align-items: start; }
    .count { color: var(--app-muted); font-weight: 500; margin-left: 6px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 12px; padding: 10px 4px; border-top: 1px solid var(--app-border); }
    li:first-child { border-top: none; }
    .swatch { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; flex: none; }
    .swatch i { color: #fff; font-size: 0.85rem; }
    .name { flex: 1; min-width: 0; font-weight: 500; overflow-wrap: anywhere; }
    .lock { color: var(--app-muted); width: 40px; flex: none; text-align: center; }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Categorías</h1>
          <p>Las globales las comparte toda la app{{ auth.isAdmin() ? '; como administrador puedes editarlas.' : ' y solo un administrador puede modificarlas.' }}</p>
        </div>
        <p-button label="Nueva categoría" icon="pi pi-plus" (onClick)="open()" />
      </div>

      @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">{{ error() }}</p-message> }

      <div class="grid">
        @for (g of grupos(); track g.tipo) {
          <section class="surface surface-pad">
            <div class="surface-head">
              <h2>{{ g.titulo }} <span class="count">{{ g.items.length }}</span></h2>
              <p-button icon="pi pi-plus" [text]="true" [rounded]="true" severity="secondary" (onClick)="open(undefined, g.tipo)"
                [ariaLabel]="'Nueva categoría de ' + g.titulo.toLowerCase()" [pTooltip]="'Nueva de ' + g.titulo.toLowerCase()" />
            </div>
            @if (loading()) {
              @for (_ of [1, 2, 3]; track $index) { <p-skeleton height="2.5rem" styleClass="mb-3" /> }
            } @else if (g.items.length) {
              <ul>
                @for (c of g.items; track c.id) {
                  <li>
                    <span class="swatch" [style.background]="c.color"><i [class]="'pi ' + (g.tipo === 'GASTO' ? 'pi-arrow-up-right' : 'pi-arrow-down-left')"></i></span>
                    <span class="name">{{ c.nombre }}</span>
                    @if (!c.userId) { <p-tag value="Global" severity="secondary" [rounded]="true" /> }
                    @if (editable(c)) {
                      <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" severity="secondary" (onClick)="open(c)"
                        [ariaLabel]="'Editar ' + c.nombre" pTooltip="Editar" />
                      <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" (onClick)="remove(c)"
                        [ariaLabel]="'Eliminar ' + c.nombre" pTooltip="Eliminar" />
                    } @else {
                      <i class="pi pi-lock lock" pTooltip="Solo un administrador puede modificarla" tooltipPosition="left"></i>
                    }
                  </li>
                }
              </ul>
            } @else {
              <div class="empty"><i class="pi pi-tags"></i>Sin categorías de {{ g.titulo.toLowerCase() }}.</div>
            }
          </section>
        }
      </div>
    </div>

    <app-category-dialog [(visible)]="dialogVisible" [category]="editing()" [tipoInicial]="tipoNuevo()" [isAdmin]="auth.isAdmin()"
      (saved)="onSaved()" />
  `,
})
export class Categories {
  private api = inject(ApiService);
  auth = inject(AuthService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);

  categories = signal<Category[]>([]);
  loading = signal(false);
  error = signal('');

  dialogVisible = false;
  editing = signal<Category | null>(null);
  tipoNuevo = signal<TxType>('GASTO');

  grupos = computed(() =>
    (['GASTO', 'INGRESO'] as TxType[]).map((tipo) => ({
      tipo,
      titulo: tipo === 'GASTO' ? 'Gastos' : 'Ingresos',
      items: this.categories().filter((c) => c.tipo === tipo),
    })),
  );

  constructor() { this.load(); }

  load() {
    this.loading.set(true);
    this.api.categories().subscribe({
      next: (c) => { this.categories.set(c); this.loading.set(false); },
      error: () => { this.error.set('No se pudieron cargar las categorías'); this.loading.set(false); },
    });
  }

  /** Igual que el backend: las propias siempre; las globales solo un ADMIN. */
  editable(c: Category) {
    return c.userId ? c.userId === this.auth.user()?.id : this.auth.isAdmin();
  }

  open(c?: Category, tipo: TxType = 'GASTO') {
    this.editing.set(c ?? null);
    this.tipoNuevo.set(tipo);
    this.dialogVisible = true;
  }

  onSaved() {
    this.toast.add({ severity: 'success', summary: this.editing() ? 'Categoría actualizada' : 'Categoría creada', life: 2500 });
    this.load();
  }

  remove(c: Category) {
    const aviso = c.userId ? '' : ' Es global: desaparecerá para todos los usuarios.';
    this.confirm.confirm({
      header: 'Eliminar categoría',
      message: `¿Eliminar la categoría "${c.nombre}"?${aviso}`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () =>
        this.api.deleteCategory(c.id).subscribe({
          next: () => { this.toast.add({ severity: 'success', summary: 'Categoría eliminada', life: 2500 }); this.load(); },
          error: (e) => this.toast.add({ severity: 'error', summary: apiError(e, 'No se pudo eliminar la categoría'), life: 4000 }),
        }),
    });
  }
}
