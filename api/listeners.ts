// Live listener counter for radio thanh.
//
// Every tuned-in visitor sends a heartbeat (POST) every 25 seconds with a random id.
// The count is how many ids sent one in the last 60 seconds.
// Storage is a Redis database on Upstash (free tier), connected in Vercel under Storage.
// Vercel then adds KV_REST_API_URL and KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL/_TOKEN) by itself.
// Without a database this answers { listeners: null } and the page shows "--".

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

const count = async (id?: string) => {
  const now = Date.now();
  const commands: (string | number)[][] = [];
  if (id) commands.push(['ZADD', KEY, now, id]);
  commands.push(['ZREMRANGEBYSCORE', KEY, '-inf', now - WINDOW_MS], ['ZCARD', KEY], ['PEXPIRE', KEY, WINDOW_MS * 10]);
  const out = await redis(commands);
  return Number(out[out.length - 2].result) || 0;
};

export async function GET() {
  if (!url || !token) return json({ listeners: null });
  try { return json({ listeners: await count() }); } catch { return json({ listeners: null }, 503); }
}

export async function POST(request: Request) {
  if (!url || !token) return json({ listeners: null });
  let id = '';
  try { id = String(((await request.json()) as { id?: string }).id ?? ''); } catch { /* empty body */ }
  if (!/^[a-z0-9]{8,40}$/i.test(id)) return json({ error: 'bad id' }, 400);
  try { return json({ listeners: await count(id) }); } catch { return json({ listeners: null }, 503); }
}

export async function DELETE(request: Request) {
  if (!url || !token) return json({ listeners: null });
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!/^[a-z0-9]{8,40}$/i.test(id)) return json({ error: 'bad id' }, 400);
  try {
    await redis([['ZREM', KEY, id]]);
    return json({ listeners: await count() });
  } catch { return json({ listeners: null }, 503); }
}
