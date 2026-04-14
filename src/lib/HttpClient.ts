import type {
  FulfilledHandler,
  HttpMethod,
  HttpResponse,
  HttpResponseType,
  InterceptorHandler,
  QueryParams,
  RejectedHandler,
  RequestConfig,
} from './HttpClient.types';

export type {
  HttpMethod,
  HttpResponse,
  HttpResponseType,
  QueryParams,
  RequestConfig,
} from './HttpClient.types';

export class HttpClientError<T = unknown> extends Error {
  public readonly response: HttpResponse<T>;

  public readonly config: RequestConfig;

  constructor(response: HttpResponse<T>) {
    super(`Request failed with status code ${response.status}`);
    this.name = 'HttpClientError';
    this.response = response;
    this.config = response.config;
  }
}

export class HttpClientTimeoutError extends Error {
  public readonly config: RequestConfig;

  constructor(config: RequestConfig) {
    super(`Timeout exceeded: ${config.timeout}ms`);
    this.name = 'HttpClientTimeoutError';
    this.config = config;
  }
}

class InterceptorManager<T> {
  public handlers: Array<InterceptorHandler<T> | null> = [];

  use(onFulfilled?: FulfilledHandler<T>, onRejected?: RejectedHandler): number {
    this.handlers.push({ onFulfilled, onRejected });
    return this.handlers.length - 1;
  }

  eject(id: number): void {
    if (this.handlers[id]) {
      this.handlers[id] = null;
    }
  }
}

const isAbsoluteUrl = (url: string): boolean => /^https?:\/\//i.test(url);

const appendQueryParams = (url: string, params?: QueryParams): string => {
  if (!params) {
    return url;
  }

  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }
    searchParams.append(key, String(value));
  });

  const serialized = searchParams.toString();
  if (!serialized) {
    return url;
  }

  return `${url}${url.includes('?') ? '&' : '?'}${serialized}`;
};

const toHeaderRecord = (headers: Headers): Record<string, string> => {
  const result: Record<string, string> = {};
  headers.forEach((value, key) => {
    result[key] = value;
  });
  return result;
};

const mergeHeaders = (defaults?: HeadersInit, overrides?: HeadersInit): Headers => {
  const headers = new Headers(defaults);
  if (!overrides) {
    return headers;
  }
  new Headers(overrides).forEach((value, key) => {
    headers.set(key, value);
  });
  return headers;
};

const isBodyInitLike = (value: unknown): value is BodyInit => {
  if (typeof value === 'string') return true;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true;
  if (typeof FormData !== 'undefined' && value instanceof FormData) return true;
  if (typeof URLSearchParams !== 'undefined' && value instanceof URLSearchParams) return true;
  if (typeof ArrayBuffer !== 'undefined' && value instanceof ArrayBuffer) return true;
  if (ArrayBuffer.isView(value)) return true;
  if (typeof ReadableStream !== 'undefined' && value instanceof ReadableStream) return true;
  return false;
};

const normalizeBody = (
  data: unknown,
  headers: Headers,
  existingBody?: BodyInit | null
): BodyInit | null | undefined => {
  if (existingBody !== undefined && existingBody !== null) {
    return existingBody;
  }

  if (data === undefined || data === null) {
    return existingBody;
  }

  if (isBodyInitLike(data)) {
    return data;
  }

  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return JSON.stringify(data);
};

const parseResponseData = async (
  response: Response,
  responseType: HttpResponseType = 'auto'
): Promise<unknown> => {
  const parseJsonFallback = async (): Promise<unknown> => {
    const text = await response.text();

    if (!text.trim()) {
      return undefined;
    }

    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  };

  if (responseType === 'json') {
    return parseJsonFallback();
  }

  if (responseType === 'text') {
    return response.text();
  }

  if (responseType === 'blob') {
    return response.blob();
  }

  if (responseType === 'arrayBuffer') {
    return response.arrayBuffer();
  }

  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    return parseJsonFallback();
  }

  if (contentType.includes('text/')) {
    return response.text();
  }

  if (contentType.includes('application/octet-stream')) {
    return response.arrayBuffer();
  }

  if (contentType.includes('application/pdf')) {
    return response.blob();
  }

  return response.text();
};

const createAbortSignalWithTimeout = (
  signal: AbortSignal | null | undefined,
  timeout?: number
): {
  signal?: AbortSignal;
  cleanup: () => void;
  didTimeout: () => boolean;
} => {
  if (!timeout || timeout <= 0) {
    return {
      signal: signal || undefined,
      cleanup: () => {},
      didTimeout: () => false,
    };
  }

  const controller = new AbortController();
  let timeoutTriggered = false;
  let externalAbortHandler: (() => void) | undefined;

  const abortByTimeout = () => {
    timeoutTriggered = true;
    controller.abort();
  };

  const timer: ReturnType<typeof setTimeout> = setTimeout(abortByTimeout, timeout);

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      externalAbortHandler = () => controller.abort();
      signal.addEventListener('abort', externalAbortHandler, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (signal && externalAbortHandler) {
        signal.removeEventListener('abort', externalAbortHandler);
      }
    },
    didTimeout: () => timeoutTriggered,
  };
};

