import { useState } from 'react';
import { getNormalClovers, getChoiceClover } from '../../utils/storyHelpers';

const BoltIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

const PlusIcon = ({ size = 12 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const RamilleteSidebar = ({
  ram,
  activeRef,
  onSelectPetal,
  onSelectChoice,
  onToggleClover,
  onAddPetal,
  onAddChoice,
  onDeleteClover,
  onDeletePetal,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(null);

  if (!ram) return null;

  const normals = getNormalClovers(ram);
  const choice = getChoiceClover(ram);

  return (
    <div className="cs-petal-list ram-tree">
      {normals.map((cl) => {
        const isOpen = cl.expanded !== false;
        return (
          <div key={cl.id} className="ram-clover-block">
            {/* × en la esquina superior derecha del cuadro del trébol */}
            <button
              type="button"
              className="ram-corner-del"
              title="Eliminar trébol"
              onClick={() => setConfirmDelete({ type: 'clover', id: cl.id })}
            >
              ×
            </button>

            <div className="ram-clover-head">
              <button
                type="button"
                className="ram-clover-toggle"
                onClick={() => onToggleClover(ram.id, cl.id)}
                aria-label="Expandir trébol"
              >
                {isOpen ? '▾' : '▸'}
              </button>
              <span className="ram-clover-title">{cl.title}</span>
            </div>

            {isOpen && (
              <div className="ram-clover-petals">
                {cl.petals.map((pt) => (
                  <div key={pt.id} className="ram-petal-card">
                    {/* × en la esquina superior derecha del cuadro del pétalo */}
                    <button
                      type="button"
                      className="ram-corner-del"
                      title="Eliminar pétalo"
                      onClick={() =>
                        setConfirmDelete({
                          type: 'petal',
                          cloverId: cl.id,
                          petalId: pt.id,
                        })
                      }
                    >
                      ×
                    </button>

                    <button
                      type="button"
                      className={`cs-petal-row ${
                        activeRef?.petalId === pt.id ? 'active' : ''
                      }`}
                      onClick={() => onSelectPetal(ram.id, cl.id, pt.id)}
                    >
                      <div
                        className="cs-petal-thumb"
                        style={{
                          backgroundImage: pt.image?.url
                            ? `url(${pt.image.url})`
                            : 'none',
                        }}
                      >
                        {!pt.image?.url && (
                          <svg
                            className="cs-petal-icon"
                            viewBox="0 0 24 24"
                            width="40"
                            height="40"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          >
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                          </svg>
                        )}
                      </div>
                      <span className="cs-petal-label">{pt.title}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        className="ram-add-petal-btn"
        onClick={() => onAddPetal(ram.id)}
      >
        <PlusIcon size={12} /> Pétalo
      </button>

      {choice && (
        <div className="ram-choice-block">
          <button
            type="button"
            className={`ram-choice-btn ${
              activeRef?.cloverId === choice.id ? 'active' : ''
            }`}
            onClick={() => onSelectChoice(ram.id, choice.id)}
          >
            <span className="ram-choice-icon">
              <BoltIcon size={14} />
            </span>
            <span className="ram-choice-title">{choice.title}</span>
            <span className="ram-choice-count">
              {choice.petals.length} opc
            </span>
          </button>
          {choice.petals.length > 0 && (
            <div className="ram-choice-targets">
              {choice.petals.map((pt) => (
                <div key={pt.id} className="ram-choice-target">
                  <span className="ram-target-label">{pt.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!choice && (
        <button
          type="button"
          className="ram-add-choice-btn"
          onClick={() => onAddChoice(ram.id)}
        >
          <BoltIcon size={12} /> Decisión
        </button>
      )}

      {confirmDelete && (
        <div className="cp-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="cp-modal small" onClick={(e) => e.stopPropagation()}>
            <div className="cp-head">
              <h4>
                {confirmDelete.type === 'clover'
                  ? '¿Eliminar trébol?'
                  : '¿Eliminar pétalo?'}
              </h4>
              <button
                className="cp-close"
                onClick={() => setConfirmDelete(null)}
              >
                ×
              </button>
            </div>
            <div style={{ padding: 16 }}>
              <p style={{ fontSize: 13, color: '#9aa3af' }}>
                {confirmDelete.type === 'clover'
                  ? 'Se eliminará el trébol y todos sus pétalos.'
                  : 'Se eliminará el pétalo y sus textos.'}
              </p>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 12,
                  justifyContent: 'flex-end',
                }}
              >
                <button
                  className="cs-btn-outline"
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancelar
                </button>
                <button
                  className="cs-btn-ghost danger"
                  onClick={() => {
                    if (confirmDelete.type === 'clover') {
                      onDeleteClover(ram.id, confirmDelete.id);
                    } else {
                      onDeletePetal(
                        ram.id,
                        confirmDelete.cloverId,
                        confirmDelete.petalId
                      );
                    }
                    setConfirmDelete(null);
                  }}
                >
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RamilleteSidebar;