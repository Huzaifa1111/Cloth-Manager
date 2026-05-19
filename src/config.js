// API Configuration for Electron Desktop App
const isElectron = window && window.process && window.process.type === 'renderer'

// If running in browser (e.g. mobile), point to the host IP instead of localhost
export const API_BASE_URL = isElectron 
  ? 'http://localhost:5001' 
  : `http://${window.location.hostname}:5001`

export const IS_ELECTRON = isElectron
