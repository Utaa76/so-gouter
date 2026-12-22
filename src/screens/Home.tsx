import { useMemo, useState } from 'react'
import { back, type Ctx } from '../App'
import { fmtDuration, norm, searchText } from '../logic'
import type { Recipe } from '../types'
import { Hearts, Icon, Pic } from '../ui'

const isIosBrowser = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(navigator as Navigator & { standalone?: boolean }).standalone

export function Home({ ctx, favorites }: { ctx: Ctx; favorites: boolean }) {
  const [q, setQ] = useState('')
  const [chip, setCat] = useState('')
  const cat = favorites ? chip : '' // les boutons de filtre n'existent que dans les favoris
  const [hideHint, setHideHint] = useState(() => !!localStorage.getItem('sogouter.hint'))

  const filtered = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean)
    return ctx.recipes
      .filter((r) => (!favorites || r.favorite) && (!cat || r.category === cat))
      .filter((r) => {
        const t = searchText(r)
        return words.every((w) => t.includes(w))
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'fr'))
  }, [ctx.recipes, q, cat, favorites])
  const chouchous = !favorites && !q && !cat ? ctx.recipes.filter((r) => r.favorite).sort((a, b) => b.rating - a.rating).slice(0, 4) : []
  const cats = ctx.categories.filter((c) => ctx.recipes.some((r) => r.category === c))
  const byCategory = !favorites && !q.trim()

  return (
    <div>
      <div className="awning" />
      <div className="scallop" />
      <main className="page">
        <div className="brand">
          <span className="kicker">Salon de pâtisserie</span>
          <h1>{favorites ? 'Nos favoris' : "So'Goûter"}</h1>
          <p>{favorites ? 'Les recettes qu’on adore' : 'Qu’est-ce qu’on pâtisse aujourd’hui ?'}</p>
        </div>

        {isIosBrowser() && !hideHint && (
          <div className="warn" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ flex: 1 }}>Pour installer So'Goûter : touche <b>Partager</b> en bas de Safari, puis <b>« Sur l’écran d’accueil »</b>.</span>
            <button className="round" style={{ width: 32, height: 32 }} aria-label="Masquer" onClick={() => (localStorage.setItem('sogouter.hint', '1'), setHideHint(true))}><Icon.close size={16} /></button>
          </div>
        )}

        {ctx.recipes.length > 0 && (
          <>
            <label className="search">
              <Icon.search />
              <input type="search" placeholder="Une recette, un ingrédient…" aria-label="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            {favorites && cats.length > 1 && (
              <div className="chips" role="group" aria-label="Catégories">
                <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setCat('')}>Tout</button>
                {cats.map((c) => (
                  <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>
                ))}
              </div>
            )}
          </>
        )}

        {chouchous.length > 0 && (
          <>
            <div className="title-row"><h2>Nos chouchous</h2><a href="#/fav" style={{ fontWeight: 800, fontSize: 14 }}>Tout voir</a></div>
            <div className="grid2" style={{ marginTop: -6 }}>
              {chouchous.slice(0, 2).map((r) => (
                <a key={r.id} href={`#/r/${r.id}`} className="card">
                  <Pic src={r.thumb} />
                  <div className="body">
                    <span className="card-title">{r.title}</span>
                    <span className="small muted">{[fmtDuration(r.duration), `${r.servings} parts`].filter(Boolean).join(' · ')}</span>
                  </div>
                </a>
              ))}
            </div>
          </>
        )}

        {!ctx.loaded ? (
          <p className="muted" style={{ textAlign: 'center' }}>Ouverture du carnet…</p>
        ) : ctx.recipes.length === 0 ? (
          <div className="empty">
            <span style={{ color: 'var(--rasp)' }}><Icon.whisk size={56} /></span>
            <h2 className="h2">Le carnet est tout neuf</h2>
            <p className="muted" style={{ margin: 0 }}>Ajoutez votre première recette : elle apparaîtra sur vos deux téléphones.</p>
            <a href="#/edit/new" className="btn" style={{ width: 'auto' }}><Icon.plus size={22} /> Ajouter une recette</a>
          </div>
        ) : byCategory ? (
          <>
            <h2 className="h2" style={{ margin: '4px 0 -6px' }}>Nos catégories</h2>
            <div className="list">
              {cats.map((c) => <CategoryRow key={c} name={c} n={ctx.recipes.filter((r) => r.category === c).length} />)}
            </div>
          </>
        ) : (
          <>
            {!favorites && <h2 className="h2" style={{ margin: '4px 0 -6px' }}>{count(filtered.length)}</h2>}
            <div className="list">
              {filtered.map((r) => <Row key={r.id} r={r} />)}
              {filtered.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>{favorites ? 'Touchez le cœur d’une recette pour l’ajouter ici.' : 'Aucune recette ne correspond.'}</p>}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

const count = (n: number) => `${n} recette${n > 1 ? 's' : ''}`

function CategoryRow({ name, n }: { name: string; n: number }) {
  return (
    <a href={`#/c/${encodeURIComponent(name)}`} className="row cat-row">
      <div className="grow">
        <span className="card-title">{name}</span>
        <span className="small muted">{count(n)}</span>
      </div>
      <Icon.next />
    </a>
  )
}

export function CategoryView({ ctx, category }: { ctx: Ctx; category: string }) {
  const recipes = ctx.recipes.filter((r) => r.category === category).sort((a, b) => a.title.localeCompare(b.title, 'fr'))
  return (
    <div>
      <div className="awning thin" />
      <main className="page" style={{ paddingTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="round" aria-label="Retour" onClick={() => back()}><Icon.back /></button>
          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <h1 className="h2" style={{ fontSize: 28 }}>{category}</h1>
            {ctx.loaded && <span className="small muted">{count(recipes.length)}</span>}
          </div>
        </div>
        <div className="list">
          {recipes.map((r) => <Row key={r.id} r={r} />)}
          {ctx.loaded && recipes.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>Aucune recette dans cette catégorie.</p>}
        </div>
      </main>
    </div>
  )
}

function Row({ r }: { r: Recipe }) {
  return (
    <a href={`#/r/${r.id}`} className="row">
      <Pic src={r.thumb} />
      <div className="grow">
        <span className="card-title">{r.title}</span>
        <span className="small muted">{[r.category, fmtDuration(r.duration)].filter(Boolean).join(' · ')}</span>
      </div>
      {r.rating > 0 && <Hearts value={r.rating} />}
    </a>
  )
}
