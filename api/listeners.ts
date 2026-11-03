// Live listener counter for radio thanh.
//
// Every tuned-in visitor sends a heartbeat (POST) every 25 seconds with a random id.
// The count is how many ids sent one in the last 60 seconds.
// Storage, whichever is connected to the project in Vercel (Storage tab):
//  - a Neon Postgres database (DATABASE_URL): uses its own table, radiothanh_listeners
//  - or an Upstash Redis database (KV_REST_API_URL + KV_REST_API_TOKEN)
// Without a database this answers { listeners: null } and the page shows "--".
import { neon } from '@neondatabase/serverless';

const KEY = 'radiothanh:listeners';
const WINDOW_MS = 60_000;

const env = (a: string, b: string) => process.env[a] || process.env[b] || '';
const url = env('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
const token = env('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

const redis = async (commands: (string | number)[][]) => {
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()) as { result: unknown }[];
};

const pg = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const sql = !url && pg ? neon(pg) : null;
let tableReady = false;
const pgCount = async (id?: string, remove = false) => {
  if (!sql) throw new Error('no database');
  if (!tableReady) {
    await sql`create table if not exists radiothanh_listeners (id text primary key, seen timestamptz not null default now())`;
    tableReady = true;
  }
  if (id && remove) await sql`delete from radiothanh_listeners where id = ${id}`;
  else if (id) await sql`insert into radiothanh_listeners (id, seen) values (${id}, now()) on conflict (id) do update set seen = now()`;
  await sql`delete from radiothanh_listeners where seen < now() - interval '60 seconds'`;
  const rows = await sql`select count(*)::int as n from radiothanh_listeners`;
  return Number(rows[0]?.n) || 0;
};

const count = async (id?: string) => {
  if (sql) return pgCount(id);
  const now = Date.now();
  const commands: (string | number)[][] = [];
  if (id) commands.push(['ZADD', KEY, now, id]);
  commands.push(['ZREMRANGEBYSCORE', KEY, '-inf', now - WINDOW_MS], ['ZCARD', KEY], ['PEXPIRE', KEY, WINDOW_MS * 10]);
  const out = await redis(commands);
  return Number(out[out.length - 2].result) || 0;
};

const connected = () => Boolean(sql || (url && token));

export async function GET() {
  if (!connected()) return json({ listeners: null });
  try { return json({ listeners: await count() }); } catch { return json({ listeners: null }, 503); }
}

export async function POST(request: Request) {
  if (!connected()) return json({ listeners: null });
  let id = '';
  try { id = String(((await request.json()) as { id?: string }).id ?? ''); } catch { /* empty body */ }
  if (!/^[a-z0-9]{8,40}$/i.test(id)) return json({ error: 'bad id' }, 400);
  try { return json({ listeners: await count(id) }); } catch { return json({ listeners: null }, 503); }
}

export async function DELETE(request: Request) {
  if (!connected()) return json({ listeners: null });
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!/^[a-z0-9]{8,40}$/i.test(id)) return json({ error: 'bad id' }, 400);
  try {
    if (sql) return json({ listeners: await pgCount(id, true) });
    await redis([['ZREM', KEY, id]]);
    return json({ listeners: await count() });
  } catch { return json({ listeners: null }, 503); }
}
