import {
  downloadBlobFromResponse,
  extractFilenameFromContentDisposition,
  getFilenameFromResponseHeaders,
  inferExtensionFromMimeType,
} from '../src/lib/HttpClientFileTransfer';
import { HttpResponse } from '../src/lib/HttpClient';
import { vi } from 'vitest';

describe('HttpClient fileTransfer helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      value: () => 'blob:default-url',
    });

    Object.defineProperty(URL, 'revokeObjectURL', {
      writable: true,
      value: () => undefined,
    });
  });

  it('should extract utf8 filename from content-disposition', () => {
    const result = extractFilenameFromContentDisposition(
      "attachment; filename*=UTF-8''relatorio%20mensal.csv"
    );

    expect(result).toBe('relatorio mensal.csv');
  });

  it('should fallback to raw utf8 filename when decodeURIComponent fails', () => {
    const result = extractFilenameFromContentDisposition(
      "attachment; filename*=UTF-8''relatorio%2.csv"
    );

    expect(result).toBe('relatorio%2.csv');
  });

  it('should extract plain filename from content-disposition', () => {
    const result = extractFilenameFromContentDisposition('attachment; filename="report.pdf"');

    expect(result).toBe('report.pdf');
  });

  it('should extract plain single-quoted filename from content-disposition', () => {
    const result = extractFilenameFromContentDisposition("attachment; filename='report.csv'");

    expect(result).toBe('report.csv');
  });

  it('should fallback when content-disposition does not include filename', () => {
    const result = extractFilenameFromContentDisposition('attachment', 'fallback.txt');

    expect(result).toBe('fallback.txt');
  });

  it('should infer extension from mime type', () => {
    expect(inferExtensionFromMimeType('application/pdf')).toBe('pdf');
    expect(inferExtensionFromMimeType('text/csv; charset=utf-8')).toBe('csv');
    expect(inferExtensionFromMimeType('application/unknown')).toBeUndefined();
    expect(inferExtensionFromMimeType(undefined)).toBeUndefined();
  });

  it('should append extension to fallback from content type when filename is missing', () => {
    const fileName = getFilenameFromResponseHeaders(
      { 'content-type': 'application/pdf' },
      'relatorio'
    );

    expect(fileName).toBe('relatorio.pdf');
  });

  it('should use default fallback name when fallback is not provided', () => {
    const fileName = getFilenameFromResponseHeaders({ 'content-type': 'application/pdf' });

    expect(fileName).toBe('download.pdf');
  });

  it('should keep fallback when it already has inferred extension', () => {
    const fileName = getFilenameFromResponseHeaders(
      { 'content-type': 'application/pdf' },
      'relatorio.pdf'
    );

    expect(fileName).toBe('relatorio.pdf');
  });

  it('should keep fallback when extension case is different', () => {
    const fileName = getFilenameFromResponseHeaders(
      { 'content-type': 'application/pdf' },
      'relatorio.PDF'
    );

    expect(fileName).toBe('relatorio.PDF');
  });

  it('should return fallback when content type extension cannot be inferred', () => {
    const fileName = getFilenameFromResponseHeaders(
      { 'content-type': 'application/unknown' },
      'relatorio'
    );

    expect(fileName).toBe('relatorio');
  });

  it('should trigger blob download and return filename', () => {
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const clickSpy = vi.fn();
    const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue({
      click: clickSpy,
      href: '',
      download: '',
    } as unknown as HTMLAnchorElement);

    const response = {
      data: new Blob(['sample']),
      status: 200,
      statusText: 'OK',
      headers: {
        'content-disposition': 'attachment; filename="sample.csv"',
      },
      config: {},
      request: {} as Response,
    } as HttpResponse<Blob>;

    const fileName = downloadBlobFromResponse(response);

    expect(fileName).toBe('sample.csv');
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
    expect(clickSpy).toHaveBeenCalledTimes(1);

    createElementSpy.mockRestore();
  });

  it('should trigger blob download with fallback plus extension when header filename is missing', () => {
    const clickSpy = vi.fn();
    const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue({
      click: clickSpy,
      href: '',
      download: '',
    } as unknown as HTMLAnchorElement);

    const response = {
      data: new Blob(['sample']),
      status: 200,
      statusText: 'OK',
      headers: {
        'content-type': 'application/pdf',
      },
      config: {},
      request: {} as Response,
    } as HttpResponse<Blob>;

    const fileName = downloadBlobFromResponse(response, 'arquivo');

    expect(fileName).toBe('arquivo.pdf');
    expect(clickSpy).toHaveBeenCalledTimes(1);

    createElementSpy.mockRestore();
  });
});
