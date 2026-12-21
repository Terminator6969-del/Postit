// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { JSDOM } from 'jsdom';

export interface WebsiteSnapshot {
  siteUrl: string;
  siteTitle: string | null;
  description: string | null;
  text: string;
}

const MAX_HTML_BYTES = 2_500_000;
const MAX_SITE_TEXT = 15_000;

/** Returns a normalised http(s) URL, or null when the input is a niche phrase. */
export function websiteUrlFromInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (!/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function isPrivateIp(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const v6 = address.toLowerCase();
  return (
    v6 === '::' ||
    v6 === '::1' ||
    v6.startsWith('fc') ||
    v6.startsWith('fd') ||
    v6.startsWith('fe80:') ||
    v6.startsWith('::ffff:127.') ||
    v6.startsWith('::ffff:10.') ||
    v6.startsWith('::ffff:192.168.')
  );
}

async function assertPublicUrl(url: URL) {
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only http and https websites can be read');
  }
  if (url.username || url.password) {
    throw new Error('Website URLs with embedded credentials are not supported');
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new Error('Only standard web ports are supported');
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local')
  ) {
    throw new Error('That website is not publicly reachable');
  }
  const addresses = isIP(hostname) ? [{ address: hostname }] : await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('That website address is not publicly reachable');
  }
}

/**
 * Read a public website's visible copy. This intentionally does not run page
 * scripts and never accepts private-network destinations.
 */
export async function readWebsite(input: string | URL): Promise<WebsiteSnapshot> {
  let current = input instanceof URL ? input : new URL(input);
  let html = '';
  let finalUrl = current.href;

  for (let redirect = 0; redirect <= 3; redirect++) {
    await assertPublicUrl(current);
    const response = await fetch(current, {
      redirect: 'manual',
      headers: {
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || redirect === 3) {
        throw new Error('The website redirected too many times');
      }
      current = new URL(location, current);
      finalUrl = current.href;
      continue;
    }
    if (!response.ok) {
      throw new Error(`The website returned HTTP ${response.status}`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)) {
      throw new Error('That link is not a readable website page');
    }
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_HTML_BYTES) {
      throw new Error('The website page is too large to read');
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > MAX_HTML_BYTES) {
      throw new Error('The website page is too large to read');
    }
    html = Buffer.from(bytes).toString('utf8');
    break;
  }
  if (!html) throw new Error('The website page was empty');

  const dom = new JSDOM(html, { url: finalUrl });
  const doc = dom.window.document;
  const siteTitle = doc.querySelector('title')?.textContent?.trim() || null;
  const description =
    doc
      .querySelector('meta[name="description"]')
      ?.getAttribute('content')
      ?.trim() ||
    doc
      .querySelector('meta[property="og:description"]')
      ?.getAttribute('content')
      ?.trim() ||
    null;
  doc
    .querySelectorAll('script,style,noscript,svg,iframe,canvas,form')
    .forEach((node) => node.remove());
  const text = (doc.body?.textContent || html)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SITE_TEXT);
  dom.window.close();

  return { siteUrl: finalUrl, siteTitle, description, text };
}
