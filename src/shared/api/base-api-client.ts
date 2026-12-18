import type { APIRequestContext, APIResponse } from '@playwright/test';
import { Logger } from '../utils/logger.js';

export interface ApiResult<T = unknown> {
  status: number;
  ok: boolean;
  body: { success?: boolean; data?: T; message?: string; errorCode?: string; errors?: unknown } & Record<string, unknown>;
  data: T;
}

/** Thin wrapper over Playwright's APIRequestContext with bearer auth and redacted logging. */
export class BaseApiClient {
  protected token?: string;
  protected readonly log: Logger;

  constructor(protected readonly request: APIRequestContext, protected readonly baseUrl: string, scope = 'api') {
    this.log = new Logger(scope);
  }

  setAuthToken(token: string | undefined) { this.token = token; }
  get authToken() { return this.token; }

  protected resolve(path: string) {
    return /^https?:\/\//.test(path) ? path : `${this.baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
  }

  private headers(extra?: Record<string, string>) {
    return { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}), ...extra };
  }

  private async wrap<T>(method: string, path: string, res: APIResponse, payload?: unknown): Promise<ApiResult<T>> {
    let body: ApiResult<T>['body'] = {};
    try { body = await res.json(); } catch { /* non-JSON */ }
    this.log.debug(`${method} ${path} -> ${res.status()}`, { request: payload, response: body });
    return { status: res.status(), ok: res.ok(), body, data: (body?.data ?? body) as T };
  }

  async get<T>(path: string, params?: Record<string, string | number>) {
    return this.wrap<T>('GET', path, await this.request.get(this.resolve(path), { headers: this.headers(), params }));
  }
  async post<T>(path: string, data?: unknown) {
    return this.wrap<T>('POST', path, await this.request.post(this.resolve(path), { headers: this.headers(), data: data ?? {} }), data);
  }
  async put<T>(path: string, data?: unknown) {
    return this.wrap<T>('PUT', path, await this.request.put(this.resolve(path), { headers: this.headers(), data: data ?? {} }), data);
  }
  async patch<T>(path: string, data?: unknown) {
    return this.wrap<T>('PATCH', path, await this.request.patch(this.resolve(path), { headers: this.headers(), data: data ?? {} }), data);
  }
  async delete<T>(path: string) {
    return this.wrap<T>('DELETE', path, await this.request.delete(this.resolve(path), { headers: this.headers() }));
  }
}
