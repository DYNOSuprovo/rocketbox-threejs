#!/usr/bin/env node
// Checks the Markdown files of the repository.
//
//   node scripts/check-docs.mjs                 relative links, anchors and the
//                                               translated READMEs (offline)
//   node scripts/check-docs.mjs --external      the http(s) links (network)
//
// Options:
//   --root <dir>      the repository to check (default: this one)
//   --config <file>   default: scripts/check-docs.config.json under the root
//   --report <file>   with --external: write the failures there as Markdown
//   --github <url>    with --external: where the repository's own pages are
//                     (default: https://github.com)
//   --strict          a translation that is behind the English README fails
//   --summary <file>  append the warnings there as Markdown (default:
//                     $GITHUB_STEP_SUMMARY when it is set)
//
// Offline it checks, for every Markdown file:
//   - a relative link or image points at a file or folder that exists, with
//     the same upper and lower case;
//   - an anchor (#section) exists in the file it points at, by GitHub's rules
//     for heading anchors;
//   - a reference link ([text][label]) has its definition;
// and, for every README.<language>.md next to README.md, section by section:
//   - what the translation has must be in the English file: its headings,
//     its code blocks (comments may be translated, the code may not), its
//     images and its link targets (in any order within a section). Anything
//     else fails;
//   - what the English file has and the translation lacks (a section, a code
//     block, an image, a link) is a warning: a translation may be behind.
//     With --strict it fails too.
//
// With --external, a link to this repository's compare, release, tree or
// blob page that names the tag of the version in package.json ("v" and the
// version) is skipped while that tag does not exist: the release notes link
// to it before the release is cut. One request lists the tags; once the tag
// is there, or when the tags cannot be read, the links are checked.
//
// Each finding is printed as "file:line: what is wrong". Exit code 1 when
// there is one, 2 for a wrong option.

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isMain } from '../pipeline/paths.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_CONFIG = {
  // Folders whose pages are published to a GitHub wiki: links between pages
  // are [[Page title]] or [text](Page-name), without ".md".
  wikiDirs: [],
  // The README the translations are compared with, and where they are.
  readme: 'README.md',
  // Differences a translation is allowed, each with a reason.
  translationAllow: [],
  // External links that are not requested, each with a reason.
  externalSkip: [],
};

// ---------------------------------------------------------------------------
// Markdown

const FENCE = /^(\s*(?:>\s?)*\s*)(`{3,}|~{3,})\s*([^`]*)$/;

/** GitHub's anchor for a heading: lower case, letters, marks, digits, "_" and "-" kept, spaces to "-". */
export function slugify(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-');
}

/**
 * `text` without what lies between each `open` and the next `close`, both
 * included. An `open` that is never closed stays.
 */
function withoutSpans(text, open, close, minInside = 0) {
  let out = '';
  let at = 0;
  for (;;) {
    const start = text.indexOf(open, at);
    if (start === -1) break;
    const end = text.indexOf(close, start + open.length);
    if (end === -1) break;
    if (end - start - open.length < minInside) {
      out += text.slice(at, start + open.length);
      at = start + open.length;
    } else {
      out += text.slice(at, start);
      at = end + close.length;
    }
  }
  return out + text.slice(at);
}

/** `text` without its HTML comments, also the ones that taking a comment out puts together. */
function withoutHtmlComments(text) {
  let body = text;
  for (;;) {
    const next = withoutSpans(body, '<!--', '-->');
    if (next === body) return body;
    body = next;
  }
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };

