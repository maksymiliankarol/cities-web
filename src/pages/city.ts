import { esc } from '../lib/esc'
import { API, WS_API, roomLink } from '../lib/api'
import { getUser, setUsername } from '../lib/user'

type City = { id: number; name: string; label: string }
type Room = { id: number; name: string }
type Incoming = { id: string; name: string; text: string } | { error: string }

// Shorthand for document.querySelector that never returns null
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!

const back = '<p><a href="/">← All cities</a></p>'

export async function city(name: string) {
  // --- 1. Which room is selected? --------------------------------------
  // URLSearchParams decodes for us, so no decodeURIComponent needed.
  // null means no room is selected: we only show the list.
  const selected = new URLSearchParams(location.search).get('room')

  // --- 2. Load the city and its rooms (in parallel) --------------------
  let info: City
  let rooms: Room[]
  try {
    const url = `${API}/cities/${name}`
    const [cityRes, roomsRes] = await Promise.all([fetch(url), fetch(`${url}/rooms`)])

    if (cityRes.status === 404) return `${back}<h1>City not found</h1>`
    if (!cityRes.ok || !roomsRes.ok) throw new Error()

    info = await cityRes.json()
    rooms = await roomsRes.json()
  } catch {
    return `${back}<p>Failed to load city</p>`
  }

// --- 3. Page HTML ----------------------------------------------------
  // Everything from the URL or the API goes through esc()
  const nav = rooms.length
    ? rooms
        .map((r) => {
          const current = r.name === selected ? ' aria-current="page"' : ''
          return `<li><a href="${esc(roomLink(name, r.name))}"${current}>${esc(r.name)}</a></li>`
        })
        .join('')
    : '<li>No rooms yet</li>'

  // Left column
  const sidebar = `
    <aside>
      <a href="/">← All cities</a>
      <h1>${esc(info.label)}</h1>
      <nav><ul>${nav}</ul></nav>
    </aside>
  `

  // No room selected, or one that doesn't exist: sidebar only
  if (selected === null || !rooms.some((r) => r.name === selected)) {
    const text = selected === null ? 'Select a room' : 'Room not found'
    return `<div class="layout">${sidebar}<section><p>${text}</p></section></div>`
  }

  // --- 4. Chat ---------------------------------------------------------
  const html = `
    <div class="layout">
      ${sidebar}
      <section>
        <header>
          <h2>${esc(selected)}</h2>
          <span id="status">Connecting…</span>
          <button id="rename" type="button"></button>
        </header>

        <ul id="messages"></ul>

        <form id="chat">
          <input name="text" autocomplete="off" maxlength="500" required>
          <button>Send</button>
        </form>
      </section>
    </div>

    <dialog id="name-dialog">
      <form method="dialog">
        <label>Username <input id="name-input" maxlength="20" required></label>
        <button value="cancel" formnovalidate>Cancel</button>
        <button value="ok">Save</button>
      </form>
    </dialog>
  `

  return { html, mount: () => mountChat(name, selected) }
}

// Wires up the username dialog and the WebSocket. Returns a cleanup function.
function mountChat(city: string, room: string) {
  const status = $('#status')
  const messages = $('#messages')
  const rename = $<HTMLButtonElement>('#rename')
  const form = $<HTMLFormElement>('#chat')
  const input = $<HTMLInputElement>('#chat input')
  const dialog = $<HTMLDialogElement>('#name-dialog')
  const nameInput = $<HTMLInputElement>('#name-input')

  // --- Username --------------------------------------------------------
  // The "Change" button shows the current name and opens the dialog
  const user = getUser()
  rename.textContent = user.name

  rename.onclick = () => {
    dialog.returnValue = '' // so closing with Esc isn't treated as "Save"
    nameInput.value = user.name
    dialog.showModal()
  }

  dialog.onclose = () => {
    const next = nameInput.value.trim()
    if (dialog.returnValue !== 'ok' || !next) return

    user.name = next
    setUsername(next)
    rename.textContent = next
  }

  // --- WebSocket -------------------------------------------------------
  // The API keeps its own URL shape: /cities/:city/rooms/:room/ws
  const ws = new WebSocket(`${WS_API}/cities/${city}/rooms/${encodeURIComponent(room)}/ws`)

  ws.onopen = () => (status.textContent = 'Connected')
  ws.onclose = () => (status.textContent = 'Disconnected')

  ws.onmessage = (e) => {
    let m: Incoming
    try {
      m = JSON.parse(e.data)
    } catch {
      return // ignore anything that isn't JSON
    }

    // The server rejected our message (e.g. "Reserved name")
    if ('error' in m) {
      status.textContent = `Not sent: ${m.error}`
      return
    }

    // Your own messages go on the right, without a name
    const mine = m.id === user.id

    // Built from text nodes, so no esc() needed
    const bubble = document.createElement('div')
    bubble.className = 'bubble'
    bubble.textContent = m.text

    const li = document.createElement('li')
    li.classList.toggle('mine', mine)

    if (!mine) {
      const author = document.createElement('small')
      author.textContent = `${m.name} #${m.id.slice(0, 4)}`
      li.append(author)
    }

    li.append(bubble)
    messages.append(li)
    messages.scrollTop = messages.scrollHeight // follow new messages
  }

  // The server broadcasts to everyone including us, so we don't add our own message here
  form.onsubmit = (e) => {
    e.preventDefault()
    if (ws.readyState !== WebSocket.OPEN) return

    status.textContent = 'Connected' // clear an old error
    ws.send(JSON.stringify({ id: user.id, name: user.name, text: input.value }))
    input.value = ''
  }

  // Called by the router when the user navigates away
  return () => ws.close()
}