const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const hour = new Intl.DateTimeFormat('en-GB', {timeZone:'Africa/Cairo', hour:'2-digit', hourCycle:'h23'});
const json = (data, status, headers) => Response.json(data, {status, headers: {'Cache-Control':'no-store', ...headers}});

export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (pathname === '/orders' && ['POST', 'OPTIONS'].includes(request.method)) {
      if (request.headers.get('Origin') !== env.STORE_ORIGIN) return json({}, 403);
      const cors = {'Access-Control-Allow-Origin':env.STORE_ORIGIN, 'Access-Control-Allow-Methods':'POST', 'Access-Control-Allow-Headers':'Content-Type', Vary:'Origin'};
      if (request.method === 'OPTIONS') return new Response(null, {status:204, headers:cors});
      if (!env.DB || !env.CASHIER_KEY) return json({}, 503, cors);
      if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({}, 415, cors);
      const ip = request.headers.get('CF-Connecting-IP');
      if (ip && env.ORDER_LIMIT && !(await env.ORDER_LIMIT.limit({key:ip})).success) return json({}, 429, cors);
      const length = Number(request.headers.get('Content-Length'));
      if (!length || length > 100000) return json({}, 413, cors);
      const body = await request.json().catch(() => null);
      if (!uuid.test(body?.key) || typeof body?.ticket !== 'string' || !body.ticket.trim() || body.ticket.length > 16000) return json({}, 400, cors);
      const existing = () => env.DB.prepare('SELECT id,ticket FROM orders WHERE request_id=?').bind(body.key).first();
      const now = Number(hour.format(new Date()));
      if (now >= 4 && now < 11 && !(await existing())) return json({}, 423, cors);
      await env.DB.prepare('INSERT INTO orders(request_id,ticket) VALUES(?,?) ON CONFLICT(request_id) DO NOTHING').bind(body.key, body.ticket).run();
      const order = await existing();
      if (order.ticket !== body.ticket) return json({}, 409, cors);
      return json({id:order.id}, 200, cors);
    }
    if (!pathname.startsWith('/staff/')) return json({}, 404);
    if (!env.CASHIER_KEY || request.headers.get('Authorization') !== 'Bearer ' + env.CASHIER_KEY) return json({}, 401);
    if (pathname === '/staff/orders' && request.method === 'GET') {
      const {results} = await env.DB.prepare('SELECT id,ticket,status,created_at FROM orders WHERE status < 3 ORDER BY id').all();
      return json(results, 200);
    }
    const match = pathname.match(/^\/staff\/orders\/(\d+)$/);
    if (match && request.method === 'PATCH') {
      const body = await request.json().catch(() => null);
      if (![0,1,2].includes(body?.from)) return json({}, 400);
      const result = await env.DB.prepare('UPDATE orders SET status=status+1 WHERE id=? AND status=?').bind(match[1], body.from).run();
      return json({}, result.meta.changes ? 200 : 409);
    }
    return json({}, 404);
  }
};
