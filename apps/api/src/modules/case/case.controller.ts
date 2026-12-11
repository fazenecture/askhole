import type { Request, Response } from 'express';
import { CaseNotFoundError, CaseService } from './case.service.js';

export class CaseController extends CaseService {
  fetchCasesController = async (_req: Request, res: Response): Promise<void> => {
    try {
      const cases = await this.fetchCasesService();
      res.json({ cases });
    } catch (err) {
      console.error('fetchCasesController', err);
      res.status(500).json({ error: 'Could not load cases' });
    }
  };

  fetchCaseController = async (req: Request, res: Response): Promise<void> => {
    const caseId = String(req.params.caseId ?? '');
    if (!/^[a-z0-9]+$/.test(caseId)) {
      res.status(400).json({ error: 'Invalid case id' });
      return;
    }
    try {
      const found = await this.fetchCaseService({ caseId });
      res.json({ case: found });
    } catch (err) {
      if (err instanceof CaseNotFoundError) {
        res.status(404).json({ error: 'Case not found' });
        return;
      }
      console.error('fetchCaseController', err);
      res.status(500).json({ error: 'Could not load case' });
    }
  };
}
