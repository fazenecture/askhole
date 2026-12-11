import express from 'express';
import { CaseController } from './modules/case/case.controller.js';

export const createApp = (): express.Express => {
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  const caseController = new CaseController();
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/cases', caseController.fetchCasesController);
  app.get('/cases/:caseId', caseController.fetchCaseController);

  return app;
};

if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 4000);
  createApp().listen(port, () => console.log(`Askhole API on :${port}`));
}
