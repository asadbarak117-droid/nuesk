import {
  Activity, AlarmClock, ArrowUpRight, Check, CheckCircle2, CircleHelp, Clipboard,
  Clock3, Copy, ExternalLink, LayoutDashboard, ListChecks, LogOut, Menu, RefreshCw,
  ShieldCheck, Trash2, UsersRound, X,
} from 'lucide-react'
import { useState } from 'react'
import { getCountdown } from '../hooks/useClock'
import { TARGET_PAGE } from '../services/mockData'

export function Sidebar({ open, onNavigate, version }) {
  const [activeSection, setActiveSection] = useState('#overview')
  const links = [
    { href: '#overview', label: 'Overview', icon: LayoutDashboard },
    { href: '#groups', label: 'Group selection', icon: UsersRound },
    { href: '#schedule', label: 'Target schedule', icon: AlarmClock },
    { href: '#verification', label: 'Verification', icon: ShieldCheck },
    { href: '#activity', label: 'Activity log', icon: ListChecks },
  ]
  return <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
    <div className="sidebar-brand"><div className="brand-mark"><Activity size={20} strokeWidth={2.2} /></div><div><strong>Nusuk</strong><span>GROUP MANAGER</span></div></div>
    <div className="sidebar-caption">WORKSPACE</div>
    <nav className="sidebar-nav" aria-label="Dashboard sections">
      {links.map(({ href, label, icon: Icon }) => <a key={href} className={`nav-link ${activeSection === href ? 'nav-current' : ''}`} href={href} onClick={() => { setActiveSection(href); onNavigate() }}><Icon size={17} /><span>{label}</span>{activeSection === href && <i />}</a>)}
    </nav>
    <div className="sidebar-bottom"><div className="sidebar-orb"><ShieldCheck size={16} /></div><strong>Secure by design</strong><p>Local dashboard. No credentials or account tokens are collected.</p><span className="sidebar-version">VERSION {version}</span></div>
  </aside>
}

export function Header({ enabled, onToggle, version, onMenuToggle, user, onLogout }) {
  return <header className="topbar">
    <button className="menu-toggle" type="button" aria-label="Toggle navigation" onClick={onMenuToggle}><Menu size={19} /></button>
    <div className="header-heading"><span>UMRAH OPERATIONS</span><strong>Group workspace</strong></div>
    <div className="topbar-actions"><span className="version">v{version}</span><span className={`extension-state ${enabled ? 'state-enabled' : ''}`}><i />{enabled ? 'Extension on' : 'Extension off'}</span>
      <button className={`switch ${enabled ? 'is-on' : ''}`} role="switch" aria-checked={enabled} aria-label="Enable extension" onClick={() => onToggle(!enabled)}><span /></button>
      {user && <button className="logout-button" type="button" onClick={onLogout} title={`Sign out ${user.email || ''}`}><LogOut size={14} /><span>Logout</span></button>}
    </div>
  </header>
}

export function ConnectionStatus({ status, mode, message, onRefresh }) {
  const connected = status === 'connected'
  const title = connected ? 'Connected to Nusuk Group List' : status === 'checking' ? 'Checking active tab' : status === 'error' ? 'Connection error' : status === 'demo' ? 'Demo mode' : 'Not connected'
  const detail = connected ? message || 'Live page data is updating from the active tab.' : message || (mode === 'demo' ? 'Using local demo groups.' : 'Open the Nusuk group list in Chrome.')
  return <section className="connection card">
    <div className={`connection-icon ${connected ? 'connected' : ''}`}><Activity size={16} /></div>
    <div className="connection-copy"><strong>{title}</strong><span title={detail}>{detail}</span></div>
    <button className="icon-button" title="Refresh active tab data" aria-label="Refresh connection" onClick={onRefresh} disabled={status === 'checking'}><RefreshCw size={15} /></button>
    <a className="external-link" href={TARGET_PAGE} target="_blank" rel="noreferrer" title="Open Nusuk group list"><ExternalLink size={14} /></a>
  </section>
}

export function Statistics({ matched, selected, solved, prepared }) {
  const items = [
    { label: 'Total matched', value: matched, icon: UsersRound, tone: 'blue' },
    { label: 'Groups selected', value: selected, icon: ListChecks, tone: 'purple' },
    { label: 'Captchas solved', value: solved, icon: ShieldCheck, tone: 'green' },
    { label: 'Groups prepared', value: prepared, icon: CheckCircle2, tone: 'amber' },
  ]
  return <section className="stats-grid" aria-label="Group statistics">{items.map(({ label, value, icon: Icon, tone }) =>
    <article className="stat-card card" key={label}><div className={`stat-icon ${tone}`}><Icon size={16} /></div><span className="stat-value">{value}</span><span className="stat-label">{label}</span></article>
  )}</section>
}

