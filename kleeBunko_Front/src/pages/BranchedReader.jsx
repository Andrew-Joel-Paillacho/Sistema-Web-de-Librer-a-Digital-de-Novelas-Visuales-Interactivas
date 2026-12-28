import { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  saveContinueReading,
  saveGameSlot,
  finishNovel,
  deleteGameSlot,
  reportNovel,
} from './api/readers';
import logo from '../assets/logo_kleeBunko.png';
import '../styles/VisualNovelReader.css';
import '../styles/BranchedReader.css';

const PlayIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <polygon points="6 3 20 12 6 21 6 3" />
  </svg>
);
const LoadIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
  </svg>
);
const SaveIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
    <polyline points="17 21 17 13 7 13 7 21"></polyline>
    <polyline points="7 3 7 8 15 8"></polyline>
  </svg>
);
const FlagIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
    <line x1="4" y1="22" x2="4" y2="15"></line>
  </svg>
);
const ExitIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
    <polyline points="16 17 21 12 16 7"></polyline>
    <line x1="21" y1="12" x2="9" y2="12"></line>
  </svg>
);
const LockIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

// Helpers
const getNormalClovers = (ram) =>
  (ram?.clovers || []).filter((c) => c.type !== 'choice');
const getChoiceClover = (ram) =>
  (ram?.clovers || []).find((c) => c.type === 'choice') || null;

const findRamillete = (ramilletes, id) => ramilletes.find((r) => r.id === id);

const initialPosInRam = (ram) => {
  const normals = getNormalClovers(ram);
  if (normals.length > 0) {
    const cl = normals[0];
    if (cl.petals && cl.petals.length > 0) {
      return { cloverId: cl.id, petalId: cl.petals[0].id, textId: cl.petals[0].texts?.[0]?.id || null };
    }
  }
  return { cloverId: null, petalId: null, textId: null };
};

