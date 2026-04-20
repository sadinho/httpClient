import HttpClient, {
  HttpClientError,
  HttpClientTimeoutError,
} from '../src/lib/HttpClient';
import { vi } from 'vitest';

const createMockResponse = ({
  data,
  status,
  statusText = '',
  contentType = 'application/json',
}: {
  data: unknown;
  status: number;
  statusText?: string;
  contentType?: string;
}): Response => {
  const headersRecord: Record<string, string> = {
    'content-type': contentType,
  };

  const headers = {
    get: (name: string) => headersRecord[name.toLowerCase()] || null,
    forEach: (callback: (value: string, key: string) => void) => {
      Object.entries(headersRecord).forEach(([key, value]) => callback(value, key));
    },
    entries: () => Object.entries(headersRecord)[Symbol.iterator](),
  } as unknown as Headers;

  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    headers,
    json: async () => data,
    text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
    blob: async () => new Blob([typeof data === 'string' ? data : JSON.stringify(data)]),
    arrayBuffer: async () => new ArrayBuffer(0),
  } as Response;
};

describe('HttpClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockReset();
    vi.useRealTimers();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('should build url with baseURL and query params', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create({ baseURL: 'https://api.oms.com' });
    const response = await client.get('/products', {
      params: { category: 'eletronicos', page: 2 },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.oms.com/products?category=eletronicos&page=2',
      expect.objectContaining({ method: 'GET' })
    );
    expect(response.data).toEqual({ ok: true });
  });

  it('should keep absolute url without prefixing baseURL', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create({ baseURL: 'https://api.oms.com' });

    await client.get('https://external.example.com/items', {
      params: { page: 1 },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://external.example.com/items?page=1',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('should serialize data as json for POST and set content-type', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { id: 10 },
        status: 201,
      })
    );

    const client = HttpClient.create();

    await client.post('/orders', { amount: 120 });

    const [, config] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(config.body).toBe(JSON.stringify({ amount: 120 }));

    const headers = config.headers as Headers;
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('should run request interceptor and mutate headers', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create({ baseURL: 'https://api.oms.com' });

    client.interceptors.request.use((config) => {
      const headers = new Headers(config.headers);
      headers.set('Authorization', 'Bearer token-123');
      return { ...config, headers };
    });

    await client.get('/secure');

    const [, config] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = config.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer token-123');
  });

  it('should keep config when request interceptor has only onRejected', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const onRejected = vi.fn();
    const client = HttpClient.create({ baseURL: 'https://api.oms.com' });

    client.interceptors.request.use(undefined, onRejected);

    await client.get('/noop-interceptor');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onRejected).not.toHaveBeenCalled();
  });

  it('should recover request config in request interceptor onRejected', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create();

    client.interceptors.request.use(
      () => {
        throw new Error('invalid request config');
      },
      () => ({
        headers: {
          'x-recovered': 'true',
        },
      })
    );

    await client.get('/recovered-request');

    const [, config] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = config.headers as Headers;

    expect(headers.get('x-recovered')).toBe('true');
  });

  it('should ignore non-object recovery from request onRejected', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create({
      headers: {
        'x-default-header': 'default',
      },
    });

    client.interceptors.request.use(
      () => {
        throw new Error('invalid request config');
      },
      () => 'invalid-recovery' as unknown as Record<string, unknown>
    );

    await client.get('/invalid-recovery');

    const [, config] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = config.headers as Headers;

    expect(headers.get('x-default-header')).toBe('default');
  });

  it('should throw request interceptor error when onRejected is not defined', async () => {
    const requestError = new Error('request interceptor failed');
    const client = HttpClient.create();

    client.interceptors.request.use(() => {
      throw requestError;
    });

    await expect(client.get('/request-interceptor-error')).rejects.toBe(requestError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('should run response interceptor and transform data', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { total: 3 },
        status: 200,
      })
    );

    const client = HttpClient.create();

    client.interceptors.response.use((response) => {
      const responseData = response.data as Record<string, unknown>;
      return {
        ...response,
        data: { ...responseData, fromInterceptor: true },
      };
    });

    const response = await client.get<{ total: number; fromInterceptor?: boolean }>('/summary');

    expect(response.data).toEqual({ total: 3, fromInterceptor: true });
  });

  it('should skip ejected request and response interceptors', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { total: 7 },
        status: 200,
      })
    );

    const client = HttpClient.create();

    const requestEjectedId = client.interceptors.request.use((config) => {
      const headers = new Headers(config.headers);
      headers.set('x-ejected-request', 'true');
      return { ...config, headers };
    });
    client.interceptors.request.eject(requestEjectedId);

    client.interceptors.request.use((config) => {
      const headers = new Headers(config.headers);
      headers.set('x-active-request', 'true');
      return { ...config, headers };
    });

    const responseEjectedId = client.interceptors.response.use((response) => {
      const responseData = response.data as Record<string, unknown>;
      return { ...response, data: { ...responseData, ejected: true } };
    });
    client.interceptors.response.eject(responseEjectedId);

    client.interceptors.response.use((response) => {
      const responseData = response.data as Record<string, unknown>;
      return { ...response, data: { ...responseData, active: true } };
    });

    const response = await client.get<{ total: number; active?: boolean; ejected?: boolean }>(
      '/interceptor-eject'
    );

    const [, config] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = config.headers as Headers;

    expect(headers.get('x-active-request')).toBe('true');
    expect(headers.get('x-ejected-request')).toBeNull();
    expect(response.data).toEqual({ total: 7, active: true });
  });

  it('should run response onRejected interceptor on network error', async () => {
    const mappedError = new Error('mapped network error');

    fetchMock.mockRejectedValue(new Error('network down'));

    const client = HttpClient.create();

    client.interceptors.response.use(undefined, () => mappedError);

    await expect(client.get('/network-error')).rejects.toBe(mappedError);
  });

  it('should run response onRejected interceptor on status error', async () => {
    const mappedError = new Error('mapped status error');

    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { message: 'internal error' },
        status: 500,
        statusText: 'Internal Server Error',
      })
    );

    const client = HttpClient.create();

    client.interceptors.response.use(undefined, () => mappedError);

    await expect(client.get('/status-error')).rejects.toBe(mappedError);
  });

  it('should throw HttpClientError when response is not ok', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { message: 'not found' },
        status: 404,
        statusText: 'Not Found',
      })
    );

    const client = HttpClient.create();

    await expect(client.get('/missing')).rejects.toBeInstanceOf(HttpClientError);
  });

  it('should throw HttpClientTimeoutError when timeout is exceeded', async () => {
    vi.useFakeTimers();

    fetchMock.mockImplementation((_url: string, config: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const signal = config.signal as AbortSignal;
        signal.addEventListener('abort', () => {
          reject(new Error('aborted'));
        });
      });
    });

    const client = HttpClient.create({ timeout: 50 });

    const promise = client.get('/slow');

    vi.advanceTimersByTime(60);

    await expect(promise).rejects.toBeInstanceOf(HttpClientTimeoutError);
  });

  it('should retry on retryable status and succeed', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createMockResponse({
          data: { message: 'temporary error' },
          status: 503,
          statusText: 'Service Unavailable',
        })
      )
      .mockResolvedValueOnce(
        createMockResponse({
          data: { ok: true },
          status: 200,
        })
      );

    const client = HttpClient.create();
    const response = await client.get('/retry-status', { retry: 1, retryDelay: 0 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(response.data).toEqual({ ok: true });
  });

  it('should retry on network error and succeed', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create();
    const response = await client.get('/retry-network', { retry: 1, retryDelay: 0 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(response.data).toEqual({ ok: true });
  });

  it('should use retryDelay callback when retrying network errors', async () => {
    const retryDelay = vi.fn().mockReturnValue(0);

    fetchMock.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create();
    const response = await client.get('/retry-with-callback-delay', {
      retry: 1,
      retryDelay,
    });

    expect(retryDelay).toHaveBeenCalledTimes(1);
    expect(retryDelay).toHaveBeenCalledWith(1, expect.any(Error));
    expect(response.data).toEqual({ ok: true });
  });

  it('should use default backoff when retryDelay is not provided', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create();
    const response = await client.get('/retry-with-default-delay', { retry: 1 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(response.data).toEqual({ ok: true });
  });

  it('should respect external abort signal', async () => {
    fetchMock.mockImplementation((_url: string, config: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const signal = config.signal as AbortSignal;
        signal.addEventListener('abort', () => {
          reject(new Error('aborted by caller'));
        });
      });
    });

    const client = HttpClient.create({ retry: 2, retryDelay: 0 });
    const controller = new AbortController();
    const promise = client.get('/abort', { signal: controller.signal });
    controller.abort();

    await expect(promise).rejects.toThrow('aborted by caller');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should keep multipart/form-data when sending FormData', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: { ok: true },
        status: 200,
      })
    );

    const client = HttpClient.create();
    const formData = new FormData();
    formData.append('file', new Blob(['test']), 'report.txt');

    await client.post('/upload', formData);

    const [, config] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = config.headers as Headers;

    expect(config.body).toBe(formData);
    expect(headers.get('Content-Type')).toBeNull();
  });

  it('should parse response as blob when responseType is blob', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: 'file-bytes',
        status: 200,
        contentType: 'application/pdf',
      })
    );

    const client = HttpClient.create();
    const response = await client.get<Blob>('/download', { responseType: 'blob' });

    expect(response.data).toBeInstanceOf(Blob);
  });

  it('should route put, patch and delete methods correctly', async () => {
    fetchMock
      .mockResolvedValueOnce(createMockResponse({ data: { ok: true }, status: 200 }))
      .mockResolvedValueOnce(createMockResponse({ data: { ok: true }, status: 200 }))
      .mockResolvedValueOnce(createMockResponse({ data: { ok: true }, status: 200 }));

    const client = HttpClient.create();

    await client.put('/resource/1', { name: 'updated' });
    await client.patch('/resource/1', { active: false });
    await client.delete('/resource/1');

    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe('PUT');
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe('PATCH');
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe('DELETE');
  });

  it('should fallback to raw text when json content is invalid', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: '{invalid-json',
        status: 200,
        contentType: 'application/json',
      })
    );

    const client = HttpClient.create();
    const response = await client.get<string>('/invalid-json');

    expect(response.data).toBe('{invalid-json');
  });

  it('should return undefined when json content is empty', async () => {
    fetchMock.mockResolvedValue(
      createMockResponse({
        data: '   ',
        status: 200,
        contentType: 'application/json',
      })
    );

    const client = HttpClient.create();
    const response = await client.get('/empty-json');

    expect(response.data).toBeUndefined();
  });
});
