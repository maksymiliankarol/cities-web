// localStorage can throw (private mode, blocked storage), so wrap it
const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

export function getUser() {
  let id = read('userId')
  if (!id) {
    id = crypto.randomUUID()
    write('userId', id)
  }
  return { id, name: read('username') ?? 'Anonymous' }
}

export const setUsername = (name: string) => write('username', name)