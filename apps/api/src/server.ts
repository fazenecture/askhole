import cors from 'cors';
import express from 'express';
import { CaseController } from './modules/case/case.controller.js';
import { ClassifierController } from './modules/classifier/classifier.controller.js';
import { askLimit, sessionActionLimit, startSessionLimit } from './lib/rateLimit.js';
import { SessionController } from './modules/session/session.controller.js';

export const createApp = (): express.Express => {
  const app = express();
  // Vercel sits in front of us, so the client IP comes from X-Forwarded-For.
  app.set('trust proxy', 1);
  // First, so that errors and rate limits reach the browser too. Several origins can be listed with commas.
  app.use(cors({ origin: (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((o) => o.trim()) }));
  app.use(express.json({ limit: '20kb' }));

  const caseController = new CaseController();
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/cases', caseController.fetchCasesController);
  app.get('/cases/:caseId', caseController.fetchCaseController);

  const sessionController = new SessionController();
  const actionLimit = sessionActionLimit();
  app.post('/cases/:caseId/sessions', startSessionLimit(), sessionController.startSessionController);
  app.post('/sessions/:sessionId/questions', askLimit(), sessionController.askQuestionController);
  app.post('/sessions/:sessionId/questions/:seq/flag', actionLimit, sessionController.flagAnswerController);
  app.post('/sessions/:sessionId/hints', actionLimit, sessionController.takeHintController);
  app.post('/sessions/:sessionId/conclusions', actionLimit, sessionController.concludeController);
  app.post('/sessions/:sessionId/give-up', sessionController.giveUpController);
  app.get('/sessions/:sessionId/debrief', sessionController.fetchDebriefController);

  // For trying single questions while writing cases. Players go through a session, so this stays local.
  if (process.env.NODE_ENV !== 'production') {
    const classifierController = new ClassifierController();
    app.post('/cases/:caseId/classify', classifierController.classifyQuestionController);
  }

  return app;
};

// Vercel runs the exported app as a function; everywhere else we listen ourselves.
const app = createApp();
export default app;

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, () => console.log(`Askhole API on :${port}`));
}
