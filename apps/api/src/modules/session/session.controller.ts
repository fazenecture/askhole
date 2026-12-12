import type { Request, Response } from 'express';
import { z } from 'zod';
import { LlmUnavailableError } from '../../lib/llm/llm.types.js';
import { CaseNotFoundError } from '../case/case.service.js';
import { SessionConflictError, SessionInputError, SessionNotFoundError, SessionService } from './session.service.js';

interface ISendErrorReqObj {
  res: Response;
  err: unknown;
  name: string;
}

const sessionSchema = z.object({ sessionId: z.guid() });
const startSchema = z.object({
  caseId: z.string().regex(/^[a-z0-9]+$/),
  userId: z.guid().optional(),
  coachingOn: z.boolean().default(false),
});
const askSchema = sessionSchema.extend({
  question: z.string().trim().min(1).max(300),
  parentNo: z.number().int().positive().max(10_000).nullable().default(null),
});
const flagSchema = sessionSchema.extend({ seq: z.coerce.number().int().positive().max(10_000) });
const concludeSchema = sessionSchema.extend({ conclusion: z.string().trim().min(1).max(600) });

export class SessionController extends SessionService {
  startSessionController = async (req: Request, res: Response): Promise<void> => {
    const parsed = startSchema.safeParse({ ...req.body, caseId: req.params.caseId });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session request' });
      return;
    }
    try {
      res.status(201).json({ session: await this.startSessionService(parsed.data) });
    } catch (err) {
      this.sendError({ res, err, name: 'startSessionController' });
    }
  };

  askQuestionController = async (req: Request, res: Response): Promise<void> => {
    const parsed = askSchema.safeParse({ ...req.body, sessionId: req.params.sessionId });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question' });
      return;
    }
    try {
      res.json({ answer: await this.askQuestionService(parsed.data) });
    } catch (err) {
      this.sendError({ res, err, name: 'askQuestionController' });
    }
  };

  flagAnswerController = async (req: Request, res: Response): Promise<void> => {
    const parsed = flagSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question number' });
      return;
    }
    try {
      await this.flagAnswerService(parsed.data);
      res.json({ flagged: true, message: "Thanks. We'll review this answer." });
    } catch (err) {
      this.sendError({ res, err, name: 'flagAnswerController' });
    }
  };

  takeHintController = async (req: Request, res: Response): Promise<void> => {
    const parsed = sessionSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session id' });
      return;
    }
    try {
      res.json({ hint: await this.takeHintService(parsed.data) });
    } catch (err) {
      this.sendError({ res, err, name: 'takeHintController' });
    }
  };

  concludeController = async (req: Request, res: Response): Promise<void> => {
    const parsed = concludeSchema.safeParse({ ...req.body, sessionId: req.params.sessionId });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid conclusion' });
      return;
    }
    try {
      res.json({ conclusion: await this.concludeService(parsed.data) });
    } catch (err) {
      this.sendError({ res, err, name: 'concludeController' });
    }
  };

  giveUpController = async (req: Request, res: Response): Promise<void> => {
    const parsed = sessionSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session id' });
      return;
    }
    try {
      res.json({ session: await this.giveUpService(parsed.data) });
    } catch (err) {
      this.sendError({ res, err, name: 'giveUpController' });
    }
  };

  fetchDebriefController = async (req: Request, res: Response): Promise<void> => {
    const parsed = sessionSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session id' });
      return;
    }
    try {
      res.json({ debrief: await this.fetchDebriefService(parsed.data) });
    } catch (err) {
      this.sendError({ res, err, name: 'fetchDebriefController' });
    }
  };

  private sendError({ res, err, name }: ISendErrorReqObj): void {
    if (err instanceof CaseNotFoundError) {
      res.status(404).json({ error: 'Case not found' });
    } else if (err instanceof SessionNotFoundError) {
      res.status(404).json({ error: err.message, code: err.code });
    } else if (err instanceof SessionConflictError) {
      res.status(409).json({ error: err.message, code: err.code });
    } else if (err instanceof SessionInputError) {
      res.status(400).json({ error: err.message, code: err.code });
    } else {
      console.error(name, err);
      if (err instanceof LlmUnavailableError) {
        res.status(503).json({ error: 'Could not check that right now. It was not counted. Please try again.' });
      } else {
        res.status(500).json({ error: 'Something went wrong. Please try again.' });
      }
    }
  }
}
