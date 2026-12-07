import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeEsMx from '@angular/common/locales/es-MX';
import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
  isDevMode,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { ENV } from './core/env.generated';
import { AppPreset, DARK_CLASS, PRIMENG_ES } from './core/theme';
import { provideServiceWorker } from '@angular/service-worker';

registerLocaleData(localeEsMx);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    providePrimeNG({
      theme: { preset: AppPreset, options: { darkModeSelector: `.${DARK_CLASS}` } },
      ripple: true,
      translation: PRIMENG_ES,
      // Clave de frontend/.env (PRIMENG_LICENSE); ver scripts/env.mjs.
      license: ENV.primengLicense || undefined,
    }),
    MessageService,
    ConfirmationService,
    { provide: LOCALE_ID, useValue: 'es-MX' },
    // Sin esto el pipe currency usa USD y muestra "USD18,000.00".
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'MXN' },
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
