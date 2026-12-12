import test from 'node:test';
import assert from 'node:assert/strict';
import { homeScreenUrl, appUrlForName, personalizeManifest } from '../src/app-name.js';
import { readFileSync } from 'node:fs';

test('Safari installation uses the app root and removes old paths, tracking and fragments', () => {
 for (const href of [
  'https://truongparker.io.vn/chitieucanhan/index.html?utm_source=zalo#install',
  'https://truongparker.io.vn/chitieucanhan/old/page?redirect=https://zalo.me/',
  'https://truongparker.io.vn/chitieucanhan/'
 ]) assert.equal(homeScreenUrl(href), 'https://truongparker.io.vn/chitieucanhan/');
});

test('clean install links retain the personal icon name and current origin', () => {
 const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
 for (const origin of ['https://truongparker.io.vn', 'http://localhost:5173']) {
  const named = appUrlForName('Ví gia đình', origin + '/chitieucanhan/');
  const clean = homeScreenUrl(named + '&ignored');
  assert.equal(new URL(clean).origin, origin);
  assert.equal(new URL(clean).searchParams.get('app_name'), 'Ví gia đình');
  assert.equal(new URL(clean).hash, '');
  assert.equal(clean, new URL(personalizeManifest(manifest, 'Ví gia đình').start_url, origin).href);
 }
});
