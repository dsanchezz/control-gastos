import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ApiService } from '../../core/api.service';
import { Account, apiError, Category, Transaction, TxType } from '../../core/models';
import { fromIsoDate, toIsoDate } from '../../core/theme';

/** Alta y edición de un movimiento. Se muestra con [(visible)] y emite (saved) al guardar. */
@Component({
  selector: 'app-transaction-dialog',
  imports: [
    ReactiveFormsModule, DialogModule, ButtonModule, SelectButtonModule, InputNumberModule, SelectModule, DatePickerModule,
    InputTextModule, MessageModule,
  ],
  template: `
    <p-dialog [(visible)]="visible" [modal]="true" [header]="tx() ? 'Editar movimiento' : 'Nuevo movimiento'"
      [style]="{ width: '440px' }" [breakpoints]="{ '520px': '95vw' }" [draggable]="false" [dismissableMask]="false" (onShow)="enfocarMonto()">
      <!-- Tocar fuera no lo cierra: un toque de más borraría lo capturado. Se cierra con Cancelar, la X o Esc. -->
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <p-selectbutton [options]="tipos" formControlName="tipo" optionLabel="label" optionValue="value" [allowEmpty]="false"
          [fluid]="true" aria-label="Tipo" />
        <div class="field">
          <label for="monto">Monto</label>
          <p-inputnumber inputId="monto" formControlName="monto" mode="currency" currency="MXN" locale="es-MX" [min]="0.01"
            [fluid]="true" [invalid]="form.controls.monto.touched && form.controls.monto.invalid" />
          @if (form.controls.monto.touched && form.controls.monto.invalid) { <small class="error">Debe ser mayor a 0</small> }
        </div>
        <div class="field">
          <label for="categoria">Categoría</label>
          <p-select inputId="categoria" formControlName="categoryId" [options]="categoriasDelTipo()" optionLabel="nombre"
            optionValue="id" placeholder="Elige una categoría" [fluid]="true" appendTo="body"
            [invalid]="form.controls.categoryId.touched && form.controls.categoryId.invalid">
            <ng-template #selectedItem let-c><span class="opt"><span class="dot" [style.background]="c.color"></span>{{ c.nombre }}</span></ng-template>
            <ng-template #item let-c><span class="opt"><span class="dot" [style.background]="c.color"></span>{{ c.nombre }}</span></ng-template>
          </p-select>
          @if (form.controls.categoryId.touched && form.controls.categoryId.invalid) { <small class="error">Requerida</small> }
        </div>
        <div class="two">
          <div class="field">
            <label for="cuenta">Cuenta</label>
            <p-select inputId="cuenta" formControlName="accountId" [options]="accounts()" optionLabel="nombre" optionValue="id"
              [fluid]="true" appendTo="body" />
          </div>
          <div class="field">
            <label for="fecha">Fecha</label>
            <p-datepicker inputId="fecha" formControlName="fecha" dateFormat="dd/mm/yy" [showIcon]="true" iconDisplay="input"
              [fluid]="true" appendTo="body" />
          </div>
        </div>
        <div class="field">
          <label for="nota">Nota <span class="muted">(opcional)</span></label>
          <input pInputText id="nota" formControlName="nota" maxlength="200" [fluid]="true" />
        </div>
        @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle">{{ error() }}</p-message> }
        <div class="dialog-actions">
          @if (tx(); as t) {
            <p-button class="borrar" label="Eliminar" icon="pi pi-trash" severity="danger" [text]="true"
              (onClick)="visible.set(false); eliminar.emit(t)" />
          }
          <p-button label="Cancelar" severity="secondary" [text]="true" (onClick)="visible.set(false)" />
          <p-button type="submit" label="Guardar" icon="pi pi-check" [loading]="saving()" />
        </div>
      </form>
    </p-dialog>
  `,
  styles: `
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .opt { display: inline-flex; align-items: center; gap: 8px; }
    .borrar { margin-right: auto; }
  `,
})
export class TransactionDialog {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  visible = model(false);
  tx = input<Transaction | null>(null);
  accounts = input<Account[]>([]);
  categories = input<Category[]>([]);
  saved = output<void>();
  /** Pide eliminar el movimiento en edición; quien lo abre confirma y borra. */
  eliminar = output<Transaction>();

  tipos = [{ label: 'Gasto', value: 'GASTO' }, { label: 'Ingreso', value: 'INGRESO' }];
  saving = signal(false);
  error = signal('');

  form = this.fb.group({
    tipo: this.fb.nonNullable.control<TxType>('GASTO', Validators.required),
    monto: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    categoryId: this.fb.nonNullable.control('', Validators.required),
    accountId: this.fb.nonNullable.control('', Validators.required),
    fecha: this.fb.nonNullable.control<Date>(new Date(), Validators.required),
    nota: this.fb.nonNullable.control(''),
  });

  private tipo = toSignal(this.form.controls.tipo.valueChanges, { initialValue: this.form.controls.tipo.value });
  categoriasDelTipo = computed(() => this.categories().filter((c) => c.tipo === this.tipo()));

  constructor() {
    // Rellena el formulario al abrirse (o al cambiar el movimiento en edición). Solo depende de esas
    // dos señales: si dependiera de las cuentas o categorías, que pueden llegar después de abrir con una
    // conexión lenta, el formulario se reiniciaría y borraría lo que la persona ya escribió.
    effect(() => {
      if (!this.visible()) return;
      const t = this.tx();
      untracked(() => {
        this.error.set('');
        this.saving.set(false);
        this.form.reset({
          tipo: t?.tipo ?? 'GASTO',
          monto: t ? Number(t.monto) : null,
          categoryId: t?.categoryId ?? '',
          accountId: t?.accountId ?? this.accounts()[0]?.id ?? '',
          fecha: t ? fromIsoDate(t.fecha) : new Date(),
          nota: t?.nota ?? '',
        });
      });
    });
    // Si las cuentas llegan con el diálogo ya abierto, elige la primera sin tocar lo demás.
    effect(() => {
      const primera = this.accounts()[0]?.id;
      const cuenta = this.form.controls.accountId;
      if (primera && untracked(this.visible) && !cuenta.value) cuenta.setValue(primera);
    });
    // Al cambiar el tipo, limpia la categoría si ya no corresponde.
    this.form.controls.tipo.valueChanges.subscribe((tipo) => {
      const cat = this.categories().find((c) => c.id === this.form.controls.categoryId.value);
      if (cat && cat.tipo !== tipo) this.form.controls.categoryId.setValue('');
    });
  }

  /** Al registrar, el cursor va directo al monto (en el teléfono abre el teclado numérico). */
  enfocarMonto() {
    if (!this.tx()) document.getElementById('monto')?.focus();
  }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body = {
      tipo: v.tipo,
      monto: Number(v.monto),
      categoryId: v.categoryId,
      accountId: v.accountId,
      fecha: toIsoDate(v.fecha),
      nota: v.nota.trim() || undefined,
    };
    this.saving.set(true);
    const t = this.tx();
    const req = t ? this.api.updateTransaction(t.id, body) : this.api.createTransaction(body);
    req.subscribe({
      next: () => { this.visible.set(false); this.saved.emit(); },
      error: (e) => { this.saving.set(false); this.error.set(apiError(e, 'No se pudo guardar el movimiento')); },
    });
  }
}
