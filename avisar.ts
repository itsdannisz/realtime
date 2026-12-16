// Edge Function "avisar"
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
const env = (k: string) => Deno.env.get(k)!;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const { tipo } = await req.json();
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
  if (tipo === 'atualizacao') {
    const eu = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data } = await eu.rpc('is_bh_admin');
    if (data !== true) return new Response('negado', { status: 403, headers: cors });
  } else if (tipo !== 'fim' || req.headers.get('x-cron-secret') !== env('CRON_SECRET')) {
    return new Response('negado', { status: 403, headers: cors });
  }
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC'), env('VAPID_PRIVATE'));
  let { data: subs } = await db.from('bh_push').select('*');
  if (tipo === 'fim') {
    const [dia, hora] = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).split(' ');
    const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
    const fds = [0, 6].includes(new Date(dia + 'T12:00:00Z').getUTCDay());
    const { data: linhas } = await db.from('bh_state').select('user_id, state');
    const atrasados = new Set((linhas ?? []).filter((l) => {
      const s = typeof l.state === 'string' ? JSON.parse(l.state) : l.state;
      const e = s?.entries?.find((x: any) => x.date === dia && x.type === 'trabalhado' && x.status !== 'pendente_aprovacao' && x.entrada && !x.saida);
      if (!e || fds) return false;
      const passou = min(hora) - (min(e.entrada) + (e.intervalo ?? 60) + (s.config?.expected || 360));
      return passou >= 0 && passou <= 180;
    }).map((l) => l.user_id));
    subs = (subs ?? []).filter((x) => atrasados.has(x.user_id));
  }
  await Promise.all((subs ?? []).map((x) => webpush.sendNotification(x.sub, JSON.stringify({ tipo }), { TTL: tipo === 'fim' ? 600 : 86400 })
    .catch(async (err) => { if ([404, 410].includes(err.statusCode)) await db.from('bh_push').delete().eq('endpoint', x.endpoint); })));
  return new Response('ok', { headers: cors });
});
