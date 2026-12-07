import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiService } from '../../core/api.service';
import { apiError, Category, TxType } from '../../core/models';

export interface CategoryDialogData { category?: Category; tipo?: TxType; isAdmin: boolean; }

@Component({
  selector: 'app-category-dialog',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule,
    MatCheckboxModule,
  ],
  styles: `
    form { display: flex; flex-direction: column; min-width: 300px; }
    .color { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .color input { width: 48px; height: 32px; padding: 0; border: none; background: none; cursor: pointer; }
    .hint { color: var(--mat-sys-on-surface-variant); font-size: 12px; margin: 0 0 8px; }
    .error { color: var(--mat-sys-error); }
  `,
  template: `
    <h2 mat-dialog-title>{{ data.category ? 'Editar' : 'Nueva' }} categoría</h2>
    <mat-dialog-content>
      <form id="catform" [formGroup]="form" (ngSubmit)="save()">
        <mat-form-field>
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="50" />
          @if (form.controls.nombre.touched && form.controls.nombre.invalid) { <mat-error>Requerido</mat-error> }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Tipo</mat-label>
          <mat-select formControlName="tipo">
            <mat-option value="GASTO">Gasto</mat-option>
            <mat-option value="INGRESO">Ingreso</mat-option>
          </mat-select>
        </mat-form-field>
        <label class="color">
          <input type="color" formControlName="color" aria-label="Color" />
          <span>Color</span>
        </label>
        @if (data.isAdmin && !data.category) {
          <mat-checkbox formControlName="global">Global (visible para todos los usuarios)</mat-checkbox>
        }
        @if (data.category) { <p class="hint">El tipo no se puede cambiar después de crear la categoría.</p> }
        @if (error()) { <p class="error">{{ error() }}</p> }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="catform" [disabled]="saving()">Guardar</button>
    </mat-dialog-actions>
  `,
})
export class CategoryDialog {
  data = inject<CategoryDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<CategoryDialog, boolean>);
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  saving = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    nombre: [this.data.category?.nombre ?? '', [Validators.required, Validators.pattern(/\S/)]],
    // Cambiar el tipo dejaría movimientos de gasto en una categoría de ingreso: solo se elige al crear.
    tipo: [{ value: this.data.category?.tipo ?? this.data.tipo ?? ('GASTO' as TxType), disabled: !!this.data.category }],
    color: [this.data.category?.color ?? '#607d8b'],
    global: [false],
  });

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { nombre, tipo, color, global } = this.form.getRawValue();
    this.saving.set(true);
    const req = this.data.category
      ? this.api.updateCategory(this.data.category.id, { nombre: nombre.trim(), color })
      : this.api.createCategory({ nombre: nombre.trim(), tipo, color, ...(global && { global: true }) });
    req.subscribe({
      next: () => this.ref.close(true),
      error: (e) => { this.saving.set(false); this.error.set(apiError(e, 'No se pudo guardar la categoría')); },
    });
  }
}
