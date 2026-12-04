import './style.css'
import { home } from './pages/home'
import { city } from './pages/city'

// A page is plain HTML, or HTML plus a mount function that returns a cleanup
type Page = string | { html: string; mount: () => () => void }

const routes: [RegExp, (...params: string[]) => Page | Promise<Page>][] = [
  [/^\/$/, home],
  [/^\/cities\/([a-z0-9-]+)$/, city],
]

const main = document.querySelector('main')!
let cleanup: (() => void) | undefined

async function render() {
  cleanup?.()
  cleanup = undefined

  for (const [pattern, page] of routes) {
    const match = location.pathname.match(pattern)
    if (!match) continue

    const result = await page(...match.slice(1))
    if (typeof result === 'string') {
      main.innerHTML = result
    } else {
      main.innerHTML = result.html
      cleanup = result.mount()
    }
    return
  }
  main.innerHTML = '<h1>404</h1>'
}

document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest('a')
  if (link && link.origin === location.origin) {
    e.preventDefault()
    history.pushState(null, '', link.href)
    render()
  }
})

window.addEventListener('popstate', render)
render()