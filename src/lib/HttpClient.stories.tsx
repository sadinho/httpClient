import type { Meta, StoryObj } from '@storybook/react';
import { HttpClient } from './HttpClient';

/**
 * # HttpClient
 *
 * A lightweight HTTP client built on the Fetch API with support for:
 * - Request/response interceptors
 * - Automatic retry with exponential backoff
 * - Timeout handling
 * - Multiple response types (json, text, blob, arrayBuffer)
 * - Query parameter serialization
 * - Error handling
 *
 * ## Basic Usage
 *
 * ```typescript
 * const client = new HttpClient({ baseURL: 'https://api.example.com' });
 * const data = await client.get('/users');
 * ```
 */
const meta = {
  title: 'HttpClient/Core',
  tags: ['autodocs'],
} satisfies Meta<typeof HttpClient>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Basic HTTP GET request
 */
export const SimpleGetRequest: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// GET request
const client = new HttpClient();
const response = await client.get('https://jsonplaceholder.typicode.com/users/1');
console.log(response.data);`}
      </div>
    );
  },
};

/**
 * POST request with data
 */
export const PostRequest: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// POST request with data
const client = new HttpClient();
const response = await client.post(
  'https://jsonplaceholder.typicode.com/posts',
  { title: 'Hello', body: 'World', userId: 1 }
);
console.log(response.data);`}
      </div>
    );
  },
};

/**
 * Request with custom configuration
 */
export const CustomConfig: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Custom configuration
const client = new HttpClient();
const response = await client.request({
  method: 'GET',
  url: 'https://api.example.com/data',
  timeout: 5000,
  retry: 3,
  retryDelay: 1000,
  params: { page: 1, limit: 10 },
  headers: { 'Authorization': 'Bearer token' }
});`}
      </div>
    );
  },
};

/**
 * Request interceptors for adding auth headers
 */
export const RequestInterceptor: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Add request interceptor
const client = new HttpClient();

client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers = {
        ...config.headers,
        'Authorization': \`Bearer \${token}\`
      };
    }
    return config;
  }
);

const response = await client.get('https://api.example.com/protected');`}
      </div>
    );
  },
};

/**
 * Response interceptors for error handling
 */
export const ResponseInterceptor: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Add response interceptor
const client = new HttpClient();

client.interceptors.response.use(
  (response) => {
    console.log('Response successful:', response.status);
    return response;
  },
  (error) => {
    console.error('Response error:', error);
    return Promise.reject(error);
  }
);`}
      </div>
    );
  },
};

/**
 * Error handling with typed errors
 */
export const ErrorHandling: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Error handling
const client = new HttpClient();

try {
  const response = await client.get('https://api.example.com/data');
} catch (error) {
  if (error instanceof HttpClientError) {
    console.error('HTTP Error:', error.response.status);
    console.error('Response data:', error.response.data);
  } else if (error instanceof HttpClientTimeoutError) {
    console.error('Timeout after:', error.config.timeout);
  } else {
    console.error('Unknown error:', error);
  }
}`}
      </div>
    );
  },
};

/**
 * Retry configuration for network errors
 */
export const RetryLogic: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Configure retry logic
const client = new HttpClient();

const response = await client.request({
  url: 'https://api.example.com/data',
  retry: 3,
  retryDelay: (attempt) => Math.pow(2, attempt) * 1000, // Exponential backoff
  retryOnNetworkError: true,
  retryOnTimeout: true,
  retryOnStatuses: [408, 429, 500, 502, 503, 504]
});`}
      </div>
    );
  },
};

/**
 * Different response types
 */
export const ResponseTypes: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Different response types
const client = new HttpClient();

// JSON response (default)
const json = await client.get('/api/data', { responseType: 'json' });

// Text response
const text = await client.get('/api/text', { responseType: 'text' });

// Blob response (for files)
const blob = await client.get('/api/file.pdf', { responseType: 'blob' });

// ArrayBuffer response
const buffer = await client.get('/api/binary', { responseType: 'arrayBuffer' });

// Auto-detect (default)
const auto = await client.get('/api/data');`}
      </div>
    );
  },
};

/**
 * Query parameters serialization
 */
export const QueryParams: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Query parameters
const client = new HttpClient();

const response = await client.get('/api/search', {
  params: {
    q: 'typescript',
    page: 1,
    limit: 20,
    sort: 'date'
  }
});

// URL: /api/search?q=typescript&page=1&limit=20&sort=date`}
      </div>
    );
  },
};

/**
 * Using base URL
 */
export const BaseURL: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Using baseURL
const client = new HttpClient({
  baseURL: 'https://api.example.com/v1'
});

// These will use the baseURL
const users = await client.get('/users');
const posts = await client.get('/posts');

// Full URLs override the baseURL
const external = await client.get('https://other.com/data');`}
      </div>
    );
  },
};
