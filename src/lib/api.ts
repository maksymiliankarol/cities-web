export const API = import.meta.env.VITE_API_URL
export const WS_API = API.replace(/^http/, 'ws')

// Frontend URL of a room page: /cities/london?room=general
export const roomLink = (city: string, room: string) =>
  `/cities/${city}?room=${encodeURIComponent(room)}`