export function ClockCard({ now, target }) {
  const countdown = getCountdown(target, now)
  const parts = countdown && [countdown.days, countdown.hours, countdown.minutes, countdown.seconds]
  return <section className="card time-card">
    <div className="section-heading"><div><div className="eyebrow">LOCAL TIME</div><h2><Clock3 size={17} /> Live clock</h2></div><span className="live-dot">Live</span></div>
    <div className="clock-row"><strong>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</strong><span>{now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
    <div className="divider" />
    <div className="section-heading countdown-heading"><div><div className="eyebrow">TARGET COUNTDOWN</div><h2><AlarmClock size={17} /> {countdown?.reached ? 'Target reached' : target ? 'Time remaining' : 'No target set'}</h2></div>{countdown && !countdown.reached && <span className="waiting-pill">Waiting</span>}</div>
    {!target ? <p className="muted">Choose a target time below. Reaching it never submits groups.</p> : countdown.reached ? <p className="success-note"><CheckCircle2 size={15} /> Your target time has arrived. Continue manually in Nusuk.</p> : <div className="countdown">{parts.map((value, index) => <div className="countdown-unit" key={index}><b>{String(value).padStart(2, '0')}</b><small>{['DAYS', 'HRS', 'MIN', 'SEC'][index]}</small></div>)}</div>}
  </section>
}

export function TargetTime({ target, now, onSet, onClear, enabled }) {
  const [date, setDate] = useState(() => target ? toLocalDateInput(target) : '')
  const [time, setTime] = useState(() => target ? toLocalTimeInput(target) : '')
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    const chosen = new Date(`${date}T${time}`)
    if (!date || !time || Number.isNaN(chosen.getTime())) return setError('Choose a valid date and time.')
    if (chosen <= new Date()) return setError('Target time must be in the future.')
    setError('')
    onSet(chosen.toISOString())
  }
  return <section className="card target-card">
    <div className="section-heading"><div><div className="eyebrow">SCHEDULING</div><h2><AlarmClock size={17} /> Target time</h2></div>{target && <span className="target-set">Set</span>}</div>
    {target && <p className="target-display">{new Date(target).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>}
    <form className="target-form" onSubmit={submit}>
      <label>Date<input type="date" value={date} min={toLocalDateInput(now)} onChange={e => setDate(e.target.value)} disabled={!enabled} /></label>
      <label>Time<input type="time" value={time} onChange={e => setTime(e.target.value)} disabled={!enabled} /></label>
      <button className="button button-primary" type="submit" disabled={!enabled}>Set target</button>
      <button className="button button-quiet" type="button" onClick={() => { onClear(); setDate(''); setTime(''); setError('') }} disabled={!enabled || !target}>Clear</button>
    </form>
    {error && <p className="field-error" role="alert">{error}</p>}
  </section>
}

function toLocalDateInput(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function toLocalTimeInput(value) {
  const date = new Date(value)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function GroupSelection({ groups, selectedIds, onToggle, onSelectAll, onDeselectAll, enabled, readOnly = false, emptyMessage, selectionSummary, unknownSelectionCount = 0 }) {
  const eligible = groups.filter(group => group.eligible ?? group.state?.toLocaleLowerCase() === 'package assigned')
  return <section className="card groups-card">
    <div className="section-heading"><div><div className="eyebrow">GROUPS <span className="demo-tag">{readOnly ? 'LIVE PAGE' : 'DEMO DATA'}</span></div><h2><UsersRound size={17} /> Group selection</h2></div><span className="count-badge">{selectionSummary ?? `${selectedIds.length}/${eligible.length}`}</span></div>
    <div className="group-toolbar"><span>{eligible.length} eligible groups{readOnly ? ' · selected on page' : ''}</span><div><button type="button" onClick={onSelectAll} disabled={!enabled || readOnly || eligible.length === 0}>Select all</button><button type="button" onClick={onDeselectAll} disabled={!enabled || readOnly || !selectedIds.length}>Clear</button></div></div>
    {readOnly && unknownSelectionCount > 0 && <p className="selection-unknown-note">Checkbox state is unknown for {unknownSelectionCount} eligible row{unknownSelectionCount === 1 ? '' : 's'}. These rows are not counted as unselected.</p>}
    <div className="group-list">{groups.map(group => {
      const canSelect = group.eligible ?? group.state?.toLocaleLowerCase() === 'package assigned'
      const checked = readOnly ? group.selectionState === 'selected' : selectedIds.includes(group.id)
      return <label className={`group-row ${!canSelect ? 'ineligible' : ''}`} key={group.id}>
        {readOnly && group.selectionState === 'unknown'
          ? <span className="checkbox-unknown" role="img" aria-label="Selection state unknown" title="The page checkbox state could not be determined">?</span>
          : <input type="checkbox" checked={checked} disabled={!enabled || readOnly || !canSelect} onChange={() => onToggle(group.id)} aria-label={`${group.number} ${checked ? 'selected' : 'not selected'}`} />}
        <span className="group-info"><strong>{group.number}<small>{group.name}</small></strong></span>
        <span className={`state-pill ${canSelect ? 'eligible' : ''}`}>{readOnly ? group.state : canSelect ? 'Eligible' : 'Pending'}</span>
      </label>
    })}</div>
    {!eligible.length && <p className="empty-inline">{emptyMessage || 'No eligible groups found.'}</p>}
  </section>
}

export function ReadyGroup({ enabled, connectionLabel, selectedCount, selectionKnown = true, target, onReady, status }) {
  return <section className="ready-wrap"><div className="ready-copy"><div><h2>Ready group</h2><p>Organize selected groups for your next manual step.</p></div><button type="button" className="button button-ready" onClick={onReady} disabled={!enabled || !selectionKnown || status === 'preparing'}><ArrowUpRight size={16} />{status === 'preparing' ? 'Preparing…' : 'Prepare groups'}</button></div>
    <div className="ready-requirements"><span className={enabled ? 'complete' : ''}>{enabled ? <Check size={12} /> : <X size={12} />} Extension {enabled ? 'on' : 'off'}</span><span className="complete"><Check size={12} /> {connectionLabel}</span><span className={selectedCount && selectionKnown ? 'complete' : ''}>{selectedCount && selectionKnown ? <Check size={12} /> : <X size={12} />} {selectedCount} selected{selectionKnown ? '' : ' · some unknown'}</span>{target && <span className="complete"><Check size={12} /> Target set</span>}</div>
  </section>
}

export function CaptchaStatus({ solved, pending, onMarkCompleted, enabled }) {
  const status = solved ? 'User verification completed' : 'Waiting for CAPTCHA'
  return <section className="card captcha-card"><div className="section-heading"><div><div className="eyebrow">SECURITY</div><h2><ShieldCheck size={17} /> Verification</h2></div><span className="waiting-pill"><CircleHelp size={12} /> {status}</span></div>
    <p className="muted">Complete any challenge yourself in the official Nusuk interface. This preview does not interact with CAPTCHA.</p>
    <div className="captcha-counts"><span><b>{solved}</b> completed</span><span><b>{pending}</b> pending</span></div>
    <button type="button" className="verification-button" onClick={onMarkCompleted} disabled={!enabled}>I completed verification</button>
  </section>
}

export function SendLog({ logs, onCopy, onClear }) {
  return <section className="card log-card"><div className="section-heading"><div><div className="eyebrow">ACTIVITY</div><h2><ListChecks size={17} /> Preparation log</h2></div><div className="log-actions"><button type="button" className="icon-button" onClick={onCopy} disabled={!logs.length} aria-label="Copy logs" title="Copy logs"><Copy size={15} /></button><button type="button" className="icon-button danger-hover" onClick={onClear} disabled={!logs.length} aria-label="Clear logs" title="Clear logs"><Trash2 size={15} /></button></div></div>
    {!logs.length ? <div className="empty-log"><Clipboard size={19} /><strong>No activity yet</strong><span>Preparation events will appear here.</span></div> : <div className="log-list">{logs.map(log => <article className="log-row" key={log.id}><div className="log-mark"><Check size={13} /></div><div className="log-main"><strong>{log.groupNumber} <span>· {log.groupName}</span></strong><small>{log.action}</small></div><span className="log-status">{log.status}</span><time>{log.date} · {log.time}</time></article>)}</div>}
  </section>
}

export function Footer({ liveMode = false }) { return <footer className="footer"><span><ShieldCheck size={13} /> {liveMode ? 'Live page read · no account data collected' : 'Demo/local preview · no account data collected'}</span><a href={TARGET_PAGE} target="_blank" rel="noreferrer">Open Nusuk <ArrowUpRight size={12} /></a></footer> }

export function Toast({ notice, onDismiss }) {
  if (!notice) return null
  return <div className={`toast ${notice.type}`} role="status"><span>{notice.message}</span><button type="button" onClick={onDismiss} aria-label="Dismiss notification"><X size={15} /></button></div>
}
