// Loads the stored MAL scores once. Entry format: { "<malId>": [score, votes, "YYYY-MM-DD"] }
let cache

export function loadMalScores() {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/mal-scores.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((json) => json.entries ?? {})
    .catch(() => ({})) // no file yet: cards just show a dash
  return cache
}

export function lookupMal(entries, malId) {
  const e = malId && entries?.[malId]
  return e ? { score: e[0], votes: e[1], checked: e[2] } : null
}
