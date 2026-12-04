// AniList descriptions contain HTML (<br>, <i>) and ~!spoiler!~ markers. Return clean plain text.
export function cleanDescription(raw) {
  if (!raw) return ''
  const html = raw.replace(/~!.*?!~/gs, '').replace(/<br\s*\/?>/gi, '\n')
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '' // strips tags, decodes entities
  return text.replace(/\n{3,}/g, '\n\n').trim()
}
