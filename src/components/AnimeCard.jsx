const FORMATS = { TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music' }

export default function AnimeCard({ anime, mal }) {
  const title = anime.title.english ?? anime.title.romaji
  const al = anime.averageScore != null ? (anime.averageScore / 10).toFixed(1) : '–'
  const meta = [FORMATS[anime.format], anime.episodes && `${anime.episodes} ep`, anime.seasonYear]
    .filter(Boolean)
    .join(' · ')

  return (
    <a className="card" href={`https://anilist.co/anime/${anime.id}`} target="_blank" rel="noreferrer">
      <div className="cover" style={{ background: anime.coverImage.color ?? 'var(--panel)' }}>
        <img src={anime.coverImage.large} alt="" loading="lazy" />
        <div className="scores">
          <span className="pill al" title="AniList score">AL {al}</span>
          <span
            className="pill mal"
            title={mal ? `${mal.votes.toLocaleString()} votes on MAL (checked ${mal.checked})` : 'No MAL score stored'}
          >
            MAL {mal ? mal.score.toFixed(2) : '–'}
          </span>
        </div>
      </div>
      <h3 className="title">{title}</h3>
      <p className="meta">{meta}</p>
    </a>
  )
}
