import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

/**
 * Alta de movimientos desde cualquier pantalla. El shell monta un solo diálogo;
 * el botón flotante, el atajo N, el dashboard y Movimientos solo piden abrirlo.
 */
@Injectable({ providedIn: 'root' })
export class RegistroRapido {
  readonly abierto = signal(false);
  /** Avisa que se registró un movimiento, para que la pantalla actual recargue. */
  readonly registrado$ = new Subject<void>();

  abrir() { this.abierto.set(true); }
}
