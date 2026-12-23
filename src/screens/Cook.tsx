import { useEffect, useState } from 'react'
import { back, type Ctx } from '../App'
import { flatSteps, fmtDuration, ingredientLabel, isPreheat, isRest, miseEnPlace, remindersFor, useLabel } from '../logic'
import { useFactor } from '../scale'
import { clock, fmtLeft, startTimer, stopTimer, useTimers } from '../timers'
import type { Recipe } from '../types'
import { Hearts, Icon } from '../ui'

/** Garde l'écran allumé tant que le mode cuisine est ouvert. */
function useWakeLock() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let alive = true
    const ask = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen')
        if (!alive) return void lock?.release()
        setOn(!!lock)
        lock?.addEventListener('release', () => setOn(false))
      } catch {
        setOn(false)
      }
    }
    void ask()
    const again = () => document.visibilityState === 'visible' && ask()
    document.addEventListener('visibilitychange', again)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', again)
      void lock?.release()
    }
  }, [])
  return on
}

export function Cook({ ctx, recipe: r }: { ctx: Ctx; recipe: Recipe }) {
  const steps = flatSteps(r)
  const total = steps.length + 2 // mise en place + étapes + fin
  const [page, setPage] = useState(() => Math.min(parseInt(sessionStorage.getItem('sogouter.page.' + r.id) || '0'), total - 1))
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState(r.notes)
  const { factor } = useFactor(r)
  const awake = useWakeLock()
  const { timers, now } = useTimers()

  useEffect(() => sessionStorage.setItem('sogouter.page.' + r.id, String(page)), [page, r.id])
  const goto = (p: number) => {
    setPage(Math.max(0, Math.min(total - 1, p)))
    window.scrollTo(0, 0)
  }
  const quit = () => {
    sessionStorage.removeItem('sogouter.page.' + r.id)
    back(`r/${r.id}`)
  }
  const cur = page >= 1 && page <= steps.length ? steps[page - 1] : null
  const plan = miseEnPlace(r, factor)

  return (
    <div className="cook">
      <div className="awning thin" />
      <div className="cook-top">
        <button className="round" aria-label="Quitter le mode cuisine" onClick={quit}><Icon.close /></button>
        <span style={{ fontWeight: 800, fontSize: 15 }}>
          {page === 0 ? 'Mise en place' : cur ? `Étape ${cur.no} sur ${steps.length}` : 'Terminé !'}
        </span>
        <span className="pill" style={{ visibility: awake ? 'visible' : 'hidden' }}><Icon.sun />Écran allumé</span>
      </div>
      <div className="progress" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <div key={i} className={i <= page ? 'on' : ''} />)}
      </div>

      <main className="cook-body">
        {page === 0 && (
          <>
            <h1 style={{ fontWeight: 700, fontSize: 26, lineHeight: 1.15 }}>{r.title}</h1>
            {plan.map((it, i) => (
              <div key={i} className="reminder">
                <span style={{ flexShrink: 0 }}><Icon.jar /></span>
                <div>
                  <b>{it.title}</b>
                  {it.lines.map((l, j) => <div key={j} style={{ fontSize: 15, lineHeight: 1.45 }}>{l}</div>)}
                </div>
              </div>
            ))}
            <section>
              <p className="small muted" style={{ margin: '0 0 4px' }}>Sors tout et coche au fur et à mesure.</p>
              {r.parts.map((p) => (
                <div key={p.id}>
                  {p.name && r.parts.length > 1 && <h3 className="part-name">{p.name}</h3>}
                  {p.ingredients.map((ing) => {
                    const done = checked.has(ing.id)
                    return (
                      <label key={ing.id} className={`check ${done ? 'done' : ''}`}>
                        <input type="checkbox" checked={done} onChange={() => {
                          const n = new Set(checked)
                          if (done) n.delete(ing.id)
                          else n.add(ing.id)
                          setChecked(n)
                        }} />
                        <span>{ingredientLabel(ing, factor)}</span>
                      </label>
                    )
                  })}
                </div>
              ))}
            </section>
          </>
        )}

        {cur && (
          <>
            {cur.part.name && <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontWeight: 600, fontSize: 17, color: 'var(--rasp)' }}>{cur.part.name}</span>}
            {isPreheat(cur.step.text) && (
              <div className="preheat-banner"><Icon.flame />Pense au four !</div>
            )}
            <p className="cook-text" style={{ marginTop: cur.part.name && !isPreheat(cur.step.text) ? -8 : 0 }}>{cur.step.text}</p>
            {cur.step.uses.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {cur.step.uses.map((u, i) => <span key={i} className="ichip">{useLabel(r, u, cur.no, factor)}</span>)}
              </div>
            )}
            {remindersFor(r, cur.no, factor).map((m, i) => (
              <div key={i} className={`reminder ${m.kind === 'take' ? 'take' : ''}`}>
                <span style={{ flexShrink: 0 }}><Icon.jar /></span>
                <div><b>{m.title}</b><span style={{ fontSize: 15, lineHeight: 1.35 }}>{m.text}</span></div>
              </div>
            ))}
            {cur.step.minutes && <TimerButton r={r} no={cur.no} minutes={cur.step.minutes} rest={isRest(cur.step.text)} timers={timers} now={now} />}
          </>
        )}

        {page === total - 1 && (
          <div className="empty" style={{ gap: 16 }}>
            <span style={{ color: 'var(--rasp)' }}><Icon.whisk size={56} /></span>
            <h1 style={{ fontSize: 28 }}>Bravo !</h1>
            <p className="muted" style={{ margin: 0 }}>Alors, c’était comment ?</p>
            <Hearts value={r.rating} size={34} onChange={(rating) => ctx.store.save({ ...r, rating, updatedAt: Date.now() })} />
            <label className="notes" style={{ width: '100%', textAlign: 'left' }}>
              <span style={{ color: '#6b4a2f', marginTop: 2 }}><Icon.pen /></span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
                <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.5, color: '#6b4a2f' }}>Nos remarques</span>
                <textarea rows={3} placeholder="La prochaine fois…" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== r.notes && ctx.store.save({ ...r, notes, updatedAt: Date.now() })} />
              </span>
            </label>
          </div>
        )}
      </main>

      <div className="cook-foot">
        {page > 0 && <button className="btn ghost" style={{ flex: 1 }} onClick={() => goto(page - 1)}>Précédente</button>}
        {page < total - 1 ? (
          <button className="btn" style={{ flex: 1.4 }} onClick={() => goto(page + 1)}>
            {page === 0 ? 'C’est parti' : page === steps.length ? 'Terminer' : 'Suivante'} <Icon.next />
          </button>
        ) : (
          <button className="btn" style={{ flex: 1.4 }} onClick={quit}>Revenir à la fiche</button>
        )}
      </div>
    </div>
  )
}

function TimerButton({ r, no, minutes, rest, timers, now }: { r: Recipe; no: number; minutes: number; rest: boolean; timers: ReturnType<typeof useTimers>['timers']; now: number }) {
  const label = `${r.title} · étape ${no}`
  const running = timers.find((t) => t.label === label)
  const long = rest || minutes >= 45
  return (
    <button className="timer-btn" onClick={() => (running ? stopTimer(running.id) : startTimer(label, minutes))}>
      <span className="round" style={{ background: 'var(--rose-l)', border: 0, color: 'var(--rasp)' }}><Icon.timer size={22} /></span>
      <span style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <span className="big">{running ? fmtLeft(running.endsAt - now) : fmtDuration(minutes)}</span>
        <span className="small muted">
          {running ? `Fin à ${clock(running.endsAt)}` : long ? `Fin vers ${clock(now + minutes * 60000)} si tu lances maintenant` : 'Minuteur'}
        </span>
      </span>
      <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--rasp)' }}>{running ? 'Arrêter' : 'Lancer'}</span>
    </button>
  )
}
