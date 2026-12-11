import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CaseService } from '../apps/api/src/modules/case/case.service.js';
import { Db } from '../apps/api/src/lib/db.js';

const casesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../cases');

const run = async (): Promise<void> => {
  const service = new CaseService();
  const files = (await readdir(casesDir)).filter((f) => f.endsWith('.json')).sort();
  let failed = 0;
  for (const file of files) {
    try {
      const raw = JSON.parse(await readFile(path.join(casesDir, file), 'utf8'));
      const { caseId, facts } = await service.loadCaseFileService({ raw });
      console.log(`loaded ${caseId} (${facts} facts)`);
    } catch (err) {
      failed++;
      console.error(`FAILED ${file}:`, err instanceof Error ? err.message : err);
    }
  }
  await Db.closeDb();
  if (failed) process.exit(1);
};

run();
