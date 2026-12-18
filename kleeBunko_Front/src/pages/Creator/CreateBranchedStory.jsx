import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { saveNovel, getNovel } from '../api/novels';
import CharactersStrip from '../StoryEditor/CharactersStrip';
import TextBlockEditor from '../StoryEditor/TextBlockEditor';
import RamilleteSidebar from '../StoryEditor/RamilleteSidebar';
import RamilleteMap from '../StoryEditor/RamilleteMap';
import ChoiceCloverEditor from '../StoryEditor/ChoiceCloverEditor';
import { useCreatorNav } from '../../context/CreatorNavContext';
import '../../styles/CreateStory.css';
import '../../styles/CreateBranchedStory.css';
import {
  newText,
  newPetal,
  newClover,
  newChoiceClover,
  newRamillete,
  serializeBranchedStructure,
  normalizeBranchedStructure,
  regroupRamilleteClovers,
  getNormalClovers,
  getChoiceClover,
} from '../../utils/storyHelpers';

const findRamillete = (ramilletes, id) => ramilletes.find((r) => r.id === id);
const firstPetalOf = (ram) => {
  if (!ram) return null;
  for (const cl of getNormalClovers(ram)) {
    if (cl.petals && cl.petals.length > 0) {
      return { cloverId: cl.id, petalId: cl.petals[0].id };
    }
  }
  return null;
};
const findClover = (ram, cloverId) =>
  ram?.clovers.find((c) => c.id === cloverId);
const findPetal = (ram, cloverId, petalId) => {
  const cl = findClover(ram, cloverId);
  return cl?.petals.find((p) => p.id === petalId);
};

const collectDecisions = (ramilletes, excludeCloverId) => {
  const pool = [];
  for (const ram of ramilletes) {
    for (const cl of ram.clovers) {
      if (cl.type !== 'choice') continue;
      if (cl.id === excludeCloverId) continue;
      for (const pt of cl.petals) {
        pool.push({
          clover_id: cl.id,
          petal_id: pt.id,
          label: `${ram.title} → ${pt.title}`,
        });
      }
    }
  }
  return pool;
};

