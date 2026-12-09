import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { ApiService } from '../../core/api.service';
import { apiError, Budget, Category } from '../../core/models';

/** Alta y edición de un presupuesto del mes. Se muestra con [(visible)] y emite (saved) al guardar. */
@Component({
  selector: 'app-budget-dialog',
  imports: [ReactiveFormsModule, DialogModule, ButtonModule, SelectModule, InputNumberModule, MessageModule],
  styles: `
    .opt { display: inline-flex; align-items: center; gap: 8px; }
    .periodo { margin: 0; color: var(--app-muted); font-size: 0.9rem; }
  `,
  template: `
    <p-dialog [(visible)]="visible" [modal]="true" [header]="budget() ? 'Editar presupuesto' : 'Nuevo presupuesto'"
      [style]="{ width: '420px' }" [breakpoints]="{ '520px': '95vw' }" [draggable]="false" [dismissableMask]="false">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <p class="periodo"><i class="pi pi-calendar"></i> {{ periodo() }}</p>
        <div class="field">
          <label for="categoria">Categoría de gasto</label>
          @if (budget(); as b) {
            <span class="opt"><span class="dot" [style.background]="b.color"></span>{{ b.categoria }}</span>
          } @else {
            <p-select inputId="categoria" formControlName="categoryId" [options]="disponibles()" optionLabel="nombre" optionValue="id"
              placeholder="Elige una categoría" [filter]="true" filterBy="nombre" [fluid]="true" appendTo="body"
              emptyMessage="Todas tus categorías de gasto ya tienen presupuesto este mes"
              [invalid]="form.controls.categoryId.touched && form.controls.categoryId.invalid">
              <ng-template #selectedItem let-c><span class="opt"><span class="dot" [style.background]="c.color"></span>{{ c.nombre }}</span></ng-template>
              <ng-template #item let-c><span class="opt"><span class="dot" [style.background]="c.color"></span>{{ c.nombre }}</span></ng-template>
            </p-select>
            @if (form.controls.categoryId.touched && form.controls.categoryId.invalid) { <small class="error">Requerida</small> }
          }
        </div>
        <div class="field">
          <label for="limite">Límite mensual</label>
          <p-inputnumber inputId="limite" formControlName="limite" mode="currency" currency="MXN" locale="es-MX" [min]="0.01"
            [fluid]="true" [invalid]="form.controls.limite.touched && form.controls.limite.invalid" />
          @if (form.controls.limite.touched && form.controls.limite.invalid) { <small class="error">Debe ser mayor a 0</small> }
        </div>
        @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle">{{ error() }}</p-message> }
        <div class="dialog-actions">
          <p-button label="Cancelar" severity="secondary" [text]="true" (onClick)="visible.set(false)" />
          <p-button type="submit" label="Guardar" icon="pi pi-check" [loading]="saving()" />
        </div>
      </form>
    </p-dialog>
  `,
})
export class BudgetDialog {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  visible = model(false);
  budget = input<Budget | null>(null);
  /** Categorías de gasto que todavía no tienen presupuesto en el mes. */
  disponibles = input<Category[]>([]);
  mes = input.required<number>();
  anio = input.required<number>();
  saved = output<void>();

  saving = signal(false);
  error = signal('');
  periodo = computed(() =>
    new Date(this.anio(), this.mes() - 1, 1).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
  );

  form = this.fb.group({
    categoryId: this.fb.nonNullable.control(''),
    limite: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
  });

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      const b = this.budget();
      untracked(() => {
        this.error.set('');
        this.saving.set(false);
        this.form.reset({ categoryId: b?.categoryId ?? '', limite: b ? Number(b.limite) : null });
        // Al editar solo cambia el límite: categoría y mes forman la clave del presupuesto.
        this.form.controls.categoryId.setValidators(b ? [] : [Validators.required]);
        this.form.controls.categoryId.updateValueAndValidity();
      });
    });
  }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { categoryId, limite } = this.form.getRawValue();
    const b = this.budget();
    this.saving.set(true);
    const req = b
      ? this.api.updateBudget(b.id, Number(limite))
      : this.api.saveBudget({ categoryId, mes: this.mes(), anio: this.anio(), limite: Number(limite) });
    req.subscribe({
      next: () => { this.visible.set(false); this.saved.emit(); },
      error: (e) => { this.saving.set(false); this.error.set(apiError(e, 'No se pudo guardar el presupuesto')); },
    });
  }
}
