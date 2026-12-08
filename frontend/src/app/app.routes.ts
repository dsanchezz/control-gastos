import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login').then((m) => m.Login) },
  { path: 'registro', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register').then((m) => m.Register) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/shell').then((m) => m.Shell),
    children: [
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard) },
      { path: 'movimientos', loadComponent: () => import('./features/transactions/transactions').then((m) => m.Transactions) },
      { path: 'presupuestos', loadComponent: () => import('./features/budgets/budgets').then((m) => m.Budgets) },
      { path: 'categorias', loadComponent: () => import('./features/categories/categories').then((m) => m.Categories) },
      {
        path: 'admin',
        canActivate: [adminGuard],
        children: [
          { path: 'resumen', loadComponent: () => import('./features/admin/overview').then((m) => m.AdminOverview) },
          { path: 'usuarios', loadComponent: () => import('./features/admin/users').then((m) => m.AdminUsers) },
          { path: '', pathMatch: 'full', redirectTo: 'resumen' },
        ],
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
