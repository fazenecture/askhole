import { describe, expect, it } from 'vitest';
import { stepOf } from './fixtures';
import { layoutMap, NODE_HEIGHT, NODE_WIDTH } from './map';

describe('thinking map', () => {
  it('is just the start when nothing counted', () => {
    const { nodes, edges } = layoutMap({ path: [stepOf({ questionNo: null, state: 'guess', mark: null })] });
    expect(nodes).toHaveLength(1);
    expect(edges).toHaveLength(0);
  });

  it('grows right with depth, centres parents and never overlaps', () => {
    const path = [
      stepOf({ questionNo: 1 }), stepOf({ questionNo: 2, parentNo: 1 }), stepOf({ questionNo: 3, parentNo: 1 }),
      stepOf({ questionNo: 4, mark: 'noLead' }),
    ];
    const { nodes, edges, width, height } = layoutMap({ path });
    const at = (no: number) => nodes.find((node) => node.no === no)!;
    expect(at(0).x).toBeLessThan(at(1).x);
    expect(at(1).x).toBeLessThan(at(2).x);
    expect(at(1).y).toBe((at(2).y + at(3).y) / 2);
    expect(edges.map((edge) => edge.isLead)).toEqual([true, true, true, false]);
    for (const a of nodes) {
      expect(a.x + NODE_WIDTH).toBeLessThanOrEqual(width);
      expect(a.y + NODE_HEIGHT).toBeLessThanOrEqual(height);
      for (const b of nodes) {
        if (a !== b && a.x === b.x) expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(NODE_HEIGHT);
      }
    }
  });

  it('puts a question with an unknown parent at the start', () => {
    expect(layoutMap({ path: [stepOf({ questionNo: 1, parentNo: 9 })] }).nodes).toHaveLength(2);
  });
});
