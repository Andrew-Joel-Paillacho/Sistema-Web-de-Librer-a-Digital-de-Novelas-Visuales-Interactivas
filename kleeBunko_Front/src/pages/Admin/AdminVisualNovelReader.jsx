import { useEffect, useState, useMemo } from 'react';
import { getNovelForReading } from '../api/readers'; 
import { notifyUser } from '../api/admin';
import '../../styles/VisualNovelReader.css';

const AdminVisualNovelReader = ({ novelId, initialPosition, onBack, reportReason  }) => {
  const [novel, setNovel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pos, setPos] = useState({ c: 0, p: 0, t: 0 });

  // Notificación / Prompt personalizado (modal centrado)
  const [customAlert, setCustomAlert] = useState(null);
  // { message, type: 'success' | 'error' | 'prompt', onConfirm?: (val) => void, promptValue?: string }

  const showAlert = (message, type = 'success') => {
    setCustomAlert({ message, type });
  };

  const showPrompt = (message, onConfirm) => {
    setCustomAlert({ message, type: 'prompt', onConfirm, promptValue: '' });
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await getNovelForReading(novelId);
        if (!cancelled) {
          setNovel(data);
          if (initialPosition) setPos(initialPosition);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [novelId, initialPosition]);

  const currentClover = novel?.clovers[pos.c];
  const currentPetal = currentClover?.petals[pos.p];
  const currentText = currentPetal?.texts[pos.t];

  const advance = () => {
    if (!novel) return;
    const cl = novel.clovers[pos.c];
    const pt = cl?.petals[pos.p];
    if (!pt) return;

    if (pos.t < pt.texts.length - 1) {
      setPos((prev) => ({ ...prev, t: prev.t + 1 }));
    } else if (pos.p < cl.petals.length - 1) {
      setPos((prev) => ({ ...prev, p: prev.p + 1, t: 0 }));
    } else if (pos.c < novel.clovers.length - 1) {
      setPos((prev) => ({ ...prev, c: prev.c + 1, p: 0, t: 0 }));
    } else {
      showAlert('Fin de la historia.', 'success');
    }
  };

  const sceneCharacters = useMemo(() => {
    if (!currentText || !novel) return [];
    return (currentText.characters || []).map((c) => {
      const char = novel.characters.find((ch) => ch.id === c.id);
      if (!char) return null;
      let mood = null;
      if (c.moodId) mood = char.moods.find((m) => m.id === c.moodId);
      if (!mood) mood = char.moods.find((m) => ['neutro', 'neutral'].includes((m.name || '').toLowerCase())) || char.moods[0];
      return { id: c.id, name: c.name, imageUrl: mood?.imageUrl || null };
    }).filter(Boolean);
  }, [currentText, novel]);

  const speakerLabel = sceneCharacters.map((c) => c.name).join(' & ');
  const sceneUrl = currentPetal?.image?.url || null;
  const charsClass = sceneCharacters.length > 0 ? `vn-characters vn-characters--${sceneCharacters.length}` : 'vn-characters';

  if (loading) return <div className="vn-loader" style={{ position: 'relative', height: '400px' }}>Cargando historia…</div>;
  if (error || !novel) return <div className="vn-error" style={{ position: 'relative', height: '400px' }}><p>{error || 'Historia no encontrada'}</p><button className="vn-btn-back" onClick={onBack}>Volver</button></div>;
  if (!novel.clovers.length) return <div className="vn-error" style={{ position: 'relative', height: '400px' }}><p>Esta historia no tiene capítulos.</p><button className="vn-btn-back" onClick={onBack}>Volver</button></div>;

  return (
    <div className="admin-vn-wrapper">
      <div className="vn-reader" onClick={advance}>
        
        <div className="vn-scene" style={{ backgroundImage: sceneUrl ? `url(${sceneUrl})` : 'none', backgroundColor: sceneUrl ? 'transparent' : '#1a1a2e' }} />

        <header className="vn-header" onClick={(e) => e.stopPropagation()}>
          
          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              className="admin-btn-primary" 
              style={{ padding: '8px 16px', borderRadius: '6px', zIndex: 100 }}
              onClick={onBack}
            >
              Regresar a detalles
            </button>
            <button 
              className="admin-btn-secondary" 
              style={{ padding: '8px 16px', borderRadius: '6px', zIndex: 100 }}
              onClick={() => {
                if (reportReason) {
                  showPrompt('Motivo de la notificación al creador:', async (reason) => {
                    if (!reason || reason.trim() === '') {
                      return showAlert('Debes escribir un motivo.', 'error');
                    }
                    setCustomAlert(null);
                    try {
                      await notifyUser({ 
                        userId: novel.creator_id, 
                        reason: reason.trim(), 
                        type: 'text', 
                        novelId: novel.id 
                      });
                      showAlert('Notificación enviada al creador sobre el texto.', 'success');
                    } catch (e) { showAlert(e.message, 'error'); }
                  });
                } else {
                  showPrompt('Motivo de la notificación al creador:', async (reason) => {
                    if (!reason || reason.trim() === '') {
                      return showAlert('Debes escribir un motivo.', 'error');
                    }
                    setCustomAlert(null);
                    try {
                      await notifyUser({ 
                        userId: novel.creator_id, 
                        reason: reason.trim(), 
                        type: 'text', 
                        novelId: novel.id 
                      });
                      showAlert('Notificación enviada al creador sobre el texto.', 'success');
                    } catch (e) { showAlert(e.message, 'error'); }
                  });
                }
              }}
            >
              Notificar
            </button>
          </div>
        </header> 

        {sceneCharacters.length > 0 && (
          <div className={charsClass}>
            {sceneCharacters.map((c, i) => (
              <div key={`${c.id}-${i}`} className="vn-character">
                {c.imageUrl ? <img src={c.imageUrl} alt={c.name} className="vn-character-img" /> : <div className="vn-character-placeholder">{(c.name || '?').charAt(0).toUpperCase()}</div>}
              </div>
            ))}
          </div>
        )}

        <div className={`vn-text-container ${speakerLabel ? 'has-name' : ''}`}>
          {speakerLabel && <div className="vn-name-box">{speakerLabel}</div>}
          <div className="vn-text-box">
            <p className="vn-text">{currentText?.text || '…'}</p>
            <span className="vn-hint">Click para continuar ▸</span>
          </div>
        </div>

      </div>

      {/* MODAL DE NOTIFICACIÓN / PROMPT CENTRADO */}
      {customAlert && (
        <div
          className="admin-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={(e) => { e.stopPropagation(); setCustomAlert(null); }}
        >
          <div
            className="admin-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--color_principal_cinco)',
              border: '1px solid var(--color_principal_tres)',
              borderRadius: '12px',
              padding: '24px 28px',
              minWidth: '340px',
              maxWidth: '480px',
              textAlign: 'center',
              boxShadow: '0 10px 40px rgba(0,0,0,0.6)',
            }}
          >
            <h3
              className="admin-modal-title"
              style={{
                color: customAlert.type === 'error' ? '#ff8394' : 'var(--color_principal_tres)',
                marginBottom: '12px',
              }}
            >
              {customAlert.type === 'error' ? 'Error' : customAlert.type === 'prompt' ? 'Notificar' : 'Éxito'}
            </h3>

            <p style={{ color: 'var(--color_principal_uno)', marginBottom: customAlert.type === 'prompt' ? '12px' : '20px' }}>
              {customAlert.message}
            </p>

            {customAlert.type === 'prompt' && (
              <textarea
                autoFocus
                rows={3}
                value={customAlert.promptValue || ''}
                onChange={(e) => setCustomAlert(prev => ({ ...prev, promptValue: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'var(--color_principal_cuatro)',
                  color: 'var(--color_principal_uno)',
                  border: '1px solid #374151',
                  marginBottom: '20px',
                  resize: 'vertical',
                  fontFamily: 'inherit',
                }}
                placeholder="Escribe el motivo aquí..."
              />
            )}

            {customAlert.type === 'prompt' ? (
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <button
                  className="admin-btn-secondary"
                  onClick={() => setCustomAlert(null)}
                  style={{ padding: '10px 24px', borderRadius: '8px' }}
                >
                  Cancelar
                </button>
                <button
                  className="admin-btn-primary"
                  onClick={() => {
                    if (typeof customAlert.onConfirm === 'function') {
                      customAlert.onConfirm(customAlert.promptValue || '');
                    } else {
                      setCustomAlert(null);
                    }
                  }}
                  style={{ padding: '10px 24px', borderRadius: '8px' }}
                >
                  Enviar
                </button>
              </div>
            ) : (
              <button
                className="admin-btn-primary"
                onClick={() => setCustomAlert(null)}
                style={{ padding: '10px 24px', borderRadius: '8px' }}
              >
                Aceptar
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminVisualNovelReader;