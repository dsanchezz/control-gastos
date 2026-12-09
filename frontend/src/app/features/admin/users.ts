import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AdminUser, apiError, Role } from '../../core/models';
import { ViewportService } from '../../core/viewport';

@Component({
  selector: 'app-admin-users',
  imports: [
    FormsModule, DatePipe, NgTemplateOutlet, TableModule, ButtonModule, SelectModule, ToggleSwitchModule, InputTextModule, IconFieldModule,
    InputIconModule, TagModule, MessageModule, PaginatorModule, SkeletonModule,
  ],
  styles: `
    .toolbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--app-border); }
    .toolbar p-iconfield { flex: 1 1 260px; max-width: 360px; }
    @media (max-width: 640px) { .toolbar { padding: 14px 16px; } .toolbar p-iconfield { max-width: none; } }
    .persona { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .iniciales {
      width: 36px; height: 36px; border-radius: 50%; flex: none; display: grid; place-items: center;
      font-size: 0.8rem; font-weight: 600; background: var(--p-primary-50); color: var(--p-primary-700);
    }
    :host-context(.app-dark) .iniciales { background: color-mix(in srgb, var(--p-primary-400) 16%, transparent); color: var(--p-primary-200); }
    .persona .txt { min-width: 0; display: grid; gap: 1px; }
    .persona strong { font-weight: 600; display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .persona small { color: var(--app-muted); font-size: 0.82rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    tr.inactivo .persona, li.inactivo .persona { opacity: 0.55; }
    /* La etiqueta completa es zona de toque del interruptor (44 px de alto). */
    .estado { display: inline-flex; align-items: center; gap: 10px; font-size: 0.88rem; min-height: 44px; cursor: pointer; }
    .rol { width: 170px; }
    /* Teléfono: una tarjeta por usuario con sus controles debajo. */
    ul.lista { list-style: none; margin: 0; padding: 0; }
    ul.lista li { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 14px 16px; border-top: 1px solid var(--app-border); }
    ul.lista li:first-child { border-top: none; }
    ul.lista .controles { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    ul.lista .controles .rol { flex: 1 1 0; min-width: 0; max-width: 200px; }
    ul.lista .controles .estado { flex: none; }
    :host ::ng-deep ul.lista .p-select { min-width: 0; }
    .cargando { display: grid; gap: 10px; padding: 16px; }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Usuarios</h1>
          <p>{{ total() }} usuario{{ total() === 1 ? '' : 's' }}{{ busqueda ? ' con “' + busqueda.trim() + '”' : ' registrados' }}</p>
        </div>
      </div>

      @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle" styleClass="mb-3">{{ error() }}</p-message> }

      <div class="surface">
        <div class="toolbar">
          <p-iconfield>
            <p-inputicon class="pi pi-search" />
            <input pInputText type="search" [(ngModel)]="busqueda" (ngModelChange)="buscar$.next($event)"
              placeholder="Buscar por nombre o correo" aria-label="Buscar usuarios" [fluid]="true" />
          </p-iconfield>
        </div>

        @if (viewport.movil()) {
          @if (loading() && !items().length) {
            <div class="cargando">@for (n of [1, 2, 3, 4]; track n) { <p-skeleton height="88px" /> }</div>
          } @else if (!items().length) {
            <div class="empty"><i class="pi pi-users"></i>No hay usuarios que coincidan.</div>
          } @else {
            <ul class="lista">
              @for (u of items(); track u) {
                <li [class.inactivo]="!u.activo">
                  <ng-container *ngTemplateOutlet="persona; context: { $implicit: u }" />
                  <div class="controles">
                    <ng-container *ngTemplateOutlet="rol; context: { $implicit: u }" />
                    <ng-container *ngTemplateOutlet="estado; context: { $implicit: u }" />
                  </div>
                </li>
              }
            </ul>
          }
          @if (total() > rows) {
            <p-paginator [first]="first" [rows]="rows" [totalRecords]="total()" (onPageChange)="onPage($event)"
              [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} de {totalRecords}" [showPageLinks]="false"
              [showFirstLastIcon]="false" />
          }
        } @else {
          <p-table [value]="items()" [lazy]="true" (onLazyLoad)="onLazy($event)" [paginator]="true" [rows]="rows" [(first)]="first"
            [totalRecords]="total()" [loading]="loading()" [rowsPerPageOptions]="[10, 20, 50]"
            [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} de {totalRecords}">
            <ng-template #header>
              <tr><th>Usuario</th><th>Rol</th><th>Acceso</th><th class="num">Movimientos</th><th>Alta</th></tr>
            </ng-template>
            <ng-template #body let-u>
              <tr [class.inactivo]="!u.activo">
                <td><ng-container *ngTemplateOutlet="persona; context: { $implicit: u }" /></td>
                <td><ng-container *ngTemplateOutlet="rol; context: { $implicit: u }" /></td>
                <td><ng-container *ngTemplateOutlet="estado; context: { $implicit: u }" /></td>
                <td class="num">{{ u.movimientos }}</td>
                <td class="muted">{{ u.createdAt | date: 'dd MMM yyyy' }}</td>
              </tr>
            </ng-template>
            <ng-template #emptymessage>
              <tr><td colspan="5"><div class="empty"><i class="pi pi-users"></i>No hay usuarios que coincidan.</div></td></tr>
            </ng-template>
          </p-table>
        }
      </div>
    </div>

    <ng-template #persona let-u>
      <div class="persona">
        <span class="iniciales" aria-hidden="true">{{ iniciales(u.nombre) }}</span>
        <span class="txt">
          <strong>{{ u.nombre }} @if (esYo(u)) { <p-tag value="Tú" severity="secondary" /> }</strong>
          <small>{{ u.email }}</small>
        </span>
      </div>
    </ng-template>

    <!-- Tu propia cuenta no se puede degradar ni desactivar (el backend también lo impide). -->
    <ng-template #rol let-u>
      <p-select class="rol" [options]="roles" optionLabel="label" optionValue="value" [ngModel]="u.rol"
        (ngModelChange)="cambiarRol(u, $event)" [disabled]="esYo(u) || guardando() === u.id" [fluid]="true"
        [ariaLabel]="'Rol de ' + u.nombre" />
    </ng-template>

    <ng-template #estado let-u>
      <label class="estado">
        <p-toggleswitch [ngModel]="u.activo" (ngModelChange)="cambiarEstado(u, $event)"
          [disabled]="esYo(u) || guardando() === u.id" [ariaLabel]="'Acceso de ' + u.nombre" />
        <span [class.muted]="!u.activo">{{ u.activo ? 'Activo' : 'Desactivado' }}</span>
      </label>
    </ng-template>
  `,
})
export class AdminUsers {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);
  viewport = inject(ViewportService);

  roles: { label: string; value: Role }[] = [{ label: 'Usuario', value: 'USUARIO' }, { label: 'Administrador', value: 'ADMIN' }];
  busqueda = '';
  buscar$ = new Subject<string>();
  first = 0;
  rows = 20;

  items = signal<AdminUser[]>([]);
  total = signal(0);
  loading = signal(false);
  error = signal('');
  /** Id del usuario cuyo cambio se está guardando (bloquea sus controles). */
  guardando = signal<string | null>(null);
  private miId = computed(() => this.auth.user()?.id);

  constructor() {
    this.buscar$.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed()).subscribe(() => { this.first = 0; this.load(); });
    // En el teléfono no hay p-table que dispare la carga perezosa.
    effect(() => { if (this.viewport.movil()) untracked(() => this.load()); });
  }

  esYo(u: AdminUser) { return u.id === this.miId(); }

  iniciales(nombre: string) {
    return nombre.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
  }

  onLazy(e: TableLazyLoadEvent) {
    this.first = e.first ?? 0;
    this.rows = e.rows ?? this.rows;
    this.load();
  }

  onPage(e: PaginatorState) { this.first = e.first ?? 0; this.load(); }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.adminUsers(this.busqueda, Math.floor(this.first / this.rows) + 1, this.rows).subscribe({
      next: (r) => { this.items.set(r.items); this.total.set(r.total); this.loading.set(false); },
      error: (e) => { this.error.set(apiError(e, 'No se pudieron cargar los usuarios')); this.loading.set(false); },
    });
  }

  cambiarRol(u: AdminUser, rol: Role) {
    if (rol === u.rol) return;
    const admin = rol === 'ADMIN';
    this.confirm.confirm({
      header: admin ? 'Dar rol de administrador' : 'Quitar rol de administrador',
      message: admin
        ? `${u.nombre} podrá ver los movimientos de todos los usuarios y cambiar roles y accesos.`
        : `${u.nombre} dejará de ver la sección de administración y solo verá sus propios datos.`,
      icon: 'pi pi-shield',
      acceptLabel: admin ? 'Dar rol' : 'Quitar rol',
      rejectLabel: 'Cancelar',
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.guardar(u, this.api.updateUserRole(u.id, rol), `${u.nombre} ahora es ${admin ? 'administrador' : 'usuario'}`),
      reject: () => this.revertir(u),
    });
  }

  cambiarEstado(u: AdminUser, activo: boolean) {
    if (activo === u.activo) return;
    if (activo) {
      this.guardar(u, this.api.updateUserStatus(u.id, true), `${u.nombre} puede volver a entrar`);
      return;
    }
    this.confirm.confirm({
      header: 'Desactivar acceso',
      message: `${u.nombre} no podrá iniciar sesión ni usar la app. Sus datos se conservan y puedes reactivarlo cuando quieras.`,
      icon: 'pi pi-lock',
      acceptLabel: 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.guardar(u, this.api.updateUserStatus(u.id, false), `Acceso de ${u.nombre} desactivado`),
      reject: () => this.revertir(u),
    });
  }

  private guardar(u: AdminUser, req: ReturnType<ApiService['updateUserStatus']>, ok: string) {
    this.guardando.set(u.id);
    req.subscribe({
      next: (r) => {
        this.reemplazar(u, { ...u, rol: r.rol, activo: r.activo });
        this.guardando.set(null);
        this.toast.add({ severity: 'success', summary: ok, life: 2500 });
      },
      error: (e) => {
        this.revertir(u);
        this.guardando.set(null);
        this.toast.add({ severity: 'error', summary: apiError(e, 'No se pudo guardar el cambio'), life: 4000 });
      },
    });
  }

  /**
   * Los controles muestran el valor elegido aunque se cancele; reemplazar el objeto
   * (las filas se rastrean por identidad) vuelve a dibujar la fila con el valor real.
   */
  private revertir(u: AdminUser) { this.reemplazar(u, { ...u }); }

  private reemplazar(u: AdminUser, nuevo: AdminUser) {
    this.items.update((list) => list.map((x) => (x.id === u.id ? nuevo : x)));
  }
}
