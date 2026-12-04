import { useEffect, useState } from 'react'

export function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

export function getCountdown(target, now = new Date()) {
  if (!target) return null
  const remaining = new Date(target).getTime() - now.getTime()
  if (remaining <= 0) return { reached: true, days: 0, hours: 0, minutes: 0, seconds: 0 }
  const seconds = Math.floor(remaining / 1000)
  return {
    reached: false,
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  }
}
