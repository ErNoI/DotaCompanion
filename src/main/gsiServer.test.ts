import { afterEach, describe, expect, it } from 'vitest';
import { once } from 'node:events';
import { GsiServer } from './gsiServer';

const servers: GsiServer[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => s.stop()));
});

async function startServer(port = 0) {
  const server = new GsiServer({ port, token: 'secret' });
  servers.push(server);
  server.start();
  await once(server, 'listening');
  return server;
}

const post = (port: number, body: string) =>
  fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body });

describe('GsiServer', () => {
  it('emits payloads that carry the right token', async () => {
    const s = await startServer();
    const received = once(s, 'payload');
    const res = await post(
      s.port,
      JSON.stringify({ auth: { token: 'secret' }, map: { clock_time: 5 } }),
    );
    expect(res.status).toBe(200);
    const [payload] = await received;
    expect(payload.map?.clock_time).toBe(5);
  });

  it('rejects a wrong token and invalid JSON', async () => {
    const s = await startServer();
    const reasons: string[] = [];
    s.on('rejected', (r) => reasons.push(r));
    expect(
      (await post(s.port, JSON.stringify({ auth: { token: 'nope' } }))).status,
    ).toBe(401);
    expect((await post(s.port, '{not json')).status).toBe(400);
    expect(reasons).toEqual(['bad token', 'invalid JSON']);
  });

  it('reports a clear error when the port is taken', async () => {
    const first = await startServer();
    const second = new GsiServer({ port: first.port, token: 'x' });
    second.start();
    const [err] = await once(second, 'error');
    expect(err.message).toContain('already in use');
  });
});
