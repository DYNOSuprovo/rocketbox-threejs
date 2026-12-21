// The viewer's side panel: the avatar's name, the view settings (level of
// detail, Talk, Auto-rotate, lighting, camera) and four tabs: Animation,
// Face, Stats and Code. The same controls as the main demo's panel
// (demo/index.html, demo/viewer.js), in React.

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import {
  type AvatarRow,
  type Lod,
  type View,
  VIEWS,
  cap,
  clipSnippet,
  fmtMB,
  groupMorphs,
  morphLabel,
  snippet,
} from './avatars';
import StatsPattern from './StatsPattern';
import { type AnimState, type ClipsInfo, LIGHTING, type LightingName, type Loaded, isLighting } from './viewer-engine';

export const CATEGORIES = ['idle', 'walk', 'sit', 'gesture', 'action'];
export const FADES = [
  { value: 0, label: 'None' },
  { value: 0.3, label: '0.3 s' },
  { value: 0.8, label: '0.8 s' },
];

export type TabId = 'animation' | 'face' | 'stats' | 'code';
const TABS: { id: TabId; label: string }[] = [
  { id: 'animation', label: 'Animation' },
  { id: 'face', label: 'Face' },
  { id: 'stats', label: 'Stats' },
  { id: 'code', label: 'Code' },
];
export const isTab = (v: string | null): v is TabId => TABS.some((t) => t.id === v);

/** Which clip set plays and why: the demo's animation note, word for word. */
export function animNote(row: AvatarRow, clips: ClipsInfo, anim: AnimState): string {
  const info = clips.clips.find((c) => c.name === anim.clip);
  const { skeleton, scale } = clips;
  const parts: string[] = [];
  if (clips.own) parts.push(`${skeleton === 'female' ? 'Female' : 'Male'} clips, made on this skeleton.`);
  else if (row.age === 'child') parts.push(`No child clips: the ${skeleton} set, hips scaled to ${Math.round(scale * 100)} %.`);
  else parts.push(`The ${skeleton} set, hips scaled to ${Math.round(scale * 100)} %.`);
  if (info?.speed) parts.push(`Walks at ${(info.speed * scale).toFixed(2)} m/s.`);
  if (info?.rootMotion === 'xyz') parts.push('Moves the hips in height too.');
  return parts.join(' ');
}

export interface PanelProps {
  row: AvatarRow | null;
  lod: Lod;
  onLod: (lod: Lod) => void;
  talking: boolean;
  canTalk: boolean;
  onTalk: () => void;
  autoRotate: boolean;
  onAutoRotate: () => void;
  lighting: LightingName;
  onLighting: (name: LightingName) => void;
  view: View;
  onView: (view: View) => void;
  loaded: Loaded | null;
  loading: boolean;
  anim: AnimState;
  onCategory: (category: string) => void;
  /** `again`: a click on the clip already playing. */
  onClip: (name: string, again?: boolean) => void;
  onLoop: () => void;
  onInPlace: () => void;
  onPause: () => void;
  onFade: (fade: number) => void;
  weights: ReadonlyMap<string, number>;
  onWeight: (name: string, weight: number) => void;
  onResetFace: () => void;
  tab: TabId;
  onTab: (tab: TabId) => void;
}

