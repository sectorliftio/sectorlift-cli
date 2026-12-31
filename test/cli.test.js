import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, version, normalizeBaseUrl } from '../src/cli.js';
import { commands } from '../src/commands.js';

const jsonResponse = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

async function invoke(args, handler = () => jsonResponse({ ok: true }), extra = {}) {
  let out = '';
  let err = '';
  const calls = [];
  const code = await run(args, {
    stdout: { write: (s) => { out += s; } },
    stderr: { write: (s) => { err += s; } },
    fetchImpl: async (url, init) => {
      const call = { url: new URL(url), init };
      calls.push(call);
      return handler(call, calls.length);
    },
    ...extra,
  });
  return { code, out, err, calls };
}

const cases = [
  ['info', [], '/api/v1', {}],
  ['services', [], '/api/v1/services', {}],
  ['offers', [], '/api/v1/services', {}],
  ['agents', [], '/api/v1/agents', {}],
  ['team', [], '/api/v1/agents', {}],
  ['how-it-works', [], '/api/v1/how-it-works', {}],
  ['booking', [], '/api/v1/booking', {}],
  ['audit', [], '/api/v1/audit', {}],
  ['blog', [], '/api/v1/blog', {}],
  ['faqs', [], '/api/v1/faqs', {}],
  ['search', ['sales', 'coaching'], '/api/v1/search', { query: 'sales coaching' }],
  ['page', ['/how-we-work'], '/api/v1/page', { page: '/how-we-work' }],
  ['contact', [], '/api/v1/page', { page: '/contact' }],
  ['ask', ['How', 'does', 'onboarding', 'work?'], '/ask', { query: 'How does onboarding work?' }],
];

for (const [name, args, path, query] of cases) {
  test(name + ' reads ' + path + ' and returns JSON', async () => {
    const payload = { items: [{ id: 'example', name: 'Example' }] };
    const r = await invoke([name, ...args, '--json'], () => jsonResponse(payload));
    assert.equal(r.code, 0, r.err);
    assert.equal(r.err, '');
    assert.deepEqual(JSON.parse(r.out), payload);
    assert.equal(r.calls.length, 1);
    const { url, init } = r.calls[0];
    assert.equal(url.origin + url.pathname, 'https://sectorlift.io' + path);
    assert.deepEqual(Object.fromEntries(url.searchParams), query);
    assert.equal(init.method, 'GET');
    assert.equal(init.body, undefined);
    const headers = new Headers(init.headers);
    assert.equal(headers.get('authorization'), null);
    assert.equal(headers.get('cookie'), null);
    assert.equal(headers.get('accept'), 'application/json');
  });
}

test('supported filters are encoded and sent', async () => {
  const checks = [
    [['services', 'customer-support', '--limit=2', '--cursor', 'abc+/='], { service: 'customer-support', limit: '2', cursor: 'abc+/=' }],
    [['agents', 'ATLAS', '--availability', 'core'], { agent: 'atlas', availability: 'core' }],
    [['blog', '--category', 'Sales & Revenue Operations'], { category: 'Sales & Revenue Operations' }],
    [['faqs', 'existing', 'tools', '--limit', '3'], { query: 'existing tools', limit: '3' }],
    [['search', '--query', 'CRM & support?'], { query: 'CRM & support?' }],
    [['search', '--', '--json'], { query: '--json' }],
    [['page', 'https://sectorlift.io/about-bryan'], { page: 'https://sectorlift.io/about-bryan' }],
    [['ask', '--query=sales', '--limit', '20'], { query: 'sales', limit: '20' }],
  ];
  for (const [args, expected] of checks) {
    const r = await invoke(args);
    assert.equal(r.code, 0, args.join(' ') + ': ' + r.err);
    assert.deepEqual(Object.fromEntries(r.calls[0].url.searchParams), expected);
  }
});

test('base URL override works before and after a command', async () => {
  for (const args of [
    ['--base-url', 'http://localhost:3000/', 'booking'],
    ['booking', '--base-url=http://localhost:3000'],
    ['booking', '--base-url', 'http://localhost:3000/api/v1/'],
  ]) {
    const r = await invoke(args);
    assert.equal(r.code, 0, r.err);
    assert.equal(r.calls[0].url.href, 'http://localhost:3000/api/v1/booking');
  }
  assert.equal(normalizeBaseUrl('https://example.com/prefix/'), 'https://example.com/prefix');
  const r = await invoke(['ask', 'sales', '--base-url', 'https://example.com/api/v1']);
  assert.equal(r.calls[0].url.href, 'https://example.com/ask?query=sales');
});

