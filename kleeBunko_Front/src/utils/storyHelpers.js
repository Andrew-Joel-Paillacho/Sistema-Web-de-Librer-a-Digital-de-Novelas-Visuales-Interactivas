export const uid = () => Math.random().toString(36).slice(2, 10);

export const MAX_PETALS = 3;
export const MAX_CHOICES = 3;
export const MIN_CHOICES = 2;

export const newText = () => ({ id: uid(), text: '', characters: [] });

export const newPetal = (index) => ({
  id: uid(),
  title: `Pétalo ${index}`,
  autoTitle: true,
  image: { file: null, url: null },
  texts: [newText()],
});

export const newClover = (index, petals = null) => ({
  id: uid(),
  title: `Trébol ${index}`,
  autoTitle: true,
  expanded: true,
  petals: petals || [newPetal(1)],
});

export const newChoiceClover = () => ({
  id: uid(),
  type: 'choice',
  title: 'Decisión',
  expanded: true,
  petals: [],
});

export const newRamillete = (index, isMain = false) => ({
  id: uid(),
  title: isMain ? 'Ramillete 1' : `Ramillete ${index}`,
  isMain,
  isEnd: false,
  linkTo: null,
  nextRamillete: null,
  clovers: [],
  autoTitle: true,
});

export const getChoiceClover = (ram) =>
  (ram.clovers || []).find((c) => c.type === 'choice') || null;

export const getNormalClovers = (ram) =>
  (ram.clovers || []).filter((c) => c.type !== 'choice');

export const regroupRamilleteClovers = (ram) => {
  const choice = getChoiceClover(ram);
  const normals = getNormalClovers(ram);
  const allPetals = normals.flatMap((c) => c.petals || []);

  const oldBySig = new Map();
  for (const c of normals) {
    const sig = (c.petals || []).map((p) => p.id).join('|');
    oldBySig.set(sig, c);
  }

  const newNormals = [];
  let i = 0;
  let idx = 1;
  while (i < allPetals.length) {
    const group = allPetals.slice(i, i + MAX_PETALS);
    const sig = group.map((p) => p.id).join('|');
    const old = oldBySig.get(sig);
    const title =
      old && old.autoTitle === false ? old.title : `Trébol ${idx}`;
    newNormals.push({
      id: old?.id ?? uid(),
      title,
      autoTitle: old ? old.autoTitle !== false : true,
      expanded: old?.expanded !== false,
      petals: group,
    });
    idx++;
    i += MAX_PETALS;
  }

  let p = 1;
  for (const cl of newNormals) {
    for (const pt of cl.petals) {
      if (pt.autoTitle !== false) {
        pt.title = `Pétalo ${p}`;
        pt.autoTitle = true;
      }
      p++;
    }
  }

  return {
    ...ram,
    clovers: choice ? [...newNormals, choice] : newNormals,
  };
};

export const serializeBranchedStructure = (state) => ({
  type: 'branched',
  ramilletes: state.ramilletes.map((ram) => {
    const choice = getChoiceClover(ram);
    const normals = getNormalClovers(ram);
    const ordered = choice ? [...normals, choice] : normals;
    return {
      id: ram.id,
      title: ram.title,
      isMain: ram.isMain,
      isEnd: ram.isEnd,
      linkTo: ram.linkTo,
      nextRamillete: ram.nextRamillete || null,
      clovers: ordered.map((cl) => {
        if (cl.type === 'choice') {
          return {
            id: cl.id,
            type: 'choice',
            title: cl.title,
            petals: cl.petals.map((p) => ({
              id: p.id,
              title: p.title,
              text: p.text,
              target: p.target,
              requires: p.requires || [],
            })),
          };
        }
        return {
          id: cl.id,
          title: cl.title,
          petals: cl.petals.map((p) => ({
            id: p.id,
            title: p.title,
            image: { url: p.image?.url || null },
            texts: p.texts.map((t) => ({
              id: t.id,
              text: t.text,
              characters: (Array.isArray(t.characters) ? t.characters : []).map(
                (c) => ({
                  id: c.id,
                  name: c.name,
                  moodId: c.moodId || null,
                  moodName: c.moodName || null,
                })
              ),
            })),
          })),
        };
      }),
    };
  }),
  characters: state.characters.map((ch) => ({
    id: ch.id,
    name: ch.name,
    moods: (ch.moods || []).map((m) => ({
      id: m.id,
      name: m.name,
      imageUrl: m.imageUrl || m.image?.url || null,
    })),
  })),
});

export const normalizeBranchedStructure = (state) => {
  const ramilletes = (state.ramilletes || []).map((ram) => {
    const clovers = (ram.clovers || []).map((cl) => {
      if (cl.type === 'choice') {
        return {
          ...cl,
          expanded: true,
          petals: (cl.petals || []).map((pt) => ({
            ...pt,
            requires: pt.requires || [],
            target: pt.target || null,
          })),
        };
      }
      return {
        ...cl,
        autoTitle: cl.autoTitle !== false,
        expanded: cl.expanded !== false,   // respetar el colapso
        petals: (cl.petals || []).map((p) => ({
          ...p,
          autoTitle: p.autoTitle !== false,
          image: p.image || { file: null, url: null },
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
    });

    const choice = clovers.find((c) => c.type === 'choice');
    const normals = clovers.filter((c) => c.type !== 'choice');

    return {
      ...ram,
      autoTitle: ram.autoTitle !== false,
      isMain: !!ram.isMain,
      isEnd: !!ram.isEnd,
      linkTo: ram.linkTo || null,
      nextRamillete: ram.nextRamillete || null,
      clovers: choice ? [...normals, choice] : normals,
    };
  });

  let ramCount = 1;
  for (const ram of ramilletes) {
    if (ram.autoTitle) {
      ram.title = ram.isMain ? 'Ramillete 1' : `Ramillete ${ramCount}`;
    }
    ramCount++;
  }

  if (ramilletes.length > 0 && !ramilletes.some((r) => r.isMain)) {
    ramilletes[0].isMain = true;
  }

  const ids = new Set(ramilletes.map((r) => r.id));
  for (const ram of ramilletes) {
    if (ram.nextRamillete && !ids.has(ram.nextRamillete)) {
      ram.nextRamillete = null;
    }
    if (ram.nextRamillete === ram.id) ram.nextRamillete = null;
    if (ram.linkTo && !ids.has(ram.linkTo)) ram.linkTo = null;
    if (ram.linkTo === ram.id) ram.linkTo = null;

    for (const cl of ram.clovers) {
      if (cl.type !== 'choice') continue;
      for (const pt of cl.petals) {
        if (pt.target && !ids.has(pt.target)) pt.target = null;
        if (pt.target === ram.id) pt.target = null;
      }
    }
  }

  return {
    ...state,
    ramilletes,
    characters: state.characters || [],
  };
};