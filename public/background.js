const TARGET_ORIGIN = 'https://masar.nusuk.sa'
const TARGET_PATH = '/umrah/mutamer-group/group-list'

function isNusukGroupList(url) {
  try {
    const parsed = new URL(url)
    return parsed.origin === TARGET_ORIGIN && parsed.pathname.replace(/\/+$/, '') === TARGET_PATH
  } catch {
    return false
  }
}

async function readActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !isNusukGroupList(tab.url || '')) {
    return { state: 'not-connected', reason: 'The active tab is not the Nusuk Group List page.' }
  }
  try {
    return await chrome.tabs.sendMessage(tab.id, { type: 'NUSUK_READ_GROUPS' })
  } catch {
    return { state: 'connection-error', reason: 'The page content script did not respond. Reload the Nusuk group-list tab and retry.' }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'NUSUK_GET_SNAPSHOT') {
    readActiveTab().then(sendResponse).catch(() => sendResponse({ state: 'connection-error', reason: 'Could not inspect the active tab.' }))
    return true
  }

  if (message?.type === 'NUSUK_PAGE_UPDATED' && sender.tab?.id && isNusukGroupList(sender.tab.url || '')) {
    chrome.runtime.sendMessage({ type: 'NUSUK_DATA_UPDATED', payload: message.payload }, () => void chrome.runtime.lastError)
  }
  return false
})
