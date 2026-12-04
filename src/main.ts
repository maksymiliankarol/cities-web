import './style.css'
import { home } from "./pages/home"

const routes: Record<string, () => string | Promise<string>> = {
  '/': home,
}

const main = document.querySelector('main')!

async function render() {
  const page = routes[location.pathname]
  main.innerHTML = page ? await page() : '<h1>404</h1>'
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