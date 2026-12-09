import { Component, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ApiService } from '../../core/api.service';
import { apiError, Category, TxType } from '../../core/models';

/** Colores sugeridos: los ocho de la paleta categórica validada, más un gris neutro. */
const SWATCHES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647', '#607d8b'];

/** Alta y edición de una categoría. Se muestra con [(visible)] y emite (saved) al guardar. */
@Component({
  selector: 'app-category-dialog',
  imports: [ReactiveFormsModule, DialogModule, ButtonModule, InputTextModule, SelectButtonModule, CheckboxModule, MessageModule],
  styles: `
    .swatches { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .swatch {
      width: 28px; height: 28px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0;
      outline-offset: 2px; transition: transform 0.1s;
    }
    .swatch:hover { transform: scale(1.08); }
    .swatch.sel { outline: 2px solid var(--p-text-color); }
    .custom { position: relative; width: 28px; height: 28px; border-radius: 50%; overflow: hidden; border: 1px dashed var(--app-muted); display: grid; place-items: center; }
    .custom input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .check { display: flex; align-items: center; gap: 8px; }
    .hint { color: var(--app-muted); font-size: 0.8rem; margin: 0; }
  `,
  template: `
    <p-dialog [(visible)]="visible" [modal]="true" [header]="category() ? 'Editar categoría' : 'Nueva categoría'"
      [style]="{ width: '420px' }" [breakpoints]="{ '520px': '95vw' }" [draggable]="false" [dismissableMask]="false">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <div class="field">
          <label for="nombre">Nombre</label>
          <input pInputText id="nombre" formControlName="nombre" maxlength="50" [fluid]="true"
            [invalid]="form.controls.nombre.touched && form.controls.nombre.invalid" />
          @if (form.controls.nombre.touched && form.controls.nombre.invalid) { <small class="error">Requerido</small> }
        </div>
        <div class="field">
          <label>Tipo</label>
          <p-selectbutton [options]="tipos" formControlName="tipo" optionLabel="label" optionValue="value" [allowEmpty]="false"
            [fluid]="true" aria-label="Tipo" />
          @if (category()) { <p class="hint">El tipo no se puede cambiar después de crear la categoría.</p> }
        </div>
        <div class="field">
          <label>Color</label>
          <div class="swatches" role="radiogroup" aria-label="Color">
            @for (c of swatches; track c) {
              <button type="button" class="swatch" [class.sel]="form.controls.color.value === c" [style.background]="c"
                role="radio" [attr.aria-checked]="form.controls.color.value === c" [attr.aria-label]="c"
                (click)="form.controls.color.setValue(c)"></button>
            }
            <label class="custom" title="Otro color" [style.background]="esPersonalizado() ? form.controls.color.value : null">
              @if (!esPersonalizado()) { <i class="pi pi-plus" style="font-size: 0.7rem"></i> }
              <input type="color" formControlName="color" aria-label="Otro color" />
            </label>
          </div>
        </div>
        @if (isAdmin() && !category()) {
          <div class="check">
            <p-checkbox inputId="global" formControlName="global" [binary]="true" />
            <label for="global">Global (visible para todos los usuarios)</label>
          </div>
        }
        @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle">{{ error() }}</p-message> }
        <div class="dialog-actions">
          <p-button label="Cancelar" severity="secondary" [text]="true" (onClick)="visible.set(false)" />
          <p-button type="submit" label="Guardar" icon="pi pi-check" [loading]="saving()" />
        </div>
      </form>
    </p-dialog>
  `,
})
export class CategoryDialog {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  visible = model(false);
  category = input<Category | null>(null);
  tipoInicial = input<TxType>('GASTO');
  isAdmin = input(false);
  saved = output<void>();

  tipos = [{ label: 'Gasto', value: 'GASTO' }, { label: 'Ingreso', value: 'INGRESO' }];
  swatches = SWATCHES;
  saving = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.pattern(/\S/)]],
    tipo: ['GASTO' as TxType],
    color: [SWATCHES[0]],
    global: [false],
  });

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      const c = this.category();
      // Solo abrir/cerrar o cambiar la categoría reinicia el formulario (no las demás entradas).
      untracked(() => {
        this.error.set('');
        this.saving.set(false);
        this.form.reset({ nombre: c?.nombre ?? '', tipo: c?.tipo ?? this.tipoInicial(), color: c?.color ?? SWATCHES[0], global: false });
        // Cambiar el tipo dejaría movimientos de gasto en una categoría de ingreso: solo se elige al crear.
        if (c) this.form.controls.tipo.disable(); else this.form.controls.tipo.enable();
      });
    });
  }

  esPersonalizado() { return !SWATCHES.includes(this.form.controls.color.value); }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { nombre, tipo, color, global } = this.form.getRawValue();
    const c = this.category();
    this.saving.set(true);
    const req = c
      ? this.api.updateCategory(c.id, { nombre: nombre.trim(), color })
      : this.api.createCategory({ nombre: nombre.trim(), tipo, color, ...(global && { global: true }) });
    req.subscribe({
      next: () => { this.visible.set(false); this.saved.emit(); },
      error: (e) => { this.saving.set(false); this.error.set(apiError(e, 'No se pudo guardar la categoría')); },
    });
  }
}
