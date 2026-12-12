import type { IPathStep, QuestionMark } from './api.types';

export const NODE_WIDTH = 176;
export const NODE_HEIGHT = 68;
const GAP_X = 30;
const GAP_Y = 12;
const PADDING = 8;

export interface IMapNode {
  /** 0 is the observation itself. */
  no: number;
  x: number;
  y: number;
  question: string;
  mark: QuestionMark | null;
}

export interface IMapEdge {
  no: number;
  d: string;
  isLead: boolean;
}

export interface IMapLayout {
  width: number;
  height: number;
  nodes: IMapNode[];
  edges: IMapEdge[];
}

/** Lays counted questions out as a tree growing right: one row per branch tip, parents centred on their children. */
export const layoutMap = ({ path }: { path: IPathStep[] }): IMapLayout => {
  const steps = path.filter((step) => step.questionNo !== null);
  const numbers = new Set(steps.map((step) => step.questionNo));
  const parentOf = ({ step }: { step: IPathStep }): number =>
    step.parentNo !== null && numbers.has(step.parentNo) ? step.parentNo : 0;

  const spots = new Map<number, { depth: number; row: number }>();
  let rows = 0;
  const place = ({ no, depth }: { no: number; depth: number }): number => {
    const children = steps.filter((step) => parentOf({ step }) === no).map((step) => place({ no: step.questionNo!, depth: depth + 1 }));
    const row = children.length ? (Math.min(...children) + Math.max(...children)) / 2 : rows++;
    spots.set(no, { depth, row });
    return row;
  };
  place({ no: 0, depth: 0 });

  const xOf = ({ no }: { no: number }): number => PADDING + spots.get(no)!.depth * (NODE_WIDTH + GAP_X);
  const yOf = ({ no }: { no: number }): number => PADDING + spots.get(no)!.row * (NODE_HEIGHT + GAP_Y);
  const maxDepth = Math.max(...[...spots.values()].map((spot) => spot.depth));

  return {
    width: 2 * PADDING + (maxDepth + 1) * NODE_WIDTH + maxDepth * GAP_X,
    height: 2 * PADDING + rows * NODE_HEIGHT + (rows - 1) * GAP_Y,
    nodes: [
      { no: 0, x: xOf({ no: 0 }), y: yOf({ no: 0 }), question: '', mark: null },
      ...steps.map((step) => ({
        no: step.questionNo!,
        x: xOf({ no: step.questionNo! }),
        y: yOf({ no: step.questionNo! }),
        question: step.question,
        mark: step.mark,
      })),
    ],
    edges: steps.map((step) => {
      const from = { no: parentOf({ step }) };
      const to = { no: step.questionNo! };
      const startX = xOf(from) + NODE_WIDTH;
      const startY = yOf(from) + NODE_HEIGHT / 2;
      return {
        no: to.no,
        d: `M${startX} ${startY}H${startX + GAP_X / 2}V${yOf(to) + NODE_HEIGHT / 2}H${xOf(to)}`,
        isLead: step.mark !== 'noLead',
      };
    }),
  };
};
