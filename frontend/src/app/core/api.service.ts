import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Account, Category, CategorySummary, MonthlySummary, TransactionFilters, TransactionInput, TransactionPage,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  accounts() { return this.http.get<Account[]>('/api/accounts'); }
  categories() { return this.http.get<Category[]>('/api/categories'); }

  transactions(f: TransactionFilters) {
    let params = new HttpParams().set('page', f.page).set('limit', f.limit);
    if (f.desde) params = params.set('desde', f.desde);
    if (f.hasta) params = params.set('hasta', f.hasta + 'T23:59:59.999Z');
    if (f.categoria) params = params.set('categoria', f.categoria);
    if (f.tipo) params = params.set('tipo', f.tipo);
    return this.http.get<TransactionPage>('/api/transactions', { params });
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
}
