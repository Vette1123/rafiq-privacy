// node --test cdn/worker.test.mjs
// The Worker must turn a file stored whole or in parts into exactly the bytes a player
// asks for. The fake ASSETS ignores Range and sends no content-length, as Cloudflare's
// static assets do: the first deploy read the missing length as 0 and answered iOS's
// opening `bytes=0-1` on every dhikr clip with a 416.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MANIFEST, PART, partPath } from './parts.mjs';
import worker, { parseRange } from './worker.mjs';

const bytes = (n, seed) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) % 251);
const BIG = bytes(PART * 2 + 12345, 1); // three parts, the last one short
const SMALL = bytes(240_000, 7);

const store = new Map([
  ['/audio/hisn/20.mp3', SMALL],
  [MANIFEST, new TextEncoder().encode(JSON.stringify({
        '/recitations/r/002.mp3': BIG.length,
        '/audio/hisn/20.mp3': SMALL.length,
      }))],
]);
for (let i = 0; i * PART < BIG.length; i++) {
  store.set(partPath('/recitations/r/002.mp3', i), BIG.subarray(i * PART, (i + 1) * PART));
}
const fetched = [];
// Parts whose bytes were copied through JS: a default reader, pipeThrough or
// arrayBuffer(). On Workers each costs CPU per chunk or holds the whole part in
// memory. The only reads allowed are a native pipeTo and a BYOB fill.
const streamed = [];
class Asset extends Response {
  constructor(body, init, path) {
    super(body, init);
    this.path = path;
  }
  get body() {
    const body = super.body;
    const getReader = body.getReader.bind(body);
    const pipeThrough = body.pipeThrough.bind(body);
    body.getReader = (opts) => {
      if (opts?.mode !== 'byob') streamed.push(this.path);
      return getReader(opts);
    };
    body.pipeThrough = (...args) => {
      streamed.push(this.path);
      return pipeThrough(...args);
    };
    return body;
  }
  arrayBuffer() {
    streamed.push(this.path);
    return super.arrayBuffer();
  }
}
const env = {
  ASSETS: {
    async fetch(req) {
      const path = new URL(req.url).pathname;
      fetched.push(path);
      const body = store.get(path);
      if (!body) return new Response('not found', { status: 404 });
      // Chunked like a network body, to exercise slicing across chunk edges.
      const stream = new ReadableStream({
        type: 'bytes', // Workers' asset bodies are byte streams: they take a BYOB reader
        start(c) {
          for (let o = 0; o < body.length; o += 65_536) c.enqueue(body.slice(o, o + 65_536));
          c.close();
        },
      });
      return new Asset(stream, { headers: { 'content-type': 'audio/mpeg' } }, path);
    },
  },
};

const get = (path, range, method = 'GET') =>
  worker.fetch(
    new Request(`https://cdn.test${path}`, { method, headers: range ? { range } : {} }),
    env
  );
const body = async (res) => new Uint8Array(await res.arrayBuffer());

test('a split file comes back whole, byte for byte', async () => {
  const res = await get('/recitations/r/002.mp3');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), String(BIG.length));
  assert.equal(res.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(await body(res), BIG);
});

test('a range across a part boundary is a 206 with exactly those bytes', async () => {
  const from = PART - 1000;
  const to = PART + 5000;
  fetched.length = 0;
  const res = await get('/recitations/r/002.mp3', `bytes=${from}-${to}`);
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), `bytes ${from}-${to}/${BIG.length}`);
  assert.deepEqual(await body(res), BIG.subarray(from, to + 1));
  // Only the two parts the range touches are read.
  assert.deepEqual(fetched.filter((p) => p.startsWith('/_parts/rec')), [
    partPath('/recitations/r/002.mp3', 0),
    partPath('/recitations/r/002.mp3', 1),
  ]);
});

test('an edge part is skipped and filled natively, never pulled through JS chunk by chunk', async () => {
  // Ranges deep inside a part cost 20-58 ms of CPU on 2026-11-23 (limit 10 ms) when
  // the bytes before the window ran through a JS TransformStream.
  streamed.length = 0;
  const from = PART + 1_500_000;
  const res = await get('/recitations/r/002.mp3', `bytes=${from}-${from + 99_999}`);
  assert.deepEqual(await body(res), BIG.subarray(from, from + 100_000));
  assert.deepEqual(streamed, []);
  // Spanning parts, ending inside one, and a player's open range: all byte-exact.
  const all = await get('/recitations/r/002.mp3', `bytes=10-${PART * 2 + 10}`);
  assert.deepEqual(await body(all), BIG.subarray(10, PART * 2 + 11));
  const open = await get('/recitations/r/002.mp3', `bytes=${PART - 7}-`);
  assert.deepEqual(await body(open), BIG.subarray(PART - 7));
  const small = await get('/audio/hisn/20.mp3', 'bytes=100000-100009');
  assert.deepEqual(await body(small), SMALL.subarray(100000, 100010));
  assert.deepEqual(streamed, []);
});

