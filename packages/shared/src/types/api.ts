// Every API response has one of these two shapes, so the frontend handles them the same way everywhere.

export interface ApiSuccess<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  error: {
    code: string; // machine-readable, e.g. "VALIDATION_ERROR"
    message: string; // human-readable, safe to show the user
    details?: unknown; // e.g. per-field validation errors
    requestId?: string; // quote this when reporting a bug; matches the server log line
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  database?: 'ok' | 'unreachable';
  timestamp: string;
}
