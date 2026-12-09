import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHandler } from './private-server.mjs';

const env = { KOMBAJN_PASSWORD: 'test-Żółć-only', KOMBAJN_SESSION_SECRET: 'test-key-with-no-production-permissions-1234567890' };
const passwordForm = password => new URLSearchParams({ password });
const post = (password, headers = {}) => ({ method: 'POST', body: passwordForm(password), headers });
async function fixture(t, config = env, time = Date.now) {
  const root = await mkdtemp(join(tmpdir(), 'kombajn-test-'));
  await writeFile(join(root, 'index.html'), 'PRIVATE APP');
  await writeFile(join(root, 'app.js'), 'PRIVATE JAVASCRIPT');
  await mkdir(join(root, 'pdf-assets'));
  await writeFile(join(root, 'pdf-assets', 'sample.wasm'), 'BINARY');
  const server = createServer(createHandler({ root, env: config, now: time }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await rm(root, { recursive: true, force: true }); });
  return (path, opts = {}) => fetch(url + path, { redirect: 'manual', ...opts });
}
const session = response => response.headers.getSetCookie().find(x => x.startsWith('__Host-kombajn-session=')).split(';')[0];
const throttle = response => response.headers.getSetCookie().find(x => x.startsWith('__Host-kombajn-attempts=')).split(';')[0];
test('bramka i wszystkie bezpośrednie zasoby wymagają sesji', async t => {
  const request = await fixture(t);
  const response = await request('/');
  const content = await response.text();
  assert.equal(response.status, 200);
  assert.match(content, /Prywatna strefa Maxi/);
  assert.ok(!content.includes(env.KOMBAJN_PASSWORD));
  assert.ok(!content.includes('PRIVATE APP'));
  for (const path of ['/app.js', '/style.css', '/pdf-assets/sample.wasm', '/sw.js', '/manifest.webmanifest', '/serve?__asset=app.js']) {
    const result = await request(path);
    assert.equal(result.status, 401, path);
    assert.match(result.headers.get('cache-control'), /no-store/);
  }
  assert.equal((await request('/session')).status, 401);
  assert.equal((await request('/app.js', { method:'HEAD' })).status, 401);
});
test('logowanie, podpis, sesyjność, zasoby oraz wygaszenie', async t => {
  let now = 1_700_000_000_000;
  const request = await fixture(t, env, () => now);
  const response = await request('/login', post(env.KOMBAJN_PASSWORD));
  assert.equal(response.status, 303);
  const rawCookie = response.headers.getSetCookie()[0];
  for (const control of ['Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/']) assert.ok(rawCookie.includes(control));
  assert.ok(!rawCookie.includes('Max-Age'));
  const cookie = session(response);
  const headers = { cookie };
  assert.equal((await request('/session', { headers })).status, 204);
  assert.equal(await (await request('/app.js',{ headers })).text(), 'PRIVATE JAVASCRIPT');
  assert.equal(await (await request('/serve?__asset=pdf-assets/sample.wasm',{ headers })).text(), 'BINARY');
  assert.equal((await request('/pdf-assets/sample.wasm',{ headers })).headers.get('content-type'), 'application/wasm');
  assert.equal((await request('/session', { headers: { cookie: cookie + 'a' } })).status, 401);
  const logout = await request('/logout', { method:'POST', headers });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.getSetCookie()[0], /Max-Age=0/);
  assert.match(logout.headers.get('clear-site-data'), /cache/);
  now += 12 * 60 * 60_000 + 1;
  assert.equal((await request('/session',{ headers })).status, 401);
});
test('podpisane ograniczenie prób przetrwa zmianę instancji, a okno wygasa', async t => {
  let now = 1_700_000_000_000;
  const first = await fixture(t, env, () => now);
  const second = await fixture(t, env, () => now);
  let browser = '';
  for (let i=0; i<5; i++) {
    const request = i % 2 ? first : second;
    const response = await request('/login', post('wrong', { cookie: browser }));
    assert.equal(response.status, 401);
    browser = throttle(response);
  }
  assert.equal((await first('/login', post(env.KOMBAJN_PASSWORD, { cookie:browser }))).status, 429);
  now += 10 * 60_000 + 1;
  assert.equal((await first('/login', post(env.KOMBAJN_PASSWORD, { cookie:browser }))).status, 303);
});
test('brak sekretu zamyka wszystkie ścieżki, a operacje cross-origin są odrzucane', async t => {
  const unconfigured = await fixture(t,{});
  assert.equal((await unconfigured('/')).status, 503);
  assert.equal((await unconfigured('/app.js')).status, 503);
  const request = await fixture(t);
  for (const path of ['/login','/logout']) {
    assert.equal((await request(path, post(env.KOMBAJN_PASSWORD, { origin:'https://invalid.example' }))).status, 403);
  }
});
