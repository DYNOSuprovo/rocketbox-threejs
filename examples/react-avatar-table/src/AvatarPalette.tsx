// Ejected with `npx @frontfamily/cli eject command-palette -f react-mui` (FrontFamily, https://frontfamily.com), then adapted for jumping to an avatar.
//
// Kept from the ejected pattern: the trigger button with its ⌘K hint, the
// global Cmd/Ctrl+K shortcut, the blurred overlay that closes on a click
// outside, the dialog with its search field (aria-autocomplete=list), the
// listbox of results with an active option moved by the arrow keys, Enter to
// pick and Escape to close, the "no results" line, the recent list shown
// before typing, and the key hints in the footer. Changed: the results are
// avatars (thumbnail, name, age · gender, profession badge) and picking one
// shows it; "Recent searches" became the avatars viewed last; the dialog is
// modal (aria-modal, focus returns to the trigger, Tab stays in the field)
// and the active option is announced through aria-activedescendant; the
// colours are the demo's dark theme; the PatternProps/onMetrics plumbing of
// frontfamily-shared is gone.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { type AvatarRow, EVERYDAY, cap, filterAvatars } from './avatars';

const MAX_RESULTS = 40;
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export interface AvatarPaletteProps {
  data: AvatarRow[];
  /** Ids of the avatars viewed last, newest first. */
  recent: string[];
  onPick: (row: AvatarRow) => void;
}

export default function AvatarPalette({ data, recent, onPick }: AvatarPaletteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  // Keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.repeat) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Focus input when opened; back to the trigger when closed
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      inputRef.current?.focus();
    } else if (wasOpen.current) {
      triggerRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  const byId = useMemo(() => new Map(data.map((r) => [r.id, r])), [data]);

  const results = useMemo(() => {
    if (!query.trim()) return recent.map((id) => byId.get(id)).filter((r): r is AvatarRow => !!r);
    return filterAvatars(data, query).slice(0, MAX_RESULTS);
  }, [data, query, recent, byId]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep the active option in view
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, listId]);

  const pick = (row: AvatarRow) => {
    setOpen(false);
    onPick(row);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault(); // one field in the dialog: focus stays in it
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(results.length - 1, i + 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    }
    if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      const row = results[activeIndex];
      if (row) pick(row);
    }
  };

  // The rocketbox-threejs demo's dark theme (demo/style.css).
  const textPrimary = '#e8edf2';
  const textSecondary = '#a7b1bc';
  const textMuted = '#8c96a1';
  const borderColor = '#323b46';
  const accent = '#f3b04a';
  const accentSoft = 'rgba(243,176,74,0.14)';
  const cardBg = '#171b21';
  const kbdBg = 'rgba(255,255,255,0.08)';
  const overlayBg = 'rgba(0,0,0,0.6)';
  const activeBg = '#283039';
  const shortcut = isMac ? '⌘K' : 'Ctrl K';

  return (
    <>
      {/* Trigger button */}
      <button
        ref={triggerRef}
        type="button"
        className="palette-trigger"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '10px',
          minHeight: '36px', padding: '0 8px 0 12px', borderRadius: '10px',
          border: `1px solid ${borderColor}`, background: cardBg, color: textSecondary,
          cursor: 'pointer', fontSize: '13px', minWidth: '220px',
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span style={{ flex: 1, textAlign: 'left' }}>Go to avatar…</span>
        <kbd style={{ padding: '2px 7px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, background: kbdBg, color: textSecondary, fontFamily: 'inherit' }}>
          {shortcut}
        </kbd>
      </button>

      {/* Overlay */}
      {open && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          style={{
            position: 'fixed', inset: 0, zIndex: 50,
            background: overlayBg, backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
            padding: '12vh 16px 16px',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Go to avatar"
            onKeyDown={handleKeyDown}
            style={{
              width: '100%', maxWidth: '560px',
              background: cardBg, color: textPrimary,
              borderRadius: '16px', border: `1px solid ${borderColor}`,
              boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
              overflow: 'hidden',
            }}
          >
            {/* Search input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 18px', borderBottom: `1px solid ${borderColor}` }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={textMuted} strokeWidth="2" aria-hidden="true" style={{ flexShrink: 0 }}>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, gender, age, profession…"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={results.length > 0 ? `${listId}-${activeIndex}` : undefined}
                aria-label="Search avatars"
                autoComplete="off"
                spellCheck={false}
                className="palette-input"
                style={{
                  flex: 1, padding: '4px 0', border: 'none', outline: 'none',
                  background: 'transparent', color: textPrimary, fontSize: '16px', fontFamily: 'inherit',
                }}
              />
              <kbd
                onClick={() => setOpen(false)}
                style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, background: kbdBg, color: textSecondary, cursor: 'pointer', fontFamily: 'inherit' }}
              >
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div style={{ maxHeight: 'min(360px, 50vh)', overflowY: 'auto', padding: '8px' }}>
              {query.trim() && results.length === 0 && (
                <div style={{ padding: '32px 16px', textAlign: 'center', color: textMuted, fontSize: '14px' }}>
                  No avatar matches &ldquo;{query}&rdquo;
                </div>
              )}
              {results.length > 0 && (
                <div style={{ padding: '4px 12px 8px', fontSize: '11px', fontWeight: 600, color: textMuted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {query.trim() ? 'Avatars' : 'Viewed last'}
                </div>
              )}
              {!query.trim() && results.length === 0 && (
                <div style={{ padding: '16px 12px', color: textMuted, fontSize: '14px' }}>Type to search the {data.length} avatars.</div>
              )}
              <div role="listbox" id={listId} aria-label="Avatars">
                {results.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const everyday = item.profession === EVERYDAY;
                  return (
                    <div
                      key={item.id}
                      id={`${listId}-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      onClick={() => pick(item)}
                      onMouseMove={() => setActiveIndex(idx)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '12px',
                        padding: '8px 12px', borderRadius: '10px', cursor: 'pointer',
                        background: isActive ? activeBg : 'transparent',
                      }}
                    >
                      {/* Thumbnail, cropped to the head like the table's */}
                      <span style={{ display: 'block', position: 'relative', width: '36px', height: '36px', borderRadius: '10px', overflow: 'hidden', background: '#283039', flexShrink: 0 }}>
                        <img src={item.thumbnail} alt="" width={185} height={104} loading="lazy" style={{ position: 'absolute', left: '-74px', top: item.age === 'child' ? '-25px' : '-5px', maxWidth: 'none' }} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '14px', fontWeight: 600, color: textPrimary, marginBottom: '1px' }}>{item.name}</div>
                        <div style={{ fontSize: '12px', color: textSecondary }}>{[cap(item.age), item.gender && cap(item.gender)].filter(Boolean).join(' · ')}</div>
                      </div>
                      <span style={{
                        padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, flexShrink: 0,
                        background: everyday ? 'rgba(255,255,255,0.06)' : accentSoft, color: everyday ? textSecondary : accent,
                      }}>
                        {item.profession}
                      </span>
                      {isActive && <span aria-hidden="true" style={{ fontSize: '12px', color: textMuted, flexShrink: 0 }}>&#9166;</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '10px 16px', borderTop: `1px solid ${borderColor}`, fontSize: '11px', color: textMuted }}>
              <span><strong>&#8593;&#8595;</strong> Navigate</span>
              <span><strong>&#9166;</strong> Show</span>
              <span><strong>esc</strong> Close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
