// Filter state lives in the URL query string. Defaults are simply "not in the URL".
const ANIME_FORMATS = [['TV', 'TV Show'], ['MOVIE', 'Movie'], ['TV_SHORT', 'TV Short'], ['SPECIAL', 'Special'], ['OVA', 'OVA'], ['ONA', 'ONA'], ['MUSIC', 'Music']]
const ANIME_STATUSES = [['RELEASING', 'Airing'], ['FINISHED', 'Finished'], ['NOT_YET_RELEASED', 'Not yet aired'], ['CANCELLED', 'Cancelled']]
export const SEASONS = [['WINTER', 'Winter'], ['SPRING', 'Spring'], ['SUMMER', 'Summer'], ['FALL', 'Fall']]
export const COUNTRIES = [['JP', 'Japan'], ['KR', 'South Korea'], ['CN', 'China'], ['TW', 'Taiwan']]
export const SOURCES = [
  ['ORIGINAL', 'Original'], ['MANGA', 'Manga'], ['LIGHT_NOVEL', 'Light Novel'], ['WEB_NOVEL', 'Web Novel'], ['NOVEL', 'Novel'],
  ['ANIME', 'Anime'], ['VISUAL_NOVEL', 'Visual Novel'], ['VIDEO_GAME', 'Video Game'], ['DOUJINSHI', 'Doujinshi'], ['COMIC', 'Comic'],
  ['LIVE_ACTION', 'Live Action'], ['GAME', 'Game'], ['MULTIMEDIA_PROJECT', 'Multimedia Project'], ['PICTURE_BOOK', 'Picture Book'], ['OTHER', 'Other'],
]
export const SORTS = [['POPULARITY', 'Popularity'], ['SCORE', 'Score'], ['TRENDING', 'Trending'], ['FAVOURITES', 'Favorites'], ['START_DATE', 'Release date']]
export const MIN_SCORES = [['6', '6.0+'], ['6.5', '6.5+'], ['7', '7.0+'], ['7.5', '7.5+'], ['8', '8.0+'], ['8.5', '8.5+'], ['9', '9.0+']]
export const MIN_POPS = [['1000', '1k+'], ['5000', '5k+'], ['10000', '10k+'], ['25000', '25k+'], ['50000', '50k+'], ['100000', '100k+']]

const THIS_YEAR = new Date().getFullYear()
export const RANGES = { year: [1970, THIS_YEAR + 1] } // [min, max]; max = "no upper limit"
export const DEFAULT_TAG_RANK = 18

// Everything that differs between the anime and manga browsers.
// Range slot 1 = episodes / chapters, slot 2 = duration / volumes (URL keys epFrom/epTo and durFrom/durTo).
export const KINDS = {
  anime: {
    key: 'anime', type: 'ANIME', label: 'Anime', path: '/browse', siteBase: 'https://anilist.co/anime/', malFile: 'mal-scores.json',
    season: true, formats: ANIME_FORMATS, statusLabel: 'Airing status', statuses: ANIME_STATUSES,
    r1: { label: 'Episodes', min: 0, max: 150, from: 'episodes_greater', to: 'episodes_lesser' },
    r2: { label: 'Duration (min)', min: 0, max: 170, from: 'duration_greater', to: 'duration_lesser' },
  },
  manga: {
    key: 'manga', type: 'MANGA', label: 'Manga', path: '/manga', siteBase: 'https://anilist.co/manga/', malFile: 'mal-scores-manga.json',
    season: false, formats: [['MANGA', 'Manga'], ['NOVEL', 'Light Novel'], ['ONE_SHOT', 'One Shot']], statusLabel: 'Publishing status',
    statuses: [['RELEASING', 'Publishing'], ['FINISHED', 'Finished'], ['NOT_YET_RELEASED', 'Not yet published'], ['CANCELLED', 'Cancelled'], ['HIATUS', 'Hiatus']],
    r1: { label: 'Chapters', min: 0, max: 500, from: 'chapters_greater', to: 'chapters_lesser' },
    r2: { label: 'Volumes', min: 0, max: 50, from: 'volumes_greater', to: 'volumes_lesser' },
  },
}

const list = (v) => (v ? v.split('|').filter(Boolean) : [])
const one = (v) => (v ? v.split(',')[0] : '') // single value (tolerates old comma URLs)

export function parseFilters(sp) {
  return {
    q: sp.get('q') ?? '',
    year: sp.get('year') ?? '',
    season: sp.get('season') ?? '',
    format: one(sp.get('format')),
    status: one(sp.get('status')),
    country: sp.get('country') ?? '',
    source: one(sp.get('source')),
    minScore: sp.get('minScore') ?? '',
    minPop: sp.get('minPop') ?? '',
    sort: sp.get('sort') ?? 'POPULARITY',
    asc: sp.get('asc') === '1',
    genres: list(sp.get('genres')),
    xgenres: list(sp.get('xgenres')),
    tags: list(sp.get('tags')),
    xtags: list(sp.get('xtags')),
    tagRank: Number(sp.get('tagRank') ?? DEFAULT_TAG_RANK),
    yFrom: sp.get('yFrom') ?? '',
    yTo: sp.get('yTo') ?? '',
    epFrom: sp.get('epFrom') ?? '',
    epTo: sp.get('epTo') ?? '',
    durFrom: sp.get('durFrom') ?? '',
    durTo: sp.get('durTo') ?? '',
    doujin: sp.get('doujin') === '1', // AniList sends isLicensed:false for this
    adult: sp.get('adult') ?? '', // '' = hidden, 'show' = included, 'only'
    page: Math.max(1, Number(sp.get('page')) || 1),
  }
}

