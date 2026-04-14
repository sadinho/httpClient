import { HttpResponse } from './HttpClient';

const MIME_EXTENSION_MAP: Record<string, string> = {
  'application/pdf': 'pdf',
  'text/csv': 'csv',
  'application/csv': 'csv',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/zip': 'zip',
  'application/json': 'json',
  'text/plain': 'txt',
};

const stripQuotes = (value: string): string => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

export const extractFilenameFromContentDisposition = (
  contentDisposition?: string,
  fallback = 'download'
): string => {
  if (!contentDisposition) {
    return fallback;
  }

  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8Match?.[1]) {
    const rawFilename = stripQuotes(utf8Match[1]);

    try {
      return decodeURIComponent(rawFilename);
    } catch {
      return rawFilename;
    }
  }

  const plainMatch = /filename=([^;]+)/i.exec(contentDisposition);
  if (plainMatch?.[1]) {
    return stripQuotes(plainMatch[1]);
  }

  return fallback;
};

export const inferExtensionFromMimeType = (mimeType?: string): string | undefined => {
  if (!mimeType) {
    return undefined;
  }

  const normalizedMime = mimeType.split(';')[0].trim().toLowerCase();
  return MIME_EXTENSION_MAP[normalizedMime];
};

export const getFilenameFromResponseHeaders = (
  headers: Record<string, string>,
  fallback = 'download'
): string => {
  const disposition = headers['content-disposition'];
  const fileNameFromHeader = extractFilenameFromContentDisposition(disposition, fallback);

  if (fileNameFromHeader !== fallback) {
    return fileNameFromHeader;
  }

  const extension = inferExtensionFromMimeType(headers['content-type']);
  if (!extension) {
    return fallback;
  }

  if (fallback.toLowerCase().endsWith(`.${extension}`)) {
    return fallback;
  }

  return `${fallback}.${extension}`;
};

export const downloadBlobFromResponse = (
  response: HttpResponse<Blob>,
  fallback = 'download'
): string => {
  const fileName = getFilenameFromResponseHeaders(response.headers, fallback);

  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);

  return fileName;
};
