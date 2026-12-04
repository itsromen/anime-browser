import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchBrowsePage, countResults } from '../api/anilist.js'
import { loadMalScores, lookupMal } from '../data/malScores.js'
import { parseFilters, applyPatch, toVariables, activeChips } from '../filters.js'
import FilterBar from '../components/FilterBar.jsx'
import AnimeCard from '../components/AnimeCard.jsx'

const PER_PAGE = 24 // 6 columns x 4 rows

export default function BrowsePage() {
  const [sp, setSp] = useSearchParams()
  const f = useMemo(() => parseFilters(sp), [sp])
  const patch = (p, replace = false) => setSp(applyPatch(sp, p), { replace })
  const chips = activeChips(f)

  const anime = useQuery({
    queryKey: ['browse', toVariables(f, PER_PAGE)],
    queryFn: () => fetchBrowsePage(toVariables(f, PER_PAGE)),
    placeholderData: keepPreviousData,
  })
  // Exact result count, on demand (AniList's own total is unreliable with score/popularity filters).
  const countVars = Object.fromEntries(Object.entries(toVariables(f, PER_PAGE)).filter(([k]) => k !== 'page' && k !== 'perPage'))
  const count = useQuery({ queryKey: ['count', countVars], queryFn: () => countResults(countVars), enabled: false, staleTime: Infinity, retry: false })
  const pages = count.data ? Math.max(1, Math.ceil(count.data.total / PER_PAGE)) : null
  const mal = useQuery({ queryKey: ['mal-scores'], queryFn: loadMalScores, staleTime: Infinity })

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [f.page])
  useEffect(() => {
    localStorage.setItem('lastBrowse', sp.toString()) // "Browse" reopens where you left off
  }, [sp])

  const items = anime.data?.media ?? []

  return (
    <main className="page">
      <FilterBar f={f} patch={patch} />

      {chips.length > 0 && (
        <div className="chips">
          {chips.map(([text, p, kind]) => (
            <button key={text} className={`chip ${kind ?? ''}`} onClick={() => patch(p)}>{text} ×</button>
          ))}
          <button className="chip clear" onClick={() => setSp({})}>Clear all</button>
        </div>
      )}

      {anime.isError && (
        <div className="error">
          Couldn’t load anime: {anime.error.message} <button onClick={() => anime.refetch()}>Retry</button>
        </div>
      )}

      <p className="count">
        {count.data ? (
          `${count.data.total.toLocaleString()} results`
        ) : count.isFetching ? (
          'Counting…'
        ) : (
          <button className="linkbtn" onClick={() => count.refetch()}>Count results</button>
        )}
        {count.isError && ' Couldn’t count right now.'}
      </p>

      <div className="grid">
        {anime.isPending
          ? Array.from({ length: PER_PAGE }, (_, i) => <div key={i} className="skeleton" />)
          : items.map((a) => <AnimeCard key={a.id} anime={a} mal={lookupMal(mal.data, a.idMal)} />)}
      </div>
      {anime.isSuccess && items.length === 0 && <p className="empty">No anime match these filters.</p>}

      <nav className="pager">
        <button disabled={f.page === 1} onClick={() => patch({ page: f.page - 1 })}>← Prev</button>
        <span>Page {f.page}{pages ? ` of ${pages.toLocaleString()}` : ''}</span>
        <button disabled={pages ? f.page >= pages : !anime.data?.pageInfo.hasNextPage} onClick={() => patch({ page: f.page + 1 })}>Next →</button>
      </nav>
    </main>
  )
}
