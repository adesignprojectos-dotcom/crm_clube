export type TableRef = { __table: string; [column: string]: any };
export type ColumnRef = { __table: string; __column: string };
export type Filter = { kind: 'eq'; operator?: 'eq' | 'lte' | 'gte' | 'neq'; column: ColumnRef; value: unknown } | { kind: 'and'; filters: Filter[] };
type Sort = { column: ColumnRef; direction: 'asc' | 'desc' };

const toSnake = (value: string) => value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toCamel = (value: string) => value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

export function table(name: string): TableRef {
  return new Proxy({ __table: name }, {
    get(target, property) {
      if (property === '__table') return target.__table;
      if (typeof property !== 'string') return undefined;
      return { __table: name, __column: toSnake(property) } satisfies ColumnRef;
    },
  }) as TableRef;
}

export function eq(column: ColumnRef, value: unknown): Filter {
  return { kind: 'eq', column, value };
}

export function lte(column: ColumnRef, value: unknown): Filter {
  return { kind: 'eq', operator: 'lte', column, value };
}

export function neq(column: ColumnRef, value: unknown): Filter {
  return { kind: 'eq', operator: 'neq', column, value };
}

export function and(...filters: (Filter | undefined)[]): Filter {
  return { kind: 'and', filters: filters.filter((filter): filter is Filter => Boolean(filter)) };
}

export function desc(column: ColumnRef): Sort {
  return { column, direction: 'desc' };
}

export function asc(column: ColumnRef): Sort {
  return { column, direction: 'asc' };
}

function config() {
  const url = (process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'] || '').replace(/\/$/, '');
  const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !key) throw new Error('Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no servidor.');
  return { url, key };
}

function encodeRow(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined).map(([key, value]) => [toSnake(key), value]));
}

function decodeRows<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.map((row) => Object.fromEntries(Object.entries(row as Record<string, unknown>).map(([key, item]) => {
    const timestamp = ['created_at', 'updated_at', 'occurred_at', 'completed_at', 'resolved_at', 'last_interaction_at', 'last_movement_at'].includes(key);
    return [toCamel(key), timestamp && typeof item === 'string' ? new Date(item) : item];
  })) as T);
}

function appendFilter(params: URLSearchParams, filter?: Filter): void {
  if (!filter) return;
  if (filter.kind !== 'and') {
    params.append(filter.column.__column, `${filter.operator ?? 'eq'}.${String(filter.value)}`);
    return;
  }
  if (filter.filters.length) {
    const expression = filter.filters.map((entry) => {
      if (entry.kind !== 'eq') throw new Error('Filtros AND aninhados não são suportados.');
      return `${entry.column.__column}.${entry.operator ?? 'eq'}.${String(entry.value)}`;
    }).join(',');
    params.append('and', `(${expression})`);
  }
}

