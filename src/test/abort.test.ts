import { LoadingManager, type Mesh } from 'three';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadAvatar, loadClipSet } from '../lib/index.js';
import { buildFixtureGlb } from './fixture.js';

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const isAbortError = (e: unknown) => e instanceof Error && e.name === 'AbortError';

/**
 * A `fetch` that answers with `body` once `gate` opens, and rejects with the
 * signal's reason when the request is aborted first, as browsers do.
 */
function stubFetch(body: () => ArrayBuffer, gate: Promise<void> = Promise.resolve(), status = 200) {
  const requests: { url: string; init: RequestInit }[] = [];
  const fetch = vi.fn(
    (url: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        requests.push({ url, init });
        const signal = init.signal as AbortSignal;
        if (signal.aborted) return reject(signal.reason);
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        void gate.then(() => {
          const bytes = body();
          resolve(
            new Response(status === 200 ? bytes : 'Not Found', {
              status,
              headers: { 'Content-Length': String(bytes.byteLength) },
            }),
          );
        });
      }),
  );
  vi.stubGlobal('fetch', fetch);
  return { fetch, requests };
}

/** A real GLTFLoader whose parse waits for `gate`, reporting each parsed glTF. */
function slowParser(gate: Promise<void>, parsed: (gltf: GLTF) => void = () => {}) {
  const loader = new GLTFLoader();
  const parse = loader.parseAsync.bind(loader);
  loader.parseAsync = async (data, path) => {
    await gate;
    const gltf = await parse(data, path);
    parsed(gltf);
    return gltf;
  };
  return loader;
}

/** Collects the names of the geometries freed in a parsed scene. */
function watchGeometries(gltf: GLTF, freed: string[]): void {
  gltf.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh) mesh.geometry.addEventListener('dispose', () => freed.push(mesh.name));
  });
}

