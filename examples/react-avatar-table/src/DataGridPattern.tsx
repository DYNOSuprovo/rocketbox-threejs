// Ejected with `npx @frontfamily/cli eject data-grid -f react-mui` (FrontFamily, https://frontfamily.com), then adapted for the avatar list.
//
// Kept from the ejected pattern: the sortable headers with aria-sort, the
// sort (numbers by value, text by localeCompare), paging with Prev / page
// numbers / Next, the live region, and the loading and error states.
// Changed: the columns and rows (avatars instead of FamilyNode), a search
// field in the toolbar, one selected row (clicking a row shows that avatar)
// in place of the checkboxes, bulk delete and cell editing, and the colours
// of the dark theme of the rocketbox-threejs demo. The table reports its
// order (search and sort applied) so the viewer's previous / next buttons
// step through the rows as shown, and it turns to the page of a row that
// was selected from outside (previous / next, the avatar palette).

import { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_BASE, type AvatarRow, cap, EVERYDAY, filterAvatars, formatBytes } from './avatars';

// True when the list comes from this project's dev server, which serves the
// repository's out/ folder as ./avatars/ (vite.config.js).
const FROM_OUT = import.meta.env.DEV && AVATAR_BASE === './avatars/';

type SortKey = 'name' | 'gender' | 'age' | 'profession' | 'midBytes';
type SortDir = 'asc' | 'desc';

const ROWS_PER_PAGE = 10;

export interface DataGridProps {
  data: AvatarRow[];
  uiState: 'default' | 'error' | 'loading';
  /** With uiState 'error': what is wrong with the index.json found; absent or null when none was found. */
  unreadable?: string | null;
  selectedId: string | null;
  onSelect: (row: AvatarRow) => void;
  /** The ids in the order shown (search and sort applied). */
  onOrderChange?: (ids: string[]) => void;
}

