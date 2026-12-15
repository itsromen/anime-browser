import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchTaxonomy } from '../api/anilist.js'
import { RANGES, DEFAULT_TAG_RANK } from '../filters.js'

// Two-handle slider. A side only becomes a filter once its handle leaves the default end.
function RangeSlider({ label, min, max, from, to, onCommit }) {
  const lo0 = from === '' ? min : Number(from)
  const hi0 = to === '' ? max : Number(to)
  const [vals, setVals] = useState([lo0, hi0])
  const [seen, setSeen] = useState(`${lo0}-${hi0}`)
  if (seen !== `${lo0}-${hi0}`) {
    setSeen(`${lo0}-${hi0}`) // URL changed (back, chip removed): follow it
    setVals([lo0, hi0])
  }
  const [lo, hi] = vals
  const commit = () => onCommit(lo === min ? '' : lo, hi === max ? '' : hi)
  const pct = (x) => ((x - min) / (max - min)) * 100
  return (
    <div className="range">
      <div className="range-head"><span>{label}</span><b>{lo}–{hi === max ? `${max}+` : hi}</b></div>
      <div className="range-box" style={{ '--a': `${pct(lo)}%`, '--b': `${pct(hi)}%` }}>
        <input type="range" min={min} max={max} value={lo} style={{ zIndex: lo > max - (max - min) / 8 ? 5 : 3 }}
          onChange={(e) => setVals([Math.min(Number(e.target.value), hi), hi])} onPointerUp={commit} onKeyUp={commit} />
        <input type="range" min={min} max={max} value={hi} style={{ zIndex: 4 }}
          onChange={(e) => setVals([lo, Math.max(Number(e.target.value), lo)])} onPointerUp={commit} onKeyUp={commit} />
      </div>
    </div>
  )
}

// Click once = include (green), twice = exclude (red), third time = off.
function Taxonomy({ f, patch }) {
  const tax = useQuery({ queryKey: ['taxonomy'], queryFn: fetchTaxonomy, staleTime: Infinity })
  const [filter, setFilter] = useState('')
  const [rank, setRank] = useState(f.tagRank)
  const [seenRank, setSeenRank] = useState(f.tagRank)
  if (seenRank !== f.tagRank) {
    setSeenRank(f.tagRank)
    setRank(f.tagRank)
  }
  const adultOk = f.adult !== ''
  const q = filter.trim().toLowerCase()

  const chip = (name, inc, exc, incKey, excKey, title) => {
    const state = inc.includes(name) ? 'inc' : exc.includes(name) ? 'exc' : ''
    const click = () => {
      if (state === 'inc') patch({ [incKey]: inc.filter((x) => x !== name), [excKey]: [...exc, name] }, true)
      else if (state === 'exc') patch({ [excKey]: exc.filter((x) => x !== name) }, true)
      else patch({ [incKey]: [...inc, name] }, true)
    }
    return <button key={name} className={`tchip ${state}`} title={title} onClick={click}>{name}</button>
  }

  if (tax.isPending) return <p className="muted">Loading genres and tags…</p>
  if (tax.isError) return <p className="error">Couldn’t load tags: {tax.error.message} <button onClick={() => tax.refetch()}>Retry</button></p>

  const genres = tax.data.genres.filter((g) => adultOk || g !== 'Hentai')
  const groups = {}
  for (const t of tax.data.tags) {
    if ((t.isAdult && !adultOk) || (q && !t.name.toLowerCase().includes(q))) continue
    ;(groups[t.category] ??= []).push(t)
  }

  return (
    <>
      <p className="muted">Click once to include (green), twice to exclude (red). Several included items must all match.</p>
      <h3 className="more-h">Genres</h3>
      <div className="tchips">{genres.map((g) => chip(g, f.genres, f.xgenres, 'genres', 'xgenres'))}</div>

      <hr />
      <h3 className="more-h">Tags</h3>
      <div className="tag-tools">
        <div className="rank">
          <div className="range-head">
            <span>Minimum tag percentage</span>
            <b>{rank}{rank !== DEFAULT_TAG_RANK && <button className="x" title="Reset" onClick={() => patch({ tagRank: '' }, true)}>×</button>}</b>
          </div>
          <input type="range" min="0" max="100" value={rank} onChange={(e) => setRank(Number(e.target.value))}
            onPointerUp={() => patch({ tagRank: rank }, true)} onKeyUp={() => patch({ tagRank: rank }, true)} />
        </div>
        <input type="search" placeholder="Filter tags…" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      <div className="taxo">
        {Object.keys(groups).sort().map((cat) => (
          <div key={cat} className="tgroup">
            <h4>{cat.replace('-', ' / ')}</h4>
            <div className="tchips">{groups[cat].map((t) => chip(t.name, f.tags, f.xtags, 'tags', 'xtags', t.description))}</div>
          </div>
        ))}
        {Object.keys(groups).length === 0 && <p className="muted">No tags match “{filter}”.</p>}
      </div>
    </>
  )
}

export default function AdvancedFilters({ f, patch, kind }) {
  return (
    <section className="more-panel">
      <div className="more-top">
        <label className="field">
          <span>Adult content</span>
          <select value={f.adult} onChange={(e) => patch({ adult: e.target.value })}>
            <option value="">Hidden</option>
            <option value="show">Included</option>
            <option value="only">Only adult</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={f.doujin} onChange={(e) => patch({ doujin: e.target.checked })} /> Doujin only
        </label>
        <RangeSlider label="Year range" min={RANGES.year[0]} max={RANGES.year[1]} from={f.yFrom} to={f.yTo} onCommit={(a, b) => patch({ yFrom: a, yTo: b })} />
        <RangeSlider label={kind.r1.label} min={kind.r1.min} max={kind.r1.max} from={f.epFrom} to={f.epTo} onCommit={(a, b) => patch({ epFrom: a, epTo: b })} />
        <RangeSlider label={kind.r2.label} min={kind.r2.min} max={kind.r2.max} from={f.durFrom} to={f.durTo} onCommit={(a, b) => patch({ durFrom: a, durTo: b })} />
      </div>
      <hr />
      <Taxonomy f={f} patch={patch} />
    </section>
  )
}
