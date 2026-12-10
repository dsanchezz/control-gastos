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
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, InputTextModule, PasswordModule, ButtonModule, MessageModule, AuthHero],
  styleUrl: './auth-card.scss',
  template: `
    <app-auth-hero />
    <div class="panel">
      <div class="box">
        <div class="marca" aria-hidden="true"><img src="brand/logo.png" alt="" /> Balance</div>
        <h1>Chicharrón preparado</h1>
        <p class="sub">Inicia sesión para ver tu balance.</p>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="email">Email</label>
            <input pInputText id="email" type="email" formControlName="email" autocomplete="username" [fluid]="true"
              [invalid]="form.controls.email.touched && form.controls.email.invalid" />
            @if (form.controls.email.touched && form.controls.email.invalid) { <small class="error">Email no válido</small> }
          </div>
          <div class="field">
            <label for="password">Contraseña</label>
            <p-password inputId="password" formControlName="password" [feedback]="false" [toggleMask]="true"
              autocomplete="current-password" [fluid]="true" />
            @if (form.controls.password.touched && form.controls.password.invalid) { <small class="error">Requerida</small> }
          </div>
          @if (error()) { <p-message severity="error" icon="pi pi-exclamation-circle">{{ error() }}</p-message> }
          <p-button type="submit" label="Entrar" icon="pi pi-arrow-right" iconPos="right" [loading]="loading()" [fluid]="true" />
        </form>
        <p class="alt">¿No tienes cuenta? <a routerLink="/registro">Regístrate</a></p>
      </div>
    </div>
  `,
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  loading = signal(false);
  error = signal('');

  submit() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigateByUrl('/dashboard'),
      error: (e: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(e.status === 401 ? 'Credenciales inválidas' : 'No se pudo iniciar sesión');
      },
    });
  }
}
