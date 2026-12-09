import { Component, ElementRef, HostListener, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Ripple } from 'primeng/ripple';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { filter } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Account, Category } from '../core/models';
import { RegistroRapido } from '../core/registro-rapido';
import { ViewportService } from '../core/viewport';
import { TransactionDialog } from '../features/transactions/transaction-dialog';
import { PwaService, TOAST_ACTUALIZACION } from '../core/pwa';
import { ThemeService } from '../core/theme';

interface NavItem { label: string; icon: string; link: string; seccion?: string; }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule, AvatarModule, ToastModule, ConfirmDialogModule, TooltipModule, Ripple, TransactionDialog],
  styles: `
    :host { display: flex; min-height: 100vh; }
    aside {
      width: 248px; flex: none; position: sticky; top: 0; height: 100vh; box-sizing: border-box;
      display: flex; flex-direction: column; gap: 4px; padding: 20px 14px;
      background: var(--app-card); border-right: 1px solid var(--app-border);
    }
    .brand { display: flex; align-items: center; gap: 10px; padding: 4px 10px 20px; font-weight: 700; font-size: 1.05rem; letter-spacing: -0.01em; }
    .logo { width: 36px; height: 36px; border-radius: 10px; display: block; }
    .section { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--app-muted); padding: 12px 12px 6px; }
    nav a {
      display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px;
      color: var(--p-text-color); text-decoration: none; font-weight: 500; font-size: 0.92rem;
      transition: background 0.15s, color 0.15s;
    }
    nav a i { font-size: 1.05rem; color: var(--app-muted); transition: color 0.15s; }
    nav a:hover { background: var(--p-content-hover-background); }
    nav a.active { background: var(--p-primary-50); color: var(--p-primary-700); }
    nav a.active i { color: var(--p-primary-600); }
    :host-context(.app-dark) nav a.active { background: color-mix(in srgb, var(--p-primary-400) 16%, transparent); color: var(--p-primary-200); }
    :host-context(.app-dark) nav a.active i { color: var(--p-primary-300); }
    .spacer { flex: 1; }
    .user {
      display: flex; align-items: center; gap: 10px; padding: 12px 8px 0; margin-top: 8px;
      border-top: 1px solid var(--app-border);
    }
    .user .who { flex: 1; min-width: 0; line-height: 1.25; }
    .user .who strong { display: block; font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .user .who span { font-size: 0.75rem; color: var(--app-muted); }
    main { flex: 1; min-width: 0; }
    .offline {
      display: flex; align-items: center; gap: 10px; padding: 10px 20px; font-size: 0.88rem;
      background: color-mix(in srgb, #fbb315 18%, var(--app-card)); border-bottom: 1px solid color-mix(in srgb, #fbb315 45%, transparent);
    }
    .offline i { color: #b7791f; }
    :host-context(.app-dark) .offline i { color: #fbb315; }
    .install { margin: 0 4px 8px; }
    .update { display: flex; align-items: flex-start; gap: 12px; width: 100%; }
    .update > i { font-size: 1.25rem; margin-top: 2px; }
    .update .txt { flex: 1; }
    .update .txt strong { display: block; }
    .update .acciones { display: flex; gap: 8px; margin-top: 10px; }
    .topbar { display: none; }
    /* Botón flotante para registrar, al alcance del pulgar (solo en pantallas compactas). */
    .fab {
      position: fixed; z-index: 900; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom));
      filter: drop-shadow(0 6px 14px color-mix(in srgb, var(--p-primary-color) 35%, transparent));
    }
    :host ::ng-deep .fab .p-button { height: 52px; padding-inline: 20px 22px; border-radius: 99px; font-weight: 600; }
    .backdrop { display: none; }

    @media (max-width: 900px) {
      aside { position: fixed; z-index: 1001; left: 0; transform: translateX(-100%); transition: transform 0.2s ease; }
      aside.open { transform: none; box-shadow: 0 0 40px rgba(0, 0, 0, 0.2); }
      .backdrop.open { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(0, 0, 0, 0.35); }
      main { padding-bottom: calc(76px + env(safe-area-inset-bottom)); } /* que el botón flotante no tape el final */
      .topbar {
        display: flex; align-items: center; gap: 4px; position: sticky; top: 0; z-index: 10; padding: 6px 12px 6px 6px;
        background: var(--app-card); border-bottom: 1px solid var(--app-border); font-weight: 700;
      }
      .hamburguesa {
        all: unset; box-sizing: border-box; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 12px;
        cursor: pointer; color: var(--p-text-muted-color);
      }
      .hamburguesa:hover { background: var(--p-content-hover-background); }
      .hamburguesa:focus-visible { outline: 2px solid var(--p-primary-color); outline-offset: 2px; }
      .hamburguesa i { font-size: 1.15rem; }
    }
  `,
  template: `
    <p-toast position="top-right" />
    <p-toast [key]="toastActualizacion" position="bottom-center">
      <ng-template let-message #message>
        <div class="update">
          <i class="pi pi-refresh"></i>
          <div class="txt">
            <strong>{{ message.summary }}</strong>{{ message.detail }}
            <div class="acciones">
              <p-button label="Recargar" size="small" (onClick)="pwa.reload()" />
              <p-button label="Después" size="small" [text]="true" severity="secondary" (onClick)="messages.clear(toastActualizacion)" />
            </div>
          </div>
        </div>
      </ng-template>
    </p-toast>
    <p-confirmdialog [style]="{ width: '420px' }" [breakpoints]="{ '520px': 'calc(100vw - 32px)' }" />

    <div class="backdrop" [class.open]="menuOpen()" (click)="cerrarMenu()"></div>
    <!-- En pantallas compactas el menú cerrado queda inerte (fuera del orden de tabulación) y,
         abierto, el contenido de atrás es el inerte: el foco no escapa del cajón. -->
    <aside id="menu-principal" [class.open]="menuOpen()" aria-label="Navegación principal"
      [attr.inert]="viewport.compacto() && !menuOpen() ? '' : null">
      <div class="brand"><img class="logo" src="brand/logo.png" alt="" /> Balance</div>
      <nav>
        @for (item of nav(); track item.link) {
          @if (item.seccion) { <div class="section">{{ item.seccion }}</div> }
          <a [routerLink]="item.link" routerLinkActive="active" pRipple><i [class]="'pi ' + item.icon"></i>{{ item.label }}</a>
        }
      </nav>
      <div class="spacer"></div>
      @if (pwa.canInstall()) {
        <p-button class="install" label="Instalar app" icon="pi pi-download" [outlined]="true" size="small" [fluid]="true" (onClick)="pwa.install()" />
      }
      <div class="user">
        <p-avatar [label]="iniciales()" shape="circle" [style]="{ background: 'var(--p-primary-100)', color: 'var(--p-primary-700)' }" />
        <div class="who"><strong>{{ auth.user()?.nombre }}</strong><span>{{ auth.isAdmin() ? 'Administrador' : 'Usuario' }}</span></div>
        <p-button [icon]="theme.dark() ? 'pi pi-sun' : 'pi pi-moon'" [text]="true" [rounded]="true" severity="secondary"
          (onClick)="theme.toggle()" [ariaLabel]="theme.dark() ? 'Modo claro' : 'Modo oscuro'" [pTooltip]="theme.dark() ? 'Modo claro' : 'Modo oscuro'" />
        <p-button icon="pi pi-sign-out" [text]="true" [rounded]="true" severity="secondary"
          (onClick)="auth.logout()" ariaLabel="Cerrar sesión" pTooltip="Cerrar sesión" />
      </div>
    </aside>

    <main [attr.inert]="viewport.compacto() && menuOpen() ? '' : null">
      <div class="topbar">
        <button #hamburguesa type="button" class="hamburguesa" (click)="abrirMenu()" aria-label="Abrir menú"
          aria-controls="menu-principal" [attr.aria-expanded]="menuOpen()">
          <i class="pi pi-bars" aria-hidden="true"></i>
        </button>
        Balance
      </div>
      @if (!pwa.online()) {
        <div class="offline" role="status">
          <i class="pi pi-wifi"></i>
          Sin conexión. Los datos no se pueden cargar ni guardar hasta que vuelva la red.
        </div>
      }
      <router-outlet />
    </main>

    @if (viewport.compacto() && !registro.abierto() && !menuOpen()) {
      <p-button class="fab" label="Registrar" icon="pi pi-plus" (onClick)="registro.abrir()" ariaLabel="Registrar movimiento" />
    }
    <app-transaction-dialog [(visible)]="registro.abierto" [accounts]="cuentas()" [categories]="categorias()"
      (saved)="registrado()" />
  `,
})
export class Shell {
  auth = inject(AuthService);
  theme = inject(ThemeService);
  pwa = inject(PwaService);
  messages = inject(MessageService);
  readonly toastActualizacion = TOAST_ACTUALIZACION;
  registro = inject(RegistroRapido);
  viewport = inject(ViewportService);
  private api = inject(ApiService);
  cuentas = signal<Account[]>([]);
  categorias = signal<Category[]>([]);
  menuOpen = signal(false);
  private hamburguesa = viewChild<ElementRef<HTMLButtonElement>>('hamburguesa');
  private host: ElementRef<HTMLElement> = inject(ElementRef);

