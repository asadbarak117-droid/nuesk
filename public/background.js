const TARGET_ORIGIN = 'https://masar.nusuk.sa'
const TARGET_PATH = '/umrah/mutamer-group/group-list'

chrome.action.onClicked.addListener(tab => {
  const dashboardUrl = new URL(chrome.runtime.getURL('index.html'))
  if (Number.isSafeInteger(tab?.id)) dashboardUrl.searchParams.set('sourceTabId', String(tab.id))
  chrome.tabs.create({ url: dashboardUrl.href })
})

function isNusukGroupList(url) {
  try {
    const parsed = new URL(url)
    return parsed.origin === TARGET_ORIGIN && parsed.pathname.replace(/\/+$/, '') === TARGET_PATH
  } catch {
    return false
  }
}

async function readActiveTab(sourceTabId) {
  let tab
  if (Number.isSafeInteger(sourceTabId)) {
    try {
      tab = await chrome.tabs.get(sourceTabId)
    } catch {
      return { state: 'not-connected', reason: 'The Nusuk tab used to open this dashboard is no longer available.' }
    }
  } else {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true })
    tab = activeTab
  }
  if (!tab?.id || !isNusukGroupList(tab.url || '')) {
    return { state: 'not-connected', reason: 'The tab used to open this dashboard is not the Nusuk Group List page.' }
  }
  try {
    return { ...await chrome.tabs.sendMessage(tab.id, { type: 'NUSUK_READ_GROUPS' }), sourceTabId: String(tab.id) }
  } catch {
    return { state: 'connection-error', reason: 'The page content script did not respond. Reload the Nusuk group-list tab and retry.' }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'NUSUK_GET_SNAPSHOT') {
    readActiveTab(message.sourceTabId).then(sendResponse).catch(() => sendResponse({ state: 'connection-error', reason: 'Could not inspect the Nusuk tab.' }))
    return true
  }

  if (message?.type === 'NUSUK_PAGE_UPDATED' && sender.tab?.id && isNusukGroupList(sender.tab.url || '')) {
    chrome.runtime.sendMessage({ type: 'NUSUK_DATA_UPDATED', sourceTabId: sender.tab.id, payload: message.payload }, () => void chrome.runtime.lastError)
  }
  return false
})
