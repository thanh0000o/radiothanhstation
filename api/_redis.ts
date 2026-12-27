// Shared by the listener counter and the chat: the Upstash Redis database connected in Vercel (Storage tab).
const env = (a: string, b: string) => process.env[a] || process.env[b] || '';
export const url = env('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
export const token = env('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');

export const json = (body: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': cache },
  });

export const redis = async (commands: (string | number)[][]) => {
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()) as { result: unknown }[];
};
