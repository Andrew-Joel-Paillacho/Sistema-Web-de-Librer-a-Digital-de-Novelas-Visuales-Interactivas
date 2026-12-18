import { useMemo } from 'react';
import { getNormalClovers, getChoiceClover } from '../../utils/storyHelpers';

const BoltIcon = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

const RamilleteMap = ({ ramilletes, onEnterRamillete, onAddLinearRamillete }) => {
  const tree = useMemo(() => {
    const byId = new Map(ramilletes.map((r) => [r.id, r]));
    const childrenOf = new Map();
    const main = ramilletes.find((r) => r.isMain) || ramilletes[0];

    for (const ram of ramilletes) {
      if (ram.nextRamillete) {
        if (!childrenOf.has(ram.id)) childrenOf.set(ram.id, []);
        childrenOf.get(ram.id).push({
          kind: 'linear',
          label: 'continuación',
          targetId: ram.nextRamillete,
        });
      }
      const choice = getChoiceClover(ram);
      if (choice) {
        for (const pt of choice.petals) {
          if (!pt.target) continue;
          if (!childrenOf.has(ram.id)) childrenOf.set(ram.id, []);
          childrenOf.get(ram.id).push({
            kind: 'choice',
            label: pt.title || 'opción',
            targetId: pt.target,
          });
        }
      }
    }
    return { byId, childrenOf, main };
  }, [ramilletes]);

  if (!tree.main) {
    return (
      <div className="ram-map-empty">
        <p>Aún no hay ramilletes.</p>
      </div>
    );
  }

  const renderNode = (ram, path = new Set()) => {
    if (path.has(ram.id)) {
      return (
        <div key={ram.id} className="ram-map-node ram-map-node--cycle">
          ↻ {ram.title}
        </div>
      );
    }
    const nextPath = new Set(path);
    nextPath.add(ram.id);

    const children = tree.childrenOf.get(ram.id) || [];
    const normals = getNormalClovers(ram);
    const choice = getChoiceClover(ram);
    const canAddLinear = !choice && !ram.nextRamillete;

    return (
      <div key={ram.id} className="ram-map-branch">
        <div
          className={`ram-map-node ${ram.isMain ? 'is-main' : ''} ${
            ram.isEnd ? 'is-end' : ''
          } ram-map-node--clickable`}
          onClick={() => onEnterRamillete(ram.id)}
        >
          <div className="ram-map-node-head">
            {ram.isMain && <span className="ram-map-badge main">Principal</span>}
            {ram.isEnd && <span className="ram-map-badge end">Final</span>}
            <span className="ram-map-open">{ram.title}</span>
          </div>
          <div className="ram-map-meta">
            {normals.length > 0 && (
              <span>
                {normals.length} trébol{normals.length === 1 ? '' : 'es'}
              </span>
            )}
            {choice && (
              <span className="ram-map-choice-meta">
                <BoltIcon size={10} /> {choice.petals.length} opc
              </span>
            )}
            {ram.nextRamillete && (
              <span className="ram-map-linear-meta">→ lineal</span>
            )}
            {!choice && normals.length === 0 && !ram.nextRamillete && (
              <span className="ram-map-empty-meta">vacío</span>
            )}
          </div>

          {canAddLinear && onAddLinearRamillete && (
            <button
              className="ram-map-add-ramillete"
              onClick={(e) => {
                e.stopPropagation();
                onAddLinearRamillete(ram.id);
              }}
            >
              + Agregar ramillete
            </button>
          )}
        </div>

        {children.length > 0 && (
          <div className="ram-map-children">
            {children.map((edge) => {
              const child = tree.byId.get(edge.targetId);
              if (!child) return null;
              return (
                <div
                  key={`${ram.id}-${edge.kind}-${edge.targetId}`}
                  className={`ram-map-edge ram-map-edge--${edge.kind}`}
                >
                  <div className="ram-map-edge-label">
                    {edge.kind === 'choice' && <BoltIcon size={10} />}
                    <span className="ram-map-edge-petal">{edge.label}</span>
                    <span className="ram-map-edge-arrow">▶</span>
                  </div>
                  {renderNode(child, nextPath)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="ram-map">
      <div className="ram-map-inner">{renderNode(tree.main)}</div>
    </div>
  );
};

export default RamilleteMap;