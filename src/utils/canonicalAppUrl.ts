/** Normalize only the known production host; keep local and staging URLs intact. */
export function getCanonicalAppUrl(input: string): string | null {
  let url: URL;
  try { url = new URL(input); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const hostname = url.hostname.toLowerCase().replace(/\.+$/, '');
  if (hostname !== 'deeplearning.ap.vn') return null;
  if (url.protocol === 'https:' && url.hostname === hostname) return null;
  url.protocol = 'https:';
  url.hostname = hostname;
  url.port = '';
  return url.href;
}
