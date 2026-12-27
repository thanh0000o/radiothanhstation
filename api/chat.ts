// Chat for radio thanh: anyone can leave a short message and everyone sees the last 50.
//
// Stored in the project's Upstash Redis database. Without it this answers { messages: null }
// and the page says the chat is offline.
import { createHash, randomUUID } from 'node:crypto';
import { json, redis, token, url } from './_redis.js';

type Message = { id: string; name: string; text: string; at: number };

// the test links share the database with the live site, so they get a chat of their own
const KEY = process.env.VERCEL_ENV === 'production' ? 'radiothanh:chat' : 'radiothanh:chat:test';
const SHOWN = 50;
const KEPT = 500;
const WAIT_SECONDS = 5;
const MAX_PER_MINUTE = 30;

/** One line of plain text: no control or text-direction characters, no double spaces. */
const clean = (value: unknown, max: number) => (typeof value === 'string'
  ? [...value.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim()
  : '');

const read = (list: unknown) => (list as string[]).map((line) => JSON.parse(line) as Message).reverse();

export async function GET() {
  if (!url || !token) return json({ messages: null });
  try {
    const [list] = await redis([['LRANGE', KEY, 0, SHOWN - 1]]);
    // visitors share one answer for a few seconds, so a full chat room doesn't hammer the database
    return json({ messages: read(list.result) }, 200, 'public, max-age=0, s-maxage=5');
  } catch { return json({ messages: null }, 503); }
}

export async function POST(request: Request) {
  if (!url || !token) return json({ messages: null }, 503);
  const body = await request.json().catch(() => null) as { name?: unknown; text?: unknown } | null;
  const name = clean(body?.name, 20);
  const text = clean(body?.text, 200);
  if (!name || !text) return json({ error: 'name or text missing' }, 400);
  // the page itself talks as thanh and radio-bot
  if (/^(radio)?[\W_]*(thanh|bot)[\W_]*$/i.test(name)) return json({ error: 'that name is taken' }, 400);

  // the address is only kept scrambled, and only for the few seconds someone has to wait
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ?? '';
  const who = createHash('sha256').update(ip + token).digest('hex').slice(0, 24);
  const minute = `${KEY}:minute:${Math.floor(Date.now() / 60_000)}`;
  try {
    const [free] = await redis([['SET', `${KEY}:wait:${who}`, 1, 'NX', 'EX', WAIT_SECONDS]]);
    if (free.result === null) return json({ error: 'wait a few seconds' }, 429);
    const [busy] = await redis([['INCR', minute], ['EXPIRE', minute, 120]]);
    if (Number(busy.result) > MAX_PER_MINUTE) return json({ error: 'busy, try again soon' }, 429);
    const message: Message = { id: randomUUID(), name, text, at: Date.now() };
    const out = await redis([
      ['LPUSH', KEY, JSON.stringify(message)],
      ['LTRIM', KEY, 0, KEPT - 1],
      ['LRANGE', KEY, 0, SHOWN - 1],
    ]);
    return json({ messages: read(out[2].result) });
  } catch { return json({ error: 'no answer, try again' }, 503); }
}
