import { useMemo, useState } from 'react'
import { cleanDescription } from '../utils/text.js'

const POP_WIDTH = 300 // keep in sync with .pop in index.css
const POP_HEIGHT = 340

export default function AnimeCard({ anime, mal, kind }) {
  const [pos, setPos] = useState({ side: 'right', v: 'top' })
  const title = anime.title.english ?? anime.title.romaji
  // Weighted score when AniList has one; otherwise fall back to the plain mean (marked with *).
  const score = anime.averageScore ?? anime.meanScore
  const meanOnly = anime.averageScore == null && anime.meanScore != null
  const al = score != null ? (score / 10).toFixed(1) : '–'
  const format = kind.formats.find(([k]) => k === anime.format)?.[1]
  const counts = kind.key === 'manga'
    ? [anime.chapters && `${anime.chapters} ch`, anime.volumes && `${anime.volumes} vol`]
    : [anime.episodes && `${anime.episodes} ep`]
  const meta = [format, ...counts, anime.seasonYear ?? anime.startDate?.year].filter(Boolean).join(' · ')
  const description = useMemo(() => cleanDescription(anime.description), [anime.description])
  const genres = anime.genres?.slice(0, 3) ?? []

  // Show the popover on whichever side has room, and anchor it so it stays on screen.
  const place = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setPos({
      side: r.right + POP_WIDTH + 16 > window.innerWidth ? 'left' : 'right',
      v: r.top + POP_HEIGHT > window.innerHeight ? 'bottom' : 'top',
    })
  }

  return (
    <a
      className="card"
      href={`${kind.siteBase}${anime.id}`}
      target="_blank"
      rel="noreferrer"
      onMouseEnter={place}
      onFocus={place}
    >
      <div className="cover" style={{ background: anime.coverImage.color ?? 'var(--panel)' }}>
        <img src={anime.coverImage.large} alt="" loading="lazy" />
        <div className="scores">
          <span
            className={`pill al${meanOnly ? ' mean' : ''}`}
            title={meanOnly ? 'AniList mean score (too few votes for a weighted score)' : 'AniList score'}
          >
            AL {al}{meanOnly ? '*' : ''}
          </span>
          <span
            className="pill mal"
            title={mal ? `${mal.votes.toLocaleString()} votes on MAL (checked ${mal.checked})` : 'No MAL score stored'}
          >
            MAL {mal ? mal.score.toFixed(1) : '–'}
          </span>
        </div>
      </div>
      <h3 className="title">{title}</h3>
      <p className="meta">{meta}</p>

      <div className={`pop ${pos.side} ${pos.v}`} role="tooltip">
        <div className="pop-genres">
          <div className="pop-label">Genres</div>
          <div className="pop-chips">
            {genres.length ? genres.map((g) => <span key={g} className="gchip">{g}</span>) : <span className="none">None listed</span>}
          </div>
        </div>
        <hr />
        <div className="pop-desc">
          <div className="pop-label">Description</div>
          <p>{description || <span className="none">No description available.</span>}</p>
        </div>
      </div>
    </a>
  )
}
