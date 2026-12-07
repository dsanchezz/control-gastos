import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule],
  styles: `
    .spacer { flex: 1; }
    .who { margin: 0 8px; font-size: 14px; }
    a.active { background: color-mix(in srgb, currentColor 14%, transparent); }
  `,
  template: `
    <mat-toolbar color="primary">
      <span>Control de Gastos</span>
      <a mat-button routerLink="/dashboard" routerLinkActive="active">Dashboard</a>
      <a mat-button routerLink="/movimientos" routerLinkActive="active">Movimientos</a>
      <a mat-button routerLink="/categorias" routerLinkActive="active">Categorías</a>
      <span class="spacer"></span>
      <span class="who">{{ auth.user()?.nombre }}</span>
      <button mat-icon-button (click)="auth.logout()" aria-label="Cerrar sesión" title="Cerrar sesión">
        <mat-icon>logout</mat-icon>
      </button>
    </mat-toolbar>
    <router-outlet />
  `,
})
export class Shell {
  auth = inject(AuthService);
}