test('help, command help, and version do not make requests', async () => {
  for (const args of [[], ['--help'], ['-h'], ['help']]) {
    const r = await invoke(args);
    assert.equal(r.code, 0);
    assert.match(r.out, /Usage: sectorlift/);
    assert.equal(r.calls.length, 0);
  }
  for (const name of Object.keys(commands)) {
    for (const args of [[name, '--help'], ['help', name]]) {
      const r = await invoke(args);
      assert.equal(r.code, 0);
      assert.ok(r.out.includes('Usage: sectorlift ' + name));
      assert.equal(r.calls.length, 0);
    }
  }
  for (const flag of ['--version', '-v']) {
    const r = await invoke([flag]);
    assert.equal(r.code, 0);
    assert.equal(r.out, version + '\n');
    assert.equal(r.calls.length, 0);
  }
});

test('invalid arguments fail with exit code 2 without requests', async () => {
  const invalid = [
    ['unknown'],
    ['delete'],
    ['constructor'],
    ['search'],
    ['page'],
    ['ask'],
    ['booking', 'extra'],
    ['services', '--limit', '0'],
    ['services', '--limit', '51'],
    ['services', '--limit', '1.5'],
    ['services', '--limit', '2e1'],
    ['search', 'sales', '--limit', '21'],
    ['agents', '--agent', 'unknown-agent'],
    ['services', 'customer-support', '--service', 'customer-support'],
    ['blog', '--cursor'],
    ['blog', '--unknown', 'x'],
    ['info', '-x'],
    ['info', '--all'],
    ['search', '   '],
    ['faqs', '--query', 'x'.repeat(201)],
    ['info', '--base-url', 'not a url'],
    ['info', '--base-url', 'file:///tmp/data'],
    ['info', '--base-url', 'https://user:pass@example.com'],
    ['info', '--base-url', 'https://example.com?x=1'],
    ['info', '--base-url', 'https://example.com#x'],
    ['--json'],
  ];
  // --json without a command displays help; all other listed cases are errors.
  for (const args of invalid.slice(0, -1)) {
    const r = await invoke(args);
    assert.equal(r.code, 2, args.join(' ') + ': ' + r.out + r.err);
    assert.equal(r.out, '', args.join(' '));
    assert.match(r.err, /^Error: /);
    assert.equal(r.calls.length, 0);
  }
});

test('human-readable output shows lists, pages, and pagination', async () => {
  const list = await invoke(['blog', '--limit', '1'], () => jsonResponse({
    items: [{ title: 'An article', description: 'A summary', url: 'https://sectorlift.io/blog/example' }],
    pagination: { limit: 1, next_cursor: 'next', has_more: true },
  }));
  assert.equal(list.code, 0);
  assert.match(list.out, /An article\n  Description: A summary\n  URL: https:\/\/sectorlift.io\/blog\/example/);
  assert.match(list.out, /--cursor next/);

  const page = await invoke(['contact'], () => jsonResponse({
    title: 'Contact', content: '# Contact SectorLift\n\nEmail Bryan.', url: 'https://sectorlift.io/contact',
  }));
  assert.equal(page.out, '# Contact SectorLift\n\nEmail Bryan.\n\nURL: https://sectorlift.io/contact\n');

  const empty = await invoke(['search', 'nothing'], () => jsonResponse({ results: [] }));
  assert.equal(empty.out, 'No results.\n');

  const ask = await invoke(['ask', 'sales'], () => jsonResponse({
    _meta: {}, results: [{ name: 'Sales', url: 'https://sectorlift.io/', text: 'Sales support' }],
  }));
  assert.match(ask.out, /Sales\n  URL: https:\/\/sectorlift.io\/\n  Excerpt: Sales support/);
});

test('human-readable output removes terminal control characters', async () => {
  const r = await invoke(['info'], () => jsonResponse({ name: 'SectorLift', description: '\u001b[31mHello\u001b[0m\u0007' }));
  assert.equal(r.code, 0);
  assert.match(r.out, /Hello/);
  assert.ok(!r.out.includes('\u001b'));
  assert.ok(!r.out.includes('\u0007'));
});

