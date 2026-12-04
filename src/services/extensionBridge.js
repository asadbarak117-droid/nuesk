const SNAPSHOT_MESSAGE = 'NUSUK_GET_SNAPSHOT'
const UPDATE_MESSAGE = 'NUSUK_DATA_UPDATED'

function runtimeAvailable() {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage)
}

export async function checkNusukTab() {
  if (!runtimeAvailable()) {
    return { status: 'demo', mode: 'demo', message: 'Chrome extension APIs are unavailable in the Vite preview.' }
  }
  try {
    const result = await chrome.runtime.sendMessage({ type: SNAPSHOT_MESSAGE })
    if (!result) return { status: 'error', mode: 'demo', message: 'The extension service worker returned no response.' }
    return normalizeResult(result)
  } catch (error) {
    return { status: 'error', mode: 'demo', message: error?.message || 'Could not contact the extension service worker.' }
  }
}

export function subscribeToNusukUpdates(onUpdate) {
  if (!runtimeAvailable() || !chrome.runtime.onMessage) return () => {}
  const listener = message => {
    if (message?.type === UPDATE_MESSAGE && message.payload) onUpdate(normalizeResult(message.payload))
  }
  chrome.runtime.onMessage.addListener(listener)
  return () => chrome.runtime.onMessage.removeListener(listener)
}

function normalizeResult(result) {
  if (result.state === 'connected') {
    return { status: 'connected', mode: 'live', snapshot: result, message: result.reason || '' }
  }
  if (result.state === 'not-connected') {
    return { status: 'not-connected', mode: 'demo', message: 'Nusuk Group List is not the active tab. Showing demo data.' }
  }
  if (result.state === 'connection-error') {
    return { status: 'error', mode: 'live', snapshot: result, message: result.reason || 'The Nusuk content script did not respond.' }
  }
  return { status: 'error', mode: 'demo', message: result.reason || 'Unable to read the Nusuk page.' }
}
