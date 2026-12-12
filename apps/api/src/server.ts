import express from 'express';
import { CaseController } from './modules/case/case.controller.js';
import { ClassifierController } from './modules/classifier/classifier.controller.js';
import { SessionController } from './modules/session/session.controller.js';

export const createApp = (): express.Express => {
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  const caseController = new CaseController();
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/cases', caseController.fetchCasesController);
  app.get('/cases/:caseId', caseController.fetchCaseController);

  const sessionController = new SessionController();
  app.post('/cases/:caseId/sessions', sessionController.startSessionController);
  app.post('/sessions/:sessionId/questions', sessionController.askQuestionController);
  app.post('/sessions/:sessionId/questions/:seq/flag', sessionController.flagAnswerController);
  app.post('/sessions/:sessionId/hints', sessionController.takeHintController);
  app.post('/sessions/:sessionId/conclusions', sessionController.concludeController);
  app.post('/sessions/:sessionId/give-up', sessionController.giveUpController);
  app.get('/sessions/:sessionId/debrief', sessionController.fetchDebriefController);

  // For trying single questions while writing cases. Players go through a session, so this stays local.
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
