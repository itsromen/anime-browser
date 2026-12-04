import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchBrowsePage } from './api/anilist.js'
import { loadMalScores, lookupMal } from './data/malScores.js'
import AnimeCard from './components/AnimeCard.jsx'

const PER_PAGE = 24 // 6 columns x 4 rows

export default function App() {
  const [page, setPage] = useState(1)

  const anime = useQuery({
    queryKey: ['browse', page],
    queryFn: () => fetchBrowsePage({ page, perPage: PER_PAGE }),
    placeholderData: keepPreviousData,
  })
  const mal = useQuery({ queryKey: ['mal-scores'], queryFn: loadMalScores, staleTime: Infinity })

  const items = anime.data?.media ?? []
  const goTo = (p) => {
    setPage(p)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <header className="topbar">Anime Browser</header>
      <main className="page">
        <h2 className="section">Popular</h2>

        {anime.isError && (
          <div className="error">
            Couldn’t load anime: {anime.error.message}{' '}
            <button onClick={() => anime.refetch()}>Retry</button>
          </div>
        )}

        <div className="grid">
          {anime.isPending
            ? Array.from({ length: PER_PAGE }, (_, i) => <div key={i} className="skeleton" />)
            : items.map((a) => <AnimeCard key={a.id} anime={a} mal={lookupMal(mal.data, a.idMal)} />)}
        </div>

        <nav className="pager">
          <button disabled={page === 1} onClick={() => goTo(page - 1)}>← Prev</button>
          <span>Page {page}</span>
          <button disabled={!anime.data?.pageInfo.hasNextPage} onClick={() => goTo(page + 1)}>Next →</button>
        </nav>
      </main>
    </>
  )
}
