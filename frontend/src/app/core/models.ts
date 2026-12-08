export type Role = 'ADMIN' | 'USUARIO';
export type TxType = 'INGRESO' | 'GASTO';

export interface User { id: string; nombre: string; email: string; rol: Role; }
export interface AuthResponse { accessToken: string; user: User; }

export interface Account { id: string; nombre: string; tipo: string; saldoInicial: string; }
export interface Category { id: string; userId: string | null; nombre: string; tipo: TxType; color: string; }
export interface CategoryInput { nombre: string; tipo: TxType; color?: string; global?: boolean; }

export interface Transaction {
  id: string;
  accountId: string;
  categoryId: string;
  monto: string;
  tipo: TxType;
  fecha: string;
  nota: string | null;
  category: Category;
  account: Account;
}
export interface TransactionPage { items: Transaction[]; total: number; page: number; limit: number; }
export interface TransactionInput {
  accountId: string; categoryId: string; monto: number; tipo: TxType; fecha: string; nota?: string;
}
export interface TransactionFilters {
  desde?: string; hasta?: string; categoria?: string; tipo?: TxType | ''; page: number; limit: number;
}

export interface MonthlySummary { mes: number; anio: number; ingresos: string; gastos: string; balance: string; movimientos: number; }
export type BudgetStatus = 'ok' | 'alerta' | 'excedido';
export interface Budget {
  id: string; categoryId: string; categoria: string; color: string; mes: number; anio: number;
  limite: string; gastado: string; restante: string; porcentaje: number; estado: BudgetStatus;
}
export interface BudgetList { mes: number; anio: number; items: Budget[]; alertas: number; }
export interface BudgetInput { categoryId: string; mes: number; anio: number; limite: number; }

export interface TrendItem { mes: number; anio: number; ingresos: string; gastos: string; balance: string; }
export interface Trend { meses: number; items: TrendItem[]; }

/** Extrae el mensaje de error que devuelve la API ({ message }), si lo hay. */
export function apiError(err: unknown, fallback: string): string {
  const msg = (err as { error?: { message?: string | string[] } })?.error?.message;
  return Array.isArray(msg) ? msg.join('. ') : msg || fallback;
}

export interface CategorySummary {
  mes: number; anio: number; tipo: TxType; total: string;
  items: { categoryId: string; nombre: string; color: string; total: string; movimientos: number; porcentaje: number }[];
}

/* Administración */
export interface AdminUser {
  id: string; nombre: string; email: string; rol: Role; activo: boolean; createdAt: string; movimientos: number;
}
export interface AdminUserPage { items: AdminUser[]; total: number; page: number; limit: number; }
export interface AdminTransaction extends Transaction { user: { id: string; nombre: string; email: string }; }
export interface AdminTransactionPage { items: AdminTransaction[]; total: number; page: number; limit: number; }
export interface AdminTransactionFilters extends TransactionFilters { userId?: string; }
export interface AdminSummary extends MonthlySummary {
  usuarios: { total: number; activos: number };
  gastoPorCategoria: CategorySummary['items'];
}
