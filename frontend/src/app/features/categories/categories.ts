import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { apiError, Category, TxType } from '../../core/models';
import { CategoryDialog } from './category-dialog';

@Component({
  selector: 'app-categories',
  imports: [MatTableModule, MatButtonModule, MatIconModule, MatCardModule, MatProgressBarModule, MatTooltipModule],
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
    table { width: 100%; }
    .chip { display: inline-flex; align-items: center; gap: 8px; }
    .dot { width: 12px; height: 12px; border-radius: 50%; }
    .scope { font-size: 12px; color: var(--mat-sys-on-surface-variant); }
    .num { text-align: right; white-space: nowrap; }
    .empty { text-align: center; padding: 24px; color: var(--mat-sys-on-surface-variant); }
    .error { color: var(--mat-sys-error); }
    .lock { font-size: 18px; width: 18px; height: 18px; margin-right: 12px; vertical-align: middle; color: var(--mat-sys-on-surface-variant); }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Categorías</h1>
        <button mat-flat-button (click)="openDialog()"><mat-icon>add</mat-icon> Nueva</button>
      </div>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      <div class="grid">
        @for (g of grupos(); track g.tipo) {
          <mat-card>
            <mat-card-header><mat-card-title>{{ g.titulo }}</mat-card-title></mat-card-header>
            <mat-card-content>
              <table mat-table [dataSource]="g.items">
                <ng-container matColumnDef="nombre">
                  <th mat-header-cell *matHeaderCellDef>Nombre</th>
                  <td mat-cell *matCellDef="let c">
                    <span class="chip"><span class="dot" [style.background]="c.color"></span>{{ c.nombre }}</span>
                  </td>
                </ng-container>
                <ng-container matColumnDef="alcance">
                  <th mat-header-cell *matHeaderCellDef>Alcance</th>
                  <td mat-cell *matCellDef="let c" class="scope">{{ c.userId ? 'Propia' : 'Global' }}</td>
                </ng-container>
                <ng-container matColumnDef="acciones">
                  <th mat-header-cell *matHeaderCellDef></th>
                  <td mat-cell *matCellDef="let c" class="num">
                    @if (editable(c)) {
                      <button mat-icon-button (click)="openDialog(c)" [attr.aria-label]="'Editar ' + c.nombre"><mat-icon>edit</mat-icon></button>
                      <button mat-icon-button (click)="remove(c)" [attr.aria-label]="'Eliminar ' + c.nombre"><mat-icon>delete</mat-icon></button>
                    } @else {
                      <mat-icon class="lock" matTooltip="Categoría global: solo un administrador puede modificarla">lock</mat-icon>
                    }
                  </td>
                </ng-container>
                <tr mat-header-row *matHeaderRowDef="columns"></tr>
                <tr mat-row *matRowDef="let row; columns: columns"></tr>
              </table>
              @if (!g.items.length && !loading()) { <p class="empty">Sin categorías de {{ g.titulo.toLowerCase() }}.</p> }
            </mat-card-content>
          </mat-card>
        }
      </div>
    </div>
  `,
})
export class Categories {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(MatDialog);

  columns = ['nombre', 'alcance', 'acciones'];
  categories = signal<Category[]>([]);
  loading = signal(false);
  error = signal('');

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

  openDialog(category?: Category) {
    this.dialog
      .open(CategoryDialog, { data: { category, isAdmin: this.auth.isAdmin() } })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  remove(c: Category) {
    const aviso = c.userId ? '' : ' Es global: desaparecerá para todos los usuarios.';
    if (!confirm(`¿Eliminar la categoría "${c.nombre}"?${aviso}`)) return;
    this.error.set('');
    this.api.deleteCategory(c.id).subscribe({
      next: () => this.load(),
      error: (e) => this.error.set(apiError(e, 'No se pudo eliminar la categoría')),
    });
  }
}
