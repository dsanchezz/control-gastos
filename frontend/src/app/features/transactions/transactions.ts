import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../core/api.service';
import { Account, Category, Transaction, TxType } from '../../core/models';
import { TransactionDialog } from './transaction-dialog';

@Component({
  selector: 'app-transactions',
  imports: [
    ReactiveFormsModule, CurrencyPipe, DatePipe, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatCardModule, MatProgressBarModule,
  ],
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; }
    .filters mat-form-field { flex: 1 1 150px; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; }
    .chip { display: inline-flex; align-items: center; gap: 6px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; }
    .num { text-align: right; white-space: nowrap; }
    .empty { text-align: center; padding: 24px; color: var(--mat-sys-on-surface-variant); }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Movimientos</h1>
        <button mat-flat-button (click)="openDialog()"><mat-icon>add</mat-icon> Nuevo</button>
      </div>

      <mat-card>
        <mat-card-content>
          <form class="filters" [formGroup]="filters" (ngSubmit)="applyFilters()">
            <mat-form-field subscriptSizing="dynamic"><mat-label>Desde</mat-label><input matInput type="date" formControlName="desde" /></mat-form-field>
            <mat-form-field subscriptSizing="dynamic"><mat-label>Hasta</mat-label><input matInput type="date" formControlName="hasta" /></mat-form-field>
            <mat-form-field subscriptSizing="dynamic">
              <mat-label>Tipo</mat-label>
              <mat-select formControlName="tipo">
                <mat-option value="">Todos</mat-option>
                <mat-option value="INGRESO">Ingresos</mat-option>
                <mat-option value="GASTO">Gastos</mat-option>
              </mat-select>
            </mat-form-field>
            <mat-form-field subscriptSizing="dynamic">
              <mat-label>Categoría</mat-label>
              <mat-select formControlName="categoria">
                <mat-option value="">Todas</mat-option>
                @for (c of categories(); track c.id) { <mat-option [value]="c.id">{{ c.nombre }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <button mat-stroked-button type="submit">Filtrar</button>
            <button mat-button type="button" (click)="clearFilters()">Limpiar</button>
          </form>
        </mat-card-content>
      </mat-card>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (error()) { <p class="gasto">{{ error() }}</p> }

      <mat-card style="margin-top: 16px">
        <div class="table-wrap">
          <table mat-table [dataSource]="items()">
            <ng-container matColumnDef="fecha">
              <th mat-header-cell *matHeaderCellDef>Fecha</th>
              <td mat-cell *matCellDef="let t">{{ t.fecha | date: 'dd/MM/yyyy' : 'UTC' }}</td>
            </ng-container>
            <ng-container matColumnDef="categoria">
              <th mat-header-cell *matHeaderCellDef>Categoría</th>
              <td mat-cell *matCellDef="let t"><span class="chip"><span class="dot" [style.background]="t.category.color"></span>{{ t.category.nombre }}</span></td>
            </ng-container>
            <ng-container matColumnDef="nota">
              <th mat-header-cell *matHeaderCellDef>Nota</th>
              <td mat-cell *matCellDef="let t">{{ t.nota }}</td>
            </ng-container>
            <ng-container matColumnDef="cuenta">
              <th mat-header-cell *matHeaderCellDef>Cuenta</th>
              <td mat-cell *matCellDef="let t">{{ t.account.nombre }}</td>
            </ng-container>
            <ng-container matColumnDef="monto">
              <th mat-header-cell *matHeaderCellDef class="num">Monto</th>
              <td mat-cell *matCellDef="let t" class="num" [class.ingreso]="t.tipo === 'INGRESO'" [class.gasto]="t.tipo === 'GASTO'">
                {{ t.tipo === 'GASTO' ? '−' : '+' }}{{ t.monto | currency }}
              </td>
            </ng-container>
            <ng-container matColumnDef="acciones">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let t" class="num">
                <button mat-icon-button (click)="openDialog(t)" aria-label="Editar"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button (click)="remove(t)" aria-label="Eliminar"><mat-icon>delete</mat-icon></button>
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
        </div>
        @if (!items().length && !loading()) { <p class="empty">No hay movimientos con estos filtros.</p> }
        <mat-paginator [length]="total()" [pageSize]="pageSize()" [pageIndex]="page() - 1" [pageSizeOptions]="[10, 20, 50]" (page)="onPage($event)" />
      </mat-card>
    </div>
  `,
})
export class Transactions {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);

  columns = ['fecha', 'categoria', 'nota', 'cuenta', 'monto', 'acciones'];
  filters = this.fb.nonNullable.group({ desde: '', hasta: '', tipo: '' as TxType | '', categoria: '' });

  items = signal<Transaction[]>([]);
  total = signal(0);
  page = signal(1);
  pageSize = signal(20);
  loading = signal(false);
  error = signal('');
  categories = signal<Category[]>([]);
  accounts = signal<Account[]>([]);

  constructor() {
    this.api.categories().subscribe((c) => this.categories.set(c));
    this.api.accounts().subscribe((a) => this.accounts.set(a));
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.transactions({ ...this.filters.getRawValue(), page: this.page(), limit: this.pageSize() }).subscribe({
      next: (r) => { this.items.set(r.items); this.total.set(r.total); this.loading.set(false); },
      error: () => { this.error.set('No se pudieron cargar los movimientos'); this.loading.set(false); },
    });
  }

  applyFilters() { this.page.set(1); this.load(); }
  clearFilters() { this.filters.reset(); this.applyFilters(); }
  onPage(e: PageEvent) { this.page.set(e.pageIndex + 1); this.pageSize.set(e.pageSize); this.load(); }

  openDialog(tx?: Transaction) {
    this.dialog
      .open(TransactionDialog, { data: { tx, accounts: this.accounts(), categories: this.categories() } })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  remove(tx: Transaction) {
    if (!confirm(`¿Eliminar este movimiento de ${tx.monto}?`)) return;
    this.api.deleteTransaction(tx.id).subscribe({
      next: () => {
        // Si era el último de la página, retrocede una.
        if (this.items().length === 1 && this.page() > 1) this.page.update((p) => p - 1);
        this.load();
      },
      error: () => this.error.set('No se pudo eliminar'),
    });
  }
}
