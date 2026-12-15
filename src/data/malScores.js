// Loads the stored MAL scores once per kind. Entry format: { "<malId>": [score, votes, "YYYY-MM-DD"] }
const caches = {}

export function loadMalScores(kind) {
  caches[kind.key] ??= fetch(`${import.meta.env.BASE_URL}data/${kind.malFile}`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((json) => json.entries ?? {})
    .catch(() => ({})) // no file yet: cards just show a dash
  return caches[kind.key]
}

export function lookupMal(entries, malId) {
  const e = malId && entries?.[malId]
  return e ? { score: e[0], votes: e[1], checked: e[2] } : null
}