async function request<T>(tableName: string, method: string, params: URLSearchParams, body?: unknown, returning = false, prefer?: string): Promise<T[]> {
  const { url, key } = config();
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
  };
  const preferences = [prefer, returning ? 'return=representation' : undefined].filter(Boolean);
  if (preferences.length) headers.Prefer = preferences.join(',');
  const query = params.toString();
  const response = await fetch(`${url}/rest/v1/${tableName}${query ? `?${query}` : ''}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => null) as { message?: string; details?: string; hint?: string } | unknown;
  if (!response.ok) {
    const error = payload as { message?: string; details?: string; hint?: string };
    throw new Error([error.message || `Supabase respondeu HTTP ${response.status}.`, error.details, error.hint].filter(Boolean).join(' '));
  }
  return decodeRows<T>(payload);
}

class SelectQuery<T = Record<string, any>> implements PromiseLike<T[]> {
  private source?: TableRef;
  private filter?: Filter;
  private maxRows?: number;
  private rowOffset?: number;
  private sort?: Sort | Sort[];
  private fields = '*';

  constructor(fields?: Record<string, ColumnRef>) {
    if (fields) this.fields = Object.keys(fields).map((key) => `${key}:${fields[key].__column}`).join(',');
  }
  from(source: TableRef) { this.source = source; return this; }
  where(filter?: Filter) { this.filter = filter; return this; }
  limit(count: number) { this.maxRows = count; return this; }
  offset(count: number) { this.rowOffset = count; return this; }
  orderBy(sort: Sort | Sort[]) { this.sort = sort; return this; }
  then<TResult1 = T[], TResult2 = never>(onfulfilled?: ((value: T[]) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null): PromiseLike<TResult1 | TResult2> {
    const params = new URLSearchParams({ select: this.fields });
    appendFilter(params, this.filter);
    if (this.sort) {
      const sorts = Array.isArray(this.sort) ? this.sort : [this.sort];
      params.set('order', sorts.map((sort) => `${sort.column.__column}.${sort.direction}`).join(','));
    }
    if (this.maxRows !== undefined) params.set('limit', String(this.maxRows));
    if (this.rowOffset !== undefined) params.set('offset', String(this.rowOffset));
    return request<T>(this.requiredSource().__table, 'GET', params).then(onfulfilled, onrejected);
  }
  private requiredSource(): TableRef { if (!this.source) throw new Error('Supabase select precisa de uma tabela.'); return this.source; }
}

class MutationQuery<T = Record<string, any>> implements PromiseLike<T[]> {
  private filter?: Filter;
  private payload?: unknown;
  private shouldReturn = false;
  private prefer?: string;
  constructor(private source: TableRef, private method: 'POST' | 'PATCH' | 'DELETE') {}
  values(value: Record<string, unknown> | Record<string, unknown>[]) { this.payload = Array.isArray(value) ? value.map(encodeRow) : encodeRow(value); return this; }
  set(value: Record<string, unknown>) { this.payload = encodeRow(value); return this; }
  where(filter?: Filter) { this.filter = filter; return this; }
  onConflictDoUpdate(options: { target: ColumnRef | ColumnRef[]; set: Record<string, unknown> }) {
    const targets = Array.isArray(options.target) ? options.target : [options.target];
    this.prefer = 'resolution=merge-duplicates';
    this.conflict = targets.map((target) => target.__column).join(',');
    const updates = encodeRow(options.set);
    if (Array.isArray(this.payload)) {
      this.payload = this.payload.map((row) => ({ ...(row as Record<string, unknown>), ...updates }));
    } else {
      this.payload = { ...((this.payload ?? {}) as Record<string, unknown>), ...updates };
    }
    return this;
  }
  onConflictDoNothing(options: { target: ColumnRef | ColumnRef[] }) {
    const targets = Array.isArray(options.target) ? options.target : [options.target];
    this.prefer = 'resolution=ignore-duplicates';
    this.conflict = targets.map((target) => target.__column).join(',');
    return this;
  }
  private conflict?: string;
  returningRows() { this.shouldReturn = true; return this; }
  returning() { this.shouldReturn = true; return this; }
  then<TResult1 = T[], TResult2 = never>(onfulfilled?: ((value: T[]) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null): PromiseLike<TResult1 | TResult2> {
    const params = new URLSearchParams();
    appendFilter(params, this.filter);
    if (this.shouldReturn) params.set('select', '*');
    if (this.conflict) params.set('on_conflict', this.conflict);
    return request<T>(this.source.__table, this.method, params, this.payload, this.shouldReturn, this.prefer).then(onfulfilled, onrejected);
  }
}

export const db = {
  select: (fields?: Record<string, ColumnRef>) => new SelectQuery(fields),
  insert: (source: TableRef) => new MutationQuery(source, 'POST'),
  update: (source: TableRef) => new MutationQuery(source, 'PATCH'),
  delete: (source: TableRef) => new MutationQuery(source, 'DELETE'),
};

export async function countRows(source: TableRef, filter?: Filter): Promise<number> {
  const { url, key } = config();
  const params = new URLSearchParams({ select: 'id' });
  appendFilter(params, filter);
  const response = await fetch(`${url}/rest/v1/${source.__table}?${params.toString()}`, {
    method: 'HEAD',
    headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact' },
  });
  if (!response.ok) throw new Error(`Supabase respondeu HTTP ${response.status} ao contar ${source.__table}.`);
  const total = Number(response.headers.get('content-range')?.split('/').at(-1));
  if (!Number.isFinite(total)) throw new Error(`Supabase não devolveu a contagem de ${source.__table}.`);
  return total;
}
