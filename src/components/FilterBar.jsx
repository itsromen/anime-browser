import { useEffect, useState } from 'react'
import { SEASONS, COUNTRIES, SOURCES, SORTS, MIN_SCORES, MIN_POPS } from '../filters.js'

const thisYear = new Date().getFullYear()
const YEARS = Array.from({ length: thisYear + 2 - 1950 }, (_, i) => String(thisYear + 1 - i)).map((y) => [y, y])

function Select({ label, value, onChange, options, any = 'Any' }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{any}</option>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}

import AdvancedFilters from './AdvancedFilters.jsx'

export default function FilterBar({ f, patch, kind }) {
  const [text, setText] = useState(f.q)
  const [seenQ, setSeenQ] = useState(f.q)
  if (f.q !== seenQ) {
    // URL changed (back/forward, chip removed, clear all): reset the box. Done during render, not in an effect.
    setSeenQ(f.q)
    setText(f.q)
  }
  useEffect(() => {
    if (text === f.q) return
    const t = setTimeout(() => patch({ q: text }, true), 400) // typing replaces history entries
    return () => clearTimeout(t)
  }, [text]) // eslint-disable-line

  const advCount =
    f.genres.length + f.xgenres.length + f.tags.length + f.xtags.length + (f.adult ? 1 : 0) +
    (f.yFrom || f.yTo ? 1 : 0) + (f.epFrom || f.epTo ? 1 : 0) + (f.durFrom || f.durTo ? 1 : 0)
  const [open, setOpen] = useState(advCount > 0)

  return (
    <>
    <div className="filters">
      <label className="field search">
        <span>Search</span>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Title…" />
      </label>
      <Select label="Year" value={f.year} onChange={(v) => patch({ year: v })} options={YEARS} />
      {kind.season && <Select label="Season" value={f.season} onChange={(v) => patch({ season: v })} options={SEASONS} />}
      <Select label="Format" value={f.format} onChange={(v) => patch({ format: v })} options={kind.formats} />
      <Select label={kind.statusLabel} value={f.status} onChange={(v) => patch({ status: v })} options={kind.statuses} />
      <Select label="Country" value={f.country} onChange={(v) => patch({ country: v })} options={COUNTRIES} />
      <Select label="Source" value={f.source} onChange={(v) => patch({ source: v })} options={SOURCES} />
      <Select label="Min score" value={f.minScore} onChange={(v) => patch({ minScore: v })} options={MIN_SCORES} />
      <Select label="Min users" value={f.minPop} onChange={(v) => patch({ minPop: v })} options={MIN_POPS} />
      <div className="field sort">
        <span>Sort</span>
        <div className="row">
          <select value={f.sort} onChange={(e) => patch({ sort: e.target.value })}>
            {SORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          <button title="Reverse order" onClick={() => patch({ asc: !f.asc })}>{f.asc ? '↑' : '↓'}</button>
        </div>
      </div>
    </div>
    <div className="more-bar">
      <button onClick={() => setOpen(!open)}>{open ? 'Hide' : 'More'} filters{advCount ? ` (${advCount})` : ''}</button>
    </div>
    {open && <AdvancedFilters f={f} patch={patch} kind={kind} />}
    </>
  )
}
