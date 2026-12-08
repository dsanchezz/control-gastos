import { Component } from '@angular/core';

/** Panel decorativo de login y registro. */
@Component({
  selector: 'app-auth-hero',
  styleUrl: './auth-hero.scss',
  template: `
    <div class="brand"><img src="brand/logo.png" alt="" /> Balance</div>
    <img class="mascota" src="brand/cerdito.png" alt="" />
    <div>
      <h2>Tus finanzas, claras y bajo control.</h2>
      <p>Registra ingresos y gastos, define presupuestos por categoría y entiende a dónde va tu dinero cada mes.</p>
      <ul>
        <li><i class="pi pi-chart-bar"></i> Resumen mensual y tendencia</li>
        <li><i class="pi pi-bell"></i> Alertas de presupuesto</li>
        <li><i class="pi pi-shield"></i> Tus datos solo son tuyos</li>
      </ul>
    </div>
    <small>© {{ anio }} Balance</small>
  `,
})
export class AuthHero {
  anio = new Date().getFullYear();
}
