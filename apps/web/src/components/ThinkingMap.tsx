import type { IPathStep } from '../lib/api.types';
import { layoutMap, NODE_HEIGHT, NODE_WIDTH } from '../lib/map';

const MARK_LABELS = { key: ' · cracked it', lead: ' · lead', noLead: ' · no lead' };

export const ThinkingMap = ({ path, rootLabel }: { path: IPathStep[]; rootLabel: string }) => {
  const { width, height, nodes, edges } = layoutMap({ path });
  return (
    <div className="map" tabIndex={0} role="group" aria-label="Map of your questions">
      <div style={{ width, height }}>
        <svg width={width} height={height} aria-hidden="true">
          {edges.map((edge) => (
            <path key={edge.no} d={edge.d} fill="none" stroke={edge.isLead ? 'var(--blue)' : 'var(--line)'} strokeWidth="2" />
          ))}
        </svg>
        {nodes.map((node) => (
          <div
            key={node.no}
            className={`mn ${node.mark ?? 'root'}`}
            style={{ left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT }}
            title={node.no ? node.question : undefined}
          >
            <small>{node.no ? `Q${node.no}${node.mark ? MARK_LABELS[node.mark] : ''}` : 'START'}</small>
            <b>{node.no ? node.question : rootLabel}</b>
          </div>
        ))}
      </div>
    </div>
  );
};