const waitWithAbort = (ms: number, signal?: AbortSignal): Promise<void> => {
  if (ms <= 0) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Request aborted before retry'));
    };

    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        reject(new Error('Request aborted before retry'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
};

const DEFAULT_RETRYABLE_STATUSES = [408, 425, 429, 500, 502, 503, 504];
const DEFAULT_RETRYABLE_METHODS: HttpMethod[] = ['GET', 'PUT', 'DELETE', 'PATCH'];

const isRetryableStatus = (status: number, retryOnStatuses?: number[]): boolean => {
  const statuses =
    retryOnStatuses && retryOnStatuses.length > 0 ? retryOnStatuses : DEFAULT_RETRYABLE_STATUSES;
  return statuses.includes(status);
};

const isMethodRetryable = (method: HttpMethod, retryOnMethods?: HttpMethod[]): boolean => {
  const methods =
    retryOnMethods && retryOnMethods.length > 0 ? retryOnMethods : DEFAULT_RETRYABLE_METHODS;
  return methods.includes(method);
};

const getRetryDelayMs = (
  retryDelay: RequestConfig['retryDelay'],
  attempt: number,
  error: unknown
): number => {
  if (typeof retryDelay === 'function') {
    return Math.max(0, retryDelay(attempt, error));
  }
  if (typeof retryDelay === 'number') {
    return Math.max(0, retryDelay);
  }
  return 200 * 2 ** (attempt - 1);
};

const runResponseErrorInterceptors = async (
  interceptors: Array<InterceptorHandler<HttpResponse> | null>,
  error: unknown
): Promise<unknown> => {
  let handledError = error;

  for (const handler of interceptors) {
    if (!handler?.onRejected) continue;
    handledError = await handler.onRejected(handledError);
  }

  return handledError;
};

class HttpClient {
  public defaults: RequestConfig;

  public interceptors = {
    request: new InterceptorManager<RequestConfig>(),
    response: new InterceptorManager<HttpResponse>(),
  };

  constructor(defaults: RequestConfig = {}) {
    this.defaults = defaults;
  }

  static create(config?: RequestConfig): HttpClient {
    return new HttpClient(config);
  }

  public async request<T = unknown>(config: RequestConfig): Promise<HttpResponse<T>> {
    const { mergedConfig, mergedHeaders } = this.prepareRequestConfig(config);
    const finalConfig = this.hasRequestInterceptors()
      ? await this.applyRequestInterceptors(mergedConfig)
      : mergedConfig;
    const fullUrl = this.buildRequestUrl(finalConfig);
    const fetchConfigBase = this.buildFetchConfigBase(finalConfig, mergedHeaders);
    const response = await this.executeRequestWithRetry<T>(fullUrl, fetchConfigBase, finalConfig);
    return this.buildSuccessResponse<T>(response, finalConfig);
  }

  private prepareRequestConfig(config: RequestConfig): {
    mergedConfig: RequestConfig;
    mergedHeaders: Headers;
  } {
    const mergedHeaders = mergeHeaders(this.defaults.headers, config.headers);
    const method: HttpMethod = config.method ?? this.defaults.method ?? 'GET';
    const mergedConfig: RequestConfig = {
      ...this.defaults,
      ...config,
      method,
      headers: mergedHeaders,
    };

    return { mergedConfig, mergedHeaders };
  }

  private hasRequestInterceptors(): boolean {
    return this.interceptors.request.handlers.some((handler) => !!handler);
  }

  private async applyRequestInterceptors(mergedConfig: RequestConfig): Promise<RequestConfig> {
    for (const handler of this.interceptors.request.handlers) {
      if (!handler) continue;
      mergedConfig = await this.applyRequestInterceptor(handler, mergedConfig);
    }

    return mergedConfig;
  }

  private async applyRequestInterceptor(
    handler: InterceptorHandler<RequestConfig>,
    mergedConfig: RequestConfig
  ): Promise<RequestConfig> {
    try {
      if (!handler.onFulfilled) {
        return mergedConfig;
      }

      return await handler.onFulfilled(mergedConfig);
    } catch (error) {
      if (!handler.onRejected) {
        throw error;
      }

      const recoveredConfig = await handler.onRejected(error);
      if (!recoveredConfig || typeof recoveredConfig !== 'object') {
        return mergedConfig;
      }

      return {
        ...mergedConfig,
        ...(recoveredConfig as RequestConfig),
        headers: mergeHeaders(mergedConfig.headers, (recoveredConfig as RequestConfig).headers),
      };
    }
  }

  private buildRequestUrl(config: RequestConfig): string {
    const url = config.url || '';
    if (isAbsoluteUrl(url)) {
      return appendQueryParams(url, config.params);
    }

    return appendQueryParams(`${config.baseURL || ''}${url}`, config.params);
  }

  private buildFetchConfigBase(config: RequestConfig, mergedHeaders: Headers): RequestInit {
    const requestHeaders = mergeHeaders(mergedHeaders, config.headers);
    const body = normalizeBody(config.data, requestHeaders, config.body || undefined);

    return {
      method: config.method,
      headers: requestHeaders,
      body,
      cache: config.cache,
      credentials: config.credentials,
      integrity: config.integrity,
      keepalive: config.keepalive,
      mode: config.mode,
      redirect: config.redirect,
      referrer: config.referrer,
      referrerPolicy: config.referrerPolicy,
      signal: config.signal,
    };
  }

  private async executeRequestWithRetry<T>(
    fullUrl: string,
    fetchConfigBase: RequestInit,
    config: RequestConfig
  ): Promise<Response> {
    const maxRetries = Math.max(0, config.retry || 0);
    const method = config.method || 'GET';
    let lastError: unknown;
    let response: Response | undefined;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const abortControl = createAbortSignalWithTimeout(config.signal, config.timeout);
      const fetchConfig: RequestInit = {
        ...fetchConfigBase,
        signal: abortControl.signal,
      };

      try {
        response = await fetch(fullUrl, fetchConfig);
      } catch (error) {
        lastError = await this.handleFetchCatch(
          error,
          attempt,
          maxRetries,
          method,
          config,
          abortControl
        );
        continue;
      } finally {
        abortControl.cleanup();
      }

      if (!response.ok) {
        lastError = await this.handleStatusError<T>(response, attempt, maxRetries, method, config);
        continue;
      }

      return response;
    }

    throw lastError || new Error('Request failed before receiving a response');
  }

  private async handleFetchCatch(
    error: unknown,
    attempt: number,
    maxRetries: number,
    method: HttpMethod,
    config: RequestConfig,
    abortControl: { didTimeout: () => boolean }
  ): Promise<unknown> {
    const timeoutError = abortControl.didTimeout() ? new HttpClientTimeoutError(config) : error;

    const retryOnNetworkError = config.retryOnNetworkError !== false;
    const canRetryTimeout =
      timeoutError instanceof HttpClientTimeoutError
        ? !!config.retryOnTimeout
        : retryOnNetworkError;

    const shouldRetry =
      attempt < maxRetries &&
      isMethodRetryable(method, config.retryOnMethods) &&
      canRetryTimeout &&
      !config.signal?.aborted;

    if (!shouldRetry) {
      throw await runResponseErrorInterceptors(this.interceptors.response.handlers, timeoutError);
    }

    const delay = getRetryDelayMs(config.retryDelay, attempt + 1, timeoutError);
    await waitWithAbort(delay, config.signal || undefined);
    return timeoutError;
  }

  private async handleStatusError<T>(
    response: Response,
    attempt: number,
    maxRetries: number,
    method: HttpMethod,
    config: RequestConfig
  ): Promise<unknown> {
    const data = await parseResponseData(response, config.responseType);
    const errorResponse: HttpResponse<T> = {
      data: data as T,
      status: response.status,
      statusText: response.statusText,
      headers: toHeaderRecord(response.headers),
      config,
      request: response,
    };

    const statusError = new HttpClientError(errorResponse);
    const shouldRetry =
      attempt < maxRetries &&
      isMethodRetryable(method, config.retryOnMethods) &&
      isRetryableStatus(response.status, config.retryOnStatuses);

    if (!shouldRetry) {
      throw await runResponseErrorInterceptors(this.interceptors.response.handlers, statusError);
    }

    const delay = getRetryDelayMs(config.retryDelay, attempt + 1, statusError);
    await waitWithAbort(delay, config.signal || undefined);
    return statusError;
  }

  private async buildSuccessResponse<T>(
    response: Response,
    config: RequestConfig
  ): Promise<HttpResponse<T>> {
    const data = await parseResponseData(response, config.responseType);

    const axiosLikeResponse: HttpResponse<T> = {
      data: data as T,
      status: response.status,
      statusText: response.statusText,
      headers: toHeaderRecord(response.headers),
      config,
      request: response,
    };

    let finalResponse: HttpResponse = axiosLikeResponse;
    for (const handler of this.interceptors.response.handlers) {
      if (!handler?.onFulfilled) continue;
      finalResponse = await handler.onFulfilled(finalResponse);
    }

    return finalResponse as HttpResponse<T>;
  }

  get<T = unknown>(url: string, config: RequestConfig = {}): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, url, method: 'GET' });
  }

  post<T = unknown>(
    url: string,
    data?: unknown,
    config: RequestConfig = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, url, data, method: 'POST' });
  }

  put<T = unknown>(
    url: string,
    data?: unknown,
    config: RequestConfig = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, url, data, method: 'PUT' });
  }

  patch<T = unknown>(
    url: string,
    data?: unknown,
    config: RequestConfig = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, url, data, method: 'PATCH' });
  }

  delete<T = unknown>(url: string, config: RequestConfig = {}): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, url, method: 'DELETE' });
  }
}

export default HttpClient;
export { HttpClient };
