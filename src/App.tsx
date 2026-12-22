import { useEffect, useMemo, useState } from 'react'
import { allCategories } from './logic'
import { Cook } from './screens/Cook'
import { Editor } from './screens/Editor'
import { CategoryView, Home } from './screens/Home'
import { RecipeView } from './screens/RecipeView'
import { Settings, Timers } from './screens/Misc'
import { Unlock } from './screens/Unlock'
import { makeStore, savedCarnet, type Store } from './store'
import { markRung, ring, stopTimer, useTimers } from './timers'
import { DEFAULT_CATEGORIES, type Recipe } from './types'
import { Icon } from './ui'

export const go = (path: string) => (location.hash = '#/' + path)
export const back = (fallback = '') => (history.length > 1 ? history.back() : go(fallback))

function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const f = () => {
      setHash(location.hash)
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return hash.replace(/^#\/?/, '').split('/')
}

export type Ctx = { store: Store; recipes: Recipe[]; categories: string[]; loaded: boolean }

export function App() {
  const [carnet, setCarnet] = useState(savedCarnet())
  if (!carnet) return <Unlock onDone={setCarnet} />
  return <Notebook carnet={carnet} onLeave={() => setCarnet(null)} />
}

function Notebook({ carnet, onLeave }: { carnet: string; onLeave: () => void }) {
  const store = useMemo(() => makeStore(carnet), [carnet])
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loaded, setLoaded] = useState(false)
  const [list, setList] = useState<string[] | null>(null) // null : pas encore lues
  const [error, setError] = useState('')
  useEffect(() => store.subscribeCategories(setList, (e) => setError(e.message)), [store])
  const categories = useMemo(() => allCategories(list ?? DEFAULT_CATEGORIES, recipes), [list, recipes])
  useEffect(
    () =>
      store.subscribe(
        (rs) => {
          setRecipes(rs)
          setLoaded(true)
        },
        (e) => setError(e.message),
      ),
    [store],
  )
  const [screen, id] = useRoute()
  const ctx: Ctx = { store, recipes, categories, loaded: loaded && !!list }
  const recipe = recipes.find((r) => r.id === id)

  let page
  if (screen === 'r' && recipe) page = <RecipeView ctx={ctx} recipe={recipe} />
  else if (screen === 'cook' && recipe) page = <Cook ctx={ctx} recipe={recipe} />
  else if (screen === 'edit' && (id === 'new' || recipe)) page = <Editor ctx={ctx} recipe={recipe} />
  else if (screen === 'c' && id) page = <CategoryView ctx={ctx} category={decodeURIComponent(id)} />
  else if (screen === 'timers') page = <Timers />
  else if (screen === 'settings') page = <Settings ctx={ctx} onLeave={onLeave} />
  else page = <Home ctx={ctx} favorites={screen === 'fav'} />

  const withNav = !['cook', 'edit', 'r'].includes(screen)
  return (
    <>
      {page}
      {withNav && <Nav screen={screen} />}
      {error && <div className="toast">Synchronisation impossible : {error}</div>}
      <Alarm />
    </>
  )
}

function Nav({ screen }: { screen: string }) {
  const cls = (s: string) => (screen === s ? 'on' : undefined)
  return (
    <nav className="nav" aria-label="Navigation">
      <a href="#/" className={!screen || screen === 'c' ? 'on' : undefined}><Icon.book />Carnet</a>
      <a href="#/fav" className={cls('fav')}><Icon.heart />Favoris</a>
      <a href="#/edit/new" className="fab" aria-label="Ajouter une recette"><Icon.plus /></a>
      <a href="#/timers" className={cls('timers')}><Icon.timer />Minuteurs</a>
      <a href="#/settings" className={cls('settings')}><Icon.gear />Réglages</a>
    </nav>
  )
}

/** Sonne et affiche une alerte quand un minuteur arrive à zéro (app ouverte). */
function Alarm() {
  const { timers, now } = useTimers()
  const done = timers.find((t) => t.endsAt <= now)
  useEffect(() => {
    if (!done) return
    if (!done.rung) markRung(done.id)
    ring()
    const i = setInterval(ring, 2500)
    const stop = setTimeout(() => clearInterval(i), 60000)
    return () => {
      clearInterval(i)
      clearTimeout(stop)
    }
  }, [done?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!done) return null
  return (
    <div className="alarm" role="alertdialog" aria-label="Minuteur terminé">
      <div className="box">
        <span style={{ color: 'var(--rasp)' }}><Icon.timer size={44} /></span>
        <h2 className="h2">C'est prêt !</h2>
        <p style={{ margin: 0 }}>{done.label}</p>
        <button className="btn" onClick={() => stopTimer(done.id)}>OK</button>
      </div>
    </div>
  )
}
