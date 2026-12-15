import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AvatarPalette from './AvatarPalette';
import { AvatarViewer } from './AvatarViewer';
import {
  type AvatarRow,
  DEFAULT_LOD,
  type Lod,
  MORPH_PARAM,
  type View,
  isView,
  AvatarListError,
  loadAvatarRows,
  paramOff,
  resolveLod,
} from './avatars';
import DataGridPattern from './DataGridPattern';
import { FADES, type TabId, ViewerPanel, isTab } from './ViewerPanel';
import { type AnimState, type LightingName, type Loaded, type ViewerEngine, isLighting } from './viewer-engine';

// The page's own query, read once: the demo's parameters (avatar, lod, anim,
// inplace, view, animTime and face shapes such as AK_25_JawOpen=0.4), plus
// lighting and tab. `clip` is the older name of `anim`.
const params = new URLSearchParams(location.search);
const firstAnimTime = (() => {
  const t = params.has('animTime') ? Number(params.get('animTime')) : NaN;
  return Number.isFinite(t) ? t : null;
})();
const firstWeights = () => {
  const map = new Map<string, number>();
  for (const [k, v] of params) if (MORPH_PARAM.test(k)) map.set(k, Number(v) || 0);
  return map;
};
const askedFade = Number(params.get('fade'));

