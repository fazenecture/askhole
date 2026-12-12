import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Agent instructions live in the root CLAUDE.md, so Next should not write its own.
  agentRules: false,
  // The monorepo root: types are shared with apps/api and packages are hoisted there.
  turbopack: { root: path.resolve(import.meta.dirname, '../..') },
};

export default config;