// Returns new URLSearchParams with `patch` applied. Empty/default values are removed;
// the page resets to 1 unless the patch sets it.
export function applyPatch(sp, patch) {
  const next = new URLSearchParams(sp)
  for (const [k, v] of Object.entries(patch)) {
    const empty = v === '' || v == null || v === false || (Array.isArray(v) && !v.length) || (k === 'sort' && v === 'POPULARITY') || (k === 'page' && v === 1) || (k === 'tagRank' && Number(v) === DEFAULT_TAG_RANK)
    if (empty) next.delete(k)
    else next.set(k, Array.isArray(v) ? v.join('|') : v === true ? '1' : String(v))
  }
  if (!('page' in patch)) next.delete('page')
  return next
}

// Note: AniList's "_greater" filters include the boundary value (tested: 8.5+ must send 85, not 84).
export function toVariables(f, kind, perPage = 24) {
  const v = { type: kind.type, page: f.page, perPage, isAdult: false, sort: [`${f.sort}${f.asc ? '' : '_DESC'}`, f.sort === 'POPULARITY' ? 'SCORE_DESC' : 'POPULARITY_DESC'] } // 2nd key breaks ties so pages never repeat
  if (f.q) v.search = f.q
  if (f.year) {
    if (kind.season) v.seasonYear = Number(f.year)
    else v.startDate_like = `${f.year}%` // manga have no seasons: match the start year instead
  }
  if (f.season && kind.season) v.season = f.season
  if (f.format) v.format = f.format
  if (f.status) v.status = f.status
  if (f.country) v.countryOfOrigin = f.country
  if (f.source) v.source = f.source
  if (f.minScore) v.averageScore_greater = Math.round(Number(f.minScore) * 10)
  if (f.minPop) v.popularity_greater = Number(f.minPop)
  if (f.doujin) v.isLicensed = false
  if (f.adult === 'only') v.isAdult = true
  else if (f.adult === 'show') delete v.isAdult
  // Genres and tags: AniList treats multiple included values as AND.
  if (f.genres.length) v.genre_in = f.genres
  if (f.xgenres.length) v.genre_not_in = f.xgenres
  if (f.tags.length) v.tag_in = f.tags
  if (f.xtags.length) v.tag_not_in = f.xtags
  if (f.tags.length || f.xtags.length) v.minimumTagRank = f.tagRank
  // Ranges only exist when a handle was moved off its default; each side is independent.
  if (f.yFrom) v.startDate_greater = Number(f.yFrom) * 10000 - 1 // dates are YYYYMMDD ints
  if (f.yTo) v.startDate_lesser = Number(f.yTo) * 10000 + 1232
  if (f.epFrom) v[kind.r1.from] = Number(f.epFrom)
  if (f.epTo) v[kind.r1.to] = Number(f.epTo)
  if (f.durFrom) v[kind.r2.from] = Number(f.durFrom)
  if (f.durTo) v[kind.r2.to] = Number(f.durTo)
  return v
}

const label = (opts, v) => opts.find(([k]) => k === v)?.[1] ?? v

// One removable chip per active filter: [text, patch that clears it]
export function activeChips(f, kind) {
  const chips = []
  if (f.q) chips.push([`“${f.q}”`, { q: '' }])
  if (f.year) chips.push([f.year, { year: '' }])
  if (f.season && kind.season) chips.push([label(SEASONS, f.season), { season: '' }])
  if (f.format) chips.push([label(kind.formats, f.format), { format: '' }])
  if (f.status) chips.push([label(kind.statuses, f.status), { status: '' }])
  if (f.country) chips.push([label(COUNTRIES, f.country), { country: '' }])
  if (f.source) chips.push([label(SOURCES, f.source), { source: '' }])
  if (f.minScore) chips.push([`Score ${f.minScore}+`, { minScore: '' }])
  if (f.minPop) chips.push([`${label(MIN_POPS, f.minPop)} users`, { minPop: '' }])
  for (const g of f.genres) chips.push([g, { genres: f.genres.filter((x) => x !== g) }, 'inc'])
  for (const g of f.xgenres) chips.push([`− ${g}`, { xgenres: f.xgenres.filter((x) => x !== g) }, 'exc'])
  for (const t of f.tags) chips.push([t, { tags: f.tags.filter((x) => x !== t) }, 'inc'])
  for (const t of f.xtags) chips.push([`− ${t}`, { xtags: f.xtags.filter((x) => x !== t) }, 'exc'])
  const rng = (name, a, b, [min, max], ka, kb) => {
    if (a || b) chips.push([`${name} ${a || min}–${b || `${max}+`}`, { [ka]: '', [kb]: '' }])
  }
  rng('Year', f.yFrom, f.yTo, RANGES.year, 'yFrom', 'yTo')
  rng(kind.r1.label, f.epFrom, f.epTo, [kind.r1.min, kind.r1.max], 'epFrom', 'epTo')
  rng(kind.r2.label, f.durFrom, f.durTo, [kind.r2.min, kind.r2.max], 'durFrom', 'durTo')
  if (f.doujin) chips.push(['Doujin only', { doujin: false }])
  if (f.adult) chips.push([f.adult === 'only' ? 'Adult only' : 'Adult included', { adult: '' }])
  return chips
}
