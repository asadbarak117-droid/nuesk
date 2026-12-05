import { useState } from 'react'
import { Activity, Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react'

export function AuthPanel({ onAuthenticated, configured }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try { await onAuthenticated(mode, { ...(mode === 'register' ? { name } : {}), email, password }) }
    catch (e) { setError(e.message || 'Could not authenticate. Please try again.') }
    finally { setBusy(false) }
  }

  return <main className="auth-shell"><section className="auth-card">
    <div className="auth-brand"><span className="auth-mark"><Activity size={21} /></span><div><strong>Nusuk</strong><small>GROUP MANAGER</small></div></div>
    <span className="section-kicker">YOUR GROUP WORKSPACE</span>
    <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
    <p className="auth-lede">{mode === 'login' ? 'Sign in to access your saved settings and activity.' : 'Your settings and activity will be saved to your account.'}</p>
    {!configured && <p className="auth-error">The API address is not configured. Set VITE_API_URL and reload.</p>}
    <form onSubmit={submit}>
      {mode === 'register' && <label className="auth-field">Full name<input autoComplete="name" value={name} onChange={e => setName(e.target.value)} minLength="1" maxLength="80" required /></label>}
      <label className="auth-field">Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength="254" required /></label>
      <label className="auth-field">Password<span className="auth-password"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} minLength={mode === 'register' ? 10 : 1} maxLength="128" required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>{mode === 'register' && <small>Use at least 10 characters.</small>}</label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-submit" type="submit" disabled={busy || !configured}>{busy ? <><LoaderCircle className="auth-spinner" size={16} /> Please wait…</> : mode === 'login' ? 'Sign in' : 'Create account'}</button>
    </form>
    <p className="auth-switch">{mode === 'login' ? 'New to Nusuk Group Manager?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(value => value === 'login' ? 'register' : 'login'); setError('') }}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></p>
    <div className="auth-privacy"><ShieldCheck size={15} /><span>Your password is securely hashed. Account data is stored in MongoDB.</span></div>
  </section></main>
}
