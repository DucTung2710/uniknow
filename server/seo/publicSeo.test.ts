import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import { test } from 'node:test';
import { mountPublicSeoRoutes, PUBLIC_SEO_PATHS } from './publicSeo';

const root = path.resolve(import.meta.dirname, '../..');
const publicRoot = path.join(root, 'public');
const sitemap = fs.readFileSync(path.join(publicRoot, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

test('trang chủ có định danh DeepLearning, canonical, OG và JSON-LD hợp lệ', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /<title>DeepLearning THPT/);
  assert.match(html, /name="description"[^>]+deeplearning\.ap\.vn[^>]+10–12/);
  assert.match(html, /name="keywords"/);
  assert.match(html, /rel="canonical" href="https:\/\/deeplearning\.ap\.vn\/"/);
  for (const name of ['title', 'description', 'url', 'type', 'site_name']) assert.match(html, new RegExp(`property="og:${name}"`));
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(json);
  const structured = JSON.parse(json);
  assert.equal(structured['@type'], 'WebSite');
  assert.equal(structured.url, 'https://deeplearning.ap.vn/');
  assert.equal(structured.name, 'DeepLearning');
  assert.ok(structured.alternateName.includes('deeplearning.ap.vn'));
  const initial = html.slice(html.indexOf('<div id="root">'), html.indexOf('<script type="module"'));
  assert.match(initial, /<h1>DeepLearning/);
  assert.match(initial, /THPT lớp 10–12/);
  for (const url of PUBLIC_SEO_PATHS) assert.ok(initial.includes(`href="${url}"`));
});

test('robots và sitemap chỉ dùng đúng tên miền, URL công khai thực và không có fragment', () => {
  const robots = fs.readFileSync(path.join(publicRoot, 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \/(?:\r?\n|$)/);
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Sitemap: https:\/\/deeplearning\.ap\.vn\/sitemap\.xml/);
  assert.equal(new Set(urls).size, 6);
  assert.match(sitemap, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  for (const value of urls) {
    const url = new URL(value);
    assert.equal(url.origin, 'https://deeplearning.ap.vn');
    assert.equal(url.hash, ''); assert.equal(url.search, '');
    assert.ok(url.pathname === '/' || PUBLIC_SEO_PATHS.includes(url.pathname as typeof PUBLIC_SEO_PATHS[number]));
  }
});

test('mọi trang trong sitemap có HTML đọc được không cần JavaScript và canonical riêng', () => {
  const titles = new Set<string>();
  for (const value of urls) {
    const pathname = new URL(value).pathname;
    const file = pathname === '/' ? path.join(root, 'index.html') : path.join(publicRoot, pathname, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes(`rel="canonical" href="${value}"`));
    assert.match(html, /<h1>[^<]+<\/h1>/);
    assert.match(html, /deeplearning\.ap\.vn/);
    assert.doesNotMatch(html, /deeptrack\.vn|deeplearning\.ai/i);
    titles.add(html.match(/<title>(.*?)<\/title>/)![1]);
  }
  assert.equal(titles.size, urls.length);
});

test('HTTP trả đúng loại tệp trước SPA fallback, URL thiếu slash chuyển 301', async (t) => {
  const app = express(); mountPublicSeoRoutes(app, publicRoot);
  app.get('*', (_req, res) => res.type('html').send('<html>SPA FALLBACK</html>'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address(); assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  for (const [pathname, type] of [['/robots.txt', 'text/plain'], ['/sitemap.xml', 'application/xml'], ['/seo.css', 'text/css'], ...PUBLIC_SEO_PATHS.map((pathname) => [pathname, 'text/html'])]) {
    const response = await fetch(base + pathname);
    assert.equal(response.status, 200);
    assert.ok(response.headers.get('content-type')?.includes(type));
    assert.doesNotMatch(await response.text(), /SPA FALLBACK/);
  }
  const redirect = await fetch(base + '/phong-lab?from=home', { redirect: 'manual' });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get('location'), '/phong-lab/?from=home');
});

test('thiếu tệp SEO trả 404 thay vì trang HTML ứng dụng', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-empty-'));
  const app = express(); mountPublicSeoRoutes(app, dir);
  app.get('*', (_req, res) => res.send('SPA FALLBACK'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  t.after(async () => { await new Promise<void>((resolve) => server.close(() => resolve())); fs.rmdirSync(dir); });
  const address = server.address(); assert.ok(address && typeof address === 'object');
  for (const pathname of ['/robots.txt', '/sitemap.xml', '/gioi-thieu/']) {
    const response: globalThis.Response = await fetch(`http://127.0.0.1:${address.port}${pathname}`);
    assert.equal(response.status, 404); assert.doesNotMatch(await response.text(), /SPA FALLBACK/);
  }
});
