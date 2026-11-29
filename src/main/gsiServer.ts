import http from 'node:http';
import { EventEmitter } from 'node:events';
import type { GsiPayload } from '../shared/gsi';

const MAX_BODY_BYTES = 1024 * 1024;

export interface GsiServerOptions {
  port: number;
  /** Must match the token in the cfg. Payloads with a different token are rejected. */
  token: string;
  host?: string;
}

interface GsiServerEvents {
  payload: [GsiPayload];
  listening: [];
  error: [Error];
  rejected: [reason: string];
}

/**
 * The HTTP endpoint Dota 2 posts game state to. It only listens on loopback.
 */
export class GsiServer extends EventEmitter<GsiServerEvents> {
  private server: http.Server | null = null;

  constructor(private readonly options: GsiServerOptions) {
    super();
  }

  get port(): number {
    const address = this.server?.address();
    return typeof address === 'object' && address
      ? address.port
      : this.options.port;
  }

  start(): void {
    if (this.server) return;
    const server = http.createServer((req, res) => this.handle(req, res));
    server.on('listening', () => this.emit('listening'));
    server.on('error', (err: NodeJS.ErrnoException) => {
      this.server = null;
      const message =
        err.code === 'EADDRINUSE'
          ? `Port ${this.options.port} is already in use. Is another copy of the app running?`
          : err.message;
      this.emit('error', new Error(message));
    });
    server.listen(this.options.port, this.options.host ?? '127.0.0.1');
    this.server = server;
  }

  stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (!server) return Promise.resolve();
    return new Promise((resolve) => server.close(() => resolve()));
  }

  private handle(req: http.IncomingMessage, res: http.ServerResponse): void {
    if (req.method !== 'POST') {
      res.writeHead(405).end();
      return;
    }

    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        this.emit('rejected', 'payload too large');
        res.writeHead(413).end();
        return;
      }
      let payload: GsiPayload;
      try {
        payload = JSON.parse(
          Buffer.concat(chunks).toString('utf8'),
        ) as GsiPayload;
      } catch {
        this.emit('rejected', 'invalid JSON');
        res.writeHead(400).end();
        return;
      }
      if (payload?.auth?.token !== this.options.token) {
        this.emit('rejected', 'bad token');
        res.writeHead(401).end();
        return;
      }
      res.writeHead(200).end();
      this.emit('payload', payload);
    });
  }
}