test('a seek to the end reads only the last part', async () => {
  fetched.length = 0;
  const res = await get('/recitations/r/002.mp3', `bytes=${PART * 2 + 10}-`);
  assert.equal(res.status, 206);
  assert.deepEqual(await body(res), BIG.subarray(PART * 2 + 10));
  assert.deepEqual(fetched.filter((p) => p.startsWith('/_parts/rec')), [
    partPath('/recitations/r/002.mp3', 2),
  ]);
});

test('a small file answers a range too, which iOS needs to stream it', async () => {
  const res = await get('/audio/hisn/20.mp3', 'bytes=0-1');
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), `bytes 0-1/${SMALL.length}`);
  assert.deepEqual(await body(res), SMALL.subarray(0, 2));
  const whole = await get('/audio/hisn/20.mp3');
  assert.equal(whole.status, 200);
  assert.deepEqual(await body(whole), SMALL);
});

test('HEAD gives the size with no body', async () => {
  const res = await get('/recitations/r/002.mp3', undefined, 'HEAD');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), String(BIG.length));
  assert.equal(res.body, null);
});

test('a missing file is a 404 and a range past the end a 416', async () => {
  assert.equal((await get('/audio/nope.mp3')).status, 404);
  const res = await get('/audio/hisn/20.mp3', `bytes=${SMALL.length}-`);
  assert.equal(res.status, 416);
  assert.equal(res.headers.get('content-range'), `bytes */${SMALL.length}`);
});

test('parseRange reads the forms players send', () => {
  assert.deepEqual(parseRange('bytes=0-1', 100), [0, 1]);
  assert.deepEqual(parseRange('bytes=10-', 100), [10, 99]);
  assert.deepEqual(parseRange('bytes=-10', 100), [90, 99]);
  assert.deepEqual(parseRange('bytes=90-500', 100), [90, 99]);
  assert.equal(parseRange(null, 100), null);
  assert.equal(parseRange('bytes=0-1,5-6', 100), null);
  assert.equal(parseRange('bytes=100-', 100), 'bad');
  assert.equal(parseRange('bytes=5-2', 100), 'bad');
});

test('versioned fonts cache for a year, config.json for five minutes', async () => {
  const { HEADERS } = await import('./stage.mjs');
  const block = (path) => HEADERS.split(/\n(?=\/)/).find((b) => b.startsWith(`${path}\n`)) ?? '';
  assert.match(block('/fonts/*'), /Cache-Control: public, max-age=31536000, immutable/);
  assert.match(block('/config.json'), /Cache-Control: public, max-age=300/);
});

test('a recitation never changes, so it caches for a year; a dhikr clip can be re-mastered', async () => {
  const { cacheControl } = await import('./worker.mjs');
  assert.equal(cacheControl('/recitations/saud-aljumah/1446/020.mp3'), 'public, max-age=31536000, immutable');
  assert.equal(cacheControl('/audio/adhkar/morning-01.mp3'), 'public, max-age=86400');
});

// 2026-12-14: an AVPlayer range request got a 500 in 3 ms. The manifest read was cached
// as a promise; the request that started it ended first, and Workers never settles a
// promise in a request other than the one that created it, so every later request that
// awaited it threw. Only a finished manifest may be shared between requests.
test('a request does not wait on a manifest read another request started', async () => {
  const { default: fresh } = await import(`./worker.mjs?orphan=${Date.now()}`);
  let first = true;
  const orphanEnv = {
    ASSETS: {
      fetch(req) {
        if (new URL(req.url).pathname === MANIFEST && first) {
          first = false;
          return new Promise(() => {}); // the request that owned it is gone
        }
        return env.ASSETS.fetch(req);
      },
    },
  };
  fresh.fetch(new Request('https://cdn.test/audio/hisn/20.mp3'), orphanEnv);
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('second request hung on the first one\'s manifest read')), 500).unref());
  const res = await Promise.race([
    fresh.fetch(new Request('https://cdn.test/audio/hisn/20.mp3', { headers: { range: 'bytes=0-1' } }), orphanEnv),
    timeout,
  ]);
  assert.equal(res.status, 206);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), SMALL.subarray(0, 2));
});
