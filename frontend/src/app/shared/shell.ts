import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Ripple } from 'primeng/ripple';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ThemeService } from '../core/theme';

interface NavItem { label: string; icon: string; link: string; }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule, AvatarModule, ToastModule, ConfirmDialogModule, TooltipModule, Ripple],
  styles: `
    :host { display: flex; min-height: 100vh; }
    aside {
      width: 248px; flex: none; position: sticky; top: 0; height: 100vh; box-sizing: border-box;
      display: flex; flex-direction: column; gap: 4px; padding: 20px 14px;
      background: var(--app-card); border-right: 1px solid var(--app-border);
    }
    .brand { display: flex; align-items: center; gap: 10px; padding: 4px 10px 20px; font-weight: 700; font-size: 1.05rem; letter-spacing: -0.01em; }
    .logo {
      width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: #fff;
      background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-700));
    }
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
    .topbar { display: none; }
    .backdrop { display: none; }

    @media (max-width: 900px) {
      aside { position: fixed; z-index: 1001; left: 0; transform: translateX(-100%); transition: transform 0.2s ease; }
      aside.open { transform: none; box-shadow: 0 0 40px rgba(0, 0, 0, 0.2); }
      .backdrop.open { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(0, 0, 0, 0.35); }
      .topbar {
        display: flex; align-items: center; gap: 8px; position: sticky; top: 0; z-index: 10; padding: 10px 12px;
        background: var(--app-card); border-bottom: 1px solid var(--app-border); font-weight: 700;
      }
    }
  `,
  template: `
    <p-toast position="top-right" />
    <p-confirmdialog [style]="{ width: '420px' }" />

    <div class="backdrop" [class.open]="menuOpen()" (click)="menuOpen.set(false)"></div>
    <aside [class.open]="menuOpen()" aria-label="Navegación principal">
      <div class="brand"><span class="logo"><i class="pi pi-wallet"></i></span> Balance</div>
      <nav>
        @for (item of nav(); track item.link) {
          @if (item.link === '/admin/usuarios') { <div class="section">Administración</div> }
          <a [routerLink]="item.link" routerLinkActive="active" pRipple><i [class]="'pi ' + item.icon"></i>{{ item.label }}</a>
        }
      </nav>
      <div class="spacer"></div>
      <div class="user">
        <p-avatar [label]="iniciales()" shape="circle" [style]="{ background: 'var(--p-primary-100)', color: 'var(--p-primary-700)' }" />
        <div class="who"><strong>{{ auth.user()?.nombre }}</strong><span>{{ auth.isAdmin() ? 'Administrador' : 'Usuario' }}</span></div>
        <p-button [icon]="theme.dark() ? 'pi pi-sun' : 'pi pi-moon'" [text]="true" [rounded]="true" severity="secondary"
          (onClick)="theme.toggle()" [ariaLabel]="theme.dark() ? 'Modo claro' : 'Modo oscuro'" [pTooltip]="theme.dark() ? 'Modo claro' : 'Modo oscuro'" />
        <p-button icon="pi pi-sign-out" [text]="true" [rounded]="true" severity="secondary"
          (onClick)="auth.logout()" ariaLabel="Cerrar sesión" pTooltip="Cerrar sesión" />
      </div>
    </aside>

    <main>
      <div class="topbar">
        <p-button icon="pi pi-bars" [text]="true" severity="secondary" (onClick)="menuOpen.set(true)" ariaLabel="Abrir menú" />
        Balance
      </div>
      <router-outlet />
    </main>
  `,
})
export class Shell {
  auth = inject(AuthService);
  theme = inject(ThemeService);
  menuOpen = signal(false);

  // Las opciones de ADMIN se ocultan por comodidad; la seguridad real vive en el backend.
  nav = computed<NavItem[]>(() => [
    { label: 'Dashboard', icon: 'pi-chart-bar', link: '/dashboard' },
    { label: 'Movimientos', icon: 'pi-arrow-right-arrow-left', link: '/movimientos' },
    { label: 'Presupuestos', icon: 'pi-bullseye', link: '/presupuestos' },
    { label: 'Categorías', icon: 'pi-tags', link: '/categorias' },
  ]);

  iniciales = computed(() =>
    (this.auth.user()?.nombre ?? '?')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join(''),
  );

  constructor() {
    // En móvil, cerrar el menú al navegar.
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.menuOpen.set(false));
  }
}