/** The text of a heading as GitHub renders it, without the Markdown and HTML around it. */
export function headingText(raw) {
  let s = raw;
  // images and links: keep the text. In the text a backslash takes the next
  // character with it, so each character can be read in one way only.
  for (let i = 0; i < 4; i += 1) {
    s = s.replace(/!?\[((?:[^[\]\\]|\\.)*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1').replace(/!?\[((?:[^[\]\\]|\\.)*)\]\[[^\]]*\]/g, '$1');
  }
  // tags: "<" up to the next ">", with something in between. What is left
  // holds no tag: a "<" stays only before ">" or when no ">" follows.
  s = withoutSpans(s, '<', '>', 1);
  s = s.replace(/`+/g, '');
  s = s.replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2');
  s = s.replace(/(?<![\p{L}\p{N}])([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}])/gu, '$2');
  s = s.replace(/~~(.+?)~~/g, '$1');
  // one pass: "&amp;lt;" is the text "&lt;", not "<"
  s = s.replace(/&(amp|lt|gt|quot|nbsp);/g, (_, name) => ENTITIES[name]);
  s = s.replace(/\\([!-/:-@[-`{-~])/g, '$1');
  return s.trim();
}

/** Replaces the code spans of a line with spaces, so that links inside them are not read. */
function blankCodeSpans(line) {
  return line.replace(/(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (m) => ' '.repeat(m.length));
}

/** The link destination that starts at `from` (just after "]("), or null. */
function readDestination(line, from) {
  let i = from;
  while (line[i] === ' ' || line[i] === '\t') i += 1;
  if (line[i] === '<') {
    const end = line.indexOf('>', i);
    return end === -1 ? null : line.slice(i + 1, end);
  }
  const start = i;
  let depth = 0;
  for (; i < line.length; i += 1) {
    const c = line[i];
    if (c === '\\') {
      i += 1;
    } else if (c === '(') {
      depth += 1;
    } else if (c === ')') {
      if (depth === 0) break;
      depth -= 1;
    } else if (c === ' ' || c === '\t') {
      break;
    }
  }
  if (i > line.length) return null;
  return line.slice(start, i);
}

/** Whether the "]" at `close` ends an image: its "[" has a "!" before it. */
function closesImage(line, close) {
  let depth = 0;
  for (let i = close - 1; i >= 0; i -= 1) {
    if (line[i] === ']') depth += 1;
    else if (line[i] === '[') {
      if (depth === 0) return line[i - 1] === '!';
      depth -= 1;
    }
  }
  return false;
}

/**
 * Reads what the checks need from a Markdown file.
 * Lines are counted from 1.
 */
export function parseMarkdown(text, { wiki = false } = {}) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const headings = [];
  const links = [];
  const codeBlocks = [];
  const anchors = new Set();
  const seen = new Map();
  const addHeading = (level, raw, line) => {
    const textOnly = headingText(raw);
    const base = slugify(textOnly);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const slug = n === 0 ? base : `${base}-${n}`;
    anchors.add(slug);
    headings.push({ level, text: textOnly, slug, line });
  };
  const addLink = (target, kind, line) => {
    const t = target.trim();
    if (t === '') return;
    links.push({ target: t, kind, line });
  };
  // [label]: definitions, and the [text][label] links that use them
  const refs = new Set();
  const refUses = [];

  let fence = null;
  let inComment = false;
  let previous = '';
  // An indented code block: lines of four spaces or a tab after a blank line,
  // outside a list (where that indentation continues an item).
  let afterBlank = true;
  let inIndented = false;
  let inList = false;
  for (let n = 0; n < lines.length; n += 1) {
    const lineNo = n + 1;
    let line = lines[n];

    if (fence) {
      const close = FENCE.exec(line);
      if (close && close[2][0] === fence.char && close[2].length >= fence.length && close[3].trim() === '') {
        codeBlocks.push({ lang: fence.lang, text: fence.body.join('\n'), line: fence.line });
        fence = null;
      } else {
        fence.body.push(line.slice(Math.min(fence.indent, line.length - line.trimStart().length)));
      }
      previous = '';
      continue;
    }
    const open = FENCE.exec(line);
    if (open && !inComment) {
      fence = { char: open[2][0], length: open[2].length, lang: open[3].trim().split(/\s+/)[0] ?? '', indent: open[1].length, body: [], line: lineNo };
      previous = '';
      continue;
    }

    // HTML comments, which may span lines
    if (inComment) {
      const end = line.indexOf('-->');
      if (end === -1) {
        previous = '';
        continue;
      }
      line = ' '.repeat(end + 3) + line.slice(end + 3);
      inComment = false;
    }
    line = line.replace(/<!--[\s\S]*?-->/g, (m) => ' '.repeat(m.length));
    const start = line.indexOf('<!--');
    if (start !== -1) {
      line = line.slice(0, start);
      inComment = true;
    }

    if (line.trim() === '') {
      afterBlank = true;
      previous = line;
      continue;
    }
    if (/^(?: {4}|\t)/.test(line) && !inList && (inIndented || afterBlank)) {
      inIndented = true;
      previous = '';
      continue;
    }
    inIndented = false;
    afterBlank = false;
    if (/^\s*(?:[-*+]|\d+[.)])\s/.test(line)) inList = true;
    else if (/^\S/.test(line)) inList = false;

    // headings
    const atx = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/.exec(line);
    if (atx) {
      addHeading(atx[1].length, atx[2] ?? '', lineNo);
    } else if (/^ {0,3}(=+|-+)[ \t]*$/.test(line) && previous.trim() !== '' && !/^\s*([|#>*+-]|\d+[.)])/.test(previous) && !/^ {0,3}(=+|-+)[ \t]*$/.test(previous)) {
      addHeading(line.trim()[0] === '=' ? 1 : 2, previous.trim(), lineNo - 1);
    }
    previous = line;

    const plain = blankCodeSpans(line);

    // ids that raw HTML sets
    for (const m of plain.matchAll(/<[a-zA-Z][^>]*?\s(?:id|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) anchors.add(m[1] ?? m[2]);

    // [text](target) and ![alt](target)
    // (their targets are then blanked, so that the scan for bare URLs below does not read them again)
    let rest = plain;
    const blank = (from, length) => {
      rest = rest.slice(0, from) + ' '.repeat(length) + rest.slice(from + length);
    };
    for (let at = plain.indexOf(']('); at !== -1; at = plain.indexOf('](', at + 2)) {
      const target = readDestination(plain, at + 2);
      if (target === null) continue;
      addLink(target, closesImage(plain, at) ? 'image' : 'link', lineNo);
      const from = plain.indexOf(target, at + 2);
      blank(from, target.length);
    }
    // [label]: target
    const ref = /^ {0,3}\[([^\]]+)\]:\s*(?:<([^>]*)>|(\S+))/.exec(plain);
    if (ref) {
      refs.add(refLabel(ref[1]));
      addLink(ref[2] ?? ref[3], 'link', lineNo);
      blank(0, ref[0].length);
    }
    // [text][label] and [label][]
    for (const m of plain.matchAll(/(?<![\p{L}\p{N}_\]])\[((?:[^[\]\\]|\\.)+)\]\[((?:[^[\]\\]|\\.)*)\]/gu)) {
      const label = m[2].trim() === '' ? m[1] : m[2];
      if (!label.startsWith('^')) refUses.push({ label, line: lineNo });
    }
    // href="…" and src="…"
    for (const m of plain.matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      addLink(m[2] ?? m[3], m[1] === 'src' ? 'image' : 'link', lineNo);
      blank(m.index, m[0].length);
    }
    // [[Page]] and [[text|Page]] in a wiki
    if (wiki) {
      for (const m of plain.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)) addLink((m[2] ?? m[1]).trim().replace(/ /g, '-'), 'wiki', lineNo);
    }
    // <https://…> and bare URLs
    for (const m of rest.matchAll(/https?:\/\/[^\s<>"'`\\]+/g)) {
      let url = m[0];
      // a bracket that closes something opened before the URL ends it
      let round = 0;
      let square = 0;
      for (let i = 0; i < url.length; i += 1) {
        const c = url[i];
        if (c === '(') round += 1;
        else if (c === '[') square += 1;
        else if ((c === ')' && (round -= 1) < 0) || (c === ']' && (square -= 1) < 0)) {
          url = url.slice(0, i);
          break;
        }
      }
      // and so does the punctuation of the sentence around it
      url = url.replace(/[.,;:!?*_~。、，！？：；）」』】]+$/u, '');
      const wide = url.search(/[。、，！？：；（）「」『』【】]/u);
      if (wide !== -1) url = url.slice(0, wide);
      addLink(url, 'link', lineNo);
    }
  }
  if (fence) codeBlocks.push({ lang: fence.lang, text: fence.body.join('\n'), line: fence.line });
  return { headings, links, codeBlocks, anchors, refs, refUses };
}

/** How GitHub matches a reference label: case and the amount of white space do not count. */
function refLabel(label) {
  return label.trim().replace(/\s+/g, ' ').toLowerCase();
}

// ---------------------------------------------------------------------------
// Files

const SKIP_DIRS = new Set(['.git', 'node_modules', 'out', 'cache', 'dist', 'coverage']);

function walk(root, dir, found) {
  for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir === '' ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(root, rel, found);
    } else if (/\.md$/i.test(entry.name)) {
      found.push(rel);
    }
  }
}

/** The Markdown files of the repository: what git tracks or would add; every .md when it is not a git checkout. */
export function listMarkdownFiles(root) {
  if (existsSync(path.join(root, '.git'))) {
    try {
      const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.md', '*.MD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      return out
        .split('\0')
        .filter((f) => f !== '' && existsSync(path.join(root, f)))
        .sort();
    } catch {
      // not a usable git checkout: fall through
    }
  }
  const found = [];
  walk(root, '', found);
  return found.sort();
}

const dirCache = new Map();
function entriesOf(dir) {
  let names = dirCache.get(dir);
  if (!names) {
    try {
      names = new Set(readdirSync(dir));
    } catch {
      names = new Set();
    }
    dirCache.set(dir, names);
  }
  return names;
}

/** Whether `rel` exists under `root` with exactly this spelling (macOS and Windows ignore case; GitHub does not). */
export function existsExactly(root, rel) {
  let dir = root;
  for (const part of rel.split('/')) {
    if (part === '' || part === '.') continue;
    if (!entriesOf(dir).has(part)) return false;
    dir = path.join(dir, part);
  }
  return true;
}

function isWikiPage(file, config) {
  const dir = path.posix.dirname(file);
  return config.wikiDirs.includes(dir) && path.posix.basename(file) !== 'README.md';
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

// On github.com a file is shown at /<owner>/<repo>/blob/<branch>/<path>, so a
// link that climbs two levels above the repository root lands on the
// repository's own pages: ../../issues from the root is /<owner>/<repo>/issues.
const GITHUB_ROUTES = new Set(['actions', 'blob', 'branches', 'commit', 'commits', 'compare', 'contributors', 'discussions', 'forks', 'graphs', 'issues', 'labels', 'milestones', 'network', 'projects', 'pull', 'pulls', 'pulse', 'releases', 'security', 'stargazers', 'tags', 'tree', 'watchers', 'wiki']);

/** Whether `dest` (normalised, starting with "../") is a page of the repository on github.com. */
export function isGithubRoute(dest) {
  const parts = dest.split('/');
  return parts.length >= 2 && parts[0] === '..' && parts[1] === '..' && (parts.length === 2 || parts[2] === '' || GITHUB_ROUTES.has(parts[2]));
}

// ---------------------------------------------------------------------------
// Relative links and anchors

/**
 * Checks every relative link and anchor of `files` (paths under `root`, with "/").
 * Returns findings: { file, line, message }.
 */
export function checkLocalLinks(root, files, config = DEFAULT_CONFIG) {
  dirCache.clear();
  const parsed = new Map();
  const parse = (file) => {
    if (!parsed.has(file)) parsed.set(file, parseMarkdown(readFileSync(path.join(root, file), 'utf8'), { wiki: isWikiPage(file, config) }));
    return parsed.get(file);
  };
  const findings = [];
  for (const file of files) {
    const doc = parse(file);
    const wiki = isWikiPage(file, config);
    for (const use of doc.refUses) {
      if (!doc.refs.has(refLabel(use.label))) findings.push({ file, line: use.line, message: `reference link "[${use.label}]": no "[${use.label}]: …" definition in this file` });
    }
    for (const link of doc.links) {
      const { target, line } = link;
      if (HAS_SCHEME.test(target) || target.startsWith('//')) continue;
      const hashAt = target.indexOf('#');
      const anchor = hashAt === -1 ? null : safeDecode(target.slice(hashAt + 1));
      let rawPath = hashAt === -1 ? target : target.slice(0, hashAt);
      const queryAt = rawPath.indexOf('?');
      if (queryAt !== -1) rawPath = rawPath.slice(0, queryAt);
      rawPath = safeDecode(rawPath);

      let dest = file;
      if (rawPath !== '') {
        const dir = path.posix.dirname(file);
        if (wiki && !rawPath.includes('/') && !/\.[A-Za-z0-9]+$/.test(rawPath)) {
          // a wiki page, named without ".md"
          dest = path.posix.join(dir, `${rawPath}.md`);
          if (!existsExactly(root, dest)) {
            findings.push({ file, line, message: `wiki link "${target}": no page ${dest}` });
            continue;
          }
        } else {
          dest = rawPath.startsWith('/') ? path.posix.normalize(rawPath.slice(1)) : path.posix.normalize(path.posix.join(dir, rawPath));
          if (isGithubRoute(dest)) continue; // not a file: nothing to check offline
          if (dest === '..' || dest.startsWith('../')) {
            findings.push({ file, line, message: `link "${target}" leaves the repository` });
            continue;
          }
          if (dest === '.') dest = '';
          dest = dest.replace(/\/$/, '');
          if (!existsExactly(root, dest)) {
            const wrongCase = existsSync(path.join(root, dest));
            findings.push({ file, line, message: wrongCase ? `link "${target}": ${dest} exists only with other upper or lower case` : `link "${target}": no file ${dest}` });
            continue;
          }
        }
      }
      if (anchor === null || anchor === '' || !/\.md$/i.test(dest)) continue;
      if (dest !== file && !statSync(path.join(root, dest)).isFile()) continue;
      const anchors = parse(dest).anchors;
      if (!anchors.has(anchor)) {
        const where = dest === file ? 'this file' : dest;
        const close = [...anchors].find((a) => a.toLowerCase() === anchor.toLowerCase());
        findings.push({ file, line, message: `anchor "#${anchor}": no such heading in ${where}${close ? ` (did you mean "#${close}"?)` : ''}` });
      }
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Translated READMEs

const HASH_COMMENT = new Set(['bash', 'sh', 'shell', 'zsh', 'console', 'yaml', 'yml', 'python', 'py', 'toml', 'ini', 'dockerfile']);
const SLASH_COMMENT = new Set(['js', 'jsx', 'ts', 'tsx', 'javascript', 'typescript', 'mjs', 'json', 'jsonc', 'c', 'cpp', 'java', 'css', 'glsl']);
const HTML_COMMENT = new Set(['html', 'xml', 'svg', 'vue']);

/**
 * A code block without its comments, one entry per line that still has code:
 * translations may translate the comments, not the code.
 */
export function codeWithoutComments(lang, text) {
  const l = lang.toLowerCase();
  if (l === '' || l === 'text' || l === 'txt') {
    // A listing: "name   what it is". The names in the first column must
    // match; the description, and how it wraps, is the translator's.
    return text
      .split('\n')
      .filter((line) => /^\S/.test(line))
      .map((line) => line.split(/\s+/)[0]);
  }
  let body = text;
  if (HTML_COMMENT.has(l) || SLASH_COMMENT.has(l)) body = withoutHtmlComments(body);
  if (SLASH_COMMENT.has(l) || HTML_COMMENT.has(l)) body = body.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  for (let line of body.split('\n')) {
    if (HASH_COMMENT.has(l)) line = line.replace(/(^|\s)#.*$/, '');
    if (SLASH_COMMENT.has(l) || HTML_COMMENT.has(l)) line = line.replace(/(^|\s)\/\/.*$/, '');
    line = line.replace(/\s+/g, ' ').trim();
    if (line !== '') out.push(line);
  }
  return out;
}

function translationFiles(root, config) {
  const dir = path.posix.dirname(config.readme);
  const base = path.posix.basename(config.readme, '.md');
  const pattern = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.[A-Za-z0-9-]+\\.md$`);
  return [...entriesOf(path.join(root, dir))]
    .filter((name) => pattern.test(name))
    .sort()
    .map((name) => (dir === '.' ? name : `${dir}/${name}`));
}

function isAllowed(config, file, message) {
  return config.translationAllow.some((rule) => (rule.file === undefined || rule.file === file) && message.includes(rule.message));
}

/**
 * The sections of a file: what stands before the first heading (level 0),
 * then one per heading, each with its links, images and code blocks.
 */
function sectionsOf(doc, isSwitcher) {
  const starts = [{ level: 0, text: '', slug: null, line: 0 }, ...doc.headings];
  return starts.map((h, i) => {
    const end = starts[i + 1]?.line ?? Infinity;
    const inside = (x) => x.line >= h.line && x.line < end;
    const links = doc.links.filter(inside);
    return {
      ...h,
      index: i,
      links: links.filter((l) => l.kind !== 'image' && !isSwitcher(l.target)),
      images: links.filter((l) => l.kind === 'image'),
      code: doc.codeBlocks.filter(inside).map((b) => {
        const lines = codeWithoutComments(b.lang, b.text);
        return { ...b, lines, key: `${b.lang}\n${lines.join('\n')}` };
      }),
    };
  });
}

/**
 * Pairs the sections of a translation with those of the English file: same
 * level, same order, and as much shared content (targets, code) as possible.
 * Returns pairs [englishIndex, translationIndex]; -1 where one has no counterpart.
 */
function alignSections(english, translation) {
  const marks = (s) => new Set([...s.links.filter((l) => !l.target.startsWith('#')).map((l) => l.target), ...s.images.map((l) => `!${l.target}`), ...s.code.map((c) => c.key)]);
  const a = english.map(marks);
  const b = translation.map(marks);
  const score = (i, j) => {
    if (english[i].level !== translation[j].level) return -Infinity;
    let shared = 0;
    for (const m of b[j]) if (a[i].has(m)) shared += 1;
    return 1 + shared;
  };
  const n = english.length;
  const m = translation.length;
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], score(i, j) + best[i + 1][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && score(i, j) + best[i + 1][j + 1] >= best[i][j]) {
      pairs.push([i, j]);
      i += 1;
      j += 1;
    } else if (j < m && (i === n || best[i][j + 1] >= best[i + 1][j])) {
      pairs.push([-1, j]);
      j += 1;
    } else {
      pairs.push([i, -1]);
      i += 1;
    }
  }
  return pairs;
}

/**
 * Compares each README.<language>.md with the English README, section by section.
 * Returns findings: { file, line, message, warning? }. A warning is something
 * the English file has and the translation lacks: the translation is behind.
 * Anything the translation has and the English file does not is a failure.
 */
export function checkTranslations(root, config = DEFAULT_CONFIG) {
  dirCache.clear();
  const english = config.readme;
  if (!existsExactly(root, english)) return [];
  const files = translationFiles(root, config);
  const all = [english, ...files];
  const read = (file) => parseMarkdown(readFileSync(path.join(root, file), 'utf8'));
  // A link to another language's README belongs to the language switcher.
  const isSwitcher = (target) => all.includes(target.split('#')[0]) && !target.startsWith('#');
  const source = read(english);
  const sourceSections = sectionsOf(source, isSwitcher);
  const sourceSwitcher = source.links.filter((l) => l.kind !== 'image' && isSwitcher(l.target));
  const findings = [];
  const add = (file, line, message, warning = false) => {
    if (!isAllowed(config, file, message)) findings.push(warning ? { file, line, message, warning: true } : { file, line, message });
  };
  const count = (list) => {
    const counts = new Map();
    for (const item of list) counts.set(item.target, (counts.get(item.target) ?? 0) + 1);
    return counts;
  };
  const name = (s) => (s.level === 0 ? 'the top of the file' : `"${s.text}"`);
  const everywhere = { link: count(sourceSections.flatMap((s) => s.links)), image: count(sourceSections.flatMap((s) => s.images)) };

  for (const file of files) {
    const doc = read(file);
    const sections = sectionsOf(doc, isSwitcher);
    const behind = (line, what) => add(file, line, `behind ${english}: ${what}`, true);

    // the language switcher
    const switcher = doc.links.filter((l) => l.kind !== 'image' && isSwitcher(l.target));
    for (const other of all.filter((f) => f !== file)) {
      if (!switcher.some((l) => l.target === path.posix.basename(other))) behind(1, `missing link to ${other} in the language switcher`);
    }
    if (!sourceSwitcher.some((l) => l.target === path.posix.basename(file))) add(english, 1, `no link to ${file} (the language switcher lists every translation)`);

    const pairs = alignSections(sourceSections, sections);
    // An anchor is compared by the heading it points at, since headings are
    // translated: "#schnellstart" stands for the English "#quick-start".
    const englishOf = new Map(pairs.filter(([i, j]) => i > 0 && j > 0).map(([i, j]) => [sections[j].slug, sourceSections[i].slug]));
    const ownAnchors = new Set(doc.headings.map((h) => h.slug));
    const keyOf = (link) => {
      if (!link.target.startsWith('#')) return link.target;
      const anchor = safeDecode(link.target.slice(1));
      return englishOf.has(anchor) ? `#${englishOf.get(anchor)}` : link.target;
    };
    // An anchor that matches no heading here is the link check's finding, not a difference.
    const comparable = (link) => !link.target.startsWith('#') || ownAnchors.has(safeDecode(link.target.slice(1)));

    let lastLine = 1;
    for (const [i, j] of pairs) {
      if (j === -1) {
        const s = sourceSections[i];
        behind(lastLine, `missing section "${s.text}", ${english}:${s.line}`);
        continue;
      }
      const mine = sections[j];
      lastLine = Math.max(1, mine.line);
      if (i === -1) {
        add(file, mine.line, `heading "${mine.text}" (level ${mine.level}) has no counterpart in ${english}`);
        continue;
      }
      const theirs = sourceSections[i];

      // links and images: the same targets, in any order
      for (const [what, got, want] of [
        ['link', mine.links.filter(comparable), theirs.links],
        ['image', mine.images, theirs.images],
      ]) {
        const wanted = count(want);
        const seen = new Map();
        for (const link of got) {
          const key = keyOf(link);
          seen.set(key, (seen.get(key) ?? 0) + 1);
          if (seen.get(key) <= (wanted.get(key) ?? 0)) continue;
          seen.set(key, seen.get(key) - 1);
          const shownAs = key === link.target ? key : `${link.target} (${english}: ${key})`;
          if (everywhere[what].has(key)) behind(link.line, `${what} to ${shownAs} is not, or not that often, in section ${name(theirs)}, ${english}:${Math.max(1, theirs.line)}`);
          else add(file, link.line, `${what} to ${shownAs} is not in ${english}`);
        }
        for (const link of want) {
          const left = seen.get(link.target) ?? 0;
          if (left > 0) seen.set(link.target, left - 1);
          else behind(lastLine, `missing ${what} to ${link.target}, ${english}:${link.line}`);
        }
      }

      // code blocks: those of the English section, in order; some may be missing
      let next = 0;
      for (const block of mine.code) {
        const at = theirs.code.findIndex((c, k) => k >= next && c.key === block.key);
        if (at !== -1) {
          for (const skipped of theirs.code.slice(next, at)) behind(block.line, `missing code block, ${english}:${skipped.line}`);
          next = at + 1;
          continue;
        }
        const other = theirs.code[next];
        if (!other) {
          add(file, block.line, `code block is not in section ${name(theirs)} of ${english}`);
        } else if (other.lang !== block.lang) {
          add(file, block.line, `code block is "${block.lang || 'plain'}"; ${english}:${other.line} is "${other.lang || 'plain'}"`);
          next += 1;
        } else {
          const k = other.lines.findIndex((line, x) => line !== block.lines[x]);
          const x = k === -1 ? other.lines.length : k;
          add(file, block.line, `code block differs from ${english}:${other.line} at its code line ${x + 1}: "${block.lines[x] ?? '(nothing)'}" instead of "${other.lines[x] ?? '(nothing)'}"`);
          next += 1;
        }
      }
      for (const skipped of theirs.code.slice(next)) behind(mine.code.at(-1)?.line ?? lastLine, `missing code block, ${english}:${skipped.line}`);
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// External links

/** Every http(s) link of `files`, each with the places that use it. */
export function collectExternalLinks(root, files, config = DEFAULT_CONFIG) {
  const byUrl = new Map();
  for (const file of files) {
    const doc = parseMarkdown(readFileSync(path.join(root, file), 'utf8'), { wiki: isWikiPage(file, config) });
    for (const link of doc.links) {
      if (!/^https?:\/\//i.test(link.target)) continue;
      const url = link.target.replace(/&amp;/g, '&');
      if (!byUrl.has(url)) byUrl.set(url, []);
      byUrl.get(url).push({ file, line: link.line });
    }
  }
  return byUrl;
}

export function skipReason(url, config = DEFAULT_CONFIG) {
  for (const rule of config.externalSkip) {
    if (url.startsWith(rule.prefix)) return rule.reason;
  }
  return null;
}

const NOT_TAGGED = 'skipped: not tagged yet';

/** "owner/name" from the `repository` of a package.json, or null. */
function githubSlug(repository) {
  const url = typeof repository === 'string' ? repository : repository?.url;
  const found = typeof url === 'string' ? /(?:^github:|github\.com[/:])([\w.-]+)\/([\w.-]+?)(?:\.git)?$/.exec(url) : null;
  return found ? `${found[1]}/${found[2]}` : null;
}

/**
 * The repository and the tag of its current version, { slug, tag }, from the
 * package.json at the root and, for the repository, those of its workspaces.
 * Null when either is not known.
 */
export function versionTag(root) {
  const read = (file) => {
    try {
      return JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      return null;
    }
  };
  const top = read(path.join(root, 'package.json'));
  if (typeof top?.version !== 'string' || !/^\d[\w.+-]*$/.test(top.version)) return null;
  const workspaces = Array.isArray(top.workspaces) ? top.workspaces.filter((w) => typeof w === 'string' && !/[*?]/.test(w)) : [];
  for (const pkg of [top, ...workspaces.map((w) => read(path.join(root, w, 'package.json')))]) {
    const slug = githubSlug(pkg?.repository);
    if (slug) return { slug, tag: `v${top.version}` };
  }
  return null;
}

/** Whether `url` is a compare, release, tree, blob or archive page of the repository `slug` that names `tag`. */
export function namesTag(url, { github = 'https://github.com', slug, tag }) {
  let parsed;
  let home;
  try {
    parsed = new URL(url);
    home = new URL(github);
  } catch {
    return false;
  }
  if (/\s/.test(url) || parsed.origin !== home.origin) return false;
  let parts;
  try {
    parts = parsed.pathname.split('/').slice(1).map(decodeURIComponent);
  } catch {
    return false;
  }
  if (`${parts[0]}/${parts[1]}`.toLowerCase() !== slug.toLowerCase()) return false;
  const [kind, a, b, c] = parts.slice(2);
  if (kind === 'compare') return parts.length === 4 && a.split(/\.{2,3}/).includes(tag);
  if (kind === 'releases') return (a === 'tag' || a === 'download') && b === tag;
  if (kind === 'tree' || kind === 'blob') return a === tag;
  if (kind === 'archive') return a === 'refs' && b === 'tags' && (c === `${tag}.zip` || c === `${tag}.tar.gz`);
  return false;
}

/**
 * Whether the repository has the tag: true, false, or null when its refs
 * cannot be read. One request, the one `git ls-remote` makes.
 */
async function tagExists({ github = 'https://github.com', slug, tag }, timeoutMs) {
  try {
    const response = await fetch(`${github.replace(/\/+$/, '')}/${slug}.git/info/refs?service=git-upload-pack`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'git/2.0 (docs-link-check)', accept: '*/*' },
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return null;
    }
    const text = await response.text();
    if (!text.includes('service=git-upload-pack')) return null;
    // a ref ends its line, or is followed by NUL (capabilities) or "^{}" (the commit of an annotated tag)
    return text.split(/[\n\0]/).some((line) => line.endsWith(` refs/tags/${tag}`) || line.endsWith(` refs/tags/${tag}^{}`));
  } catch {
    return null;
  }
}

/**
 * The URLs among `urls` that name the tag of the current version while the
 * repository does not have that tag yet. Empty when the tag exists, when it
 * cannot be told, or when no URL names it (then nothing is requested).
 */
export async function notTaggedYet(urls, root, { github = 'https://github.com', timeoutMs = 20000 } = {}) {
  const version = versionTag(root);
  if (!version) return new Set();
  const naming = [...urls].filter((url) => namesTag(url, { github, ...version }));
  if (naming.length === 0 || (await tagExists({ github, ...version }, timeoutMs)) !== false) return new Set();
  return new Set(naming);
}

async function requestOnce(url, timeoutMs) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'user-agent': 'docs-link-check (node)', accept: '*/*' },
  });
  await response.body?.cancel().catch(() => {});
  return response.status;
}

/**
 * Requests each URL once (again after a network error, a 429 or a 5xx).
 * Returns { url, places, status } for those that do not answer 2xx.
 */
export async function checkExternalLinks(byUrl, config = DEFAULT_CONFIG, { concurrency = 6, timeoutMs = 20000, retries = 2, retryDelayMs = 3000, log = () => {}, pending = new Set() } = {}) {
  const queue = [...byUrl.keys()].filter((url) => {
    const reason = skipReason(url, config) ?? (pending.has(url) ? NOT_TAGGED : null);
    if (reason) log(`skip  ${url}  (${reason})`);
    return !reason;
  });
  const failures = [];
  let next = 0;
  const worker = async () => {
    for (;;) {
      const url = queue[next];
      next += 1;
      if (url === undefined) return;
      let status = '';
      if (/\s/.test(url)) {
        // not requested: nothing a browser would follow, and nothing to quote in a report
        failures.push({ url, status: 'not a URL: it has white space', places: byUrl.get(url) });
        log(`FAIL  ${url}  not a URL: it has white space`);
        continue;
      }
      for (let attempt = 0; attempt <= retries; attempt += 1) {
        try {
          const code = await requestOnce(url, timeoutMs);
          status = code >= 200 && code < 300 ? 'ok' : `HTTP ${code}`;
          if (status === 'ok' || !(code === 429 || code >= 500)) break;
        } catch (error) {
          const cause = String(error?.cause?.code ?? error?.cause?.message ?? error?.name ?? 'error')
            .replace(/[^\w .:-]/g, '')
            .slice(0, 80);
          status = error?.name === 'TimeoutError' ? `no answer in ${timeoutMs / 1000} s` : `request failed (${cause})`;
        }
        if (attempt < retries) await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
      }
      log(`${status === 'ok' ? 'ok   ' : 'FAIL '} ${url}${status === 'ok' ? '' : `  ${status}`}`);
      if (status !== 'ok') failures.push({ url, status, places: byUrl.get(url) });
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  return failures.sort((a, b) => a.url.localeCompare(b.url));
}

/**
 * `text` as a Markdown code span. The report becomes the body of an issue,
 * and a link target is whatever a pull request wrote: in a code span it
 * cannot mention anyone, show an image or start a link.
 */
export function codeSpan(text) {
  // eslint-disable-next-line no-control-regex
  const clean = String(text).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ');
  const longest = Math.max(0, ...(clean.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  const pad = longest > 0 || clean.startsWith(' ') || clean.endsWith(' ') ? ' ' : '';
  return `${fence}${pad}${clean}${pad}${fence}`;
}

/**
 * `text` as a code span in a cell of a table. GitHub reads the cells first:
 * a "|" after a backslash does not end the cell, and that one backslash is
 * taken out before the code span is read. Every other backslash is shown as
 * written, so none is added: "a\|b" is written "a\\|b" and shown "a\|b".
 */
export function codeCell(text) {
  return codeSpan(text).split('|').join('\\|');
}

/** The failures as the body of an issue. */
export function externalReport(failures, checked) {
  const lines = [`${failures.length} of ${checked} external links in the Markdown files did not answer.`, '', '| Link | Result | Used in |', '| --- | --- | --- |'];
  for (const f of failures) {
    lines.push(`| ${codeCell(f.url)} | ${codeCell(f.status)} | ${f.places.map((p) => codeCell(`${p.file}:${p.line}`)).join(', ')} |`);
  }
  lines.push('', 'Fix the link, or, when the site only refuses automated requests, add it to `externalSkip` in `scripts/check-docs.config.json` with the reason.', 'Run it locally with `node scripts/check-docs.mjs --external`.');
  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// Command line

export function loadConfig(root, file) {
  const configPath = file ?? path.join(root, 'scripts/check-docs.config.json');
  if (!existsSync(configPath)) {
    if (file) throw new Error(`no config file ${file}`);
    return { ...DEFAULT_CONFIG };
  }
  const given = JSON.parse(readFileSync(configPath, 'utf8'));
  for (const key of Object.keys(given)) {
    if (!(key in DEFAULT_CONFIG)) throw new Error(`${configPath}: unknown key "${key}"`);
  }
  for (const rule of [...(given.translationAllow ?? []), ...(given.externalSkip ?? [])]) {
    if (typeof rule.reason !== 'string' || rule.reason.trim() === '') throw new Error(`${configPath}: every allowed exception needs a "reason"`);
  }
  return { ...DEFAULT_CONFIG, ...given };
}

function printFindings(findings, stream) {
  for (const f of [...findings].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)) stream.write(`${f.file}:${f.line}: ${f.message}\n`);
}

export async function main(argv, { stdout = process.stdout, stderr = process.stderr, env = process.env } = {}) {
  let root = path.resolve(HERE, '..');
  let configFile;
  let external = false;
  let strict = false;
  let report;
  let github = 'https://github.com';
  let summaryFile = env.GITHUB_STEP_SUMMARY;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      i += 1;
      if (argv[i] === undefined) throw new Error(`${arg} needs a value`);
      return argv[i];
    };
    try {
      if (arg === '--root') root = path.resolve(value());
      else if (arg === '--config') configFile = path.resolve(value());
      else if (arg === '--report') report = path.resolve(value());
      else if (arg === '--github') github = value();
      else if (arg === '--summary') summaryFile = path.resolve(value());
      else if (arg === '--external') external = true;
      else if (arg === '--strict') strict = true;
      else if (arg === '-h' || arg === '--help') {
        stdout.write(
          `${readFileSync(fileURLToPath(import.meta.url), 'utf8')
            .split('\n')
            .slice(1, 41)
            .map((l) => l.replace(/^\/\/ ?/, ''))
            .join('\n')}\n`,
        );
        return 0;
      } else throw new Error(`unknown option: ${arg} (see --help)`);
    } catch (error) {
      stderr.write(`${error.message}\n`);
      return 2;
    }
  }
  let config;
  try {
    config = loadConfig(root, configFile);
  } catch (error) {
    stderr.write(`${error.message}\n`);
    return 2;
  }
  const files = listMarkdownFiles(root);

  if (external) {
    const byUrl = collectExternalLinks(root, files, config);
    const pending = await notTaggedYet(
      [...byUrl.keys()].filter((url) => !skipReason(url, config)),
      root,
      { github },
    );
    const failures = await checkExternalLinks(byUrl, config, { log: (line) => stdout.write(`${line}\n`), pending });
    const checked = [...byUrl.keys()].filter((url) => !skipReason(url, config) && !pending.has(url)).length;
    if (failures.length === 0) {
      stdout.write(`External links: ${checked} checked in ${files.length} Markdown files, all answer.\n`);
      return 0;
    }
    for (const f of failures) for (const p of f.places) stderr.write(`${p.file}:${p.line}: ${f.url}: ${f.status}\n`);
    if (report) writeFileSync(report, externalReport(failures, checked));
    stderr.write(`External links: ${failures.length} of ${checked} did not answer.\n`);
    return 1;
  }

  const linkFindings = checkLocalLinks(root, files, config);
  const translationFindings = checkTranslations(root, config);
  const warnings = strict ? [] : translationFindings.filter((f) => f.warning);
  const differences = translationFindings.filter((f) => strict || !f.warning);
  const translations = translationFiles(root, config).length;
  const ordered = (list) => [...list].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

  for (const f of ordered(warnings)) stdout.write(`${f.file}:${f.line}: warning: ${f.message}\n`);
  printFindings([...linkFindings, ...differences], stderr);
  if (summaryFile) appendFileSync(summaryFile, docsSummary(linkFindings, differences, warnings, config));
  const lag = warnings.length > 0 ? ` ${warnings.length} warning(s): ${new Set(warnings.map((w) => w.file)).size} translated README(s) behind ${config.readme} (--strict makes that fail).` : '';
  if (linkFindings.length + differences.length > 0) {
    stderr.write(`Docs check: ${linkFindings.length} broken links or anchors, ${differences.length} differences in the translated READMEs.${lag}\n`);
    return 1;
  }
  stdout.write(`Docs check: ${files.length} Markdown files, links and anchors resolve; ${translations} translated READMEs ${warnings.length > 0 ? 'hold nothing that' : 'match'} ${config.readme}${warnings.length > 0 ? ' does not have' : ''}.${lag}\n`);
  return 0;
}

/** The result for the job summary: failures, then the translations that are behind. */
export function docsSummary(linkFindings, differences, warnings, config = DEFAULT_CONFIG) {
  const lines = [];
  const failed = [...linkFindings, ...differences];
  if (failed.length > 0) {
    lines.push(`### Docs check: ${failed.length} problem(s)`, '');
    for (const f of failed) lines.push(`- ${codeSpan(`${f.file}:${f.line}`)} ${codeSpan(f.message)}`);
    lines.push('');
  } else {
    lines.push('### Docs check: passed', '');
  }
  if (warnings.length > 0) {
    lines.push(`**${warnings.length} warning(s): translations behind ${config.readme}.** They do not fail the check; bring them up to date before a release (\`node scripts/check-docs.mjs --strict\`).`, '');
    for (const w of warnings) lines.push(`- ${codeSpan(w.file)} is ${codeSpan(w.message)}`);
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

if (isMain(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