  abrirMenu() {
    this.menuOpen.set(true);
    // Tras quitar el inert, lleva el foco al primer enlace del menú.
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('#menu-principal nav a')?.focus());
  }

  cerrarMenu() {
    this.menuOpen.set(false);
    setTimeout(() => this.hamburguesa()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  escape() { if (this.menuOpen()) this.cerrarMenu(); }

  // Las opciones de ADMIN se ocultan por comodidad; la seguridad real vive en el backend.
  nav = computed<NavItem[]>(() => [
    { label: 'Dashboard', icon: 'pi-chart-bar', link: '/dashboard' },
    { label: 'Movimientos', icon: 'pi-arrow-right-arrow-left', link: '/movimientos' },
    { label: 'Presupuestos', icon: 'pi-bullseye', link: '/presupuestos' },
    { label: 'Categorías', icon: 'pi-tags', link: '/categorias' },
    ...(this.auth.isAdmin()
      ? [
          { label: 'Resumen global', icon: 'pi-globe', link: '/admin/resumen', seccion: 'Administración' },
          { label: 'Usuarios', icon: 'pi-users', link: '/admin/usuarios' },
        ]
      : []),
  ]);

  iniciales = computed(() =>
    (this.auth.user()?.nombre ?? '?')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join(''),
  );

  /** Atajo N: registrar un movimiento (fuera de campos de texto y sin otro diálogo abierto). */
  @HostListener('document:keydown', ['$event'])
  atajo(e: KeyboardEvent) {
    if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('input, textarea, select, [contenteditable="true"], .p-dialog')) return;
    if (document.querySelector('.p-dialog-mask')) return;
    e.preventDefault();
    this.registro.abrir();
  }

  registrado() {
    this.messages.add({ severity: 'success', summary: 'Movimiento registrado', life: 2500 });
    this.registro.registrado$.next();
  }

  constructor() {
    // Cuentas y categorías al abrir el registro (las categorías pueden haber cambiado).
    effect(() => {
      if (!this.registro.abierto()) return;
      this.api.categories().subscribe((c) => this.categorias.set(c));
      this.api.accounts().subscribe((a) => this.cuentas.set(a));
    });
    // En móvil, cerrar el menú al navegar.
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.menuOpen.set(false));
  }
}
