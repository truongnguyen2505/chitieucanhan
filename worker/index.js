import { APP_MOUNT, readAppName, personalizeHtml, personalizeManifest } from '../src/app-name.js';

// Only the two /chitieucanhan routes are attached to the production domain.
const MOUNT = APP_MOUNT.slice(0, -1);

function scopeAssetRedirect(response, assetUrl) {
  const location = response.headers.get('Location');
  if (response.status < 300 || response.status >= 400 || !location) return response;
  // ASSETS sees paths without our mount. Its canonical /index.html -> /
  // redirect must not send a home-screen app to the unrelated root website.
  const target = new URL(location, assetUrl);
  if (target.origin !== assetUrl.origin) return new Response('Invalid asset redirect', { status: 502 });
  target.pathname = APP_MOUNT + target.pathname.slice(1);
  const headers = new Headers(response.headers);
  headers.set('Location', target.href);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  if (url.pathname === MOUNT || url.pathname === APP_MOUNT + 'index.html') {
   url.pathname = APP_MOUNT;
   return Response.redirect(url.toString(), 308);
  }
  if (!url.pathname.startsWith(APP_MOUNT)) return new Response('Not found', { status: 404 });
  const name = readAppName(url);
  url.pathname = url.pathname.slice(MOUNT.length);
  const personalize = name && (request.method === 'GET' || request.method === 'HEAD');
  const assetRequest = new Request(url, request);
  if (personalize) {
   // Template validators cannot validate a response whose name has changed.
   assetRequest.headers.delete('if-none-match');
   assetRequest.headers.delete('if-modified-since');
  }
  const response = scopeAssetRedirect(await env.ASSETS.fetch(personalize ? new Request(assetRequest, { method: 'GET' }) : assetRequest), url);
  if (!personalize || !response.ok) return request.method === 'HEAD' && personalize ? new Response(null, response) : response;
  let body;
  let contentType;
  if (url.pathname === '/manifest.webmanifest') {
   body = JSON.stringify(personalizeManifest(await response.json(), name));
   contentType = 'application/manifest+json; charset=utf-8';
  } else if (response.headers.get('content-type')?.includes('text/html')) {
   body = personalizeHtml(await response.text(), name);
   contentType = 'text/html; charset=utf-8';
  } else {
   return request.method === 'HEAD' ? new Response(null, response) : response;
  }
  const headers = new Headers(response.headers);
  for (const header of ['etag', 'last-modified', 'content-length', 'content-encoding', 'cdn-cache-control', 'cloudflare-cdn-cache-control']) headers.delete(header);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Content-Type', contentType);
  return new Response(request.method === 'HEAD' ? null : body, { status: response.status, headers });
 }
};
