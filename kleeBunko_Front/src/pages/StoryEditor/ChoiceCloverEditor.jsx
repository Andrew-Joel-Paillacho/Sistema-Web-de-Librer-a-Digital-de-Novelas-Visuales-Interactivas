import { useState } from 'react';
import { uid, MIN_CHOICES, MAX_CHOICES } from '../../utils/storyHelpers';

const ChoiceCloverEditor = ({
  clover,
  ramilleteId,
  ramilletes,
  decisionsPool,
  onChange,
  onCreateTargets,
  onDelete,
}) => {
  const [optionCount, setOptionCount] = useState(
    clover.petals.length >= MIN_CHOICES ? clover.petals.length : MIN_CHOICES
  );
  const [showReqFor, setShowReqFor] = useState(null);

  const isCreated = clover.petals.length > 0;

  const updatePetal = (petalId, patch) => {
    onChange({
      ...clover,
      petals: clover.petals.map((pt) =>
        pt.id === petalId ? { ...pt, ...patch } : pt
      ),
    });
  };

  const handleCreate = () => {
    // Crear pétalos iniciales
    const petals = Array.from({ length: optionCount }).map((_, i) => ({
      id: uid(),
      title: `Opción ${String.fromCharCode(65 + i)}`,
      text: '',
      target: null,
      requires: [],
    }));
    onChange({ ...clover, petals });
    // Pedir al padre que cree los ramilletes destino
    onCreateTargets(clover.id);
  };

  const addOption = () => {
    if (clover.petals.length >= MAX_CHOICES) return;
    const letter = String.fromCharCode(65 + clover.petals.length);
    const nextPetals = [
      ...clover.petals,
      {
        id: uid(),
        title: `Opción ${letter}`,
        text: '',
        target: null,
        requires: [],
      },
    ];
    onChange({ ...clover, petals: nextPetals });
    onCreateTargets(clover.id);
  };

  const removeOption = (petalId) => {
    if (clover.petals.length <= MIN_CHOICES) {
      alert(`Mínimo ${MIN_CHOICES} opciones.`);
      return;
    }
    onChange({
      ...clover,
      petals: clover.petals.filter((pt) => pt.id !== petalId),
    });
  };

  const targetOptions = ramilletes.filter((r) => r.id !== ramilleteId);

  return (
    <div className="cs-petal-editor choice-editor">
      <div className="cs-petal-editor-head">
        <input
          className="cs-input-title"
          value={clover.title}
          onChange={(e) =>
            onChange({ ...clover, title: e.target.value, autoTitle: false })
          }
        />
        <button
          className="cs-btn-ghost danger"
          onClick={() => onDelete(clover.id)}
        >
          Eliminar decisión
        </button>
      </div>

      {!isCreated && (
        <div className="choice-setup">
          <p className="choice-help">
            Elige cuántas opciones tendrá esta decisión. Al confirmar se
            crearán los ramilletes destino automáticamente.
          </p>
          <div className="choice-count-picker">
            {[2, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={`choice-count-btn ${
                  optionCount === n ? 'active' : ''
                }`}
                onClick={() => setOptionCount(n)}
              >
                <span className="choice-count-num">{n}</span>
                <span className="choice-count-label">
                  {n === 2 ? 'Dos caminos' : 'Tres caminos'}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="choice-confirm-btn"
            onClick={handleCreate}
          >
            Crear {optionCount} opciones
          </button>
        </div>
      )}

      {isCreated && (
        <>
          <p className="choice-help">
            Ajusta el texto y los requisitos de cada opción. Los ramilletes
            destino ya fueron creados en el mapa.
          </p>

          <div className="choice-options">
            {clover.petals.map((pt, idx) => {
              const target = ramilletes.find((r) => r.id === pt.target);
              const canDelete = clover.petals.length > MIN_CHOICES;

              return (
                <div key={pt.id} className="choice-option-card">
                  <div className="choice-option-head">
                    <span className="choice-option-badge">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <input
                      className="cs-input"
                      value={pt.title}
                      onChange={(e) =>
                        updatePetal(pt.id, { title: e.target.value })
                      }
                      placeholder="Texto del botón"
                    />
                    {canDelete && (
                      <button
                        className="choice-option-del"
                        onClick={() => removeOption(pt.id)}
                        title="Eliminar opción"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  <textarea
                    className="cs-text-area"
                    rows={2}
                    maxLength={200}
                    placeholder="Descripción de la decisión (opcional)"
                    value={pt.text}
                    onChange={(e) =>
                      updatePetal(pt.id, { text: e.target.value })
                    }
                  />

                  <div className="choice-option-target">
                    <label>Destino:</label>
                    <select
                      className="cs-input"
                      value={pt.target || ''}
                      onChange={(e) =>
                        updatePetal(pt.id, { target: e.target.value || null })
                      }
                    >
                      <option value="">— Sin destino (fin de ruta) —</option>
                      {targetOptions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                          {r.isMain ? ' (principal)' : ''}
                        </option>
                      ))}
                    </select>
                    {target && (
                      <span className="choice-target-hint">
                        → {target.title}
                      </span>
                    )}
                  </div>

                  <div className="choice-option-requires">
                    <button
                      type="button"
                      className="choice-req-toggle"
                      onClick={() =>
                        setShowReqFor(showReqFor === pt.id ? null : pt.id)
                      }
                    >
                      🔒 Requisitos ({pt.requires.length})
                    </button>
                    {showReqFor === pt.id && (
                      <div className="choice-req-panel">
                        {decisionsPool.length === 0 ? (
                          <p className="cp-empty">
                            Aún no hay decisiones previas para usar como
                            requisito.
                          </p>
                        ) : (
                          decisionsPool.map((req) => {
                            const active = pt.requires.some(
                              (r) =>
                                r.clover_id === req.clover_id &&
                                r.petal_id === req.petal_id
                            );
                            return (
                              <label
                                key={`${req.clover_id}-${req.petal_id}`}
                                className="choice-req-item"
                              >
                                <input
                                  type="checkbox"
                                  checked={active}
                                  onChange={() => {
                                    const next = active
                                      ? pt.requires.filter(
                                          (r) =>
                                            !(
                                              r.clover_id === req.clover_id &&
                                              r.petal_id === req.petal_id
                                            )
                                        )
                                      : [...pt.requires, req];
                                    updatePetal(pt.id, { requires: next });
                                  }}
                                />
                                <span>{req.label}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    )}
                    {pt.requires.length > 0 && (
                      <div className="choice-req-tags">
                        {pt.requires.map((r) => {
                          const label =
                            decisionsPool.find(
                              (d) =>
                                d.clover_id === r.clover_id &&
                                d.petal_id === r.petal_id
                            )?.label || '???';
                          return (
                            <span
                              key={`${r.clover_id}-${r.petal_id}`}
                              className="choice-req-tag"
                            >
                              {label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {clover.petals.length < MAX_CHOICES && (
              <button
                className="cs-btn-outline choice-add-btn"
                onClick={addOption}
              >
                + Añadir opción ({clover.petals.length}/{MAX_CHOICES})
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ChoiceCloverEditor;