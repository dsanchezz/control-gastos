import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { AuthService } from '../../core/auth.service';
import { AuthHero } from './auth-hero';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, InputTextModule, PasswordModule, ButtonModule, MessageModule, AuthHero],
  styleUrl: './auth-card.scss',
  template: `
    <app-auth-hero />
    <div class="panel">
      <div class="box">
        <div class="marca" aria-hidden="true"><img src="brand/logo.png" alt="" /> Balance</div>
        <h1>Crea tu cuenta</h1>
        <p class="sub">Empieza a controlar tus gastos en minutos.</p>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="nombre">Nombre</label>
            <input pInputText id="nombre" formControlName="nombre" autocomplete="name" [fluid]="true"
              [invalid]="form.controls.nombre.touched && form.controls.nombre.invalid" />
            @if (form.controls.nombre.touched && form.controls.nombre.invalid) { <small class="error">Requerido</small> }
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input pInputText id="email" type="email" formControlName="email" autocomplete="username" [fluid]="true"
              [invalid]="form.controls.email.touched && form.controls.email.invalid" />
            @if (form.controls.email.touched && form.controls.email.invalid) { <small class="error">Email no válido</small> }
          </div>
          <div class="field">
            <label for="password">Contraseña</label>
            <p-password inputId="password" formControlName="password" [toggleMask]="true" autocomplete="new-password"
              [fluid]="true" promptLabel="Mínimo 8 caracteres" weakLabel="Débil" mediumLabel="Media" strongLabel="Fuerte" />
            @if (form.controls.password.touched && form.controls.password.invalid) { <small class="error">Mínimo 8 caracteres</small> }
          </div>
          @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle">{{ error() }}</p-message> }
          <p-button type="submit" label="Crear cuenta" [loading]="loading()" [fluid]="true" />
        </form>
        <p class="alt">¿Ya tienes cuenta? <a routerLink="/login">Inicia sesión</a></p>
      </div>
    </div>
  `,
})
export class Register {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  form = this.fb.nonNullable.group({
    nombre: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });
  loading = signal(false);
  error = signal('');

  submit() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set('');
    const { nombre, email, password } = this.form.getRawValue();
    this.auth.register(nombre, email, password).subscribe({
      next: () => this.router.navigateByUrl('/dashboard'),
      error: (e: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(e.status === 409 ? 'El email ya está registrado' : 'No se pudo crear la cuenta');
      },
    });
  }
}