export default function DataGridPattern({ data, uiState, unreadable, selectedId, onSelect, onOrderChange }: DataGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(0);
  const [liveMessage, setLiveMessage] = useState('');

  useEffect(() => {
    setPage(0);
  }, [data, query]);

  // Every search word must start a word of the name, gender, age or profession.
  const rows = useMemo(() => filterAvatars(data, query), [data, query]);

  useEffect(() => {
    if (query) setLiveMessage(`${rows.length} ${rows.length === 1 ? 'avatar' : 'avatars'} found`);
  }, [rows, query]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      const aStr = String(aVal ?? '').toLowerCase();
      const bStr = String(bVal ?? '').toLowerCase();
      // numeric: "Female Adult 10" after "Female Adult 9"
      return sortDir === 'asc' ? aStr.localeCompare(bStr, 'en', { numeric: true }) : bStr.localeCompare(aStr, 'en', { numeric: true });
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  useEffect(() => {
    onOrderChange?.(sorted.map((r) => r.id));
  }, [sorted, onOrderChange]);

  // A row selected from outside (or the first one, from the URL): turn to its page.
  const sortedRef = useRef(sorted);
  sortedRef.current = sorted;
  useEffect(() => {
    const index = sortedRef.current.findIndex((r) => r.id === selectedId);
    if (index >= 0) setPage(Math.floor(index / ROWS_PER_PAGE));
  }, [selectedId, data]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / ROWS_PER_PAGE));
  const pageRows = sorted.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  };

  // The rocketbox-threejs demo's dark theme (demo/style.css).
  const cardBg = '#171b21';
  const borderColor = '#323b46';
  const textPrimary = '#e8edf2';
  const textSecondary = '#a7b1bc';
  const textMuted = '#7d8894';
  const accent = '#f3b04a';
  const accentInk = '#1b1305';
  const accentSoft = 'rgba(243,176,74,0.14)';
  const shimmer = 'rgba(255,255,255,0.05)';
  const cellPad = '8px';
  const fontSize = '14px';

  const columns: { key: SortKey; label: string; width?: string; align?: 'right' }[] = [
    { key: 'name', label: 'Name' },
    { key: 'gender', label: 'Gender', width: '78px' },
    { key: 'age', label: 'Age', width: '64px' },
    { key: 'profession', label: 'Profession', width: '112px' },
    { key: 'midBytes', label: 'Mid size', width: '84px', align: 'right' },
  ];

  if (uiState === 'error') {
    return (
      <div ref={containerRef} style={{ color: textPrimary }}>
        <div role="alert" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '12px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '20px' }} aria-hidden="true">&#9888;</span>
          <div>
            <div style={{ fontWeight: 700, color: '#ffb4a8', fontSize: '15px', marginBottom: '2px' }}>Could not load the avatar list</div>
            <div style={{ color: textSecondary, fontSize: '13px' }}>
              {unreadable ? (
                <>The avatar list is there, but it cannot be read. {unreadable}</>
              ) : FROM_OUT ? (
                <>
                  No <code>index.json</code> at <code>{AVATAR_BASE}</code>. The dev server looked in the repository&rsquo;s{' '}
                  <code>out/</code> folder for <code>index.json</code> (release zips unzipped there),{' '}
                  <code>release/index.json</code> (<code>npm run package</code>) and <code>report.json</code> (
                  <code>npm run build</code>) and found none: see the README.
                </>
              ) : (
                <>
                  No <code>index.json</code> at <code>{AVATAR_BASE}</code>. Serve the unzipped release zips there, or point{' '}
                  <code>?base=</code> at where they are (see the README).
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (uiState === 'loading') {
    return (
      <div ref={containerRef} aria-busy="true">
        <div style={{ height: '40px', marginBottom: '12px', background: shimmer, borderRadius: '8px' }} />
        <div style={{ background: cardBg, borderRadius: '12px', border: `1px solid ${borderColor}`, overflow: 'hidden' }}>
          <div style={{ display: 'flex', gap: '12px', padding: '16px', borderBottom: `1px solid ${borderColor}` }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: '14px', background: shimmer, borderRadius: '6px' }} />
            ))}
          </div>
          {Array.from({ length: ROWS_PER_PAGE }).map((_, i) => (
            <div key={i} style={{ display: 'flex', gap: '12px', padding: '20px 16px', borderBottom: `1px solid ${borderColor}` }}>
              {Array.from({ length: 6 }).map((_, j) => (
                <div key={j} style={{ flex: 1, height: '12px', background: shimmer, borderRadius: '6px' }} />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ color: textPrimary }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: '12px', flexWrap: 'wrap', gap: '8px',
      }}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, gender, age, profession…"
          aria-label="Search avatars"
          className="ff-search"
          style={{
            flex: '1 1 260px', minHeight: '40px', padding: '0 12px', borderRadius: '8px',
            border: `1px solid ${borderColor}`, background: cardBg, color: textPrimary, fontSize,
          }}
        />
        <span style={{ fontSize: '13px', color: textSecondary }}>
          {rows.length === data.length ? `${data.length} avatars` : `${rows.length} of ${data.length}`}
        </span>
      </div>

      {/* Live region — announces search results to screen readers */}
      <div
        role="status"
        aria-live="polite"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}
      >
        {liveMessage}
      </div>

      {/* Table */}
      <div style={{
        background: cardBg, borderRadius: '12px', border: `1px solid ${borderColor}`,
        overflow: 'hidden',
        boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table aria-label="Rocketbox avatars" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ padding: cellPad, width: '56px', borderBottom: `2px solid ${borderColor}` }}>
                  <span className="ff-visually-hidden">Preview</span>
                </th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    aria-sort={sortKey === col.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    style={{
                      padding: 0, textAlign: col.align ?? 'left',
                      borderBottom: `2px solid ${borderColor}`,
                      width: col.width,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="ff-sort"
                      style={{
                        display: 'block', width: '100%', padding: cellPad, border: 0, background: 'transparent',
                        textAlign: col.align ?? 'left', cursor: 'pointer',
                        fontSize: '11px', fontWeight: 700, textTransform: 'uppercase',
                        letterSpacing: '0.06em', color: sortKey === col.key ? accent : textMuted,
                        whiteSpace: 'nowrap', userSelect: 'none',
                      }}
                    >
                      {col.label}
                      <span aria-hidden="true" style={{ marginLeft: '4px', visibility: sortKey === col.key ? 'visible' : 'hidden' }}>
                        {sortDir === 'asc' ? '↑' : '↓'}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => {
                const isSelected = row.id === selectedId;
                return (
                  <tr
                    key={row.id}
                    data-id={row.id}
                    className="ff-row"
                    onClick={() => onSelect(row)}
                    style={{
                      background: isSelected ? accentSoft : undefined,
                      boxShadow: isSelected ? `inset 3px 0 0 ${accent}` : 'none',
                      borderBottom: `1px solid ${borderColor}`,
                      cursor: 'pointer',
                      transition: 'background 0.15s',
                    }}
                  >
                    <td style={{ padding: '6px 8px' }}>
                      {/* The 256 × 144 full-body preview, cropped to head and shoulders. The posed
                          thumbnails share one scale, so a child's head sits lower in the picture. */}
                      <span style={{ display: 'block', position: 'relative', width: '40px', height: '40px', borderRadius: '8px', overflow: 'hidden', background: '#283039' }}>
                        <img
                          src={row.thumbnail}
                          alt=""
                          width={205}
                          height={115}
                          loading="lazy"
                          style={{ position: 'absolute', left: '-82px', top: row.age === 'child' ? '-28px' : '-6px', maxWidth: 'none' }}
                        />
                      </span>
                    </td>
                    {columns.map((col) => {
                      if (col.key === 'name') {
                        return (
                          <td key={col.key} style={{ padding: cellPad, fontSize, whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="ff-name"
                              aria-pressed={isSelected}
                              onClick={(e) => { e.stopPropagation(); onSelect(row); }}
                              style={{
                                padding: 0, border: 0, background: 'transparent', cursor: 'pointer',
                                color: isSelected ? accent : textPrimary, fontSize, fontWeight: 600, textAlign: 'left',
                              }}
                            >
                              {row.name}
                            </button>
                          </td>
                        );
                      }

                      if (col.key === 'profession') {
                        const everyday = row.profession === EVERYDAY;
                        return (
                          <td key={col.key} style={{ padding: cellPad }}>
                            <span style={{
                              display: 'inline-block', padding: '2px 8px', borderRadius: '6px',
                              fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap',
                              background: everyday ? 'rgba(255,255,255,0.06)' : accentSoft,
                              color: everyday ? textSecondary : accent,
                            }}>
                              {row.profession}
                            </span>
                          </td>
                        );
                      }

                      if (col.key === 'midBytes') {
                        return (
                          <td key={col.key} style={{ padding: cellPad, fontSize, textAlign: 'right', whiteSpace: 'nowrap', color: textSecondary, fontVariantNumeric: 'tabular-nums' }}>
                            {formatBytes(row.midBytes)}
                          </td>
                        );
                      }

                      const value = row[col.key];
                      return (
                        <td key={col.key} style={{ padding: cellPad, fontSize, whiteSpace: 'nowrap', color: textSecondary }}>
                          {value ? cap(value) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} style={{ padding: '32px', textAlign: 'center', color: textMuted, fontSize }}>
                    No avatar matches &ldquo;{query}&rdquo;
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <nav aria-label="Pages" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px',
          padding: '12px 16px',
          borderTop: `1px solid ${borderColor}`,
          fontSize: '13px', color: textSecondary,
        }}>
          <span>
            {sorted.length > 0 ? `${page * ROWS_PER_PAGE + 1}–${Math.min((page + 1) * ROWS_PER_PAGE, sorted.length)} of ${sorted.length}` : '0 results'}
          </span>
          <div style={{ display: 'flex', gap: '2px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="ff-page"
              style={{
                padding: '5px 10px', borderRadius: '6px', border: `1px solid ${borderColor}`,
                background: 'transparent', color: page === 0 ? textMuted : textPrimary,
                cursor: page === 0 ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: 600,
              }}
            >
              Prev
            </button>
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                type="button"
                key={i}
                onClick={() => setPage(i)}
                aria-label={`Page ${i + 1}`}
                aria-current={page === i ? 'page' : undefined}
                className="ff-page"
                style={{
                  padding: '5px 6px', borderRadius: '6px', border: 'none',
                  background: page === i ? accent : 'transparent',
                  color: page === i ? accentInk : textSecondary,
                  cursor: 'pointer', fontSize: '12px', fontWeight: 600,
                  minWidth: '28px',
                }}
              >
                {i + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="ff-page"
              style={{
                padding: '5px 10px', borderRadius: '6px', border: `1px solid ${borderColor}`,
                background: 'transparent', color: page >= totalPages - 1 ? textMuted : textPrimary,
                cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: 600,
              }}
            >
              Next
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