export function ViewerPanel(p: PanelProps) {
  const { row, lod } = p;
  const id = useId();
  const tabRefs = useRef(new Map<TabId, HTMLButtonElement>());

  // Tabs: arrow keys move between them (roving tabindex), Home and End jump.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.findIndex((t) => t.id === p.tab);
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const tab = TABS[next]!.id;
    p.onTab(tab);
    tabRefs.current.get(tab)?.focus();
  };

  const morphCount = p.loaded?.morphNames.length ?? 0;
  const panelId = `${id}-panel-${p.tab}`;

  return (
    <aside className="panel" aria-label="Avatar controls">
      <div className="panel-head">
        <h2 id="viewer-title">{row?.name ?? ' '}</h2>
        {row && (
          <p className="tags">
            <span className="tag">{cap(row.age)}</span>
            {row.gender && <span className="tag">{cap(row.gender)}</span>}
            <span className="tag tag-profession">{row.profession}</span>
          </p>
        )}
      </div>

      <section className="settings" aria-label="View settings">
        <fieldset className="lods">
          <legend>Level of detail</legend>
          <div className="seg">
            {(row?.lods ?? []).map((l) => (
              <span key={l}>
                <input
                  type="radio"
                  name={`${id}-lod`}
                  id={`${id}-lod-${l}`}
                  value={l}
                  checked={l === lod}
                  onChange={() => p.onLod(l)}
                />
                <label htmlFor={`${id}-lod-${l}`}>
                  <span className="seg-name">{l}</span>
                  <span className="seg-size">{fmtMB(row?.levels[l]?.bytes ?? 0)}</span>
                </label>
              </span>
            ))}
          </div>
        </fieldset>

        <div className="row-controls">
          <button
            type="button"
            className="btn btn-toggle"
            id="talk"
            aria-pressed={p.talking}
            disabled={!p.canTalk}
            onClick={p.onTalk}
          >
            {p.talking ? 'Stop talking' : 'Talk'}
          </button>
          <button type="button" className="btn btn-toggle" id="rotate" aria-pressed={p.autoRotate} onClick={p.onAutoRotate}>
            Auto-rotate
          </button>
        </div>
        <div className="select-pair">
          <label className="inline-select">
            <span>Lighting</span>
            <select
              id="lighting"
              value={p.lighting}
              onChange={(e) => isLighting(e.target.value) && p.onLighting(e.target.value)}
            >
              {Object.entries(LIGHTING).map(([value, l]) => (
                <option key={value} value={value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-select">
            <span>Camera</span>
            <select id="view" value={p.view} onChange={(e) => p.onView(e.target.value as View)}>
              {VIEWS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <div className="tabs">
        <div className="tablist" role="tablist" aria-label="Avatar details">
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                if (el) tabRefs.current.set(t.id, el);
                else tabRefs.current.delete(t.id);
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${t.id}`}
              aria-controls={p.tab === t.id ? panelId : undefined}
              aria-selected={p.tab === t.id}
              tabIndex={p.tab === t.id ? 0 : -1}
              onClick={() => p.onTab(t.id)}
              onKeyDown={onTabKey}
              data-tab={t.id}
            >
              {t.label}
              {t.id === 'face' && morphCount > 0 && <span className="tab-count">{morphCount}</span>}
            </button>
          ))}
        </div>
        <div className="tabpanel" role="tabpanel" id={panelId} aria-labelledby={`${id}-tab-${p.tab}`} tabIndex={0}>
          {p.tab === 'animation' && <AnimationTab {...p} />}
          {p.tab === 'face' && <FaceTab {...p} />}
          {p.tab === 'stats' && (
            <StatsPattern
              stats={p.loaded?.stats ?? null}
              loading={p.loading}
              lod={lod}
              levels={(row?.lods ?? []).map((l) => ({
                lod: l,
                bytes: row?.levels[l]?.bytes ?? 0,
                triangles: row?.levels[l]?.triangles ?? null,
                morphTargets: row?.levels[l]?.morphTargets ?? null,
              }))}
            />
          )}
          {p.tab === 'code' && <CodeTab {...p} />}
        </div>
      </div>
    </aside>
  );
}

// ---------- Animation ----------

function AnimationTab(p: PanelProps) {
  const id = useId();
  const clips = p.loaded?.clips ?? null;
  if (!p.row || !clips) {
    return <p className="hint">{p.loading ? 'Loading the clips…' : 'No clips for this avatar.'}</p>;
  }
  const categories = CATEGORIES.filter((c) => clips.clips.some((x) => x.category === c));
  const inCategory = clips.clips.filter((x) => x.category === p.anim.category);
  return (
    <div className="anim">
      <div className="chips" role="radiogroup" aria-label="Animation category" id="anim-cats">
        {categories.map((c) => (
          <span key={c}>
            <input
              type="radio"
              name={`${id}-cat`}
              id={`${id}-cat-${c}`}
              value={c}
              checked={c === p.anim.category}
              onChange={() => p.onCategory(c)}
            />
            <label htmlFor={`${id}-cat-${c}`}>{cap(c)}</label>
          </span>
        ))}
      </div>
      <div className="chips chips-clips" role="radiogroup" aria-label="Animation" id="anim-clips">
        {inCategory.map((c) => (
          <span key={c.name}>
            <input
              type="radio"
              name={`${id}-clip`}
              id={`${id}-clip-${c.name}`}
              value={c.name}
              checked={c.name === p.anim.clip}
              // a click on the clip playing, a play-once one, plays it again
              onClick={() => c.name === p.anim.clip && p.onClip(c.name, true)}
              onChange={() => p.onClip(c.name)}
            />
            <label htmlFor={`${id}-clip-${c.name}`}>{c.name}</label>
          </span>
        ))}
      </div>
      <div className="row-controls anim-controls">
        <button type="button" className="btn btn-toggle btn-small" id="anim-loop" aria-pressed={p.anim.loop} onClick={p.onLoop}>
          Loop
        </button>
        <button type="button" className="btn btn-toggle btn-small" id="anim-inplace" aria-pressed={p.anim.inPlace} onClick={p.onInPlace}>
          In place
        </button>
        <button type="button" className="btn btn-toggle btn-small" id="anim-pause" aria-pressed={p.anim.paused} onClick={p.onPause}>
          Pause
        </button>
        <label className="inline-select">
          <span>Crossfade</span>
          <select id="anim-fade" value={String(p.anim.fade)} onChange={(e) => p.onFade(Number(e.target.value))}>
            {FADES.map((f) => (
              <option key={f.value} value={String(f.value)}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="hint" id="anim-note" aria-live="polite">
        {animNote(p.row, clips, p.anim)}
      </p>
    </div>
  );
}

// ---------- Face ----------

const wideQuery = '(min-width: 861px)';

function FaceTab(p: PanelProps) {
  const id = useId();
  const groups = groupMorphs(p.loaded?.morphNames ?? []);
  // Visemes open; the 52 ARKit shapes too where there is room for them.
  const [wide] = useState(() => matchMedia(wideQuery).matches);
  if (groups.length === 0) return <p className="hint">{p.loading ? 'Loading…' : 'This avatar has no face shapes.'}</p>;
  return (
    <div className="face">
      <div className="face-tools">
        <p className="hint">Drag a slider, or press Talk.</p>
        <button type="button" className="btn btn-ghost btn-small" id="reset" onClick={p.onResetFace}>
          Reset face
        </button>
      </div>
      <div id="morphs">
        {groups.map((g) => (
          <details key={g.key} className="morph-group" open={g.key === 'visemes' || (g.key === 'arkit' && wide)} data-group={g.key}>
            <summary>
              {g.label} <span className="muted">({g.names.length})</span>
            </summary>
            <div className="morph-list">
              {g.names.map((name) => {
                const value = p.weights.get(name) ?? 0;
                const inputId = `${id}-m-${name}`;
                return (
                  <div className="morph" key={name}>
                    <label htmlFor={inputId} title={name}>
                      {morphLabel(name)}
                    </label>
                    <input
                      type="range"
                      id={inputId}
                      min={0}
                      max={1}
                      step={0.01}
                      value={value}
                      data-morph={name}
                      onChange={(e) => p.onWeight(name, Number(e.target.value))}
                    />
                    <output htmlFor={inputId}>{value.toFixed(2)}</output>
                  </div>
                );
              })}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

// ---------- Code ----------

function CodeTab(p: PanelProps) {
  const { row, lod, loaded, anim } = p;
  if (!row) return null;
  const clips = loaded?.clips;
  return (
    <div className="code-tab">
      <h3>Load it in your app</h3>
      <CodeBlock id="snippet" label="Code to load this avatar" text={snippet(row.id, lod)} />
      <p className="hint">
        Serve the <code>.glb</code> files from <code>/avatars/</code>, or change the path.
      </p>
      {clips && (
        <>
          <h3>Play this clip</h3>
          <CodeBlock
            id="clip-snippet"
            label="Code to play this clip"
            text={clipSnippet({
              clip: anim.clip,
              loop: anim.loop,
              inPlace: anim.inPlace,
              fade: anim.fade,
              skeleton: clips.skeleton,
              ownSkeleton: clips.own,
            })}
          />
          <p className="hint">
            The clips are in <code>animations/</code>, one file per skeleton.
          </p>
        </>
      )}
    </div>
  );
}

function CodeBlock({ id, label, text }: { id: string; label: string; text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const codeRef = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      // No clipboard access: select the code for Ctrl+C.
      const code = codeRef.current;
      const selection = getSelection();
      if (code && selection) {
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setState('manual');
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 1600);
  };

  return (
    <div className="code">
      <button type="button" className="btn btn-small" data-copy={id} onClick={copy}>
        {state === 'copied' ? 'Copied' : state === 'manual' ? 'Press Ctrl+C' : 'Copy'}
      </button>
      <span className="visually-hidden" role="status">
        {state === 'copied' ? 'Code copied' : ''}
      </span>
      <pre tabIndex={0} aria-label={label}>
        <code ref={codeRef} id={id}>
          {text}
        </code>
      </pre>
    </div>
  );
}