/** Node has no ProgressEvent; browsers do. */
function stubProgressEvent() {
  if (typeof globalThis.ProgressEvent === 'function') return;
  vi.stubGlobal(
    'ProgressEvent',
    class extends Event {
      readonly loaded: number;
      readonly total: number;
      readonly lengthComputable: boolean;
      constructor(type: string, init: ProgressEventInit) {
        super(type);
        this.loaded = init.loaded ?? 0;
        this.total = init.total ?? 0;
        this.lengthComputable = init.lengthComputable ?? false;
      }
    },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadAvatar with a signal', () => {
  it('rejects at once with an AbortError when the signal is already aborted', async () => {
    const loadAsync = vi.fn();
    const error = await loadAvatar('/a.glb', {
      loader: { loadAsync } as unknown as GLTFLoader,
      signal: AbortSignal.abort(),
    }).catch((e: unknown) => e);
    expect(isAbortError(error)).toBe(true);
    expect(loadAsync).not.toHaveBeenCalled();
  });

  it('fetches with the loader settings and loads as before when not aborted', async () => {
    const { requests } = stubFetch(() => buildFixtureGlb());
    const manager = new LoadingManager();
    manager.setURLModifier((url) => url.replace('/cdn/', '/mirror/'));
    const started = vi.fn();
    const ended = vi.fn();
    manager.itemStart = started;
    manager.itemEnd = ended;
    const loader = new GLTFLoader(manager).setPath('https://x.test/cdn/');
    loader.setRequestHeader({ 'X-Key': 'k' });
    const progress = vi.fn();
    stubProgressEvent();
    const avatar = await loadAvatar('a.glb', { loader, signal: new AbortController().signal, onProgress: progress });
    expect(avatar.skinnedMeshes.length).toBeGreaterThan(0);
    expect(requests[0]?.url).toBe('https://x.test/mirror/a.glb');
    expect(new Headers(requests[0]?.init.headers).get('X-Key')).toBe('k');
    expect(progress).toHaveBeenCalled();
    expect(progress.mock.calls.at(-1)?.[0]).toMatchObject({ loaded: buildFixtureGlb().byteLength });
    expect(started).toHaveBeenCalledOnce();
    expect(ended).toHaveBeenCalledOnce();
    avatar.dispose();
  });

  it('reports progress where there is no ProgressEvent (Node)', async () => {
    stubFetch(() => buildFixtureGlb());
    vi.stubGlobal('ProgressEvent', undefined);
    const progress = vi.fn();
    const avatar = await loadAvatar('a.glb', {
      loader: new GLTFLoader(),
      signal: new AbortController().signal,
      onProgress: progress,
    });
    expect(progress.mock.calls.at(-1)?.[0]).toMatchObject({
      type: 'progress',
      lengthComputable: true,
      loaded: buildFixtureGlb().byteLength,
      total: buildFixtureGlb().byteLength,
    });
    avatar.dispose();
  });

  it('stops the download when aborted', async () => {
    const { requests } = stubFetch(() => buildFixtureGlb(), new Promise(() => {}));
    const controller = new AbortController();
    const loading = loadAvatar('/a.glb', { loader: new GLTFLoader(), signal: controller.signal });
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    controller.abort();
    const error = await loading.catch((e: unknown) => e);
    expect(isAbortError(error)).toBe(true);
    expect((requests[0]?.init.signal as AbortSignal).aborted).toBe(true);
  });

  it('frees a file that was already being parsed', async () => {
    stubFetch(() => buildFixtureGlb());
    const parseGate = deferred();
    const freed: string[] = [];
    const parsedOnce = deferred<GLTF>();
    const loader = slowParser(parseGate.promise, (gltf) => {
      watchGeometries(gltf, freed);
      parsedOnce.resolve(gltf);
    });
    const controller = new AbortController();
    const loading = loadAvatar('/a.glb', { loader, signal: controller.signal });
    await new Promise((r) => setTimeout(r, 0));
    controller.abort(new DOMException('overtaken', 'AbortError'));
    const error = await loading.catch((e: unknown) => e);
    expect(error).toMatchObject({ name: 'AbortError', message: 'overtaken' });
    parseGate.resolve();
    await parsedOnce.promise;
    await vi.waitFor(() => expect(freed.length).toBeGreaterThan(0));
  });

  it('disposes an avatar a loader of its own delivers after the abort', async () => {
    const arrival = deferred<GLTF>();
    const loader = { loadAsync: vi.fn(() => arrival.promise) } as unknown as GLTFLoader;
    const controller = new AbortController();
    const loading = loadAvatar('/a.glb', { loader, signal: controller.signal });
    controller.abort();
    expect(isAbortError(await loading.catch((e: unknown) => e))).toBe(true);

    const gltf = await new GLTFLoader().parseAsync(buildFixtureGlb(), '');
    const freed: string[] = [];
    watchGeometries(gltf, freed);
    arrival.resolve(gltf);
    await vi.waitFor(() => expect(freed.length).toBeGreaterThan(0));
  });

  it('keeps the error hints for a failed fetch', async () => {
    stubFetch(() => new ArrayBuffer(0), Promise.resolve(), 404);
    const error = await loadAvatar('http://x.test/missing.glb', {
      loader: new GLTFLoader(),
      signal: new AbortController().signal,
    }).catch((e: unknown) => e);
    expect(error).toMatchObject({ message: expect.stringMatching(/missing\.glb.*Check the path/) });
    // the shape of three's HttpError, as a load without a signal gives
    expect((error as Error).cause).toMatchObject({ response: { status: 404 } });
  });

  it("keeps a subclass's own loadAsync: rejects at once and frees what it delivers later", async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const arrival = deferred<GLTF>();
    const seen: string[] = [];
    class Authed extends GLTFLoader {
      override loadAsync(url: string): Promise<GLTF> {
        seen.push(url);
        return arrival.promise;
      }
    }
    const controller = new AbortController();
    const loading = loadAvatar('/a.glb', { loader: new Authed(), signal: controller.signal });
    controller.abort();
    expect(isAbortError(await loading.catch((e: unknown) => e))).toBe(true);
    expect(seen).toEqual(['/a.glb']);
    expect(fetch).not.toHaveBeenCalled();
    const gltf = await new GLTFLoader().parseAsync(buildFixtureGlb(), '');
    const freed: string[] = [];
    watchGeometries(gltf, freed);
    arrival.resolve(gltf);
    await vi.waitFor(() => expect(freed.length).toBeGreaterThan(0));
  });

  it('ends the manager item on an abort without reporting an error', async () => {
    stubFetch(() => buildFixtureGlb(), new Promise(() => {}));
    const manager = new LoadingManager();
    const onError = vi.fn();
    const ended = vi.fn();
    manager.onError = onError;
    manager.itemEnd = ended;
    const controller = new AbortController();
    const loading = loadAvatar('/a.glb', { loader: new GLTFLoader(manager), signal: controller.signal });
    await new Promise((r) => setTimeout(r, 0));
    controller.abort();
    expect(isAbortError(await loading.catch((e: unknown) => e))).toBe(true);
    await vi.waitFor(() => expect(ended).toHaveBeenCalledWith('/a.glb'));
    expect(onError).not.toHaveBeenCalled();
  });

  it("stops with the LoadingManager's abort on three that has one", async () => {
    const manager = new LoadingManager() as LoadingManager & { abort?: () => void };
    if (typeof manager.abort !== 'function') return; // three before r179
    const { requests } = stubFetch(() => buildFixtureGlb(), new Promise(() => {}));
    const loading = loadAvatar('/a.glb', { loader: new GLTFLoader(manager), signal: new AbortController().signal });
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    manager.abort();
    const error = await loading.catch((e: unknown) => e);
    expect(error).toMatchObject({ message: expect.stringMatching(/could not load \/a\.glb/) });
    expect((requests[0]?.init.signal as AbortSignal).aborted).toBe(true);
  });
});

