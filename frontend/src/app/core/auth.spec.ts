import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';
import { adminGuard, authGuard } from './guards';

function setup() {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
  });
  return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

const resp = (rol: 'ADMIN' | 'USUARIO') => ({ accessToken: 'tok123', user: { id: '1', nombre: 'A', email: 'a@a.com', rol } });

describe('auth', () => {
  it('login guarda sesión y el interceptor agrega el Bearer', () => {
    const { auth, http, ctrl } = setup();
    auth.login('a@a.com', 'x').subscribe();
    ctrl.expectOne('/api/auth/login').flush(resp('USUARIO'));
    expect(auth.isLoggedIn()).toBe(true);

    http.get('/api/transactions').subscribe();
    const req = ctrl.expectOne('/api/transactions');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok123');
    req.flush({});
  });

  it('un 401 en una ruta protegida cierra la sesión', () => {
    const { auth, http, ctrl } = setup();
    auth.login('a@a.com', 'x').subscribe();
    ctrl.expectOne('/api/auth/login').flush(resp('USUARIO'));

    http.get('/api/summary').subscribe({ error: () => {} });
    ctrl.expectOne('/api/summary').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('authGuard redirige a /login sin sesión', () => {
    const { router } = setup();
    const r = TestBed.runInInjectionContext(() => authGuard({} as any, {} as any));
    expect(router.serializeUrl(r as any)).toBe('/login');
  });

  it('adminGuard bloquea a USUARIO y permite a ADMIN', () => {
    const { auth, ctrl, router } = setup();
    auth.login('a@a.com', 'x').subscribe();
    ctrl.expectOne('/api/auth/login').flush(resp('USUARIO'));
    const r = TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));
    expect(router.serializeUrl(r as any)).toBe('/dashboard');

    auth.login('a@a.com', 'x').subscribe();
    ctrl.expectOne('/api/auth/login').flush(resp('ADMIN'));
    expect(TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any))).toBe(true);
  });
});
