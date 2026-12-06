import { useCallback, useEffect, useMemo, useState } from 'react'
import { CircleHelp, Info } from 'lucide-react'
import { useClock } from './hooks/useClock'
import { checkNusukTab, subscribeToNusukUpdates } from './services/extensionBridge'
import { createLog, DEMO_GROUPS } from './services/mockData'
import { CaptchaStatus, ClockCard, ConnectionStatus, Footer, GroupSelection, Header, ReadyGroup, SendLog, Sidebar, Statistics, TargetTime, Toast } from './components/DashboardSections'
import './App.css'
import './extension.css'
import { api, apiConfigured, getToken, setToken, setUnauthorizedHandler } from './services/api'
import { AuthPanel } from './components/AuthPanel'

const VERSION = '1.0.0'
const EMPTY_GROUPS = []

function App() {
  const now = useClock()
  const [enabled, setEnabled] = useState(true)
  const [connection, setConnection] = useState({ status: 'checking', mode: 'demo', message: 'Checking the active tab…' })
  const [selectedIds, setSelectedIds] = useState([])
  const [target, setTarget] = useState('')
  const [prepared, setPrepared] = useState(0)
  const [captchaSolved, setCaptchaSolved] = useState(0)
  const [captchaPending] = useState(0)
  const [preparationStatus, setPreparationStatus] = useState('idle')
  const [logs, setLogs] = useState([])
  const [notice, setNotice] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [authUser, setAuthUser] = useState(null)
  const [authReady, setAuthReady] = useState(!apiConfigured)

  const loadUserData = useCallback(async () => {
    const [settingsResult, activityResult, _groupsResult, preparationsResult] = await Promise.all([
      api('/settings'),
      api('/activity'),
      api('/groups'),
      api('/preparations'),
    ])
    const settings = settingsResult.settings
    const targetValue = settings.targetTime ? new Date(settings.targetTime).toLocaleString('sv-SE').replace(' ', 'T').slice(0, 16) : ''
    const preparedCount = preparationsResult.preparations.reduce((total, entry) => total + entry.groups.length, 0)
    const activityLogs = activityResult.logs.map(log => {
      const date = new Date(log.occurredAt)
      return {
        id: log._id,
        groupNumber: log.groupNumber || '',
        groupName: log.groupName || '',
        action: log.action,
        status: log.status,
        date: date.toLocaleDateString(),
        time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      }
    })

    setEnabled(settings.enabled)
    setTarget(targetValue)
    setCaptchaSolved(settings.captchaSolved)
    setPrepared(preparedCount)
    setLogs(activityLogs)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => { setAuthUser(null); setAuthReady(true); setEnabled(true); setTarget(''); setLogs([]); setPrepared(0); setCaptchaSolved(0) })
    if (!apiConfigured) return
    if (!getToken()) {
      setAuthUser(null)
      setAuthReady(true)
      return
    }
    let active = true
    api('/auth/me')
      .then(async ({ user }) => {
        if (!active) return
        setAuthUser(user)
        try {
          await loadUserData()
        } catch (error) {
          if (active) notify('warning', `Signed in, but dashboard data could not be loaded: ${error.message}`)
        }
      })
      .catch(() => { if (active) setAuthUser(null) })
      .finally(() => { if (active) setAuthReady(true) })
    return () => { active = false; setUnauthorizedHandler(() => {}) }
  }, [loadUserData])

  async function authenticate(mode, credentials) {
    const result = await api(`/auth/${mode}`, { method: 'POST', body: credentials, auth: false })
    setToken(result.token)
    setAuthUser(result.user)
    setAuthReady(true)
    try {
      await loadUserData()
    } catch (error) {
      if (getToken()) notify('warning', `Signed in, but dashboard data could not be loaded: ${error.message}`)
    }
  }

  const refreshConnection = useCallback(async () => {
    setConnection(await checkNusukTab())
  }, [])

  useEffect(() => {
    const unsubscribe = subscribeToNusukUpdates(setConnection)
    let active = true
    checkNusukTab().then(result => { if (active) setConnection(result) })
    return () => { active = false; unsubscribe() }
  }, [])

  const liveMode = connection.mode === 'live'
  const groups = liveMode ? (connection.snapshot?.groups || EMPTY_GROUPS) : DEMO_GROUPS
  const eligibleGroups = useMemo(() => groups.filter(group => group.eligible ?? group.state === 'Package Assigned'), [groups])
  const selectedGroups = useMemo(() => liveMode
    ? eligibleGroups.filter(group => group.selectionState === 'selected')
    : eligibleGroups.filter(group => selectedIds.includes(group.id)), [eligibleGroups, liveMode, selectedIds])
  const selectedIdsForDisplay = liveMode ? selectedGroups.map(group => group.id) : selectedIds
  const unknownSelectionCount = liveMode ? eligibleGroups.filter(group => group.selectionState === 'unknown').length : 0
  const selectionKnown = unknownSelectionCount === 0
  const selectedDisplay = unknownSelectionCount ? `${selectedGroups.length} + ${unknownSelectionCount} ?` : selectedGroups.length

  function notify(type, message) {
    setNotice({ type, message })
    window.clearTimeout(notify.timer)
    notify.timer = window.setTimeout(() => setNotice(null), 3600)
  }
  function toggleEnabled(value) {
    setEnabled(value)
    if (apiConfigured && getToken()) api('/settings', { method: 'PATCH', body: { enabled: value } }).catch(error => notify('error', error.message))
    notify(value ? 'success' : 'info', value ? 'Extension enabled.' : 'Extension disabled. Your settings and logs are preserved.')
  }
  function handleReady() {
    if (!enabled) return notify('error', 'Turn the extension on before preparing groups.')
    if (!liveMode && connection.status !== 'not-connected' && connection.status !== 'demo' && connection.status !== 'error') return notify('warning', 'Wait for the connection check to finish.')
    if (liveMode && connection.status !== 'connected') return notify('error', 'The Nusuk page connection is unavailable. Refresh and try again.')
    if (!selectionKnown) return notify('warning', `The checkbox state is unknown for ${unknownSelectionCount} eligible row${unknownSelectionCount === 1 ? '' : 's'}. Check the Nusuk page directly; no groups were prepared.`)
    if (!selectedGroups.length) return notify('warning', 'Select at least one eligible group first.')
    if (target && new Date(target).getTime() <= Date.now()) return notify('error', 'Your target time has passed. Set a future target or clear it.')
    setPreparationStatus('preparing')
    const action = liveMode ? 'Prepared from live page data for manual step' : 'Prepared in demo preview for manual step'
    const persistPreparation = apiConfigured && getToken() ? api('/groups/prepare', { method: 'POST', body: { sourceTabId: new URLSearchParams(location.search).get('sourceTabId') || 'preview', targetTime: target || null, groups: selectedGroups.map(group => ({ groupKey: group.id, number: group.number, name: group.name })) } }) : Promise.resolve()
    window.setTimeout(async () => {
      try { await persistPreparation } catch (error) { notify('error', `Could not save preparation: ${error.message}`); setPreparationStatus('idle'); return }
      setPrepared(value => value + selectedGroups.length)
      if (!apiConfigured || !getToken()) setLogs(current => [...selectedGroups.map(group => createLog(group, action)), ...current])
      else api('/activity').then(({ logs: persisted }) => setLogs(persisted.map(log => { const date = new Date(log.occurredAt); return { id: log._id, groupNumber: log.groupNumber || '', groupName: log.groupName || '', action: log.action, status: log.status, date: date.toLocaleDateString(), time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) } }))).catch(() => {})
      setPreparationStatus('prepared')
      notify('success', `${selectedGroups.length} ${selectedGroups.length === 1 ? 'group' : 'groups'} organized for your next manual step.`)
      window.setTimeout(() => setPreparationStatus('idle'), 1200)
    }, 250)
  }
  async function copyLogs() {
    const text = logs.map(log => `${log.groupNumber} | ${log.groupName} | ${log.action} | ${log.status} | ${log.date} ${log.time}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      notify('success', 'Preparation log copied to clipboard.')
    } catch {
      notify('error', 'Clipboard access was unavailable. Check browser permissions and try again.')
    }
  }
  function clearLogs() {
    if (!window.confirm('Clear all preparation logs? This cannot be undone.')) return
    setLogs([])
    if (apiConfigured && getToken()) api('/activity', { method: 'DELETE' }).catch(error => notify('error', error.message))
    notify('info', 'Preparation logs cleared.')
  }

  const connectionLabel = liveMode ? 'Live page' : connection.status === 'checking' ? 'Checking' : 'Demo mode'
  const selectionMessage = liveMode
    ? connection.snapshot?.reason || 'No eligible groups detected in the visible table.'
    : undefined

  if (apiConfigured && !authReady) return <main className="auth-shell"><div className="auth-loading">Loading your workspace…</div></main>
  if (apiConfigured && !authUser) return <AuthPanel onAuthenticated={authenticate} configured={apiConfigured} />

  return <main className="app-shell">
    <Sidebar open={sidebarOpen} version={VERSION} onNavigate={() => setSidebarOpen(false)} />
    {sidebarOpen && <button className="sidebar-scrim" type="button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <div className="workspace">
      <Header enabled={enabled} onToggle={toggleEnabled} version={VERSION} onMenuToggle={() => setSidebarOpen(value => !value)} user={authUser} onLogout={() => { setToken(null); setAuthUser(null); setAuthReady(true); setLogs([]); setPrepared(0); setEnabled(true); setTarget(''); setCaptchaSolved(0) }} />
      <div className="dashboard-content">
        <div className="page-intro"><div><span className="eyebrow">DASHBOARD / OVERVIEW</span><h1>Welcome back</h1><p>Monitor your group readiness and prepare the next manual step.</p></div><div className="intro-date"><span>LOCAL DATE</span><strong>{now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</strong></div></div>
        <section className="dashboard-section" id="overview">
          <div className="overview-top"><div><span className="section-kicker">AT A GLANCE</span><h2>Group overview</h2></div><ConnectionStatus status={connection.status} mode={connection.mode} message={connection.message} onRefresh={refreshConnection} /></div>
          {!enabled && <div className="disabled-banner"><Info size={16} /> Preparation controls are disabled. Your settings and logs are preserved.</div>}
          {connection.mode === 'demo' && <div className="preview-note"><Info size={15} /><span>Demo data is shown because live page data is unavailable.</span></div>}
          {liveMode && connection.status === 'connected' && <div className="preview-note"><Info size={15} /><span>Counts reflect visible rows currently rendered by Nusuk.</span></div>}
          {liveMode && connection.snapshot?.tableStatus && !['ready', 'empty'].includes(connection.snapshot.tableStatus) && <div className="disabled-banner"><Info size={16} /> Live page detected, but the group table could not be read reliably. Demo data is not substituted.</div>}
          <Statistics matched={eligibleGroups.length} selected={selectedDisplay} solved={captchaSolved} prepared={prepared} />
        </section>
        <div className="dashboard-grid">
          <section className="dashboard-section group-section" id="groups"><div className="section-title"><div><span className="section-kicker">GROUP MANAGEMENT</span><h2>Group selection</h2></div><span className="section-description">Review eligible groups and prepare them for your next step.</span></div>
            <GroupSelection groups={groups} selectedIds={selectedIdsForDisplay} onToggle={id => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])} onSelectAll={() => setSelectedIds(eligibleGroups.map(group => group.id))} onDeselectAll={() => setSelectedIds([])} enabled={enabled} readOnly={liveMode} emptyMessage={selectionMessage} selectionSummary={`${selectedDisplay}/${eligibleGroups.length}`} unknownSelectionCount={unknownSelectionCount} />
            <ReadyGroup enabled={enabled} connectionLabel={connectionLabel} selectedCount={selectedGroups.length} selectionKnown={selectionKnown} target={target} onReady={handleReady} status={preparationStatus} />
          </section>
          <div className="dashboard-aside">
            <section className="dashboard-section" id="schedule"><div className="section-title"><div><span className="section-kicker">TIMING</span><h2>Target schedule</h2></div></div>
              <ClockCard now={now} target={target} />
              <TargetTime target={target} now={now} onSet={value => { setTarget(value); if (apiConfigured && getToken()) api('/settings', { method: 'PATCH', body: { targetTime: new Date(value).toISOString() } }).catch(error => notify('error', error.message)); notify('success', 'Target time saved.') }} onClear={() => { setTarget(''); if (apiConfigured && getToken()) api('/settings', { method: 'PATCH', body: { targetTime: null } }).catch(error => notify('error', error.message)); notify('info', 'Target time cleared.') }} enabled={enabled} />
            </section>
            <section className="dashboard-section" id="verification"><div className="section-title"><div><span className="section-kicker">ACCOUNT SECURITY</span><h2>Verification status</h2></div></div>
              <CaptchaStatus solved={captchaSolved} pending={captchaPending} onMarkCompleted={() => { setCaptchaSolved(count => { const next = count + 1; if (apiConfigured && getToken()) api('/settings', { method: 'PATCH', body: { captchaSolved: next } }).catch(error => notify('error', error.message)); return next }); notify('success', 'Verification completion recorded by you.') }} enabled={enabled} />
            </section>
          </div>
        </div>
        <section className="dashboard-section activity-section" id="activity"><div className="section-title"><div><span className="section-kicker">RECENT EVENTS</span><h2>Activity log</h2></div><span className="section-description">A local record of preparation events.</span></div><SendLog logs={logs} onCopy={copyLogs} onClear={clearLogs} /></section>
        <Footer liveMode={liveMode} />
      </div>
    </div>
    <Toast notice={notice} onDismiss={() => setNotice(null)} />
    <span className="sr-only"><CircleHelp /> Reaching the target time will not submit groups.</span>
  </main>
}

export default App
