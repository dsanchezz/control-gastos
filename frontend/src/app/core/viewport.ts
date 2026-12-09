import { Injectable, signal } from '@angular/core';

/** Señal que sigue una media query. */
function media(query: string) {
  const mq = matchMedia(query);
  const s = signal(mq.matches);
  mq.addEventListener('change', (e) => s.set(e.matches));
  return s.asReadonly();
}

/** Puntos de corte compartidos por las pantallas. */
@Injectable({ providedIn: 'root' })
export class ViewportService {
  /** Teléfono: listas apiladas en lugar de tablas. */
  readonly movil = media('(max-width: 640px)');
  /** Menú lateral convertido en cajón (coincide con el @media del shell). */
  readonly compacto = media('(max-width: 900px)');
}
