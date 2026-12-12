import express from 'express';
import { CaseController } from './modules/case/case.controller.js';
import { ClassifierController } from './modules/classifier/classifier.controller.js';

export const createApp = (): express.Express => {
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  const caseController = new CaseController();
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/cases', caseController.fetchCasesController);
  app.get('/cases/:caseId', caseController.fetchCaseController);

  // Spends money per call and has no session or rate limit yet, so it stays local.
  // The Phase 3 ask endpoint is what players will use.
  if (process.env.NODE_ENV !== 'production') {
    const classifierController = new ClassifierController();
    app.post('/cases/:caseId/classify', classifierController.classifyQuestionController);
  }

  return app;
};

if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 4000);
  createApp().listen(port, () => console.log(`Askhole API on :${port}`));
}
