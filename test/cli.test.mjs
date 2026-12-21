import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DataForSeoApiError, DataForSeoClient, extractCost, extractResults } from '../dist/client.js';

function cli(...args) {
  return spawnSync(process.execPath, ['--import', './examples/fixture.mjs', 'bin/seo.js', ...args], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    encoding: 'utf8',
    env: { ...process.env, SHOW_REQUEST: '1', NO_COLOR: '1' },
    timeout: 5000,
  });
}

for (const [command, suffix, expected] of [
  ['keywords rover', '/search_volume/live', { keywords: ['rover'] }],
  ['keywords suggest rover --limit 3 --location 2826', '/keyword_suggestions/live', { keyword: 'rover', limit: 3, location_code: 2826 }],
  ['serp rover --device mobile --limit 4', '/organic/live/advanced', { os: 'android', depth: 4, device: 'mobile' }],
  ['backlinks example.org', '/backlinks/summary/live', { target: 'example.org' }],
  ['backlinks list example.org --limit 5', '/backlinks/backlinks/live', { limit: 5 }],
  ['audit https://example.org', '/instant_pages', { url: 'https://example.org' }],
  ['rank example.org', '/ranked_keywords/live', { target: 'example.org' }],
  ['competitors example.org', '/competitors_domain/live', { target: 'example.org' }],
]) {
  test(command + ' keeps JSON on stdout and sends the requested options', () => {
    const { stdout, stderr, status } = cli(...command.split(' '), '--json', '--cost');
    assert.equal(status, 0, stderr);
    assert.equal(JSON.parse(stdout).status_code, 20000);
    const [request, cost] = stderr.trim().split('\n');
    const { endpoint, query } = JSON.parse(request);
    assert.ok(endpoint.endsWith(suffix), endpoint);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(query[key], value);
    assert.match(cost, /API cost: \$0\.00000/);
  });
}

test('SERP output excludes ads before applying the row limit', () => {
  const { stdout, status } = cli('serp', 'robot arm', '--limit', '1');
  assert.equal(status, 0);
  assert.match(stdout, /Print an arm/);
  assert.doesNotMatch(stdout, /Sponsored|Choose a servo/);
});

test('audit filters response fields locally', () => {
  const { stdout, stderr, status } = cli('audit', 'https://example.org', '--checks', 'no_title,is_https');
  assert.equal(status, 0);
  assert.deepEqual(JSON.parse(stderr).query, { url: 'https://example.org' });
  assert.match(stdout, /no_title/);
  assert.match(stdout, /is_https/);
  assert.doesNotMatch(stdout, /no_h1_tag/);
});

test('bad limits and device types fail before a request is made', () => {
  for (const args of [['--limit', '8abc'], ['--limit', '201'], ['--location', '12.3'], ['--device', 'phone']]) {
    const result = cli('serp', 'arm', ...args);
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stderr, /"endpoint"/);
  }
});

test('totals take precedence over task costs and missing data stays distinct from zero', () => {
  const tasks = [{ cost: 0.125, result: [1] }, { cost: 0.25, result: [2] }];
  assert.equal(extractCost({ tasks }), 0.375);
  assert.equal(extractCost({ tasks, cost: 0 }), 0);
  assert.equal(extractCost({}), null);
  assert.deepEqual(extractResults({ tasks }), [1, 2]);
});

test('HTTP errors, task errors and unreadable responses are reported', async (t) => {
  const client = new DataForSeoClient(async () => 'fixture');
  const fetch = t.mock.method(globalThis, 'fetch');
  for (const [reply, message] of [
    [Response.json({}, { status: 401 }), /HTTP 401/],
    [Response.json({ status_code: 40100 }), /API returned/],
    [Response.json({ status_code: 20000, tasks: [{ status_code: 40501 }] }), /task returned/],
    [new Response('<html>'), /parse API response/],
    [Response.json(null), /Missing API status/],
  ]) {
    fetch.mock.mockImplementation(async () => reply);
    await assert.rejects(client.post('/test', []), { name: DataForSeoApiError.name, message });
  }
});

test('unauthorized and rate-limited requests give actionable errors without spoiling JSON', () => {
  for (const [status, message] of [['401', /Authentication failed/], ['429', /Rate limit reached/]]) {
    const result = spawnSync(process.execPath, [
      '--import', './examples/fixture.mjs', 'bin/seo.js', 'serp', 'arm', '--json',
    ], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, FIXTURE_STATUS: status },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr, /offline:example/);
  }
});
