import { z } from 'zod';
import { CaseDb } from './case.db.js';
import {
  AnswerStateTypes,
  CaseCategoryTypes,
  CaseKindTypes,
  DifficultyTypes,
  type ICaseFile,
  type IParseCaseFileReqObj,
  type IPublicCase,
  type IToPublicCaseReqObj,
} from '../../types/case.types.js';

const keywordGroups = z.array(z.array(z.string().min(1)).min(1)).min(1);

const factSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9]+$/),
  description: z.string().min(5),
  answer: z.string().min(5),
  shortFact: z.string().min(3).max(60),
  isLead: z.boolean(),
  isKey: z.boolean(),
  goodQuestion: z.string().min(8).optional(),
  why: z.string().min(10).optional(),
  tests: z.array(z.string()),
  phrasings: z.array(z.string().min(5)).min(3),
});

const caseSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+$/),
    title: z.string().min(3),
    kind: z.nativeEnum(CaseKindTypes),
    category: z.nativeEnum(CaseCategoryTypes),
    difficulty: z.nativeEnum(DifficultyTypes),
    par: z.number().int().min(2).max(12),
    observation: z.string().min(20),
    roleLine: z.string().min(10),
    shortLabel: z.string().min(3).max(30),
    hiddenCause: z.string().min(20),
    trap: z.string().min(10).optional(),
    rule: z.string().min(10).optional(),
    rubric: z.object({ solve: keywordGroups, partial: keywordGroups, partialMessage: z.string().min(5) }),
    hints: z.array(z.object({ text: z.string().min(10), factId: z.string() })).length(3),
    idealPath: z.array(z.string().min(5)).min(2),
    published: z.boolean(),
    facts: z.array(factSchema).min(4),
  })
  .superRefine((c, ctx) => {
    const ids = c.facts.map((f) => f.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'Duplicate fact ids' });
    // The classifier picks from fact ids and states in one list, so they must not collide.
    if (ids.some((id) => (Object.values(AnswerStateTypes) as string[]).includes(id))) {
      ctx.addIssue({ code: 'custom', message: 'A fact id cannot be an answer state name' });
    }
    if (c.hints.some((h) => !ids.includes(h.factId))) {
      ctx.addIssue({ code: 'custom', message: 'Every hint must point at a fact id in this case' });
    }
    if (c.kind === CaseKindTypes.Statement && (!c.trap || !c.rule)) {
      ctx.addIssue({ code: 'custom', message: 'A statement case needs a trap and a rule' });
    }
    if (c.kind === CaseKindTypes.Statement && c.facts.some((f) => f.isLead && (!f.goodQuestion || !f.why))) {
      ctx.addIssue({ code: 'custom', message: 'Every lead fact in a statement case needs goodQuestion and why' });
    }
    if (!c.facts.some((f) => f.isKey)) ctx.addIssue({ code: 'custom', message: 'A case needs at least one key fact' });
    if (c.facts.some((f) => f.isKey && !f.isLead)) {
      ctx.addIssue({ code: 'custom', message: 'Key facts must also be leads' });
    }
  });

export class CaseHelper extends CaseDb {
  protected parseCaseFile({ raw }: IParseCaseFileReqObj): ICaseFile {
    return caseSchema.parse(raw) as ICaseFile;
  }

  /** Strips everything a player must not see: cause, rubric, hints text, ideal path, facts. */
  protected toPublicCase({ row }: IToPublicCaseReqObj): IPublicCase {
    return {
      id: row.id,
      title: row.title,
      kind: row.kind,
      category: row.category,
      difficulty: row.difficulty,
      par: row.par,
      observation: row.observation,
      roleLine: row.role_line,
      shortLabel: row.short_label,
      hintCount: row.hints.length,
      goodTotal: row.good_total ?? 0,
    };
  }
}
