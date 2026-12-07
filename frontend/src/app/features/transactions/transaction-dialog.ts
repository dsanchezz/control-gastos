import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiService } from '../../core/api.service';
import { Account, Category, Transaction } from '../../core/models';

export interface TransactionDialogData { tx?: Transaction; accounts: Account[]; categories: Category[]; }

@Component({
  selector: 'app-transaction-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  styles: `form { display: flex; flex-direction: column; min-width: 300px; } .error { color: var(--mat-sys-error); }`,
  template: `
    <h2 mat-dialog-title>{{ data.tx ? 'Editar' : 'Nuevo' }} movimiento</h2>
    <mat-dialog-content>
      <form id="txform" [formGroup]="form" (ngSubmit)="save()">
        <mat-form-field>
          <mat-label>Tipo</mat-label>
          <mat-select formControlName="tipo" (selectionChange)="form.controls.categoryId.reset('')">
            <mat-option value="GASTO">Gasto</mat-option>
            <mat-option value="INGRESO">Ingreso</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Monto</mat-label>
          <input matInput type="number" step="0.01" min="0.01" formControlName="monto" />
          @if (form.controls.monto.touched && form.controls.monto.invalid) { <mat-error>Debe ser mayor a 0</mat-error> }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Categoría</mat-label>
          <mat-select formControlName="categoryId">
            @for (c of categoriasDelTipo(); track c.id) { <mat-option [value]="c.id">{{ c.nombre }}</mat-option> }
          </mat-select>
          @if (form.controls.categoryId.touched && form.controls.categoryId.invalid) { <mat-error>Requerida</mat-error> }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Cuenta</mat-label>
          <mat-select formControlName="accountId">
            @for (a of data.accounts; track a.id) { <mat-option [value]="a.id">{{ a.nombre }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Fecha</mat-label>
          <input matInput type="date" formControlName="fecha" />
          @if (form.controls.fecha.touched && form.controls.fecha.invalid) { <mat-error>Requerida</mat-error> }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Nota</mat-label>
          <input matInput formControlName="nota" />
        </mat-form-field>
        @if (error()) { <p class="error">{{ error() }}</p> }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="txform" [disabled]="saving()">Guardar</button>
    </mat-dialog-actions>
  `,
})
export class TransactionDialog {
  data = inject<TransactionDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<TransactionDialog, boolean>);
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  saving = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    tipo: [this.data.tx?.tipo ?? 'GASTO', Validators.required],
    monto: [this.data.tx ? Number(this.data.tx.monto) : (null as number | null), [Validators.required, Validators.min(0.01)]],
    categoryId: [this.data.tx?.categoryId ?? '', Validators.required],
    accountId: [this.data.tx?.accountId ?? this.data.accounts[0]?.id ?? '', Validators.required],
    fecha: [this.data.tx ? this.data.tx.fecha.slice(0, 10) : new Date().toISOString().slice(0, 10), Validators.required],
    nota: [this.data.tx?.nota ?? ''],
  });

  categoriasDelTipo() {
    const tipo = this.form.controls.tipo.value;
    return this.data.categories.filter((c) => c.tipo === tipo);
  }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body = { ...v, monto: Number(v.monto), nota: v.nota || undefined };
    this.saving.set(true);
    const req = this.data.tx ? this.api.updateTransaction(this.data.tx.id, body) : this.api.createTransaction(body);
    req.subscribe({
      next: () => this.ref.close(true),
      error: () => { this.saving.set(false); this.error.set('No se pudo guardar el movimiento'); },
    });
  }
}
