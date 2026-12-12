import type { Request, Response } from 'express';
import { z } from 'zod';
import { LlmUnavailableError } from '../../lib/llm/llm.types.js';
import { CaseNotFoundError } from '../case/case.service.js';
import { ClassifierService } from './classifier.service.js';

const classifySchema = z.object({
  caseId: z.string().regex(/^[a-z0-9]+$/),
  question: z.string().trim().min(1).max(300),
  revealedFactIds: z.array(z.string().regex(/^[a-zA-Z0-9]+$/)).max(50).default([]),
});

export class ClassifierController extends ClassifierService {
  classifyQuestionController = async (req: Request, res: Response): Promise<void> => {
    const parsed = classifySchema.safeParse({ ...req.body, caseId: req.params.caseId });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question' });
      return;
    }
    try {
      res.json({ result: await this.classifyQuestionService(parsed.data) });
    } catch (err) {
      if (err instanceof CaseNotFoundError) {
        res.status(404).json({ error: 'Case not found' });
        return;
      }
      console.error('classifyQuestionController', err);
      if (err instanceof LlmUnavailableError) {
        res.status(503).json({ error: 'Could not check that question. Please try again.' });
        return;
      }
      res.status(500).json({ error: 'Could not check that question' });
    }
  };
}
