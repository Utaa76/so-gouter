import { useEffect, useState, useSyncExternalStore } from 'react'
import { uid } from './logic'

export type Timer = { id: string; label: string; endsAt: number; minutes: number; rung?: boolean }

const KEY = 'sogouter.timers'
let timers: Timer[] = JSON.parse(localStorage.getItem(KEY) || '[]')
const listeners = new Set<() => void>()
function set(next: Timer[]) {
  timers = next
  localStorage.setItem(KEY, JSON.stringify(timers))
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

let audio: AudioContext | null = null
/** À appeler pendant un toucher : iOS n'autorise le son qu'après une action de l'utilisateur. */
export function unlockAudio() {
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) nav.audioSession.type = 'playback' // sonne même en mode silencieux
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}

export function ring() {
  if (!audio) return
  const t0 = audio.currentTime
  for (let i = 0; i < 6; i++) {
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = i % 2 ? 988 : 1319
    g.gain.setValueAtTime(0.0001, t0 + i * 0.25)
    g.gain.exponentialRampToValueAtTime(0.4, t0 + i * 0.25 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.25 + 0.22)
    o.connect(g).connect(audio.destination)
    o.start(t0 + i * 0.25)
    o.stop(t0 + i * 0.25 + 0.24)
  }
}

export function startTimer(label: string, minutes: number) {
  unlockAudio()
  set([...timers, { id: uid(), label, minutes, endsAt: Date.now() + minutes * 60000 }])
}
export const stopTimer = (id: string) => set(timers.filter((t) => t.id !== id))
export const markRung = (id: string) => set(timers.map((t) => (t.id === id ? { ...t, rung: true } : t)))

export function useTimers() {
  const list = useSyncExternalStore(subscribe, () => timers)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!list.length) return
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [list.length])
  return { timers: list, now }
}

export function fmtLeft(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${String(m).padStart(2, '0')}:${sec}`
}

export const clock = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
