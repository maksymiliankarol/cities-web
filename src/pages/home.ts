import { API } from '../lib/api';
import { esc } from '../lib/esc'

type City = { id: number; name: string; label: string }

// Data: ask the API for cities matching `q`
async function fetchCities(q: string, signal?: AbortSignal): Promise<City[]> {
  const res = await fetch(`${API}/cities?q=${encodeURIComponent(q)}`, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// View: turn cities into <li> items
function renderCities(cities: City[]) {
  if (!cities.length) return '<li>No cities found</li>'

  return cities
    .map((c) => `<li><a href="/cities/${esc(c.name)}">${esc(c.label)}</a></li>`)
    .join('')
}

// Fetch + render, with a friendly fallback if anything goes wrong
async function search(q: string, signal?: AbortSignal) {
  try {
    return renderCities(await fetchCities(q, signal))
  } catch {
    return '<li>Search failed</li>'
  }
}

// Page: called by the router
export async function home() {
  return `
    <h1>Cities</h1>
    <input id="search" type="search" placeholder="Search cities…" maxlength="50">
    <ul id="results">${await search('')}</ul>
  `
}

// Behavior: live search while typing
let timer: number
let controller: AbortController | undefined

// Listening on `document` (not on the input) because the router replaces the
// page HTML, which would destroy listeners attached directly to the input.
document.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement
  if (input.id !== 'search') return

  // Debounce: wait until the user pauses typing for 250ms
  clearTimeout(timer)
  timer = setTimeout(async () => {
    // Cancel the previous request, if it's still running
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller

    const html = await search(input.value, signal)

    // If we were aborted meanwhile, a newer search owns the results: skip
    if (!signal.aborted) document.querySelector('#results')!.innerHTML = html
  }, 250)
})