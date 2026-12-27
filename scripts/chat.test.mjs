// Checks the chat (api/chat.ts) against a tiny stand-in for the Redis database. Run with: npm test
import assert from 'node:assert/strict';
import { createServer as http } from 'node:http';
import { createServer as vite } from 'vite';

const store = new Map();
const run = ([cmd, key, ...a]) => {
  const list = store.get(key) ?? [];
  if (cmd === 'SET') return store.has(key) ? null : (store.set(key, a[0]), 'OK');
  if (cmd === 'INCR') return store.set(key, (store.get(key) ?? 0) + 1).get(key);
  if (cmd === 'EXPIRE') return 1;
  if (cmd === 'LPUSH') return store.set(key, [a[0], ...list]).get(key).length;
  if (cmd === 'LTRIM') return store.set(key, list.slice(a[0], a[1] + 1)) && 'OK';
  if (cmd === 'LRANGE') return list.slice(a[0], a[1] + 1);
  throw new Error(cmd);
};
const db = http(async (req, res) => {
  let body = '';
  for await (const part of req) body += part;
  res.end(JSON.stringify(JSON.parse(body).map((c) => ({ result: run(c) }))));
}).listen(0);
await new Promise((ok) => db.once('listening', ok));

const loader = await vite({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const load = () => { loader.moduleGraph.invalidateAll(); return loader.ssrLoadModule('/api/chat.ts'); };

try {
  assert.deepEqual(await (await (await load()).GET()).json(), { messages: null }, 'no database: offline');

  process.env.KV_REST_API_URL = `http://localhost:${db.address().port}`;
  process.env.KV_REST_API_TOKEN = 'test';
  const { GET, POST } = await load();
  let visitor = 0;
  const post = async (body, ip = `10.0.0.${visitor++}`) => {
    const res = await POST(new Request('http://x/api/chat', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
    return { status: res.status, ...(await res.json()) };
  };

  const first = await post({ name: '  Linky ', text: 'hi\n\u202ethere   <b>x</b>' });
  assert.equal(first.status, 200);
  assert.equal(first.messages[0].name, 'Linky');
  assert.equal(first.messages[0].text, 'hi there <b>x</b>');

  for (const bad of ['no json', 'null', {}, { name: 'a' }, { name: ' ', text: 'x' }, { name: 1, text: {} }]) assert.equal((await post(bad)).status, 400);
  for (const name of ['thanh', 'THANH', 'radio-bot', 'Radio Thanh', 'thanh.']) assert.equal((await post({ name, text: 'x' })).status, 400, name);
  assert.equal((await post({ name: 'thanhs fan', text: 'x' })).status, 200);

  const long = await post({ name: 'n'.repeat(99), text: '👻'.repeat(999) });
  assert.equal(long.messages.at(-1).name.length, 20);
  assert.equal(long.messages.at(-1).text, '👻'.repeat(200));

  assert.equal((await post({ name: 'fast', text: '1' }, '1.1.1.1')).status, 200);
  assert.equal((await post({ name: 'fast', text: '2' }, '1.1.1.1')).status, 429, 'one message every few seconds');

  let blocked = 0;
  for (let i = 0; i < 60; i++) {
    if (i === 30) for (const key of store.keys()) if (key.includes(':minute:')) store.delete(key);
    if ((await post({ name: 'crowd', text: `m${i}` })).status === 429) blocked++;
  }
  assert.ok(blocked > 0, 'busy chat is slowed down');
  const { messages } = await (await GET()).json();
  assert.equal(messages.length, 50);
  assert.ok(messages[0].at <= messages[49].at, 'oldest first');
  assert.ok([...store.keys()].every((k) => k.startsWith('radiothanh:chat:test')), 'outside production: the test chat');
  assert.ok(![...store.keys()].join().includes('1.1.1.1'), 'no addresses stored');

  db.close(); db.closeAllConnections();
  assert.equal((await GET()).status, 503, 'database down');
  assert.equal((await post({ name: 'a', text: 'b' })).status, 503);
  console.log('chat: all checks passed');
} finally {
  db.close();
  await loader.close();
}
