import { constants, createBrotliCompress, createGzip } from 'node:zlib';
import type { RequestHandler } from 'express';

const COMPRESSIBLE_CONTENT_TYPE =
  /^(text\/(?!event-stream)|application\/(javascript|json|manifest\+json|xml)|image\/svg\+xml)/i;

const MIN_COMPRESS_BYTES = 1024;

export function isCompressibleContentType(contentType: string | number | string[] | undefined): boolean {
  if (!contentType) return false;
  const value = Array.isArray(contentType) ? contentType[0] : String(contentType);
  return COMPRESSIBLE_CONTENT_TYPE.test(value.split(';')[0].trim());
}

function selectEncoding(acceptEncoding: string | string[] | undefined): 'br' | 'gzip' | null {
  if (!acceptEncoding) return null;
  const header = (Array.isArray(acceptEncoding) ? acceptEncoding.join(',') : acceptEncoding).toLowerCase();
  if (/\bbr\b/.test(header)) return 'br';
  if (/\bgzip\b/.test(header)) return 'gzip';
  return null;
}

export function createCompressionMiddleware(): RequestHandler {
  return (req, res, next) => {
    if (req.method === 'HEAD' || req.headers.range) {
      next();
      return;
    }

    const encoding = selectEncoding(req.headers['accept-encoding']);
    if (!encoding) {
      next();
      return;
    }

    res.vary('Accept-Encoding');

    const rawWrite = res.write.bind(res) as (...args: any[]) => boolean;
    const rawEnd = res.end.bind(res) as (...args: any[]) => any;

    let decided = false;
    let compressor: ReturnType<typeof createBrotliCompress> | ReturnType<typeof createGzip> | null = null;

    const decide = (firstChunk: unknown, chunkEncoding?: BufferEncoding, isSingleEnd?: boolean) => {
      decided = true;
      if (res.headersSent || res.statusCode < 200 || res.statusCode >= 300 || res.getHeader('content-encoding')) {
        return;
      }
      if (!isCompressibleContentType(res.getHeader('content-type'))) {
        return;
      }
      const rawLength = res.getHeader('content-length');
      const numericLength = rawLength !== undefined ? Number(rawLength) : NaN;
      if (Number.isFinite(numericLength) && numericLength < MIN_COMPRESS_BYTES) {
        return;
      }
      if (isSingleEnd) {
        if (firstChunk == null) return;
        const byteLen = Buffer.isBuffer(firstChunk)
          ? firstChunk.length
          : Buffer.byteLength(String(firstChunk), chunkEncoding || 'utf8');
        if (byteLen < MIN_COMPRESS_BYTES) {
          return;
        }
      }

      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', encoding);

      compressor =
        encoding === 'br'
          ? createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })
          : createGzip({ level: 6 });

      compressor.on('data', (chunk: Buffer) => {
        rawWrite(chunk);
      });
      compressor.on('drain', () => {
        res.emit('drain');
      });
      compressor.on('end', () => {
        rawEnd();
      });
      compressor.on('error', () => {
        compressor = null;
        if (!res.writableEnded) {
          rawEnd();
        }
      });
      res.on('close', () => {
        if (compressor && !compressor.destroyed) {
          compressor.destroy();
        }
      });
    };

    res.write = ((chunk: unknown, encOrCb?: BufferEncoding | (() => void), cb?: () => void) => {
      const enc = typeof encOrCb === 'string' ? encOrCb : undefined;
      const callback = typeof encOrCb === 'function' ? encOrCb : cb;

      if (!decided) {
        decide(chunk, enc, false);
      }
      if (!compressor) {
        return rawWrite(chunk as any, encOrCb as any, cb as any);
      }
      if (chunk != null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc || 'utf8');
        return compressor.write(buf, callback);
      }
      if (callback) callback();
      return true;
    }) as typeof res.write;

    res.end = ((chunk?: unknown, encOrCb?: BufferEncoding | (() => void), cb?: () => void) => {
      const enc = typeof encOrCb === 'string' ? encOrCb : undefined;
      const callback = typeof encOrCb === 'function' ? encOrCb : cb;

      if (!decided) {
        decide(typeof chunk === 'function' ? undefined : chunk, enc, true);
      }
      if (!compressor) {
        return rawEnd(chunk as any, encOrCb as any, cb as any);
      }
      if (chunk != null && typeof chunk !== 'function') {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc || 'utf8');
        compressor.end(buf, callback);
      } else {
        compressor.end(callback);
      }
      return res;
    }) as typeof res.end;

    next();
  };
}
