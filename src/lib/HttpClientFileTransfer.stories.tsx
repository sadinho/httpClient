import type { Meta, StoryObj } from '@storybook/react';

/**
 * # HttpClient File Transfer
 *
 * Utilities for handling file downloads and transfers with the HttpClient.
 *
 * ## Features
 *
 * - Extract filenames from Content-Disposition headers
 * - Infer file extensions from MIME types
 * - Download blobs as files
 * - Handle various response types
 *
 * ## Basic Usage
 *
 * ```typescript
 * const response = await client.get('/download', { responseType: 'blob' });
 * const filename = extractFilenameFromContentDisposition(
 *   response.headers['content-disposition']
 * );
 * downloadBlob(response.data, filename);
 * ```
 */
const meta = {
  title: 'HttpClient/File Transfer',
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Download file from blob response
 */
export const DownloadFile: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Download file from blob response
import { HttpClient, downloadBlob, extractFilenameFromContentDisposition } from '@http-client/core';

const client = new HttpClient();

async function downloadPDF() {
  const response = await client.get('/api/document.pdf', {
    responseType: 'blob'
  });

  const filename = extractFilenameFromContentDisposition(
    response.headers['content-disposition']
  ) || 'download.pdf';

  downloadBlob(response.data, filename);
}`}
      </div>
    );
  },
};

/**
 * Extract filename from Content-Disposition header
 */
export const ExtractFilename: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Extract filename from header
import { extractFilenameFromContentDisposition } from '@http-client/core';

const header = 'attachment; filename="report-2024.pdf"';
const filename = extractFilenameFromContentDisposition(header);

console.log(filename); // "report-2024.pdf"`}
      </div>
    );
  },
};

/**
 * Get filename from response headers
 */
export const GetFilenameFromHeaders: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Get filename from response headers
import { getFilenameFromResponseHeaders } from '@http-client/core';

const client = new HttpClient();
const response = await client.get('/api/file', { responseType: 'blob' });

const filename = getFilenameFromResponseHeaders(response.headers);
console.log(filename); // Extracted from Content-Disposition or URL`}
      </div>
    );
  },
};

/**
 * Infer file extension from MIME type
 */
export const InferExtension: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Infer file extension from MIME type
import { inferExtensionFromMimeType } from '@http-client/core';

const ext1 = inferExtensionFromMimeType('application/pdf'); // ".pdf"
const ext2 = inferExtensionFromMimeType('image/jpeg'); // ".jpg"
const ext3 = inferExtensionFromMimeType('text/plain'); // ".txt"
const ext4 = inferExtensionFromMimeType('unknown/type'); // ".bin"

console.log(ext1, ext2, ext3, ext4);`}
      </div>
    );
  },
};

/**
 * Complete file download workflow
 */
export const CompleteWorkflow: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Complete file download workflow
import {
  HttpClient,
  downloadBlob,
  extractFilenameFromContentDisposition,
  inferExtensionFromMimeType,
  getFilenameFromResponseHeaders
} from '@http-client/core';

const client = new HttpClient({
  baseURL: 'https://api.example.com'
});

async function downloadFile(fileId: string) {
  try {
    // Fetch file as blob
    const response = await client.get(\`/files/\${fileId}\`, {
      responseType: 'blob'
    });

    // Extract filename from header or use default
    let filename = getFilenameFromResponseHeaders(response.headers);
    
    if (!filename) {
      // Infer extension from MIME type
      const mimeType = response.headers['content-type'] || 'application/octet-stream';
      const ext = inferExtensionFromMimeType(mimeType);
      filename = \`file-\${fileId}\${ext}\`;
    }

    // Download the file
    downloadBlob(response.data, filename);
    console.log(\`Downloaded: \${filename}\`);
  } catch (error) {
    console.error('Download failed:', error);
  }
}

// Usage
downloadFile('123');`}
      </div>
    );
  },
};

/**
 * Downloading multiple files
 */
export const DownloadMultiple: Story = {
  render: () => {
    return (
      <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
        {`// Download multiple files
import { HttpClient, downloadBlob, getFilenameFromResponseHeaders } from '@http-client/core';

const client = new HttpClient({ baseURL: 'https://api.example.com' });

async function downloadFiles(fileIds: string[]) {
  for (const fileId of fileIds) {
    try {
      const response = await client.get(\`/files/\${fileId}\`, {
        responseType: 'blob'
      });

      const filename = getFilenameFromResponseHeaders(response.headers) || \`file-\${fileId}\`;
      downloadBlob(response.data, filename);
    } catch (error) {
      console.error(\`Failed to download \${fileId}\`, error);
    }
  }
}

// Usage
downloadFiles(['file1', 'file2', 'file3']);`}
      </div>
    );
  },
};
