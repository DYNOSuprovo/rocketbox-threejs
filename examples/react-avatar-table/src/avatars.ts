// The avatar list, from the release manifest (index.json) next to the files,
// and the pure helpers the viewer panel shares with the main demo
// (demo/avatars.js): levels, URL options, face shape groups, the talk loop
// and the code snippet.

/** Where the files are served from: ?base=<url>, else VITE_AVATAR_BASE, else ./avatars/. */
export const AVATAR_BASE = withSlash(
  new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('base') ??
    (import.meta.env ? import.meta.env.VITE_AVATAR_BASE : undefined) ??
    './avatars/',
);

function withSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

export type Gender = 'female' | 'male';
export type Lod = 'high' | 'mid' | 'low' | 'full';

export const LOD_ORDER: readonly Lod[] = ['high', 'mid', 'low', 'full'];
export const DEFAULT_LOD: Lod = 'mid';
export const isLod = (value: string | null): value is Lod => LOD_ORDER.includes(value as Lod);

/** One level of one avatar, as the manifest lists it. */
export interface LevelInfo {
  file: string;
  bytes: number;
  gzipBytes: number | null;
  triangles: number | null;
  morphTargets: number | null;
  /** Number of textures in the file. */
  textures: number | null;
}

/** One row of the table. */
export interface AvatarRow {
  id: string;
  /** "Business_Female_01" → "Business Female 01". */
  name: string;
  gender: Gender | null;
  age: string;
  /** The profession, or "Everyday" for everyday clothes (the demo's "Everyday (none)" filter). */
  profession: string;
  /** The levels this avatar has, in LOD_ORDER. */
  lods: Lod[];
  levels: Partial<Record<Lod, LevelInfo>>;
  bones: number | null;
  /** Size of the mid-level .glb, in bytes. */
  midBytes: number;
  thumbnail: string;
}

interface ManifestLevel {
  file?: string;
  bytes?: number;
  gzipBytes?: number;
  triangles?: number;
  morphTargets?: number;
  textures?: number;
}

interface ManifestAvatar {
  id: string;
  gender?: string | null;
  age?: string | null;
  profession?: string | null;
  bones?: number;
  thumbnail?: { file?: string } | null;
  levels?: Partial<Record<Lod, ManifestLevel>>;
}

export const EVERYDAY = 'Everyday';

/** "female" → "Female": the demo gallery's Age · Gender · Profession labels. */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : null);

/**
 * Why the avatar list did not load: there is no index.json (`missing`), or
 * there is one that cannot be used (`unreadable`); the message names it.
 */
export class AvatarListError extends Error {
  readonly kind: 'missing' | 'unreadable';
  constructor(kind: 'missing' | 'unreadable', message: string) {
    super(message);
    this.name = 'AvatarListError';
    this.kind = kind;
  }
}

