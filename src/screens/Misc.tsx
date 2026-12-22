import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Ctx } from '../App'
import { cloudEnabled, forgetCarnet } from '../store'
import { categoryError } from '../logic'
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

type Drag = { name: string; to: number; shift: (i: number) => number }

/** Réordonne une liste verticale au doigt. Les lignes ne bougent qu'à l'écran : l'ordre change au lâcher. */
function useDrag(names: string[], onMove: (name: string, to: number) => void) {
  const rows = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const active = useRef<{ y: number; to: number; frame: number } | null>(null)
  const stop = () => {
    if (active.current) cancelAnimationFrame(active.current.frame)
    active.current = null
    setDrag(null)
  }
  useEffect(() => () => cancelAnimationFrame(active.current?.frame ?? 0), [])

  function start(e: PointerEvent<HTMLButtonElement>, name: string, from: number) {
    if (active.current || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const rects = [...rows.current!.children].map((el) => el.getBoundingClientRect())
    const mids = rects.map((b) => b.top + b.height / 2)
    const space = rects[from].height + 10 // hauteur de la ligne + écart de .list
    const y0 = e.clientY
    const scroll0 = window.scrollY
    const a = (active.current = { y: y0, to: from, frame: 0 })
    const tick = () => {
      // Près d'un bord, la page défile pour atteindre le reste de la liste.
      if (a.y < 90) window.scrollBy(0, -7)
      else if (a.y > window.innerHeight - 130) window.scrollBy(0, 7)
      const min = rects[0].top - rects[from].top
      const max = rects[rects.length - 1].bottom - rects[from].bottom
      const dy = Math.min(max, Math.max(min, a.y - y0 + window.scrollY - scroll0))
      const to = mids.filter((m, i) => i !== from && (i < from ? m < mids[from] + dy - space / 2 + 5 : m < mids[from] + dy + space / 2 - 5)).length
      a.to = to
      setDrag({ name, to, shift: (i) => (i === from ? dy : i > from && i <= to ? -space : i < from && i >= to ? space : 0) })
      a.frame = requestAnimationFrame(tick)
    }
    tick()
  }
  const handle = (name: string, i: number) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => start(e, name, i),
    onPointerMove: (e: PointerEvent) => {
      if (active.current) active.current.y = e.clientY
    },
    onPointerUp: () => {
      const to = active.current?.to
      stop()
      if (to !== undefined) onMove(name, to)
    },
    onPointerCancel: stop,
    onKeyDown: (e: React.KeyboardEvent) => {
      const to = i + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)
      if (to === i) return
      e.preventDefault()
      if (to >= 0 && to < names.length) onMove(name, to)
    },
  })
  return { drag, rows, handle }
}

function Categories({ ctx }: { ctx: Ctx }) {
  const [order, setOrder] = useState<string[] | null>(null) // ordre tout juste choisi, le temps que le carnet le confirme
  useEffect(() => setOrder(null), [ctx.categories])
  const cats = order ?? ctx.categories
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [open, setOpen] = useState('') // catégorie en cours de modification
  const save = ctx.store.saveCategories
  function move(c: string, to: number) {
    const list = cats.filter((x) => x !== c)
    list.splice(to, 0, c)
    if (list.length !== cats.length || list.every((x, i) => x === cats[i])) return
    setOrder(list)
    save(list)
  }
  const { drag, rows, handle } = useDrag(cats, move)
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 className="h2">Catégories</h2>
      <p className="small muted" style={{ margin: '-6px 0 0' }}>Maintiens les six points et glisse pour changer l’ordre de l’accueil. Celles sans recette n’y apparaissent pas.</p>
      <div className="list" ref={rows}>
      {ctx.loaded && cats.map((c, i) => {
        const ids = ctx.recipes.filter((r) => r.category === c).map((r) => r.id)
        return (
          <div key={c} className={`row ${drag?.name === c ? 'dragged' : ''}`} style={{ flexWrap: 'wrap', gap: 8, paddingLeft: 14, transform: drag ? `translateY(${drag.shift(i)}px)` : undefined, transition: drag && drag.name !== c ? 'transform 0.15s' : undefined }}>
            <div className="grow">
              <span className="card-title">{c}</span>
              <span className="small muted">{ids.length} recette{ids.length > 1 ? 's' : ''}</span>
            </div>
            <button className="round" aria-label={`Modifier ${c}`} aria-expanded={open === c} onClick={() => setOpen(open === c ? '' : c)}>{open === c ? <Icon.close /> : <Icon.pen />}</button>
            <button className="grip" aria-label={`Déplacer ${c}, position ${i + 1} sur ${cats.length}`} disabled={!!open} {...handle(c, i)}><Icon.grip /></button>
            {open === c && <CategoryForm cats={cats} current={c} ids={ids} save={save} onDone={() => setOpen('')} />}
          </div>
        )
      })}
      </div>
      <form style={{ display: 'flex', gap: 10 }} onSubmit={(e) => {
        e.preventDefault()
        const err = categoryError(name, cats)
        setError(err)
        if (err) return
        save([...cats, name.trim()])
        setName('')
      }}>
        <input className="input" aria-label="Nouvelle catégorie" placeholder="Nouvelle catégorie" maxLength={40} value={name} onChange={(e) => (setName(e.target.value), setError(''))} />
        <button className="btn small" disabled={!ctx.loaded}>Ajouter</button>
      </form>
      {error && <div className="warn" role="alert">{error}</div>}
    </section>
  )
}

