import { useState } from 'react'
import type { Ctx } from '../App'
import { cloudEnabled, forgetCarnet } from '../store'
import { clock, fmtLeft, startTimer, stopTimer, useTimers } from '../timers'
import { Icon } from '../ui'

function Header({ title, sub }: { title: string; sub: string }) {
  return (
    <>
      <div className="awning" />
      <div className="scallop" />
      <div className="brand" style={{ padding: '14px 22px 0' }}>
        <span className="kicker">So'Goûter</span>
        <h1 style={{ fontSize: 38 }}>{title}</h1>
        <p>{sub}</p>
      </div>
    </>
  )
}

export function Timers() {
  const { timers, now } = useTimers()
  const [min, setMin] = useState('10')
  return (
    <div>
      <Header title="Minuteurs" sub="Ils sonnent tant que l’app est ouverte." />
      <main className="page">
        <div className="list">
          {timers.map((t) => (
            <div key={t.id} className="row" style={{ padding: '12px 14px' }}>
              <span style={{ color: 'var(--rasp)' }}><Icon.timer /></span>
              <div className="grow">
                <span className="card-title" style={{ fontSize: 22 }}>{fmtLeft(t.endsAt - now)}</span>
                <span className="small muted">{t.label} · fin à {clock(t.endsAt)}</span>
              </div>
              <button className="round" aria-label={`Arrêter ${t.label}`} onClick={() => stopTimer(t.id)}><Icon.close /></button>
            </div>
          ))}
          {timers.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>Aucun minuteur en cours.</p>}
        </div>
        <form className="box" style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }} onSubmit={(e) => {
          e.preventDefault()
          const m = parseFloat(min.replace(',', '.'))
          if (m > 0) startTimer(`Minuteur ${m} min`, m)
        }}>
          <label className="field" style={{ flex: 1 }}>
            <span>Minutes</span>
            <input className="input" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />
          </label>
          <button className="btn small">Lancer</button>
        </form>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.45 }}>
          Un iPhone ne laisse pas une web app sonner écran verrouillé : pour une cuisson importante, garde l’app ouverte (le mode cuisine laisse l’écran allumé) ou double avec le minuteur de l’iPhone.
        </p>
      </main>
    </div>
  )
}

export function Settings({ ctx, onLeave }: { ctx: Ctx; onLeave: () => void }) {
  const [confirm, setConfirm] = useState(false)
  async function exportAll() {
    const full = await Promise.all(
      ctx.recipes.map(async (r) => ({ ...r, photo: r.hasPhoto ? await ctx.store.getPhoto(r.id).catch(() => null) : null })),
    )
    const blob = new Blob([JSON.stringify({ app: 'so-gouter', version: 1, exportedAt: new Date().toISOString(), recipes: full }, null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `so-gouter-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <div>
      <Header title="Réglages" sub={`${ctx.recipes.length} recette${ctx.recipes.length > 1 ? 's' : ''} dans le carnet`} />
      <main className="page">
        <div className="box" style={{ lineHeight: 1.45 }}>
          {cloudEnabled
            ? 'Carnet partagé : vos recettes se synchronisent entre vos téléphones, et restent lisibles sans réseau.'
            : 'Mode essai : les recettes restent sur cet appareil (Firebase n’est pas encore configuré).'}
        </div>
        <button className="btn ghost" onClick={exportAll}>Télécharger une sauvegarde</button>
        <p className="small muted" style={{ margin: '-8px 0 0' }}>Un fichier avec toutes les recettes et leurs photos, à garder au chaud.</p>
        {!confirm ? (
          <button className="btn danger" onClick={() => setConfirm(true)}>Fermer le carnet sur ce téléphone</button>
        ) : (
          <div className="warn" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>Les recettes ne sont pas supprimées : il faudra retaper le mot de passe pour les retrouver.</span>
            <div className="btns">
              <button className="btn small ghost" style={{ flex: 1 }} onClick={() => setConfirm(false)}>Annuler</button>
              <button className="btn small" style={{ flex: 1 }} onClick={() => (forgetCarnet(), (location.hash = '#/'), onLeave())}>Fermer</button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
