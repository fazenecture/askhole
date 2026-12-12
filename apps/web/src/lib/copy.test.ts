import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
  (file) => /\.tsx?$/.test(file) && !file.endsWith('.test.ts'),
);

it('has no dashes as punctuation anywhere a player could read them', () => {
  expect(files.length).toBeGreaterThan(10);
  for (const file of files) {
    const text = readFileSync(path.join(root, file), 'utf8');
    expect(text, file).not.toMatch(/[–—−]/);
    // A spaced hyphen between words, as in "wait - what".
    expect(text, file).not.toMatch(/['"`>][^'"`<>{}\n]*[a-z] - [a-z][^'"`<>{}\n]*['"`<]/i);
  }
});