/** Renommer ou supprimer une catégorie ; ses recettes suivent toujours. */
function CategoryForm({ cats, current, ids, save, onDone }: { cats: string[]; current: string; ids: string[]; save: Ctx['store']['saveCategories']; onDone: () => void }) {
  const others = cats.filter((c) => c !== current)
  const [name, setName] = useState(current)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [picked, setPicked] = useState('')
  const to = others.includes(picked) ? picked : others[0]
  const many = ids.length > 1

  if (deleting)
    return (
      <div className="warn" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {ids.length ? (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <b>{ids.length} recette{many ? 's sont' : ' est'} dans « {current} ». {many ? 'Les' : 'La'} déplacer vers…</b>
            <select className="input" value={to} onChange={(e) => setPicked(e.target.value)}>
              {others.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        ) : <b>Supprimer « {current} » ?</b>}
        <div className="btns">
          <button type="button" className="btn small ghost" style={{ flex: 1 }} onClick={() => setDeleting(false)}>Annuler</button>
          <button type="button" className="btn small" style={{ flex: 1 }} onClick={() => (save(others, ids.length ? { ids, to } : undefined), onDone())}>{ids.length ? 'Déplacer et supprimer' : 'Supprimer'}</button>
        </div>
      </div>
    )
  return (
    <form style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }} onSubmit={(e) => {
      e.preventDefault()
      const err = categoryError(name, cats, current)
      if (err) return setError(err)
      const next = name.trim()
      if (next !== current) save(cats.map((c) => (c === current ? next : c)), { ids, to: next })
      onDone()
    }}>
      <input className="input" aria-label="Nom de la catégorie" maxLength={40} value={name} onChange={(e) => (setName(e.target.value), setError(''))} />
      {error && <div className="warn" role="alert">{error}</div>}
      <div className="btns">
        {others.length > 0 && <button type="button" className="btn small danger" style={{ flex: 1 }} onClick={() => setDeleting(true)}>Supprimer</button>}
        <button className="btn small" style={{ flex: 1 }}>Renommer</button>
      </div>
    </form>
  )
}

export function Settings({ ctx, onLeave }: { ctx: Ctx; onLeave: () => void }) {
  const [confirm, setConfirm] = useState(false)
  async function exportAll() {
    const full = await Promise.all(
      ctx.recipes.map(async (r) => ({ ...r, photo: r.hasPhoto ? await ctx.store.getPhoto(r.id).catch(() => null) : null })),
    )
    const blob = new Blob([JSON.stringify({ app: 'so-gouter', version: 1, exportedAt: new Date().toISOString(), categories: ctx.categories, recipes: full }, null, 1)], { type: 'application/json' })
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
        <Categories ctx={ctx} />
        <button className="btn ghost" onClick={exportAll}>Télécharger une sauvegarde</button>
        <p className="small muted" style={{ margin: '-8px 0 0' }}>Un fichier avec toutes les recettes, leurs photos et les catégories, à garder au chaud.</p>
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