const CreateBranchedStory = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setIsDirty, registerEditor, unregisterEditor } = useCreatorNav();

  const [structure, setStructure] = useState(() =>
    normalizeBranchedStructure({
      ramilletes: [
        {
          ...newRamillete(1, true),
          clovers: [newClover(1)],
        },
      ],
      characters: [],
    })
  );

  const [meta, setMeta] = useState({
    title: '',
    genre: '',
    synopsis: '',
    visibility: 'private',
    status: 'draft',
    story_type: 'branched',
  });
  const [cover, setCover] = useState({ file: null, url: null });

  const [view, setView] = useState('structure');
  const [activeRamilleteId, setActiveRamilleteId] = useState(null);
  const [activeRef, setActiveRef] = useState(null);
  const [saving, setSaving] = useState(false);
  const lastSavedRef = useRef(null);

  const serialize = useCallback(
    () => serializeBranchedStructure(structure),
    [structure]
  );

  const buildFilesPayload = useCallback(() => {
    const files = {};
    if (cover.file) files.cover = cover.file;

    for (const ram of structure.ramilletes || []) {
      for (const cl of ram.clovers || []) {
        if (cl.type === 'choice') continue;
        for (const p of cl.petals || []) {
          if (p.image?.file) files[`escenario_${p.id}`] = p.image.file;
        }
      }
    }

    for (const ch of structure.characters || []) {
      for (const mood of ch.moods || []) {
        if (mood.image?.file) {
          files[`character_${ch.id}_${mood.id}`] = mood.image.file;
        }
      }
    }

    return files;
  }, [structure, cover]);

  const persist = useCallback(
    async (publish = false) => {
      setSaving(true);
      try {
        const payload = {
          id,
          meta: {
            title: meta.title,
            genre: meta.genre,
            synopsis: meta.synopsis,
            visibility: meta.visibility,
            status: publish ? 'published' : meta.status,
            story_type: 'branched',
            structure: serialize(),
          },
          files: buildFilesPayload(),
        };
        const saved = await saveNovel(payload);
        setMeta((m) => ({
          ...m,
          status: saved.status,
          visibility: saved.visibility,
        }));
        setCover({ file: null, url: saved.cover_url || cover.url });
        if (saved.structure) {
          const hydrated = hydrateFromServer(saved.structure);
          const normalized = normalizeBranchedStructure(hydrated);
          setStructure(normalized);
          lastSavedRef.current = JSON.stringify({
            meta: { ...meta, status: saved.status, visibility: saved.visibility },
            structure: serializeBranchedStructure(normalized),
            cover: saved.cover_url || cover.url || null,
          });
          setIsDirty(false);
        }
        if (!id) {
          navigate(`/dashboard/crear/editor-ramificado/${saved.id}`, {
            replace: true,
          });
        }
        if (publish) alert('¡Historia ramificada publicada!');
        return saved;
      } finally {
        setSaving(false);
      }
    },
    [id, meta, cover, serialize, buildFilesPayload, navigate, setIsDirty]
  );

  const handleManualSave = async () => {
    try {
      await persist(false);
    } catch (e) {
      alert(e.message || 'Error al guardar');
    }
  };

  useEffect(() => {
    registerEditor({
      saveAndExit: async () => {
        await persist(false);
      },
      discard: () => setIsDirty(false),
    });
    return () => unregisterEditor();
  }, [registerEditor, unregisterEditor, persist, setIsDirty]);

  useEffect(() => {
    if (!id) {
      lastSavedRef.current = JSON.stringify({
        meta,
        structure: serialize(),
        cover: cover?.url || null,
      });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const n = await getNovel(id);
        if (cancelled) return;
        const nextMeta = {
          title: n.title || '',
          genre: n.genre || '',
          synopsis: n.synopsis || '',
          visibility: n.visibility || 'private',
          status: n.status || 'draft',
          story_type: 'branched',
        };
        const nextCover = { file: null, url: n.cover_url || null };
        const hydrated = hydrateFromServer(n.structure || {});
        const normalized = normalizeBranchedStructure(hydrated);
        setMeta(nextMeta);
        setCover(nextCover);
        setStructure(normalized);
        lastSavedRef.current = JSON.stringify({
          meta: nextMeta,
          structure: serializeBranchedStructure(normalized),
          cover: nextCover.url,
        });
        setIsDirty(false);
      } catch (e) {
        console.error(e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (lastSavedRef.current === null) return;
    const current = JSON.stringify({
      meta,
      structure: serialize(),
      cover: cover?.url || null,
    });
    setIsDirty(current !== lastSavedRef.current);
  }, [meta, structure, cover, serialize, setIsDirty]);

  // ---------- Operaciones ----------
  const updateRamillete = (ramId, updater) => {
    setStructure((s) => ({
      ...s,
      ramilletes: s.ramilletes.map((r) => (r.id === ramId ? updater(r) : r)),
    }));
  };

  const updateClover = (ramId, cloverId, updater) => {
    updateRamillete(ramId, (r) => ({
      ...r,
      clovers: r.clovers.map((c) => (c.id === cloverId ? updater(c) : c)),
    }));
  };

  const updatePetal = (ramId, cloverId, petalId, updater) => {
    updateClover(ramId, cloverId, (c) => ({
      ...c,
      petals: c.petals.map((p) => (p.id === petalId ? updater(p) : p)),
    }));
  };

  // Toggle de colapso del trébol (solo normales)
  const handleToggleClover = (ramId, cloverId) => {
    updateClover(ramId, cloverId, (c) => ({
      ...c,
      expanded: c.expanded === false,
    }));
  };

  const handleAddPetalToRamillete = (ramId) => {
    setStructure((s) => ({
      ...s,
      ramilletes: s.ramilletes.map((ram) => {
        if (ram.id !== ramId) return ram;
        const temp = newClover(0, [newPetal(0)]);
        const normals = [...getNormalClovers(ram), temp];
        const choice = getChoiceClover(ram);
        const tempRam = {
          ...ram,
          clovers: choice ? [...normals, choice] : normals,
        };
        const regrouped = regroupRamilleteClovers(tempRam);
        const lastClover = regrouped.clovers[regrouped.clovers.length - 1];
        if (lastClover && lastClover.type !== 'choice') {
          const lastPetal = lastClover.petals[lastClover.petals.length - 1];
          if (lastPetal) {
            setActiveRef({
              type: 'petal',
              ramilleteId: ramId,
              cloverId: lastClover.id,
              petalId: lastPetal.id,
            });
          }
        }
        return regrouped;
      }),
    }));
  };

  const handleDeletePetal = (ramId, cloverId, petalId) => {
    setStructure((s) => ({
      ...s,
      ramilletes: s.ramilletes.map((ram) => {
        if (ram.id !== ramId) return ram;
        const choice = getChoiceClover(ram);
        const normals = getNormalClovers(ram)
          .map((cl) => ({
            ...cl,
            petals: cl.petals.filter((p) => p.id !== petalId),
          }))
          .filter((cl) => cl.petals.length > 0);
        const tempRam = {
          ...ram,
          clovers: choice ? [...normals, choice] : normals,
        };
        return regroupRamilleteClovers(tempRam);
      }),
    }));
    setActiveRef(null);
  };

  const handleDeleteClover = (ramId, cloverId) => {
    updateRamillete(ramId, (r) => ({
      ...r,
      clovers: r.clovers.filter((c) => c.id !== cloverId),
    }));
    setActiveRef(null);
  };

  const handleAddChoice = (ramId) => {
    setStructure((s) => {
      let newChoiceId = null;
      const ramilletes = s.ramilletes.map((r) => {
        if (r.id !== ramId) return r;
        if (getChoiceClover(r)) {
          alert('Este ramillete ya tiene una decisión.');
          return r;
        }
        const choice = newChoiceClover();
        newChoiceId = choice.id;
        return { ...r, clovers: [...getNormalClovers(r), choice] };
      });
      if (newChoiceId) {
        setActiveRef({
          type: 'choice',
          ramilleteId: ramId,
          cloverId: newChoiceId,
        });
      }
      return { ...s, ramilletes };
    });
  };

  /**
   * Al crear/ampliar opciones del choice: crea los ramilletes destino que falten.
   * El primero de toda la historia se marca como isMain.
   */
  const handleEnsureTargets = (cloverId) => {
    setStructure((s) => {
      let targetRamId = null;
      let targetChoice = null;
      for (const ram of s.ramilletes) {
        const cl = ram.clovers.find(
          (c) => c.id === cloverId && c.type === 'choice'
        );
        if (cl) {
          targetRamId = ram.id;
          targetChoice = cl;
          break;
        }
      }
      if (!targetRamId || !targetChoice) return s;

      const missing = targetChoice.petals.filter((pt) => !pt.target);
      if (missing.length === 0) return s;

      const baseIndex = s.ramilletes.length;
      const newRams = missing.map((pt, i) => {
        const r = newRamillete(baseIndex + i + 1, false);
        r.clovers = [newClover(1)];
        if (i === 0 && !s.ramilletes.some((x) => x.isMain)) {
          r.isMain = true;
        }
        return { ...r, _forPetal: pt.id };
      });

      const updatedRams = s.ramilletes.map((ram) => {
        if (ram.id !== targetRamId) return ram;
        return {
          ...ram,
          clovers: ram.clovers.map((cl) => {
            if (cl.id !== cloverId) return cl;
            return {
              ...cl,
              petals: cl.petals.map((pt) => {
                if (pt.target) return pt;
                const created = newRams.find((r) => r._forPetal === pt.id);
                return created ? { ...pt, target: created.id } : pt;
              }),
            };
          }),
        };
      });

      const cleanNew = newRams.map(({ _forPetal, ...rest }) => rest);
      return { ...s, ramilletes: [...updatedRams, ...cleanNew] };
    });
  };

  const handleAddLinearContinuation = (fromRamId) => {
    setStructure((s) => {
      const fromRam = s.ramilletes.find((r) => r.id === fromRamId);
      if (!fromRam) return s;
      if (getChoiceClover(fromRam)) {
        alert(
          'Este ramillete tiene una decisión. Sus opciones ya crean ramilletes destino.'
        );
        return s;
      }
      const newRam = newRamillete(s.ramilletes.length + 1, false);
      newRam.clovers = [newClover(1)];
      const updated = s.ramilletes.map((r) =>
        r.id === fromRamId ? { ...r, nextRamillete: newRam.id } : r
      );
      return { ...s, ramilletes: [...updated, newRam] };
    });
  };

  const handleDeleteRamillete = (ramId) => {
    setStructure((s) => {
      const ram = s.ramilletes.find((r) => r.id === ramId);
      if (!ram || ram.isMain) return s;
      const next = s.ramilletes.filter((r) => r.id !== ramId);
      const cleaned = next.map((r) => {
        const nextLink =
          r.nextRamillete === ramId ? null : r.nextRamillete;
        const nextLinkTo = r.linkTo === ramId ? null : r.linkTo;
        return {
          ...r,
          nextRamillete: nextLink,
          linkTo: nextLinkTo,
          clovers: r.clovers.map((cl) =>
            cl.type === 'choice'
              ? {
                  ...cl,
                  petals: cl.petals.map((pt) =>
                    pt.target === ramId ? { ...pt, target: null } : pt
                  ),
                }
              : cl
          ),
        };
      });
      return { ...s, ramilletes: cleaned };
    });
    if (activeRamilleteId === ramId) {
      setActiveRamilleteId(null);
      setActiveRef(null);
      setView('structure');
    }
  };

  const handleRenameRamillete = (ramId, title) => {
    updateRamillete(ramId, (r) => ({ ...r, title, autoTitle: false }));
  };

  const handleDeleteChoice = (ramId) => {
    updateRamillete(ramId, (r) => ({
      ...r,
      clovers: getNormalClovers(r),
    }));
    setActiveRef(null);
  };

  const activeRamillete = useMemo(
    () => findRamillete(structure.ramilletes, activeRamilleteId),
    [structure, activeRamilleteId]
  );

  const active = useMemo(() => {
    if (!activeRef) return null;
    const ram = findRamillete(structure.ramilletes, activeRef.ramilleteId);
    if (!ram) return null;
    if (activeRef.type === 'choice') {
      const cl = findClover(ram, activeRef.cloverId);
      return cl ? { type: 'choice', ram, clover: cl } : null;
    }
    if (activeRef.type === 'petal') {
      const cl = findClover(ram, activeRef.cloverId);
      const pt = findPetal(ram, activeRef.cloverId, activeRef.petalId);
      return cl && pt ? { type: 'petal', ram, clover: cl, petal: pt } : null;
    }
    return null;
  }, [activeRef, structure]);

  const decisionsPool = useMemo(
    () => collectDecisions(structure.ramilletes, activeRef?.cloverId),
    [structure, activeRef]
  );

  const enterRamillete = (ramId) => {
    const ram = findRamillete(structure.ramilletes, ramId);
    if (!ram) return;

    let effectiveRam = ram;
    let justCreated = null;

    if (!ram.clovers || ram.clovers.length === 0) {
      justCreated = newClover(1);
      effectiveRam = { ...ram, clovers: [justCreated] };
      setStructure((s) => ({
        ...s,
        ramilletes: s.ramilletes.map((r) =>
          r.id === ramId ? { ...r, clovers: [justCreated] } : r
        ),
      }));
    }

    setActiveRamilleteId(ramId);
    setView('editor');

    const first = firstPetalOf(effectiveRam);
    if (first) {
      setActiveRef({
        type: 'petal',
        ramilleteId: ramId,
        cloverId: first.cloverId,
        petalId: first.petalId,
      });
    } else {
      const choice = getChoiceClover(effectiveRam);
      if (choice) {
        setActiveRef({
          type: 'choice',
          ramilleteId: ramId,
          cloverId: choice.id,
        });
      } else {
        setActiveRef(null);
      }
    }
  };

  const goToStructure = () => {
    setView('structure');
    setActiveRamilleteId(null);
    setActiveRef(null);
  };

  // ---------- Layout: ESTRUCTURA ----------
  if (view === 'structure') {
    return (
      <div className="cs-layout cs-branched cs-structure-view">
        <aside className="cs-left cs-left--structure">
          <div className="cs-left-header">
            <h3>Estructura</h3>
          </div>
          <div className="cs-left-body">
            <p className="ram-map-hint">
              Cada cuadro es un ramillete. Haz clic en uno para editarlo como
              una historia lineal. Al final de un ramillete puedes añadir una
              decisión que abre nuevas ramas.
            </p>
            <button
              className="cs-btn-turquesa ram-map-enter-btn"
              onClick={() => {
                const main =
                  structure.ramilletes.find((r) => r.isMain) ||
                  structure.ramilletes[0];
                if (main) enterRamillete(main.id);
              }}
            >
              Ver ramilletes →
            </button>
          </div>
        </aside>

        <main className="cs-center cs-center--map">
          <RamilleteMap
            ramilletes={structure.ramilletes}
            onEnterRamillete={enterRamillete}
            onAddLinearRamillete={handleAddLinearContinuation}
          />
        </main>
      </div>
    );
  }

  // ---------- Layout: EDITOR ----------
  return (
    <div className="cs-layout cs-branched">
      <aside className="cs-left">
        <div className="cs-left-header">
          <h3>{activeRamillete?.title || 'Ramillete'}</h3>
          <button
            className="cs-btn-outline small"
            onClick={goToStructure}
          >
            ← Estructura
          </button>
        </div>
        <RamilleteSidebar
          ram={activeRamillete}
          activeRef={activeRef}
          onSelectPetal={(ramId, cloverId, petalId) =>
            setActiveRef({
              type: 'petal',
              ramilleteId: ramId,
              cloverId,
              petalId,
            })
          }
          onSelectChoice={(ramId, cloverId) =>
            setActiveRef({ type: 'choice', ramilleteId: ramId, cloverId })
          }
          onToggleClover={handleToggleClover}
          onAddPetal={handleAddPetalToRamillete}
          onAddChoice={handleAddChoice}
          onDeleteClover={handleDeleteClover}
          onDeletePetal={handleDeletePetal}
        />
      </aside>

      <main className="cs-center">
        {!active && activeRamillete && (
          <div className="cs-empty">
            <p>Selecciona un pétalo o una decisión del ramillete.</p>
          </div>
        )}

        {active?.type === 'choice' && (
          <ChoiceCloverEditor
            clover={active.clover}
            ramilleteId={active.ram.id}
            ramilletes={structure.ramilletes}
            decisionsPool={decisionsPool}
            onChange={(updated) =>
              updateClover(active.ram.id, active.clover.id, () => updated)
            }
            onCreateTargets={handleEnsureTargets}
            onDelete={() => handleDeleteChoice(active.ram.id)}
          />
        )}

        {active?.type === 'petal' && (
          <div className="cs-petal-editor">
            <div className="cs-petal-editor-head">
              <input
                className="cs-input-title"
                value={active.petal.title}
                onChange={(e) =>
                  updatePetal(
                    active.ram.id,
                    active.clover.id,
                    active.petal.id,
                    (p) => ({
                      ...p,
                      title: e.target.value,
                      autoTitle: false,
                    })
                  )
                }
              />
              <label className="cs-btn-outline">
                {active.petal.image?.url ? 'Cambiar imagen' : 'Insertar imagen'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    updatePetal(
                      active.ram.id,
                      active.clover.id,
                      active.petal.id,
                      (p) => ({
                        ...p,
                        image: { file, url: URL.createObjectURL(file) },  // ← guarda el File
                      })
                    );
                  }}
                />
              </label>
              <button
                className="cs-btn-ghost danger"
                onClick={() =>
                  handleDeletePetal(
                    active.ram.id,
                    active.clover.id,
                    active.petal.id
                  )
                }
              >
                Eliminar pétalo
              </button>
            </div>

            {active.petal.image?.url && (
              <img
                className="cs-petal-preview"
                src={active.petal.image.url}
                alt={active.petal.title}
              />
            )}

            <div className="cs-texts">
              {active.petal.texts.map((textBlock, idx) => (
                <TextBlockEditor
                  key={textBlock.id}
                  block={textBlock}
                  index={idx}
                  characters={structure.characters}
                  onChange={(updated) =>
                    updatePetal(
                      active.ram.id,
                      active.clover.id,
                      active.petal.id,
                      (p) => ({
                        ...p,
                        texts: p.texts.map((t) =>
                          t.id === textBlock.id ? updated : t
                        ),
                      })
                    )
                  }
                  onRemove={() =>
                    updatePetal(
                      active.ram.id,
                      active.clover.id,
                      active.petal.id,
                      (p) => ({
                        ...p,
                        texts: p.texts.filter((t) => t.id !== textBlock.id),
                      })
                    )
                  }
                />
              ))}
              <button
                className="cs-btn-outline"
                onClick={() =>
                  updatePetal(
                    active.ram.id,
                    active.clover.id,
                    active.petal.id,
                    (p) => ({ ...p, texts: [...p.texts, newText()] })
                  )
                }
              >
                + Añadir texto
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Panel derecho: solo editor */}
      <aside className="cs-right">
        <div className="cs-right-head">
          <h3>Tu historia</h3>
          <div className="cs-right-actions">
            <button
              className="cs-btn-ghost"
              disabled={saving}
              onClick={handleManualSave}
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>

        <div className="cs-meta-group">
          <label>Título</label>
          <input
            className="cs-input"
            value={meta.title}
            onChange={(e) => setMeta({ ...meta, title: e.target.value })}
          />
        </div>

        <div className="cs-meta-group">
          <label>Género</label>
          <select
            className="cs-input"
            value={meta.genre}
            onChange={(e) => setMeta({ ...meta, genre: e.target.value })}
          >
            <option value="">— Selecciona —</option>
            <option value="fantasia">Fantasía</option>
            <option value="romance">Romance</option>
            <option value="misterio">Misterio</option>
            <option value="accion">Acción</option>
            <option value="terror">Terror</option>
            <option value="ciencia-ficcion">Ciencia ficción</option>
            <option value="slice-of-life">Slice of life</option>
          </select>
        </div>

        <div className="cs-meta-group">
          <label>Sinopsis ({meta.synopsis.length}/500)</label>
          <textarea
            className="cs-input"
            rows={5}
            maxLength={500}
            value={meta.synopsis}
            onChange={(e) => setMeta({ ...meta, synopsis: e.target.value })}
          />
        </div>

        <div className="cs-meta-group">
          <label>Portada</label>
          <div
            className="cs-cover-preview"
            style={{
              backgroundImage: cover.url ? `url(${cover.url})` : 'none',
            }}
          >
            {!cover.url && <span>Sin portada</span>}
          </div>
          <label className="cs-btn-turquesa">
            {cover.url ? 'Cambiar portada' : 'Subir portada'}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setCover({ file, url: URL.createObjectURL(file) });
              }}
            />
          </label>
        </div>

        <CharactersStrip
          characters={structure.characters}
          onChange={(chars) =>
            setStructure((s) => ({ ...s, characters: chars }))
          }
        />

        <div className="cs-meta-group">
          <label>Visibilidad</label>
          <div className="cs-visibility">
            <label className={meta.visibility === 'private' ? 'active' : ''}>
              <input
                type="radio"
                name="vis"
                value="private"
                checked={meta.visibility === 'private'}
                onChange={() => setMeta({ ...meta, visibility: 'private' })}
              />
              Privada
            </label>
            <label className={meta.visibility === 'public' ? 'active' : ''}>
              <input
                type="radio"
                name="vis"
                value="public"
                checked={meta.visibility === 'public'}
                onChange={() => setMeta({ ...meta, visibility: 'public' })}
              />
              Pública
            </label>
          </div>
        </div>

        {meta.visibility === 'public' && (
          <div className="cs-publish-block">
            <p className="cs-publish-checklist">
              Antes de publicar:
              <br />
              {meta.title.trim() ? '✅' : '⭕'} Título
              <br />
              {meta.genre ? '✅' : '⭕'} Género
              <br />
              {cover.file || cover.url ? '✅' : '⭕'} Portada
              <br />
              {meta.synopsis.trim() ? '✅' : '⭕'} Sinopsis
            </p>
            <button
              className="cs-btn-publish"
              disabled={saving}
              onClick={async () => {
                try {
                  await persist(true);
                } catch (e) {
                  alert(e.message || 'Error al publicar');
                }
              }}
            >
              {saving ? 'Publicando…' : 'Publicar'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

function hydrateFromServer(serverStructure) {
  const rams = (serverStructure.ramilletes || []).map((r) => ({
    ...r,
    clovers: (r.clovers || []).map((cl) => {
      if (cl.type === 'choice') return cl;
      return {
        ...cl,
        expanded: cl.expanded !== false,
        petals: (cl.petals || []).map((p) => ({
          ...p,
          image: { file: null, url: p.image?.url || null },
          texts: (p.texts || []).map((t) => ({
            ...t,
            characters: Array.isArray(t.characters)
              ? t.characters
              : t.character
              ? [t.character]
              : [],
          })),
        })),
      };
    }),
  }));
  return {
    ramilletes: rams,
    characters: (serverStructure.characters || []).map((ch) => ({
      ...ch,
      moods: (ch.moods || []).map((m) => ({
        ...m,
        image: { file: null, url: m.imageUrl || null },
      })),
    })),
  };
}

export default CreateBranchedStory;