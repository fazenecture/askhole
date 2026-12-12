import type { AddressInfo } from 'node:net';
import express from 'express';
import { describe, expect, it } from 'vitest';
import { createRateLimit } from './rateLimit.js';

describe('rate limit', () => {
  it('answers 429 with a player facing message once the limit is used up', async () => {
    const app = express();
    app.post('/ask', createRateLimit({ windowMs: 60_000, limit: 3, message: 'Slow down please.' }), (_req, res) => {
      res.json({ ok: true });
    });
    const server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    try {
      const statuses: number[] = [];
      let lastBody: unknown = null;
      for (let i = 0; i < 4; i++) {
        const res = await fetch(`http://127.0.0.1:${port}/ask`, { method: 'POST' });
        statuses.push(res.status);
        lastBody = await res.json();
      }
      expect(statuses).toEqual([200, 200, 200, 429]);
      expect(lastBody).toEqual({ error: 'Slow down please.' });
    } finally {
      server.close();
    }
  });
});
