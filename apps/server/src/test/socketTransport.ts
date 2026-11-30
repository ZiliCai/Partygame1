import { Agent } from 'node:http';
import { duplexPair } from 'node:stream';
import type { FastifyInstance } from 'fastify';

export async function testSocketTransport(app: FastifyInstance): Promise<{ baseUrl: string; agent?: Agent }> {
  try {
    return { baseUrl: await app.listen({ port: 0, host: '127.0.0.1' }) };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EPERM') throw err;
    // Preserve the HTTP upgrade and WebSocket protocol on runners that cannot bind ports.
    const agent = new Agent();
    agent.createConnection = () => {
      const [client, server] = duplexPair();
      app.server.emit('connection', server);
      return client;
    };
    return { baseUrl: 'http://localhost', agent };
  }
}
