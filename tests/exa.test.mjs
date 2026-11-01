import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { searchWeb } from '../tools/exa.mjs';

const fakeKey = 'test-only-exa-credential';

test('the real HTTP transport carries the documented search payload and auth', async (t) => {
  let observed;
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    observed = { method: req.method, url: req.url, headers: req.headers, body: JSON.parse(body) };
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ requestId: 'local-fixture', results: [{
      title: 'Synthetic test result', url: 'https://example.org/test', highlights: ['Fixture excerpt'],
    }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  const result = await searchWeb(' robot camera replay defenses ', {
    apiKey: fakeKey,
    fetchImpl: (url, options) => {
      assert.equal(url, 'https://api.exa.ai/search');
      assert.equal(options.redirect, 'error');
      assert.ok(options.signal instanceof AbortSignal);
      return fetch(`http://127.0.0.1:${server.address().port}/search`, options);
    },
  });
  assert.equal(observed.method, 'POST');
  assert.equal(observed.url, '/search');
  assert.equal(observed.headers['x-api-key'], fakeKey);
  assert.deepEqual(observed.body, {
    query: 'robot camera replay defenses', type: 'auto', contents: { highlights: true },
  });
  assert.equal(result.requestId, 'local-fixture');
  assert.deepEqual(result.results[0].highlights, ['Fixture excerpt']);
});

test('empty queries and missing or placeholder keys fail before network access', async () => {
  const noNetwork = () => { assert.fail('Network must not be called'); };
  await assert.rejects(searchWeb(' ', { apiKey: fakeKey, fetchImpl: noNetwork }), /non-empty/);
  for (const apiKey of ['', ' ', 'YOUR_EXA_API_KEY', 'your_key']) {
    await assert.rejects(searchWeb('query', { apiKey, fetchImpl: noNetwork }), /Set EXA_API_KEY/);
  }
});

test('authentication, billing, rate-limit, and server failures remain failures without exposing bodies', async () => {
  for (const status of [401, 402, 429, 503]) {
    await assert.rejects(searchWeb('query', {
      apiKey: fakeKey,
      fetchImpl: async () => new Response(`Sensitive upstream detail ${fakeKey}`, { status }),
    }), (error) => {
      assert.equal(error.status, status);
      assert.equal(error.message, `Exa returned HTTP ${status}.`);
      assert.ok(!error.stack.includes(fakeKey));
      return true;
    });
  }
});

test('transport failure details and credentials are redacted', async () => {
  await assert.rejects(searchWeb('query', {
    apiKey: fakeKey,
    fetchImpl: async () => { throw new Error(`Request headers: ${fakeKey}`); },
  }), (error) => {
    assert.match(error.message, /network error/);
    assert.ok(!error.stack.includes(fakeKey));
    return true;
  });
});

test('invalid JSON and missing results are rejected; an empty result set is valid', async () => {
  for (const body of ['not JSON', '{}', 'null']) {
    await assert.rejects(searchWeb('query', {
      apiKey: fakeKey, fetchImpl: async () => new Response(body),
    }), /unreadable JSON|unexpected search response/);
  }
  const result = await searchWeb('query', {
    apiKey: fakeKey, fetchImpl: async () => Response.json({ results: [] }),
  });
  assert.deepEqual(result.results, []);
});

test('CLI help works without credentials', () => {
  const output = execFileSync(process.execPath, ['scripts/exa-search.mjs', '--help'], {
    encoding: 'utf8', env: { ...process.env, EXA_API_KEY: '' },
  });
  assert.match(output, /Usage:/);
});

test('CLI exits unsuccessfully when credentials are missing', () => {
  assert.throws(() => execFileSync(process.execPath, ['scripts/exa-search.mjs', 'robot vision security'], {
    encoding: 'utf8', env: { ...process.env, EXA_API_KEY: '' }, stdio: 'pipe',
  }), (error) => {
    assert.equal(error.status, 1);
    assert.match(error.stderr, /Set EXA_API_KEY/);
    assert.equal(error.stdout, '');
    return true;
  });
});
