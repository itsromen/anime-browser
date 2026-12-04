const ENDPOINT = 'https://graphql.anilist.co'

const BROWSE_QUERY = `
query ($page: Int, $perPage: Int, $sort: [MediaSort]) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { currentPage lastPage hasNextPage }
    media(type: ANIME, sort: $sort, isAdult: false) {
      id
      idMal
      title { romaji english }
      coverImage { large color }
      averageScore
      format
      episodes
      seasonYear
      status
    }
  }
}`

export async function fetchBrowsePage({ page = 1, perPage = 24, sort = ['POPULARITY_DESC'] } = {}) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: BROWSE_QUERY, variables: { page, perPage, sort } }),
  })
  if (res.status === 429) {
    const wait = res.headers.get('Retry-After')
    throw new Error(`AniList rate limit hit${wait ? `, try again in ${wait}s` : ''}`)
  }
  const json = await res.json()
  if (!res.ok || json.errors) throw new Error(json.errors?.[0]?.message ?? `HTTP ${res.status}`)
  return json.data.Page
}
