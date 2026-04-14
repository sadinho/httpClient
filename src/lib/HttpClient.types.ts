export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

type Primitive = string | number | boolean;

type QueryValue = Primitive | null | undefined;

export type QueryParams = Record<string, QueryValue>;

export type HttpResponseType = 'auto' | 'json' | 'text' | 'blob' | 'arrayBuffer';

export interface RequestConfig extends Omit<RequestInit, 'method' | 'headers'> {
  url?: string;
  baseURL?: string;
  params?: QueryParams;
  data?: unknown;
  headers?: HeadersInit;
  method?: HttpMethod;
  timeout?: number;
  retry?: number;
  retryDelay?: number | ((attempt: number, error: unknown) => number);
  retryOnStatuses?: number[];
  retryOnMethods?: HttpMethod[];
  retryOnNetworkError?: boolean;
  retryOnTimeout?: boolean;
  responseType?: HttpResponseType;
}

export interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  config: RequestConfig;
  request: Response;
}

export type FulfilledHandler<T> = (value: T) => T | Promise<T>;

export type RejectedHandler = (error: unknown) => unknown;

export interface InterceptorHandler<T> {
  onFulfilled?: FulfilledHandler<T>;
  onRejected?: RejectedHandler;
}
