import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { MessageService } from 'primeng/api';
import { filter, interval } from 'rxjs';

/** Evento de Chrome/Edge/Android que permite mostrar el diálogo de instalación propio. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Toast con botón "Recargar" que el shell pinta con su plantilla #message. */
export const TOAST_ACTUALIZACION = 'actualizacion';

/**
 * Comportamiento de la app instalada: aviso de versión nueva, estado de
 * conexión e instalación. La API no se guarda en caché (ver ngsw-config.json),
 * así que sin conexión solo abre la app y se avisa que no hay datos.
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  private sw = inject(SwUpdate);
  private messages = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private installEvent: BeforeInstallPromptEvent | null = null;

  readonly online = signal(navigator.onLine);
  readonly canInstall = signal(false);

  constructor() {
    window.addEventListener('online', () => this.online.set(true));
    window.addEventListener('offline', () => this.online.set(false));

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.installEvent = e as BeforeInstallPromptEvent;
      this.canInstall.set(true);
    });
    window.addEventListener('appinstalled', () => {
      this.installEvent = null;
      this.canInstall.set(false);
    });

    if (!this.sw.isEnabled) return;

    this.sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'), takeUntilDestroyed(this.destroyRef))
      .subscribe(() =>
        this.messages.add({
          key: TOAST_ACTUALIZACION,
          severity: 'info',
          summary: 'Hay una nueva versión',
          detail: 'Recarga para usarla.',
          sticky: true,
        }),
      );

    // La caché quedó inconsistente (p. ej. el navegador borró archivos): solo queda recargar.
    this.sw.unrecoverable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => location.reload());

    // Con la app abierta mucho tiempo, buscar versiones nuevas cada 30 min.
    interval(30 * 60 * 1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.sw.checkForUpdate().catch(() => undefined));
  }

  async install() {
    if (!this.installEvent) return;
    await this.installEvent.prompt();
    await this.installEvent.userChoice;
    this.installEvent = null;
    this.canInstall.set(false);
  }

  async reload() {
    await this.sw.activateUpdate().catch(() => undefined);
    location.reload();
  }
}
