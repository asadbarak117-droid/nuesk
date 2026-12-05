const SNAPSHOT_MESSAGE = 'NUSUK_GET_SNAPSHOT'
const UPDATE_MESSAGE = 'NUSUK_DATA_UPDATED'
import { api, apiConfigured, getToken } from './api'

function runtimeAvailable() {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage)
}

function getLaunchTabId() {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('sourceTabId')
  if (value === null || value.trim() === '') return null
  const tabId = Number(value)
  return Number.isSafeInteger(tabId) && tabId >= 0 ? tabId : null
}

export async function checkNusukTab() {
  if (!runtimeAvailable()) {
    return { status: 'demo', mode: 'demo', message: 'Chrome extension APIs are unavailable in the Vite preview.' }
  }
  try {
    const result = await chrome.runtime.sendMessage({ type: SNAPSHOT_MESSAGE, sourceTabId: getLaunchTabId() })
    if (!result) return { status: 'error', mode: 'demo', message: 'The extension service worker returned no response.' }
    const normalized = normalizeResult(result)
    if (apiConfigured && getToken() && result.state === 'connected' && result.sourceTabId != null) {
      api('/groups/snapshot', { method: 'POST', body: { sourceTabId: String(result.sourceTabId), tableStatus: result.tableStatus, groups: result.groups || [] } }).catch(() => {})
    }
    return normalized
  } catch (error) {
    return { status: 'error', mode: 'demo', message: error?.message || 'Could not contact the extension service worker.' }
  }
}

export function subscribeToNusukUpdates(onUpdate) {
  if (!runtimeAvailable() || !chrome.runtime.onMessage) return () => {}
  const sourceTabId = getLaunchTabId()
  const listener = message => {
    if (message?.type === UPDATE_MESSAGE && message.payload && message.sourceTabId === sourceTabId) onUpdate(normalizeResult(message.payload))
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
