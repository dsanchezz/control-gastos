import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Account, AdminSummary, AdminTransactionFilters, AdminTransactionPage, AdminUser, AdminUserPage, BudgetInput, BudgetList, Category,
  CategoryInput, CategorySummary, MonthlySummary, Role, TransactionFilters, TransactionInput, TransactionPage, Trend,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  accounts() { return this.http.get<Account[]>('/api/accounts'); }
  categories() { return this.http.get<Category[]>('/api/categories'); }
  createCategory(c: CategoryInput) { return this.http.post<Category>('/api/categories', c); }
  updateCategory(id: string, c: Partial<Omit<CategoryInput, 'global'>>) { return this.http.put<Category>(`/api/categories/${id}`, c); }
  deleteCategory(id: string) { return this.http.delete(`/api/categories/${id}`); }

  transactions(f: TransactionFilters) {
    return this.http.get<TransactionPage>('/api/transactions', { params: txParams(f) });
  }
  createTransaction(t: TransactionInput) { return this.http.post('/api/transactions', t); }
  updateTransaction(id: string, t: Partial<TransactionInput>) { return this.http.put(`/api/transactions/${id}`, t); }
  deleteTransaction(id: string) { return this.http.delete(`/api/transactions/${id}`); }

  summary(mes: number, anio: number) {
    return this.http.get<MonthlySummary>('/api/summary', { params: { mes, anio } });
  }
  summaryByCategory(mes: number, anio: number) {
    return this.http.get<CategorySummary>('/api/summary/by-category', { params: { mes, anio } });
  }
  budgets(mes: number, anio: number) {
    return this.http.get<BudgetList>('/api/budgets', { params: { mes, anio } });
  }
  /** Crea el presupuesto o, si ya existe para esa categoría y mes, actualiza su límite. */
  saveBudget(b: BudgetInput) { return this.http.post('/api/budgets', b); }
  updateBudget(id: string, limite: number) { return this.http.put(`/api/budgets/${id}`, { limite }); }
  deleteBudget(id: string) { return this.http.delete(`/api/budgets/${id}`); }

  /** Últimos `meses` meses que terminan en mes/anio. */
  trend(meses: number, mes: number, anio: number) {
    return this.http.get<Trend>('/api/summary/trend', { params: { meses, mes, anio } });
  }

  /* Administración (el backend exige rol ADMIN) */
  adminUsers(q: string, page: number, limit: number) {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<AdminUserPage>('/api/admin/users', { params });
  }
  updateUserRole(id: string, rol: Role) { return this.http.put<AdminUser>(`/api/admin/users/${id}/role`, { rol }); }
  updateUserStatus(id: string, activo: boolean) { return this.http.patch<AdminUser>(`/api/admin/users/${id}/status`, { activo }); }
  adminTransactions(f: AdminTransactionFilters) {
    let params = txParams(f);
    if (f.userId) params = params.set('userId', f.userId);
    return this.http.get<AdminTransactionPage>('/api/admin/transactions', { params });
  }
  adminSummary(mes: number, anio: number) {
    return this.http.get<AdminSummary>('/api/admin/summary', { params: { mes, anio } });
  }
}

/** Filtros de movimientos como query params (hasta incluye el día completo). */
function txParams(f: TransactionFilters) {
  let params = new HttpParams().set('page', f.page).set('limit', f.limit);
  if (f.desde) params = params.set('desde', f.desde);
  if (f.hasta) params = params.set('hasta', f.hasta + 'T23:59:59.999Z');
  if (f.categoria) params = params.set('categoria', f.categoria);
  if (f.tipo) params = params.set('tipo', f.tipo);
  return params;
}