export async function loadAvatarRows(signal?: AbortSignal): Promise<AvatarRow[]> {
  const url = `${AVATAR_BASE}index.json`;
  const response = await fetch(url, signal ? { signal } : {});
  if (!response.ok) {
    // This project's dev server says in plain text which file it means.
    const said = response.headers.get('content-type')?.startsWith('text/plain') ? (await response.text()).trim() : '';
    throw new AvatarListError(response.status === 404 ? 'missing' : 'unreadable', said || `${url}: HTTP ${response.status}`);
  }
  let manifest: { avatars?: ManifestAvatar[] } | null;
  try {
    manifest = (await response.json()) as { avatars?: ManifestAvatar[] } | null;
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new AvatarListError('unreadable', `${url} is not JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  const avatars = manifest?.avatars;
  if (!Array.isArray(avatars)) throw new AvatarListError('unreadable', `${url} has no "avatars" list`);
  const rows = avatars
    .map((a): AvatarRow => {
      const levels: Partial<Record<Lod, LevelInfo>> = {};
      for (const lod of LOD_ORDER) {
        const l = a.levels?.[lod];
        if (!l) continue;
        levels[lod] = {
          file: l.file ?? `${a.id}.${lod}.glb`,
          bytes: l.bytes ?? 0,
          gzipBytes: num(l.gzipBytes),
          triangles: num(l.triangles),
          morphTargets: num(l.morphTargets),
          textures: num(l.textures),
        };
      }
      return {
        id: a.id,
        name: a.id.replace(/_/g, ' '),
        gender: a.gender === 'female' || a.gender === 'male' ? a.gender : null,
        age: a.age ?? 'adult',
        profession: a.profession ?? EVERYDAY,
        lods: LOD_ORDER.filter((lod) => levels[lod]),
        levels,
        bones: num(a.bones),
        midBytes: levels.mid?.bytes ?? 0,
        thumbnail: AVATAR_BASE + (a.thumbnail?.file ?? `thumbs/${a.id}.webp`),
      };
    })
    .filter((r) => r.lods.length > 0);
  // e.g. only the thumbnails zip was unzipped: the list is there, the .glb files are not
  if (rows.length === 0 && avatars.length > 0) {
    throw new AvatarListError('unreadable', `${url} lists ${avatars.length} avatars, but no .glb file of any of them is there.`);
  }
  return rows;
}

/** The level a URL asks for, falling back to what the avatar has (the demo's resolveRequest). */
export function resolveLod(row: AvatarRow, asked: string | null): Lod {
  if (isLod(asked) && row.lods.includes(asked)) return asked;
  return row.lods.includes(DEFAULT_LOD) ? DEFAULT_LOD : (row.lods[0] ?? DEFAULT_LOD);
}

/**
 * Avatars whose name, gender, age or profession has a word starting with each
 * search word, so "male" does not match "female" while "busi" still finds
 * Business. Used by both the table and the palette so they stay in step.
 */
export function filterAvatars<T extends Pick<AvatarRow, 'name' | 'gender' | 'age' | 'profession'>>(
  rows: readonly T[],
  query: string,
): T[] {
  const queryWords = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (queryWords.length === 0) return [...rows];
  return rows.filter((row) => {
    const words = [row.name, row.gender, row.age, row.profession].filter(Boolean).join(' ').toLowerCase().split(/\s+/);
    return queryWords.every((w) => words.some((x) => x.startsWith(w)));
  });
}

/** 1284072 → "1.3 MB" (the table). */
export function formatBytes(bytes: number): string {
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

/** 1284072 → "1.22 MB" (the viewer, as in the demo). */
export const fmtMB = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;
export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-GB');

// ---------- URL options (the demo's animParams) ----------

/** True for a switch parameter that says off: 0, false, off or no (any case). */
export const paramOff = (value: string | null) => typeof value === 'string' && /^(0|false|off|no)$/i.test(value.trim());

export type View = 'body' | 'face' | 'back' | 'side';
export const VIEWS: readonly { value: View; label: string }[] = [
  { value: 'body', label: 'Body' },
  { value: 'face', label: 'Face' },
  { value: 'back', label: 'Back' },
  { value: 'side', label: 'Side' },
];
export const isView = (v: string | null): v is View => VIEWS.some((x) => x.value === v);

/** The face shape names a URL may set (`?AK_25_JawOpen=0.4`). */
export const MORPH_PARAM = /^(AK|AA_VI|AU|SR|HB)_/;

// ---------- face shapes ----------

export interface MorphGroup {
  key: string;
  label: string;
  names: string[];
}

// Face shape sets by name prefix, in the order the panel shows them.
const MORPH_GROUPS: readonly { key: string; label: string; test: (n: string) => boolean }[] = [
  { key: 'visemes', label: 'Visemes', test: (n) => n.startsWith('AA_VI_') },
  { key: 'arkit', label: 'ARKit', test: (n) => n.startsWith('AK_') },
  { key: 'facs', label: 'FACS', test: (n) => n.startsWith('AU_') },
  { key: 'sranipal', label: 'SRanipal', test: (n) => n.startsWith('SR_') },
  { key: 'extras', label: 'Extras', test: (n) => n.startsWith('HB_') },
];

/** Groups morph target names into the sets above; names in no set are left out. */
export function groupMorphs(names: readonly string[]): MorphGroup[] {
  return MORPH_GROUPS.map((g) => ({ key: g.key, label: g.label, names: names.filter(g.test) })).filter(
    (g) => g.names.length > 0,
  );
}

/** "AK_25_JawOpen" → "Jaw open", "AA_VI_10_aa" → "aa", "SR_01_Cheek_Puff_Left" → "Cheek puff left". */
export function morphLabel(name: string): string {
  const bare = name.replace(/^(AA_VI|AK|AU|SR|HB)_\d+_?/, '');
  if (name.startsWith('AA_VI_')) return bare;
  const words = bare
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// A fake lip sync: viseme names per "syllable" of a short phrase, looped.
export const TALK_SEQUENCE = [
  'AA_VI_09_RR', 'AA_VI_13_O', 'AA_VI_05_KK', 'AA_VI_11_E', 'AA_VI_03_TH', 'AA_VI_08_nn',
  'AA_VI_00_Sil', 'AA_VI_01_PP', 'AA_VI_10_aa', 'AA_VI_07_SS', 'AA_VI_12_I', 'AA_VI_02_FF',
  'AA_VI_14_U', 'AA_VI_04_DD', 'AA_VI_06_CH', 'AA_VI_10_aa', 'AA_VI_00_Sil',
];

// ---------- the code to copy ----------

const q = (s: string) => `'${s}'`;

/** A copy-paste snippet that loads this avatar with the library: the main demo's, word for word. */
export function snippet(id: string, lod: Lod): string {
  const load = `const avatar = await loadAvatar({ id: ${q(id)}, lod: ${q(lod)}, baseUrl: '/avatars/' });`;
  return `import * as THREE from 'three';
import { loadAvatar } from 'rocketbox-threejs';

const scene = new THREE.Scene();
${load}
scene.add(avatar.scene);

// Face shapes: ARKit and visemes, by name.
avatar.setMorph('AK_25_JawOpen', 0.3);
avatar.setMorph('AA_VI_13_O', 0.6);

// When you are done: frees its geometry, materials and textures.
avatar.dispose();`;
}

export interface ClipSnippetState {
  clip: string;
  loop: boolean;
  inPlace: boolean;
  fade: number;
  /** The clip set that plays: the avatar's own skeleton, or its gender's. */
  skeleton: Gender;
  /** False when the set was made on another skeleton (children): clipFor scales the hips. */
  ownSkeleton: boolean;
}

/** The lines that play the clip shown now on the avatar of `snippet`. */
export function clipSnippet(s: ClipSnippetState): string {
  const why = s.ownSkeleton
    ? `// The ${s.skeleton} clips, made on this skeleton.`
    : `// The ${s.skeleton} clips; clipFor scales the hips to this body.`;
  const options = [`fade: ${s.fade}`, `loop: ${s.loop}`, `inPlace: ${s.inPlace}`].join(', ');
  return `import { AvatarAnimator, clipSetUrl, loadClipSet } from 'rocketbox-threejs';

${why}
const clips = await loadClipSet(clipSetUrl(${q(s.skeleton)}, '/avatars/animations/'));
const animator = new AvatarAnimator(avatar);
animator.play(clips.clipFor(${q(s.clip)}, avatar), { ${options} });

// Every frame, with the seconds since the last one:
animator.update(delta);

// When you are done:
animator.dispose();`;
}
