import os
import re
import urllib.parse
import urllib.request
import time
from collections import deque

BASE_URL = "https://deeptrack.vn"
TARGET_DIR = r"e:\ai\deeptrack"

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': '*/*',
    'Accept-Language': 'vi,en;q=0.9',
}

visited_urls = set()
downloaded_files = set()
queue = deque()

# Initial seed URLs
seed_paths = [
    "/",
    "/about",
    "/huong-dan-extension",
    "/privacy",
    "/terms",
    "/robots.txt",
    "/sitemap.xml",
    "/favicon.ico",
    "/favicon.png",
    "/favicon-192.png",
    "/apple-touch-icon.png",
    "/icon.svg",
    "/app.js",
    "/fonts.css",
    "/design-tokens.css",
    "/styles.css",
    "/theme.css",
    "/community-reference.css",
    "/learning-ui.css",
    "/exam-reference.css",
    "/site-reference.css",
    "/core-workspace.css",
    "/pilot.css",
    "/kien-ui.css",
    "/ui-refresh.css",
    "/fpt-mascots.png",
    "/fpt-school.png",
    "/kien-chibi.svg",
]

for p in seed_paths:
    queue.append(urllib.parse.urljoin(BASE_URL, p))

def clean_url(url):
    parsed = urllib.parse.urlparse(url)
    # Rebuild without fragment
    return urllib.parse.urlunparse((parsed.scheme, parsed.netloc, parsed.path, parsed.params, parsed.query, ''))

def get_local_path(url):
    parsed = urllib.parse.urlparse(url)
    path = parsed.path
    if not path or path == "/":
        return os.path.join(TARGET_DIR, "index.html")
    
    # Remove leading slash
    rel_path = path.lstrip("/")
    
    # If path has no extension (e.g. /about)
    ext = os.path.splitext(rel_path)[1]
    if not ext:
        return os.path.join(TARGET_DIR, rel_path + ".html")
    
    # If it's a file path
    return os.path.join(TARGET_DIR, *rel_path.split("/"))

def extract_from_html(html_text, current_url):
    found = set()
    # Tags: link, script, img, source, a
    patterns = [
        r'<link[^>]+href=["\']([^"\']+)["\']',
        r'<script[^>]+src=["\']([^"\']+)["\']',
        r'<img[^>]+src=["\']([^"\']+)["\']',
        r'<source[^>]+src=["\']([^"\']+)["\']',
        r'<a[^>]+href=["\']([^"\']+)["\']',
        r'url\(["\']?([^"\'\)\s]+)["\']?\)',
    ]
    for pattern in patterns:
        for m in re.finditer(pattern, html_text, re.IGNORECASE):
            link = m.group(1).strip()
            if link.startswith('data:') or link.startswith('#') or link.startswith('javascript:'):
                continue
            abs_url = urllib.parse.urljoin(current_url, link)
            found.add(abs_url)
    return found

def extract_from_css(css_text, current_url):
    found = set()
    patterns = [
        r'@import\s+["\']([^"\']+)["\']',
        r'@import\s+url\(["\']?([^"\'\)\s]+)["\']?\)',
        r'url\(["\']?([^"\'\)\s]+)["\']?\)',
    ]
    for pattern in patterns:
        for m in re.finditer(pattern, css_text, re.IGNORECASE):
            link = m.group(1).strip()
            if link.startswith('data:'):
                continue
            abs_url = urllib.parse.urljoin(current_url, link)
            found.add(abs_url)
    return found

def extract_from_js(js_text, current_url):
    found = set()
    # Imports / exports
    import_patterns = [
        r'(?:import|from)\s+["\']([^"\']+)["\']',
        r'import\s*\(\s*["\']([^"\']+)["\']\s*\)',
        r'export\s+[^;]*from\s+["\']([^"\']+)["\']',
    ]
    for pattern in import_patterns:
        for m in re.finditer(pattern, js_text):
            link = m.group(1).strip()
            abs_url = urllib.parse.urljoin(current_url, link)
            found.add(abs_url)
            
    # Asset references (strings ending with static file extensions)
    asset_pattern = r'["\'`]([./a-zA-Z0-9_\-\/]+\.(?:js|css|json|woff2|woff|ttf|png|jpg|jpeg|svg|gif|webp|ico|mp3|wav|ogg))(?:\?[^"\'`]*)?["\'`]'
    for m in re.finditer(asset_pattern, js_text):
        link = m.group(1).strip()
        abs_url = urllib.parse.urljoin(current_url, link)
        found.add(abs_url)
        
    return found

print("Starting crawler for", BASE_URL)
stats = {"success": 0, "failed": 0, "skipped": 0, "bytes": 0}

while queue:
    raw_url = queue.popleft()
    url = clean_url(raw_url)
    
    parsed = urllib.parse.urlparse(url)
    if parsed.netloc != "deeptrack.vn":
        continue
    if parsed.path.startswith("/api/") or parsed.path.startswith("/auth/"):
        continue
        
    if url in visited_urls:
        continue
    visited_urls.add(url)
    
    local_file = get_local_path(url)
    
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=15) as resp:
            content_type = resp.headers.get('Content-Type', '').lower()
            data = resp.read()
            stats["bytes"] += len(data)
            stats["success"] += 1
            
            # Save file
            os.makedirs(os.path.dirname(local_file), exist_ok=True)
            with open(local_file, 'wb') as f:
                f.write(data)
            downloaded_files.add(local_file)
            
            # If path was /about, also create about/index.html so either route works locally
            if not os.path.splitext(parsed.path)[1] and parsed.path.strip("/"):
                alt_dir = os.path.join(TARGET_DIR, parsed.path.strip("/"))
                os.makedirs(alt_dir, exist_ok=True)
                with open(os.path.join(alt_dir, "index.html"), 'wb') as f:
                    f.write(data)
            
            print(f"[{resp.status}] {url} -> {os.path.relpath(local_file, TARGET_DIR)} ({len(data):,} bytes)")
            
            # Parse content for more links
            new_links = set()
            if 'text/html' in content_type or local_file.endswith('.html'):
                try:
                    text = data.decode('utf-8', errors='ignore')
                    new_links = extract_from_html(text, url)
                except Exception as e:
                    pass
            elif 'text/css' in content_type or local_file.endswith('.css'):
                try:
                    text = data.decode('utf-8', errors='ignore')
                    new_links = extract_from_css(text, url)
                except Exception as e:
                    pass
            elif 'javascript' in content_type or local_file.endswith('.js'):
                try:
                    text = data.decode('utf-8', errors='ignore')
                    new_links = extract_from_js(text, url)
                except Exception as e:
                    pass
                    
            for nlink in new_links:
                nclean = clean_url(nlink)
                nparsed = urllib.parse.urlparse(nclean)
                if nparsed.netloc == "deeptrack.vn" and nclean not in visited_urls:
                    queue.append(nclean)
                    
    except urllib.error.HTTPError as e:
        stats["failed"] += 1
        print(f"[ERR {e.code}] {url}: {e.reason}")
    except Exception as e:
        stats["failed"] += 1
        print(f"[ERR] {url}: {e}")

print("\n--- Crawl Finished ---")
print(f"Downloaded: {stats['success']} files")
print(f"Total Size: {stats['bytes']:,} bytes ({stats['bytes'] / 1024 / 1024:.2f} MB)")
print(f"Failed: {stats['failed']}")

