import path from 'node:path';
import type { Express, Response } from 'express';

export const PUBLIC_SEO_PATHS = [
  '/gioi-thieu/', '/phong-lab/', '/kho-de-tham-khao/', '/chuyen-de-cong-thuc/', '/dau-tri-1-1/',
] as const;

/** Serve real crawlable documents before the application's SPA fallback. */
export function mountPublicSeoRoutes(app: Express, publicDirectory: string): void {
  const sendPublicFile = (res: Response, filename: string, contentType: string) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.type(contentType).sendFile(path.resolve(publicDirectory, filename), (error) => {
      if (!error || res.headersSent) return;
      const statusCode = 'statusCode' in error ? error.statusCode : undefined;
      res.status(statusCode === 404 ? 404 : 500).type('text/plain').send('Không tải được tài liệu công khai.');
    });
  };
  app.get('/robots.txt', (_req, res) => sendPublicFile(res, 'robots.txt', 'text/plain'));
  app.get('/sitemap.xml', (_req, res) => sendPublicFile(res, 'sitemap.xml', 'application/xml'));
  app.get('/seo.css', (_req, res) => sendPublicFile(res, 'seo.css', 'text/css'));
  for (const publicPath of PUBLIC_SEO_PATHS) {
    app.get(publicPath, (req, res) => {
      if (!req.path.endsWith('/')) {
        const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
        res.redirect(301, publicPath + query);
        return;
      }
      sendPublicFile(res, publicPath.slice(1) + 'index.html', 'text/html');
    });
  }
}
