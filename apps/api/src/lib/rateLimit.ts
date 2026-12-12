import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';

export interface IRateLimitReqObj {
  windowMs: number;
  limit: number;
  message: string;
}

/**
 * Per IP limits for the routes that cost money or change a session.
 * The default store lives in memory, so each server instance counts on its own. That is enough to stop
 * a single runaway client; across many Vercel instances add a shared store or a Vercel Firewall rule.
 */
export const createRateLimit = ({ windowMs, limit, message }: IRateLimitReqObj): RateLimitRequestHandler =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
  });

const MINUTE = 60_000;

export const startSessionLimit = (): RateLimitRequestHandler =>
  createRateLimit({ windowMs: 10 * MINUTE, limit: 20, message: 'Too many new cases at once. Try again in a few minutes.' });

export const askLimit = (): RateLimitRequestHandler =>
  createRateLimit({ windowMs: MINUTE, limit: 20, message: 'You are asking very fast. Take a breath and try again in a minute.' });

export const sessionActionLimit = (): RateLimitRequestHandler =>
  createRateLimit({ windowMs: MINUTE, limit: 10, message: 'Too many tries in a row. Try again in a minute.' });
