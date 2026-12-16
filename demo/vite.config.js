import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { slimGalleryReport } from './gallery-report.mjs';

const here = import.meta.dirname;
const root = resolve(here, '..');
const out = resolve(root, 'out');
const dist = resolve(root, 'dist');

// Licence files the built site carries next to the avatars (the MIT notice
// must travel with them). Taken from out/ when the pipeline put them there,
// else from the repository root.
const NOTICES = ['LICENSE-ROCKETBOX.md', 'CREDITS.md'];
const noticePath = (name) => (existsSync(join(out, name)) ? join(out, name) : join(root, name));

// The thumbnails: the posed ones (out/thumbs-posed/, `node scripts/readme-images.mjs
// thumbs`) when they are there, else the build's upstream previews (out/thumbs/).
// The page asks for ./thumbs/<Name>.webp either way.
const thumbsDir = () => {
  const posed = join(out, 'thumbs-posed');
  return existsSync(posed) && statSync(posed).isDirectory() ? posed : join(out, 'thumbs');
};

// The gallery's metadata (category, gender, age, profession) comes from the
// pipeline's catalogue, slimmed to what the page shows: `virtual:catalog`.
function catalog() {
  const id = 'virtual:catalog';
  return {
    name: 'avatar-catalog',
    resolveId: (source) => (source === id ? `\0${id}` : null),
    load(source) {
      if (source !== `\0${id}`) return null;
      const file = join(root, 'pipeline', 'avatars.json');
      this.addWatchFile(file);
      const { avatars } = JSON.parse(readFileSync(file, 'utf8'));
      const slim = avatars.map(({ id: name, category, gender, age, profession }) => ({
        id: name,
        category,
        gender,
        age,
        profession,
      }));
      return `export default ${JSON.stringify(slim)};`;
    },
  };
}

// The demo serves the pipeline's output folder (out/) as its static files:
// /report.json, /<Name>.<lod>.glb, /thumbs/<Name>.webp and /animations/. The
// dev server serves report.json whole; a build writes a slim copy with only the
// fields the gallery and viewer read, and copies only those files, never
// out/raw (Blender's unoptimised exports, ~40 MB per avatar) or out/release.
function copyAvatars() {
  return {
    name: 'copy-avatars',
    apply: 'build',
    closeBundle() {
      mkdirSync(dist, { recursive: true });
      for (const name of NOTICES) copyFileSync(noticePath(name), join(dist, name));
      // The site shell at stable paths: the examples link to ../../favicon.svg,
      // and GitHub Pages serves 404.html for an address that is not there.
      for (const name of ['favicon.svg', '404.html']) copyFileSync(join(here, name), join(dist, name));
      if (!existsSync(out)) return;
      for (const name of readdirSync(out)) {
        const from = join(out, name);
        if (!statSync(from).isFile()) continue;
        if (name === 'report.json') {
          const report = slimGalleryReport(JSON.parse(readFileSync(from, 'utf8')));
          writeFileSync(join(dist, name), JSON.stringify(report));
        } else if (name.endsWith('.glb')) {
          copyFileSync(from, join(dist, name));
        }
      }
      // The shared animation clips (pipeline/build-anims.mjs): the two clip
      // sets and their index, never the raw per-clip exports.
      const anims = join(out, 'animations');
      if (existsSync(anims) && statSync(anims).isDirectory()) {
        mkdirSync(join(dist, 'animations'), { recursive: true });
        for (const name of readdirSync(anims)) {
          const from = join(anims, name);
          if (statSync(from).isFile() && (name.endsWith('.glb') || name === 'index.json')) {
            copyFileSync(from, join(dist, 'animations', name));
          }
        }
      }
      const thumbs = thumbsDir();
      if (existsSync(thumbs) && statSync(thumbs).isDirectory()) {
        mkdirSync(join(dist, 'thumbs'), { recursive: true });
        for (const name of readdirSync(thumbs)) {
          const from = join(thumbs, name);
          if (statSync(from).isFile() && name.endsWith('.webp')) copyFileSync(from, join(dist, 'thumbs', name));
        }
      }
    },
  };
}

// In development the licence files are served from the repository root, and
// /thumbs/ from thumbsDir(), and the example screenshots from examples/.
function serveNotices() {
  return {
    name: 'serve-notices',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\//, '');
        const thumb = /^thumbs\/([A-Za-z0-9_]+\.webp)$/.exec(name);
        if (thumb) {
          const file = join(thumbsDir(), thumb[1]);
          if (!existsSync(file)) return next();
          res.setHeader('Content-Type', 'image/webp');
          return createReadStream(file).pipe(res);
        }
        // The home page's example screenshots (../examples/<name>/screenshot.jpg,
        // which a build bundles into assets/).
        const shot = /^examples\/([a-z0-9-]+)\/screenshot\.jpg$/.exec(name);
        if (shot) {
          const file = join(root, 'examples', shot[1], 'screenshot.jpg');
          if (!existsSync(file)) return next();
          res.setHeader('Content-Type', 'image/jpeg');
          return createReadStream(file).pipe(res);
        }
        if (!NOTICES.includes(name)) return next();
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        createReadStream(noticePath(name)).pipe(res);
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  root: here,
  base: './',
  publicDir: command === 'serve' ? out : false,
  server: { port: 5173 },
  resolve: {
    // The loader library from this checkout's sources, so the demo always
    // runs the code next to it (no build:lib step needed).
    alias: { 'rocketbox-threejs': resolve(root, 'src/lib/index.ts') },
  },
  // three.js alone is ~680 kB minified; it loads only when the viewer opens.
  build: { outDir: dist, emptyOutDir: true, chunkSizeWarningLimit: 800 },
  plugins: [catalog(), copyAvatars(), serveNotices()],
}));