test('--all follows cursors and preserves filters', async () => {
  const r = await invoke(['agents', '--availability', 'core', '--limit', '1', '--all', '--json'], (_, n) =>
    jsonResponse({
      items: [{ id: String(n) }],
      pagination: { limit: 1, next_cursor: n < 2 ? 'page-2' : null, has_more: n < 2 },
    })
  );
  assert.equal(r.code, 0, r.err);
  assert.equal(r.calls.length, 2);
  assert.deepEqual(Object.fromEntries(r.calls[1].url.searchParams), {
    availability: 'core', limit: '1', cursor: 'page-2',
  });
  assert.deepEqual(JSON.parse(r.out), {
    items: [{ id: '1' }, { id: '2' }],
    pagination: { limit: 1, next_cursor: null, has_more: false },
  });
});

test('--all stops on repeated cursors without printing partial results', async () => {
  const r = await invoke(['blog', '--all'], () => jsonResponse({
    items: [], pagination: { limit: 20, next_cursor: 'same', has_more: true },
  }));
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.equal(r.calls.length, 2);
  assert.match(r.err, /pagination/);
});

test('API errors use stderr and exit code 1', async () => {
  const error = { error: { code: 'not_found', message: 'Page not found.', resolution: 'Check the page path.' } };
  const r = await invoke(['page', '/missing'], () => jsonResponse(error, 404));
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.equal(r.err, 'Error: HTTP 404: Page not found.\nCheck the page path.\n');

  const j = await invoke(['page', '/missing', '--json'], () => jsonResponse(error, 404));
  assert.equal(j.code, 1);
  assert.equal(j.out, '');
  assert.deepEqual(JSON.parse(j.err), {
    error: { code: 'not_found', message: 'HTTP 404: Page not found.', status: 404, resolution: 'Check the page path.' },
  });

  const usageError = await invoke(['--json', 'unknown']);
  assert.equal(usageError.code, 2);
  assert.equal(JSON.parse(usageError.err).error.code, 'invalid_arguments');
});

test('rate limits include retry information', async () => {
  const r = await invoke(['info', '--json'], () => new Response('Too many requests', {
    status: 429, headers: { 'Retry-After': '30' },
  }));
  assert.equal(r.code, 1);
  assert.equal(JSON.parse(r.err).error.resolution, 'Retry after 30 seconds.');
});

test('network failures and invalid responses fail cleanly', async () => {
  const handlers = [
    () => { throw new TypeError('fetch failed', { cause: new Error('connection refused') }); },
    () => new Response('<html>Not JSON</html>', { status: 200 }),
    () => jsonResponse(null),
    () => new Response('Unavailable', { status: 503, statusText: 'Service Unavailable' }),
  ];
  for (const handler of handlers) {
    const r = await invoke(['info'], handler);
    assert.equal(r.code, 1);
    assert.equal(r.out, '');
    assert.match(r.err, /^Error: /);
    assert.ok(!r.err.includes('    at '));
  }
});

test('requests time out and abort', async () => {
  let signal;
  const r = await invoke(['info', '--json'], ({ init }) => {
    signal = init.signal;
    return new Promise(() => {});
  }, { timeoutMs: 10 });
  assert.equal(r.code, 1);
  assert.equal(signal.aborted, true);
  assert.equal(JSON.parse(r.err).error.code, 'timeout');
});

test('same-origin redirects remain GET requests; unsafe redirects fail', async () => {
  const r = await invoke(['info'], (_, n) => n === 1
    ? new Response(null, { status: 301, headers: { location: '/api/v1/' } })
    : jsonResponse({ ok: true }));
  assert.equal(r.code, 0, r.err);
  assert.equal(r.calls.length, 2);
  assert.ok(r.calls.every((c) => c.init.method === 'GET'));

  for (const location of ['http://sectorlift.io/api/v1', 'https://example.com/api/v1']) {
    const bad = await invoke(['info'], () => new Response(null, { status: 302, headers: { location } }));
    assert.equal(bad.code, 1);
    assert.equal(bad.calls.length, 1);
  }
  const loop = await invoke(['info'], () => new Response(null, { status: 302, headers: { location: '/loop' } }));
  assert.equal(loop.code, 1);
});

test('executable works as a separate process', () => {
  const bin = fileURLToPath(new URL('../bin/sectorlift.js', import.meta.url));
  const v = spawnSync(process.execPath, [bin, '--version'], { encoding: 'utf8' });
  assert.equal(v.status, 0);
  assert.equal(v.stdout.trim(), version);
  const bad = spawnSync(process.execPath, [bin, 'unknown', '--json'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.equal(bad.stdout, '');
  assert.equal(JSON.parse(bad.stderr).error.code, 'invalid_arguments');
});