export function App() {
  const [rows, setRows] = useState<AvatarRow[]>([]);
  const [uiState, setUiState] = useState<'default' | 'error' | 'loading'>('loading');
  // What is wrong with the index.json that is there; null when there is none.
  const [listError, setListError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AvatarRow | null>(null);
  const [lod, setLod] = useState<Lod>(DEFAULT_LOD);
  const [order, setOrder] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  const [engine, setEngine] = useState<ViewerEngine | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [anim, setAnim] = useState<AnimState>(() => ({
    clip: params.get('anim') ?? params.get('clip') ?? 'idle',
    category: 'idle',
    loop: true,
    inPlace: params.has('inplace') ? !paramOff(params.get('inplace')) : true,
    paused: false,
    fade: FADES.some((f) => f.value === askedFade) && params.has('fade') ? askedFade : 0.3,
  }));
  const animRef = useRef(anim);
  animRef.current = anim;
  const [talking, setTalking] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [lighting, setLighting] = useState<LightingName>(() => {
    const asked = params.get('lighting');
    return isLighting(asked) ? asked : 'studio';
  });
  const [view, setView] = useState<View>(() => {
    const asked = params.get('view');
    return isView(asked) ? asked : 'body';
  });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [weights, setWeights] = useState<ReadonlyMap<string, number>>(firstWeights);
  const [tab, setTab] = useState<TabId>(() => {
    const asked = params.get('tab');
    return isTab(asked) ? asked : 'animation';
  });

  // The avatar list.
  useEffect(() => {
    const abort = new AbortController();
    loadAvatarRows(abort.signal)
      .then((list) => {
        setRows(list);
        setUiState('default');
        // ?avatar=<id> picks the first one shown; else Female_Adult_01.
        const first = list.find((r) => r.id === (params.get('avatar') ?? 'Female_Adult_01')) ?? list[0] ?? null;
        setSelected(first);
        if (first) setLod(resolveLod(first, params.get('lod')));
      })
      .catch((err: unknown) => {
        if (abort.signal.aborted) return;
        console.error(err);
        setListError(err instanceof AvatarListError && err.kind === 'unreadable' ? err.message : null);
        setUiState('error');
      });
    return () => abort.abort();
  }, []);

  const select = useCallback((row: AvatarRow) => {
    setSelected(row);
    // the level stays, as on the demo's previous / next links, when the avatar has it
    setLod((l) => resolveLod(row, l));
  }, []);

  // Previous / next: through the table's rows as shown, else every avatar.
  const neighbours = useMemo(() => {
    if (!selected || rows.length === 0) return { prev: null, next: null };
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ids = order.includes(selected.id) ? order : rows.map((r) => r.id);
    if (ids.length < 2) return { prev: null, next: null };
    const i = ids.indexOf(selected.id);
    return {
      prev: byId.get(ids[(i - 1 + ids.length) % ids.length]!) ?? null,
      next: byId.get(ids[(i + 1) % ids.length]!) ?? null,
    };
  }, [selected, rows, order]);
  const step = useCallback(
    (d: -1 | 1) => {
      const row = d < 0 ? neighbours.prev : neighbours.next;
      if (row) select(row);
    },
    [neighbours, select],
  );

  // Load the avatar at its level. The engine keeps the old one on screen
  // until the new one is ready, and frees it then.
  const shownId = useRef<string | null>(null);
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!engine || !selected) return;
    let live = true;
    setLoading(true);
    setLoadError(null);
    const sameAvatar = shownId.current === selected.id;
    const animTime = firstLoad.current ? firstAnimTime : null;
    engine
      .load(selected, lod, { anim: animRef.current, view: viewRef.current, keepCamera: sameAvatar, animTime })
      .then((result) => {
        if (!live || !result) return;
        firstLoad.current = false;
        shownId.current = result.id;
        setLoaded(result);
        setAnim(result.anim);
        setLoading(false);
        setRecent((r) => [result.id, ...r.filter((x) => x !== result.id)].slice(0, 6));
        document.body.dataset.ready = `${result.id}.${result.lod}`;
      })
      .catch((err: unknown) => {
        if (!live) return;
        console.error(`Could not load ${selected.id} (${lod}):`, err);
        setLoading(false);
        setLoadError(`Could not load ${selected.name} (${lod}): ${err instanceof Error ? err.message : String(err)}`);
      });
    return () => {
      live = false;
    };
  }, [engine, selected, lod]);

  // View settings, pushed to the engine.
  useEffect(() => engine?.setLighting(lighting), [engine, lighting]);
  useEffect(() => engine?.setAutoRotate(autoRotate), [engine, autoRotate]);
  useEffect(() => engine?.setWeights(weights), [engine, weights, loaded]);
  useEffect(() => {
    if (!engine) return;
    setCanTalk(loaded?.morphNames.some((n) => n.startsWith('AA_VI_')) ?? false);
    engine.setTalking(talking);
  }, [engine, talking, loaded]);

  // The URL follows what is shown, so it can be shared or reloaded.
  useEffect(() => {
    if (!selected) return;
    const url = new URLSearchParams(location.search);
    url.delete('clip');
    url.set('avatar', selected.id);
    const set = (key: string, value: string | null) => (value === null ? url.delete(key) : url.set(key, value));
    set('lod', lod === DEFAULT_LOD ? null : lod);
    set('anim', anim.clip === 'idle' ? null : anim.clip);
    set('inplace', anim.inPlace ? null : 'off');
    set('view', view === 'body' ? null : view);
    set('lighting', lighting === 'studio' ? null : lighting);
    for (const key of [...url.keys()]) if (MORPH_PARAM.test(key)) url.delete(key);
    for (const [name, w] of weights) url.set(name, String(w));
    const next = `?${url}`;
    if (next !== location.search) history.replaceState(null, '', next);
    document.title = `${selected.name} · Rocketbox avatar table`;
  }, [selected, lod, anim.clip, anim.inPlace, view, lighting, weights]);

  // ---------- the Animation tab (the demo's pickClip, buildAnimPanel and toggles) ----------

  const clipEntry = (name: string) => loaded?.clips?.clips.find((c) => c.name === name);

  const pickClip = (name: string, again = false) => {
    if (again) {
      // the clip playing, clicked again: a play-once clip plays again
      if (!anim.loop) engine?.play(anim, { restart: true });
      return;
    }
    const info = clipEntry(name);
    const next = { ...anim, clip: name, category: info?.category ?? anim.category, loop: info?.loop ?? true };
    setAnim(next);
    engine?.play(next, { restart: true });
  };
  const pickCategory = (category: string) => {
    const first = loaded?.clips?.clips.find((c) => c.category === category);
    if (first) pickClip(first.name);
    else setAnim({ ...anim, category });
  };
  const toggle = (key: 'loop' | 'inPlace') => {
    const next = { ...anim, [key]: !anim[key] };
    setAnim(next);
    engine?.play(next, { restart: true });
  };
  const togglePause = () => {
    const paused = !anim.paused;
    setAnim({ ...anim, paused });
    engine?.setPaused(paused);
  };

  const onWeight = useCallback((name: string, w: number) => {
    setWeights((prev) => {
      const next = new Map(prev);
      if (w === 0) next.delete(name);
      else next.set(name, w);
      return next;
    });
  }, []);

  return (
    <>
      <header className="site-header">
        <h1>Rocketbox avatar table</h1>
        <div className="header-tools">
          <AvatarPalette data={rows} recent={recent} onPick={select} />
          <p className="credit">
            <a href="https://ch-bas.github.io/rocketbox-threejs/">rocketbox-threejs demo</a> ·{' '}
            <a href="https://github.com/ch-bas/rocketbox-threejs/tree/main/examples/react-avatar-table">Source</a>
            <span className="credit-note">
              {' '}
              · UI built with{' '}
              <a href="https://frontfamily.com" target="_blank" rel="noreferrer">
                FrontFamily
              </a>
            </span>
          </p>
        </div>
      </header>
      <main className="layout">
        <section className="table-pane" aria-label="Avatars">
          <DataGridPattern
            data={rows}
            uiState={uiState}
            unreadable={listError}
            selectedId={selected?.id ?? null}
            onSelect={select}
            onOrderChange={setOrder}
          />
        </section>
        <section className="viewer-pane" aria-labelledby="viewer-title">
          <AvatarViewer
            row={selected}
            prev={neighbours.prev}
            next={neighbours.next}
            error={loadError}
            onEngine={setEngine}
            onStep={step}
          />
        </section>
        <ViewerPanel
          row={selected}
          lod={lod}
          onLod={setLod}
          talking={talking && canTalk}
          canTalk={canTalk}
          onTalk={() => setTalking((t) => !t)}
          autoRotate={autoRotate}
          onAutoRotate={() => setAutoRotate((r) => !r)}
          lighting={lighting}
          onLighting={setLighting}
          view={view}
          onView={(v) => {
            setView(v);
            engine?.frame(v);
          }}
          loaded={loaded}
          loading={loading}
          anim={anim}
          onCategory={pickCategory}
          onClip={pickClip}
          onLoop={() => toggle('loop')}
          onInPlace={() => toggle('inPlace')}
          onPause={togglePause}
          onFade={(fade) => setAnim({ ...anim, fade })}
          weights={weights}
          onWeight={onWeight}
          onResetFace={() => setWeights(new Map())}
          tab={tab}
          onTab={setTab}
        />
      </main>
    </>
  );
}