const BranchedReader = ({ novel }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const ramilletes = novel.ramilletes || [];

  // Notificación / Confirmación / Prompt personalizado (modal centrado)
  const [customAlert, setCustomAlert] = useState(null);
  // { message, type: 'success' | 'error' | 'confirm' | 'prompt', onConfirm?: (val) => void, promptValue?: string }

  const showAlert = (message, type = 'success') => {
    setCustomAlert({ message, type });
  };

  const showConfirm = (message, onConfirm) => {
    setCustomAlert({ message, type: 'confirm', onConfirm });
  };

  const showPrompt = (message, onConfirm) => {
    setCustomAlert({ message, type: 'prompt', onConfirm, promptValue: '' });
  };

  // Estado principal
  const [state, setState] = useState({
    ramilleteId: null,
    cloverId: null,
    petalId: null,
    textId: null,
    decisions: [],
    requirements: [],
  });

  const [initialized, setInitialized] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [savesData, setSavesData] = useState(novel.savesData?.saves || {});
  const [currentPage, setCurrentPage] = useState('1');
  const [overwritePending, setOverwritePending] = useState(null);
  const [isFinished, setIsFinished] = useState(false);
  const [user, setUser] = useState({ nombre: '', email: '' });
  const [showingChoice, setShowingChoice] = useState(false);
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState(null);
  const [dirty, setDirty] = useState(false);

  const snapshotRef = useRef(null);

  useEffect(() => {
    const u = localStorage.getItem('user');
    if (u) setUser(JSON.parse(u));
  }, []);

  useEffect(() => {
    if (initialized) return;
    const params = new URLSearchParams(location.search);
    const rId = params.get('r');
    const cId = params.get('c');
    const pId = params.get('p');
    const tId = params.get('t');

    const main = ramilletes.find((r) => r.isMain) || ramilletes[0];

    let startRamillete = main;
    if (rId) {
      const found = findRamillete(ramilletes, rId);
      if (found) startRamillete = found;
    }

    if (startRamillete) {
      const init = initialPosInRam(startRamillete);
      let cloverId = init.cloverId;
      let petalId = init.petalId;
      let textId = init.textId;
      if (cId && cId === cloverId) {
        if (pId) {
          const normals = getNormalClovers(startRamillete);
          const cl = normals.find((c) => c.id === cId);
          const pt = cl?.petals.find((pp) => pp.id === pId);
          if (pt) {
            petalId = pId;
            textId = pt.texts?.find((tx) => tx.id === tId)?.id || pt.texts?.[0]?.id || null;
          }
        }
      }
      setState({
        ramilleteId: startRamillete.id,
        cloverId,
        petalId,
        textId,
        decisions: [],
        requirements: [],
      });
    }
    setInitialized(true);
  }, [initialized, location.search, ramilletes]);

  const currentRamillete = useMemo(
    () => findRamillete(ramilletes, state.ramilleteId),
    [ramilletes, state.ramilleteId]
  );

  const normalClovers = useMemo(
    () => getNormalClovers(currentRamillete),
    [currentRamillete]
  );

  const choiceClover = useMemo(
    () => getChoiceClover(currentRamillete),
    [currentRamillete]
  );

  const currentClover = useMemo(
    () => normalClovers.find((c) => c.id === state.cloverId) || null,
    [normalClovers, state.cloverId]
  );

  const currentPetal = useMemo(
    () => currentClover?.petals.find((p) => p.id === state.petalId) || null,
    [currentClover, state.petalId]
  );

  const currentText = useMemo(
    () => currentPetal?.texts.find((t) => t.id === state.textId) || null,
    [currentPetal, state.textId]
  );

  const progressPercent = useMemo(() => {
    if (!ramilletes.length) return 0;
    const visited = new Set([state.ramilleteId]);
    const approxMax = Math.max(1, ramilletes.length - 1);
    return Math.min(100, Math.round((state.decisions.length / approxMax) * 100));
  }, [ramilletes, state.ramilleteId, state.decisions]);

  useEffect(() => {
    if (!initialized || !currentRamillete) return;
    const payload = {
      novel_id: novel.id,
      ramillete_id: currentRamillete.id,
      clover_id: state.cloverId || null,
      petal_id: state.petalId || null,
      text_id: state.textId || null,
      progress_percent: progressPercent,
      decisions: state.decisions,
      requirements: state.requirements,
    };
    saveContinueReading(payload).catch(() => {});
  }, [state, initialized, currentRamillete, novel.id, progressPercent]);

  useEffect(() => {
    if (!initialized) return;
    const snapshot = JSON.stringify({
      ramilleteId: state.ramilleteId,
      cloverId: state.cloverId,
      petalId: state.petalId,
      textId: state.textId,
      decisions: state.decisions,
      requirements: state.requirements,
    });
    snapshotRef.current = snapshot;
    setDirty(snapshot !== lastSavedSnapshot);
  }, [state, initialized, lastSavedSnapshot]);

  useEffect(() => {
    if (!initialized || !currentRamillete) return;
    if (state.cloverId) return;
    const hasChoice = !!choiceClover;
    if (!hasChoice && currentRamillete.isEnd) {
      handleFinishNovel();
    } else if (!hasChoice && !currentRamillete.isEnd && currentRamillete.nextRamillete) {
      jumpToRamillete(currentRamillete.nextRamillete);
    } else if (!hasChoice && !currentRamillete.isEnd && !currentRamillete.nextRamillete) {
      handleFinishNovel();
    }
  }, [initialized, currentRamillete, choiceClover, state.cloverId]);

  const jumpToRamillete = (ramId) => {
    const ram = findRamillete(ramilletes, ramId);
    if (!ram) {
      handleFinishNovel();
      return;
    }
    const init = initialPosInRam(ram);
    setShowingChoice(false);
    setState((s) => ({
      ...s,
      ramilleteId: ram.id,
      cloverId: init.cloverId,
      petalId: init.petalId,
      textId: init.textId,
    }));
  };

  const advance = () => {
    if (sidebarOpen || showingChoice) return;
    if (!currentClover || !currentPetal) return;

    const idxT = currentPetal.texts.findIndex((t) => t.id === state.textId);
    const nextT = currentPetal.texts[idxT + 1];
    if (nextT) {
      setState((s) => ({ ...s, textId: nextT.id }));
      return;
    }

    const idxP = currentClover.petals.findIndex((p) => p.id === state.petalId);
    const nextP = currentClover.petals[idxP + 1];
    if (nextP) {
      setState((s) => ({
        ...s,
        petalId: nextP.id,
        textId: nextP.texts?.[0]?.id || null,
      }));
      return;
    }

    const idxC = normalClovers.findIndex((c) => c.id === state.cloverId);
    const nextC = normalClovers[idxC + 1];
    if (nextC) {
      const firstP = nextC.petals[0];
      setState((s) => ({
        ...s,
        cloverId: nextC.id,
        petalId: firstP?.id || null,
        textId: firstP?.texts?.[0]?.id || null,
      }));
      return;
    }

    if (choiceClover) {
      setShowingChoice(true);
      return;
    }

    if (currentRamillete.nextRamillete) {
      jumpToRamillete(currentRamillete.nextRamillete);
      return;
    }

    handleFinishNovel();
  };

  const handleChooseOption = (option) => {
    const decision = {
      clover_id: choiceClover.id,
      petal_id: option.id,
    };
    const newDecisions = [...state.decisions, decision];
    const newRequirements = [...state.requirements, decision];

    if (option.target) {
      const targetRam = findRamillete(ramilletes, option.target);
      if (targetRam) {
        const init = initialPosInRam(targetRam);
        setShowingChoice(false);
        setState({
          ramilleteId: targetRam.id,
          cloverId: init.cloverId,
          petalId: init.petalId,
          textId: init.textId,
          decisions: newDecisions,
          requirements: newRequirements,
        });
        return;
      }
    }

    setState((s) => ({
      ...s,
      decisions: newDecisions,
      requirements: newRequirements,
    }));
    handleFinishNovel();
  };

  const handleFinishNovel = async () => {
    if (isFinished) return;
    setIsFinished(true);
    try {
      await finishNovel(novel.id);
      showAlert('¡Has completado esta ruta de la historia!', 'success');
      navigate(`/dashboard/leer/${novel.id}`, { state: location.state });
    } catch (e) {
      console.error(e);
      navigate(`/dashboard/leer/${novel.id}`, { state: location.state });
    }
  };

  const handleLoadSlot = (saveData) => {
    const ramId = saveData.ramillete_id;
    const ram = findRamillete(ramilletes, ramId);
    if (!ram) {
      showAlert('La partida guardada apunta a un ramillete que ya no existe.', 'error');
      return;
    }
    const normals = getNormalClovers(ram);
    let cloverId = null, petalId = null, textId = null;
    if (saveData.clover_id) {
      const cl = normals.find((c) => c.id === saveData.clover_id);
      if (cl) {
        cloverId = cl.id;
        const pt = cl.petals.find((p) => p.id === saveData.petal_id);
        if (pt) {
          petalId = pt.id;
          if (saveData.text_id) {
            const tx = pt.texts.find((t) => t.id === saveData.text_id);
            if (tx) textId = tx.id;
          }
          if (!textId) textId = pt.texts?.[0]?.id || null;
        }
      }
    }
    if (!cloverId) {
      const init = initialPosInRam(ram);
      cloverId = init.cloverId;
      petalId = init.petalId;
      textId = init.textId;
    }

    setShowingChoice(false);
    setState({
      ramilleteId: ram.id,
      cloverId,
      petalId,
      textId,
      decisions: saveData.decisions || [],
      requirements: saveData.requirements || [],
    });
    setSidebarOpen(false);
  };

  const handleSaveSlot = async (slotNum, force = false) => {
    const existing = savesData[currentPage]?.[slotNum];
    if (existing && !force) {
      setOverwritePending(slotNum);
      return;
    }
    const payload = {
      novel_id: novel.id,
      ramillete_id: currentRamillete?.id || null,
      clover_id: state.cloverId || null,
      petal_id: state.petalId || null,
      text_id: state.textId || null,
      decisions: state.decisions,
      requirements: state.requirements,
      progress_percent: progressPercent,
      title: novel.title,
      cover_url: novel.cover_url,
      ramillete_title: currentRamillete?.title || 'Ramillete',
      clover_title: currentClover?.title || choiceClover?.title || 'Trébol',
      petal_title: currentPetal?.title || 'Pétalo',
    };
    try {
      const res = await saveGameSlot(currentPage, slotNum, payload);
      setSavesData(res.savesData.saves || {});
      setOverwritePending(null);
      setLastSavedSnapshot(snapshotRef.current);
      setDirty(false);
    } catch (err) {
      showAlert('Error al guardar: ' + err.message, 'error');
    }
  };

  const handleDeleteSlot = (slotNum) => {
    showConfirm('¿Estás seguro de que quieres eliminar esta partida guardada?', async () => {
      setCustomAlert(null);
      try {
        const res = await deleteGameSlot(currentPage, slotNum);
        setSavesData(res.savesData.saves || {});
      } catch (err) {
        showAlert('Error al eliminar: ' + err.message, 'error');
      }
    });
  };

  const handleExit = () => {
    if (dirty) {
      showConfirm(
        'No has guardado tu partida en ninguna ranura. Si sales ahora perderás tus decisiones y tu progreso. ¿Salir de todas formas?',
        () => {
          setCustomAlert(null);
          navigate(`/dashboard/leer/${novel.id}`, { state: location.state });
        }
      );
      return;
    }
    navigate(`/dashboard/leer/${novel.id}`, { state: location.state });
  };

  const handleReportText = () => {
    showPrompt('¿Por qué reportas este texto? (Obligatorio)', async (reason) => {
      if (!reason || reason.trim() === '') {
        return showAlert('Debes escribir un motivo para reportar.', 'error');
      }
      setCustomAlert(null);
      try {
        await reportNovel({
          novel_id: novel.id,
          text_position: {
            ramillete: state.ramilleteId,
            c: state.cloverId,
            p: state.petalId,
            t: state.textId,
          },
          reason: reason.trim(),
        });
        showAlert('Texto reportado con éxito.', 'success');
      } catch (err) {
        showAlert('Error al reportar: ' + err.message, 'error');
      }
    });
  };

  const sceneCharacters = useMemo(() => {
    if (!currentText) return [];
    return (currentText.characters || [])
      .map((c) => {
        const char = novel.characters.find((ch) => ch.id === c.id);
        if (!char) return null;
        let mood = null;
        if (c.moodId) mood = char.moods.find((m) => m.id === c.moodId);
        if (!mood) {
          mood =
            char.moods.find((m) =>
              ['neutro', 'neutral'].includes((m.name || '').toLowerCase())
            ) || char.moods[0];
        }
        return { id: c.id, name: c.name, imageUrl: mood?.imageUrl || null };
      })
      .filter(Boolean);
  }, [currentText, novel]);

  const speakerLabel = sceneCharacters.map((c) => c.name).join(' & ');
  const sceneUrl = currentPetal?.image?.url || null;
  const charsClass =
    sceneCharacters.length > 0
      ? `vn-characters vn-characters--${sceneCharacters.length}`
      : 'vn-characters';

  const isOptionLocked = (option) => {
    if (!option.requires || option.requires.length === 0) return false;
    return option.requires.some((req) => {
      return !state.requirements.some(
        (r) => r.clover_id === req.clover_id && r.petal_id === req.petal_id
      );
    });
  };

  if (!ramilletes.length) {
    return (
      <div className="vn-error">
        <p>Esta historia ramificada aún no tiene contenido.</p>
        <button className="vn-btn-back" onClick={() => navigate('/dashboard/biblioteca')}>
          Volver
        </button>
      </div>
    );
  }

  return (
    <div
      className="vn-reader"
      onClick={(e) => {
        if (showingChoice) return;
        advance();
      }}
    >
      <div className="vn-scene" style={{ backgroundImage: sceneUrl ? `url(${sceneUrl})` : 'none', backgroundColor: sceneUrl ? 'transparent' : '#1a1a2e' }} />

      <header className="vn-header" onClick={(e) => e.stopPropagation()}>
        <div className="vn-brand">
          <img src={logo} alt="KleeBunko" className="vn-logo" />
          <span className="vn-brand-name">
            <span className="vn-brand-klee">Klee</span>
            <span className="vn-brand-bunko">Bunko</span>
          </span>
        </div>
        <div className="vn-header-right" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className="vn-ramillete-pill">
            {currentRamillete?.title || 'Ramillete'}
          </span>
          <button
            className="vn-play"
            onClick={(e) => {
              e.stopPropagation();
              setSidebarOpen(!sidebarOpen);
            }}
            aria-label="Menú de guardado"
          >
            <PlayIcon />
          </button>
        </div>
      </header>

      {sceneCharacters.length > 0 && !showingChoice && (
        <div className={charsClass}>
          {sceneCharacters.map((c, i) => (
            <div key={`${c.id}-${i}`} className="vn-character">
              {c.imageUrl ? (
                <img src={c.imageUrl} alt={c.name} className="vn-character-img" />
              ) : (
                <div className="vn-character-placeholder">
                  {(c.name || '?').charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!showingChoice && (
        <div className={`vn-text-container ${speakerLabel ? 'has-name' : ''}`}>
          {speakerLabel && <div className="vn-name-box">{speakerLabel}</div>}
          <div className="vn-text-box">
            <p className="vn-text">{currentText?.text || '…'}</p>
            {!sidebarOpen && <span className="vn-hint">Click para continuar ▸</span>}
          </div>
        </div>
      )}

      {showingChoice && choiceClover && (
        <div
          className="vn-choice-panel"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="vn-choice-title">{choiceClover.title}</h3>
          <div className="vn-choice-options">
            {choiceClover.petals.map((option, idx) => {
              const locked = isOptionLocked(option);
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`vn-choice-btn ${locked ? 'locked' : ''}`}
                  disabled={locked}
                  onClick={() => !locked && handleChooseOption(option)}
                >
                  <span className="vn-choice-letter">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="vn-choice-text">
                    <span className="vn-choice-label">{option.title}</span>
                    {option.text && (
                      <span className="vn-choice-desc">{option.text}</span>
                    )}
                  </span>
                  {locked && (
                    <span className="vn-choice-lock">
                      <LockIcon size={14} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={`vn-sidebar ${sidebarOpen ? 'open' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="vn-sidebar-close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Cerrar menú"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div className="vn-user-profile">
          <div className="vn-user-avatar">
            {(user.nombre || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="vn-user-info">
            <span className="vn-user-name">{user.nombre || 'Usuario'}</span>
            <span className="vn-user-email">{user.email || 'correo@ejemplo.com'}</span>
          </div>
        </div>

        <div style={{ padding: '0 20px 10px', display: 'flex', flexDirection: 'row', gap: '8px' }}>
          <button
            onClick={handleReportText}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'transparent', border: '1px solid rgba(215, 38, 61, 0.4)', color: '#D7263D', padding: '8px 0', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
          >
            <FlagIcon size={14} /> Reportar
          </button>
          <button
            onClick={handleExit}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'transparent', border: `1px solid ${dirty ? '#D7263D' : '#374151'}`, color: dirty ? '#D7263D' : '#9ca3af', padding: '8px 0', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
          >
            <ExitIcon size={14} /> Salir{dirty ? ' •' : ''}
          </button>
        </div>

        <div className="vn-sidebar-header">
          <h2>{novel.title}</h2>
          <span className="vn-progress-text">Progreso: {progressPercent}%</span>
          <div className="vn-progress-container">
            <div className="vn-progress-bar" style={{ width: `${progressPercent}%` }}></div>
          </div>
        </div>

        <div className="vn-saves-tabs">
          {['1', '2', '3', 'A', 'B', 'C', 'D', 'E', 'F'].map((tab) => (
            <button
              key={tab}
              className={currentPage === tab ? 'active' : ''}
              onClick={() => setCurrentPage(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="vn-saves-grid">
          {Array.from({ length: 10 }).map((_, i) => {
            const slotNum = (i + 1).toString();
            const save = savesData[currentPage]?.[slotNum];
            return (
              <div key={i} className="vn-save-slot">
                {save ? (
                  <>
                    <div className="vn-slot-bg" style={{ backgroundImage: save.cover_url ? `url(${save.cover_url})` : 'none' }} />
                    <div className="vn-slot-overlay" />
                    <span className="vn-slot-num">{slotNum}</span>
                    <button className="vn-slot-delete" onClick={() => handleDeleteSlot(slotNum)} title="Eliminar partida">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                    <div className="vn-slot-info">
                      <div className="vn-slot-text">
                        <span className="vn-slot-chapter">
                          {save.ramillete_title && (
                            <span className="vn-slot-ramillete">{save.ramillete_title}</span>
                          )}
                          {save.clover_title || 'Trébol'} <br />
                          <span className="vn-slot-petal">{save.petal_title || 'Pétalo'}</span>
                        </span>
                        <span className="vn-slot-date">
                          {new Date(save.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="vn-slot-actions">
                        <button type="button" onClick={() => handleLoadSlot(save)} title="Cargar Partida">
                          <LoadIcon /> Cargar
                        </button>
                        <button type="button" onClick={() => handleSaveSlot(slotNum, false)} title="Sobrescribir">
                          <SaveIcon /> Guardar
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="vn-slot-num">{slotNum}</span>
                    <button type="button" className="vn-slot-empty" onClick={() => handleSaveSlot(slotNum, true)}>
                      Guardar aquí
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {overwritePending && (
        <div className="vn-overwrite-modal" onClick={(e) => { e.stopPropagation(); setOverwritePending(null); }}>
          <div className="vn-overwrite-content" onClick={(e) => e.stopPropagation()}>
            <h3>¿Sobrescribir ranura?</h3>
            <p>Ya hay una partida guardada en este espacio.</p>
            <div className="vn-overwrite-actions">
              <button type="button" onClick={() => setOverwritePending(null)}>Cancelar</button>
              <button type="button" className="primary" onClick={() => handleSaveSlot(overwritePending, true)}>Sobrescribir</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE NOTIFICACIÓN / CONFIRMACIÓN / PROMPT CENTRADO */}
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
              {customAlert.type === 'error'
                ? 'Error'
                : customAlert.type === 'confirm'
                ? 'Confirmar'
                : customAlert.type === 'prompt'
                ? 'Reportar'
                : 'Éxito'}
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

            {customAlert.type === 'confirm' || customAlert.type === 'prompt' ? (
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
                  {customAlert.type === 'prompt' ? 'Enviar' : 'Confirmar'}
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

export default BranchedReader;