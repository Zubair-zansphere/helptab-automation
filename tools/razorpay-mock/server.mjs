/**
 * Local Razorpay REST API stub — MOCKED integration, test environments only.
 *
 * The HelpTab backend calls https://api.razorpay.com/v1 with `fetch`. When the
 * backend is started with `--import tools/razorpay-mock/preload.mjs`, those calls
 * are redirected here. No real money moves and no Razorpay account is touched.
 *
 * Test-control endpoints (not part of Razorpay's API):
 *   POST /__simulate/pay   { orderId, status?: 'captured'|'authorized'|'failed', method?: 'upi'|'card' }
 *                          → { paymentId }
 *   POST /__reset          → clears state
 *   GET  /__state          → dumps orders/payments (debugging)
 */
import http from 'node:http';
import { randomBytes } from 'node:crypto';

const PORT = Number(process.env.RAZORPAY_MOCK_PORT ?? 4010);
const orders = new Map();
const payments = new Map();

const id = (prefix) => `${prefix}_mock${randomBytes(7).toString('hex')}`;

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const path = url.pathname.replace(/^\/v1/, '');
  const body = req.method === 'POST' ? await readBody(req) : {};
  let m;

  if (req.method === 'POST' && path === '/__reset') {
    orders.clear();
    payments.clear();
    return send(res, 200, { ok: true });
  }
  if (req.method === 'GET' && path === '/__state') {
    return send(res, 200, { orders: [...orders.values()], payments: [...payments.values()] });
  }
  if (req.method === 'POST' && path === '/__simulate/pay') {
    const order = orders.get(body.orderId);
    if (!order) return send(res, 404, { error: { code: 'BAD_REQUEST_ERROR', description: 'order not found' } });
    const status = body.status ?? 'captured';
    const payment = {
      id: id('pay'),
      entity: 'payment',
      amount: body.amount ?? order.amount,
      currency: order.currency,
      status,
      order_id: order.id,
      method: body.method ?? 'upi',
      captured: status === 'captured',
      error_code: status === 'failed' ? 'BAD_REQUEST_ERROR' : null,
      error_description: status === 'failed' ? 'Payment declined (mock)' : null,
      created_at: Math.floor(Date.now() / 1000),
    };
    payments.set(payment.id, payment);
    order.status = status === 'failed' ? 'attempted' : 'paid';
    order.attempts += 1;
    return send(res, 200, { paymentId: payment.id, payment });
  }

  if (req.method === 'POST' && path === '/orders') {
    const order = {
      id: id('order'),
      entity: 'order',
      amount: body.amount,
      amount_paid: 0,
      amount_due: body.amount,
      currency: body.currency ?? 'INR',
      receipt: body.receipt,
      status: 'created',
      attempts: 0,
      notes: body.notes ?? {},
      created_at: Math.floor(Date.now() / 1000),
    };
    orders.set(order.id, order);
    return send(res, 200, order);
  }
  if (req.method === 'GET' && (m = path.match(/^\/orders\/([^/]+)\/payments$/))) {
    const items = [...payments.values()].filter((p) => p.order_id === m[1]);
    return send(res, 200, { entity: 'collection', count: items.length, items });
  }
  if (req.method === 'GET' && (m = path.match(/^\/orders\/([^/]+)$/))) {
    const order = orders.get(m[1]);
    return order ? send(res, 200, order) : send(res, 404, { error: { description: 'order not found' } });
  }
  if (req.method === 'POST' && (m = path.match(/^\/payments\/([^/]+)\/capture$/))) {
    const p = payments.get(m[1]);
    if (!p) return send(res, 404, { error: { description: 'payment not found' } });
    if (p.status === 'failed') return send(res, 400, { error: { description: 'payment failed' } });
    p.status = 'captured';
    p.captured = true;
    return send(res, 200, p);
  }
  if (req.method === 'POST' && (m = path.match(/^\/payments\/([^/]+)\/refund$/))) {
    const p = payments.get(m[1]);
    if (!p) return send(res, 404, { error: { description: 'payment not found' } });
    return send(res, 200, { id: id('rfnd'), entity: 'refund', amount: body.amount ?? p.amount, payment_id: p.id, status: 'processed' });
  }
  if (req.method === 'GET' && (m = path.match(/^\/payments\/([^/]+)$/))) {
    const p = payments.get(m[1]);
    return p ? send(res, 200, p) : send(res, 404, { error: { description: 'payment not found' } });
  }
  if (req.method === 'GET' && path === '/invoices') {
    return send(res, 200, { entity: 'collection', count: 0, items: [] });
  }
  return send(res, 404, { error: { code: 'NOT_FOUND', description: `mock: no route ${req.method} ${path}` } });
});

server.listen(PORT, () => console.log(`[razorpay-mock] listening on http://localhost:${PORT}`));
