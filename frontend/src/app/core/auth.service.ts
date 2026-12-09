import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthResponse, User } from './models';

// La app puede servirse en varias subrutas del mismo dominio (p. ej. /integradora/balance/ y
// /integradora/test/balance/): cada una guarda su propia sesión. En local queda 'gastos.token'.
const NS = 'gastos' + new URL(document.baseURI).pathname.replace(/\/$/, '').replaceAll('/', '.');
const TOKEN_KEY = `${NS}.token`;
const USER_KEY = `${NS}.user`;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private _user = signal<User | null>(this.readUser());

  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._token());
  readonly isAdmin = computed(() => this._user()?.rol === 'ADMIN');

  get token() { return this._token(); }

  login(email: string, password: string) {
    return this.http.post<AuthResponse>('api/auth/login', { email, password }).pipe(tap((r) => this.store(r)));
  }

  register(nombre: string, email: string, password: string) {
    return this.http.post<AuthResponse>('api/auth/register', { nombre, email, password }).pipe(tap((r) => this.store(r)));
  }

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._token.set(null);
    this._user.set(null);
    this.router.navigateByUrl('/login');
  }

  private store(r: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, r.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
    this._token.set(r.accessToken);
    this._user.set(r.user);
  }

  private readUser(): User | null {
    try { return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null'); } catch { return null; }
  }
}
