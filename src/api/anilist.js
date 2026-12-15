const ENDPOINT = 'https://graphql.anilist.co'

const BROWSE_QUERY = `
query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String, $seasonYear: Int, $season: MediaSeason,
       $format: MediaFormat, $status: MediaStatus, $countryOfOrigin: CountryCode, $source: MediaSource,
       $averageScore_greater: Int, $popularity_greater: Int, $isAdult: Boolean, $isLicensed: Boolean,
       $genre_in: [String], $genre_not_in: [String], $tag_in: [String], $tag_not_in: [String], $minimumTagRank: Int,
       $startDate_greater: FuzzyDateInt, $startDate_lesser: FuzzyDateInt, $episodes_greater: Int, $episodes_lesser: Int,
       $duration_greater: Int, $duration_lesser: Int,
       $type: MediaType, $year: String, $chapters_greater: Int, $chapters_lesser: Int, $volumes_greater: Int, $volumes_lesser: Int) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { total currentPage lastPage hasNextPage }
    media(type: $type, sort: $sort, startDate_like: $year, search: $search, seasonYear: $seasonYear, season: $season,
          format: $format, status: $status, countryOfOrigin: $countryOfOrigin, source: $source,
          averageScore_greater: $averageScore_greater, popularity_greater: $popularity_greater, isAdult: $isAdult, isLicensed: $isLicensed,
          genre_in: $genre_in, genre_not_in: $genre_not_in, tag_in: $tag_in, tag_not_in: $tag_not_in, minimumTagRank: $minimumTagRank,
          startDate_greater: $startDate_greater, startDate_lesser: $startDate_lesser, episodes_greater: $episodes_greater,
          episodes_lesser: $episodes_lesser, duration_greater: $duration_greater, duration_lesser: $duration_lesser,
          chapters_greater: $chapters_greater, chapters_lesser: $chapters_lesser, volumes_greater: $volumes_greater, volumes_lesser: $volumes_lesser) {
      id
      idMal
      title { romaji english }
      coverImage { large color }
      averageScore
      meanScore
      format
      episodes
      seasonYear
      chapters
      volumes
      startDate { year }
      status
      genres
      description
    }
  }
}`

export async function fetchBrowsePage(variables) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: BROWSE_QUERY, variables }),
  })
  if (res.status === 429) {
    const wait = res.headers.get('Retry-After')
    throw new Error(`AniList rate limit hit${wait ? `, try again in ${wait}s` : ''}`)
  }
  const json = await res.json()
  if (!res.ok || json.errors) throw new Error(json.errors?.[0]?.message ?? `HTTP ${res.status}`)
  return json.data.Page
}

// All genres and tags (with categories) in one request, cached locally for a week.
const TAXONOMY_KEY = 'anilist-taxonomy-v1'
const TAXONOMY_TTL = 7 * 24 * 60 * 60 * 1000

export async function fetchTaxonomy() {
  try {
    const cached = JSON.parse(localStorage.getItem(TAXONOMY_KEY))
    if (cached && Date.now() - cached.at < TAXONOMY_TTL) return cached.data
  } catch {
    /* no usable cache */
  }
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: '{ GenreCollection MediaTagCollection { name category isAdult description } }' }),
  })
  const json = await res.json()
  if (!res.ok || json.errors) throw new Error(json.errors?.[0]?.message ?? `HTTP ${res.status}`)
  const data = { genres: json.data.GenreCollection, tags: json.data.MediaTagCollection }
  try {
    localStorage.setItem(TAXONOMY_KEY, JSON.stringify({ at: Date.now(), data }))
  } catch {
    /* storage full: fine, just refetch next time */
  }
  return data
}

// AniList's own page total is unreliable once score/popularity filters are used (it can report the
// 5,000 cap), so this counts exactly by probing pages of 50: double until empty, then binary search.
export async function countResults(variables) {
  const PER = 50
  const seen = new Map()
  const probe = async (page) => {
    if (!seen.has(page)) seen.set(page, (await fetchBrowsePage({ ...variables, perPage: PER, page })).media.length)
    return seen.get(page)
  }
  const first = await probe(1)
  if (first < PER) return { total: first }
  let lo = 1 // last page known to have items
  let hi = 2
  while ((await probe(hi)) > 0) {
    lo = hi
    hi *= 2
    if (hi > 256) throw new Error('Too many results to count')
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if ((await probe(mid)) > 0) lo = mid
    else hi = mid
  }
  return { total: (lo - 1) * PER + (await probe(lo)) }
}
