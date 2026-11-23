export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<{ success: boolean; meta: Record<string, unknown>; results?: T[] }>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: boolean }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<Array<{ results: T[]; success: boolean }>>;
}

export interface WorkerEnv {
  DB: D1Database;
  OWNER_EMAIL: string;
  ALLOWED_ORIGINS: string;
  SESSION_SIGNING_SECRET?: string;
  OWNER_BOOTSTRAP_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  APP_PUBLIC_URL?: string;
  ADMIN_PUBLIC_URL?: string;
}

export interface SessionClaims {
  sid: string;
  sub: string;
  type: 'user' | 'owner';
  email: string;
  exp: number;
}
