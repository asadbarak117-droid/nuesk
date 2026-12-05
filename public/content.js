(() => {
  const GUARD_KEY = '__nusukGroupManagerContentScriptV1'
  if (window[GUARD_KEY]) return
  window[GUARD_KEY] = true

  const TARGET_PATH = '/umrah/mutamer-group/group-list'
  const READ_MESSAGE = 'NUSUK_READ_GROUPS'
  const PAGE_UPDATE_MESSAGE = 'NUSUK_PAGE_UPDATED'
  let observer
  let debounceTimer
  let lastSnapshot = ''

  function isTargetPage() {
    return location.origin === 'https://masar.nusuk.sa' && location.pathname.replace(/\/+$/, '') === TARGET_PATH
  }

  function isVisible(element) {
    if (!element?.isConnected) return false
    const rect = element.getBoundingClientRect()
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.right <= 0 || rect.top >= innerHeight || rect.left >= innerWidth) return false
    for (let current = element; current && current !== document.documentElement; current = current.parentElement) {
      const style = getComputedStyle(current)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      if (current !== element && /(auto|scroll|hidden|clip)/.test(`${style.overflow} ${style.overflowX} ${style.overflowY}`)) {
        const parentRect = current.getBoundingClientRect()
        if (rect.bottom <= parentRect.top || rect.top >= parentRect.bottom || rect.right <= parentRect.left || rect.left >= parentRect.right) return false
      }
    }
    return element.getClientRects().length > 0
  }

  function textOf(element) {
    return (element?.innerText || element?.textContent || '').replace(/\s+/g, ' ').trim()
  }

  function normalizeHeader(value) {
    return value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}#]+/gu, ' ').trim()
  }

  function getRows(table) {
    return [...table.querySelectorAll('tr, [role="row"]')].filter(row => isVisible(row))
  }

  function getCells(row) {
    return [...row.querySelectorAll('th, td, [role="columnheader"], [role="cell"], [role="gridcell"]')]
  }

  function getColumnIndexes(headers) {
    const labels = headers.map(cell => isVisible(cell) ? normalizeHeader(textOf(cell)) : '')
    const numberIndex = labels.findIndex(label => /(group|mutamer).*(number|no|#)|^(number|no|#)$/.test(label))
    const nameIndex = labels.findIndex(label => label === 'name' || label.endsWith(' name'))
    const stateIndex = labels.findIndex(label => label === 'state' || label === 'status' || label.endsWith(' state') || label.endsWith(' status'))
    if (numberIndex < 0 || nameIndex < 0 || stateIndex < 0 || new Set([numberIndex, nameIndex, stateIndex]).size !== 3) return null
    return { numberIndex, nameIndex, stateIndex }
  }

  function findTable() {
    const tables = [...document.querySelectorAll('table, [role="table"], [role="grid"]')].filter(isVisible)
    const matches = []
    const sawTable = tables.length > 0
    for (const table of tables) {
      const rows = getRows(table)
      const headerRow = rows.find(row => row.querySelector('th, [role="columnheader"]'))
      if (!headerRow) continue
      const headers = getCells(headerRow)
      const columns = getColumnIndexes(headers)
      if (columns) matches.push({ table, rows, headerRow, columns })
    }
    if (matches.length > 1) return { error: 'multiple-matching-tables', reason: 'More than one visible table has group number, name, and state headings.' }
    if (matches.length === 1) return { ...matches[0], error: null }
    if (sawTable) return { error: 'unrecognized-table', reason: 'A visible table was found, but its header row did not clearly label group number, group name, and state columns.' }
    return { error: 'table-not-found', reason: 'No visible semantic table or grid was found on the group-list page.' }
  }

  function rowSelection(row) {
    const controls = [...row.querySelectorAll('input[type="checkbox"], [role="checkbox"]')].filter(isVisible)
    if (!controls.length) return 'unknown'
    if (controls.length > 1) return 'unknown'
    const states = controls.map(control => {
      if (control.matches('input[type="checkbox"]')) {
        if (control.indeterminate) return 'unknown'
        return control.checked ? 'selected' : 'not-selected'
      }
      const value = control.getAttribute('aria-checked')
      return value === 'true' ? 'selected' : value === 'false' ? 'not-selected' : 'unknown'
    })
    if (states.includes('selected')) return 'selected'
    return states.every(state => state === 'not-selected') ? 'not-selected' : 'unknown'
  }

  function readPage() {
    if (!isTargetPage()) return { state: 'not-connected', reason: 'The active tab is not the Nusuk Group List page.' }
    const found = findTable()
    if (found.error) return { state: 'connected', tableStatus: found.error, reason: found.reason, groups: [], totalEligible: 0, selectedCount: 0, selectionAvailable: false }

    const dataRows = found.rows.filter(row => row !== found.headerRow && !row.querySelector('th, [role="columnheader"]'))
    const groups = dataRows.map((row, index) => {
      const cells = getCells(row)
      const numberCell = cells[found.columns.numberIndex]
      const nameCell = cells[found.columns.nameIndex]
      const stateCell = cells[found.columns.stateIndex]
      const number = isVisible(numberCell) ? textOf(numberCell) : ''
      const name = isVisible(nameCell) ? textOf(nameCell) : ''
      const state = isVisible(stateCell) ? textOf(stateCell) : ''
      const selectionState = rowSelection(row)
      const eligible = state.toLocaleLowerCase() === 'package assigned'
        return { id: `${number}::${name}::${index}`, externalKey: `${number}::${name}::${index}`, number, name, state, eligible, selectionState }
    }).filter(group => group.number && group.name && group.state)

    const eligibleGroups = groups.filter(group => group.eligible)
    return {
      state: 'connected', tableStatus: groups.length ? 'ready' : 'empty',
      reason: groups.length ? '' : 'The group table is available but contains no visible data rows.',
      groups, totalEligible: eligibleGroups.length,
      selectedCount: eligibleGroups.filter(group => group.selectionState === 'selected').length,
      unknownSelectionCount: eligibleGroups.filter(group => group.selectionState === 'unknown').length,
      selectionAvailable: eligibleGroups.every(group => group.selectionState !== 'unknown'),
    }
  }

  function publishIfChanged() {
    if (!isTargetPage()) return
    const snapshot = readPage()
    const serialized = JSON.stringify(snapshot)
    if (serialized === lastSnapshot) return
    lastSnapshot = serialized
    chrome.runtime.sendMessage({ type: PAGE_UPDATE_MESSAGE, payload: snapshot }, () => void chrome.runtime.lastError)
  }

  function schedulePublish() {
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(publishIfChanged, 180)
  }

  if (isTargetPage()) {
    observer = new MutationObserver(schedulePublish)
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true })
    schedulePublish()
    document.addEventListener('change', onControlChange, true)
    document.addEventListener('click', onControlClick, true)
  }

  function onControlChange() { schedulePublish() }
  function onControlClick(event) {
    if (event.target instanceof Element && event.target.closest('input[type="checkbox"], [role="checkbox"]')) schedulePublish()
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== READ_MESSAGE) return false
    sendResponse(readPage())
    return false
  })
  window.addEventListener('pagehide', () => {
    observer?.disconnect()
    clearTimeout(debounceTimer)
    document.removeEventListener('change', onControlChange, true)
    document.removeEventListener('click', onControlClick, true)
    delete window[GUARD_KEY]
  }, { once: true })
})()