describe('loadClipSet with a signal', () => {
  const clipGlb = () => buildFixtureGlb({ clipExtras: true });

  it('one cancelled call leaves the shared load to the others', async () => {
    const gate = deferred();
    const { fetch } = stubFetch(clipGlb, gate.promise);
    const loader = new GLTFLoader();
    const url = '/animations/a.glb';
    const controller = new AbortController();
    const cancelled = loadClipSet(url, { loader, signal: controller.signal });
    const kept = loadClipSet(url, { loader, signal: new AbortController().signal });
    const plain = loadClipSet(url, { loader });
    controller.abort();
    expect(isAbortError(await cancelled.catch((e: unknown) => e))).toBe(true);
    gate.resolve();
    const set = await kept;
    expect(await plain).toBe(set);
    expect(set.names).toContain('walk');
    expect(await loadClipSet(url, { loader })).toBe(set);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('stops the download when every caller cancelled, and the next call starts afresh', async () => {
    const { requests } = stubFetch(clipGlb, new Promise(() => {}));
    const loader = new GLTFLoader();
    const url = '/animations/b.glb';
    const first = new AbortController();
    const second = new AbortController();
    const a = loadClipSet(url, { loader, signal: first.signal });
    const b = loadClipSet(url, { loader, signal: second.signal });
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    first.abort();
    expect((requests[0]?.init.signal as AbortSignal).aborted).toBe(false);
    second.abort();
    expect((requests[0]?.init.signal as AbortSignal).aborted).toBe(true);
    expect(isAbortError(await a.catch((e: unknown) => e))).toBe(true);
    expect(isAbortError(await b.catch((e: unknown) => e))).toBe(true);

    const { fetch } = stubFetch(clipGlb);
    const set = await loadClipSet(url, { loader, signal: new AbortController().signal });
    expect(set.names).toContain('walk');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('refuses an aborted signal without touching a cached set', async () => {
    const loadAsync = vi.fn(async () => new GLTFLoader().parseAsync(clipGlb(), ''));
    const loader = { loadAsync } as unknown as GLTFLoader;
    const url = '/animations/c.glb';
    const set = await loadClipSet(url, { loader });
    expect(isAbortError(await loadClipSet(url, { loader, signal: AbortSignal.abort() }).catch((e: unknown) => e))).toBe(
      true,
    );
    const late = new AbortController();
    expect(await loadClipSet(url, { loader, signal: late.signal })).toBe(set);
    late.abort(); // after the set arrived: the cache keeps it
    expect(await loadClipSet(url, { loader })).toBe(set);
    expect(loadAsync).toHaveBeenCalledOnce();
  });

  it('a cancelled call on a loader of another shape leaves the load to the others', async () => {
    const arrival = deferred<GLTF>();
    const loader = { loadAsync: vi.fn(() => arrival.promise) } as unknown as GLTFLoader;
    const url = '/animations/d.glb';
    const controller = new AbortController();
    const cancelled = loadClipSet(url, { loader, signal: controller.signal });
    const kept = loadClipSet(url, { loader });
    controller.abort();
    expect(isAbortError(await cancelled.catch((e: unknown) => e))).toBe(true);
    arrival.resolve(await new GLTFLoader().parseAsync(clipGlb(), ''));
    expect((await kept).names).toContain('walk');
  });
});
