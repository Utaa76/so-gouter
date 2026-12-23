import { useEffect, useState } from 'react'
import { back, go, type Ctx } from '../App'
import { flatSteps, fmtDuration, ingredientLabel, ingredientTags, isPreheat } from '../logic'
import { useFactor } from '../scale'
import type { Recipe } from '../types'
import { Hearts, Icon } from '../ui'

export function RecipeView({ ctx, recipe: r }: { ctx: Ctx; recipe: Recipe }) {
  const [photo, setPhoto] = useState<string | undefined>(r.thumb)
  const [notes, setNotes] = useState(r.notes)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const s = useFactor(r)
  const update = (patch: Partial<Recipe>) => ctx.store.save({ ...r, ...patch, updatedAt: Date.now() })

  useEffect(() => {
    setPhoto(r.thumb)
    if (r.hasPhoto) ctx.store.getPhoto(r.id).then((p) => p && setPhoto(p)).catch(() => {})
  }, [r.id, r.hasPhoto, r.thumb, ctx.store])
  useEffect(() => setNotes(r.notes), [r.notes])

  const flat = flatSteps(r)
  const multi = r.parts.length > 1 || !!r.parts[0]?.name
  return (
    <div>
      <div className="hero" style={{ backgroundImage: photo ? `url(${photo})` : undefined }}>
        {!photo && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--rasp)' }}><Icon.whisk size={64} /></div>}
        <button className="round" style={{ left: 16 }} aria-label="Retour" onClick={() => back()}><Icon.back /></button>
        <button className="round" style={{ right: 16, color: 'var(--rasp)' }} aria-label={r.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={r.favorite} onClick={() => update({ favorite: !r.favorite })}>
          <Icon.heart size={22} filled={r.favorite} />
        </button>
        <div className="scallop-up" />
      </div>

      <main className="page" style={{ paddingTop: 8, gap: 16, paddingBottom: 'calc(30px + var(--safe-b))' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="kicker">{r.category}</span>
          <h1 style={{ fontWeight: 700, fontSize: 30, lineHeight: 1.1 }}>{r.title}</h1>
          <div className="meta">
            {r.duration ? <span>{fmtDuration(r.duration)}</span> : null}
            {r.baking ? <span>Cuisson {fmtDuration(r.baking)}</span> : null}
            {r.rest ? <span>Repos {fmtDuration(r.rest)}</span> : null}
            <Hearts value={r.rating} onChange={(rating) => update({ rating })} size={18} />
          </div>
        </div>

        <div className="box" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '10px 12px 10px 18px' }}>
          <div className="stepper">
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="lbl">Pour</span>
              <span className="val">{s.servings} part{s.servings > 1 ? 's' : ''}</span>
            </div>
            <div className="btns" style={{ gap: 8 }}>
              <button className="round" aria-label="Moins de parts" onClick={() => s.setServings(s.servings - 1)} style={{ background: 'var(--cream)', color: 'var(--rasp)', fontSize: 22, fontWeight: 800 }}>−</button>
              <button className="round fill" aria-label="Plus de parts" onClick={() => s.setServings(s.servings + 1)} style={{ fontSize: 22, fontWeight: 800 }}>+</button>
            </div>
          </div>
          {s.mould && (
            <div className="stepper" style={{ borderTop: '1.5px dashed var(--dash)', paddingTop: 10 }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="lbl">Moule rond</span>
                <span className="val">{s.mould} cm</span>
              </div>
              <div className="btns" style={{ gap: 8 }}>
                <button className="round" aria-label="Moule plus petit" onClick={() => s.setMould(s.mould! - 2)} style={{ background: 'var(--cream)', color: 'var(--rasp)', fontSize: 22, fontWeight: 800 }}>−</button>
                <button className="round fill" aria-label="Moule plus grand" onClick={() => s.setMould(s.mould! + 2)} style={{ fontSize: 22, fontWeight: 800 }}>+</button>
              </div>
            </div>
          )}
          {s.factor !== 1 && (
            <button className="small" onClick={s.reset} style={{ border: 0, background: 'none', color: 'var(--rasp)', fontWeight: 800, alignSelf: 'flex-start', padding: 0 }}>
              Revenir à la recette d’origine ({r.servings} parts{r.mould ? `, ${r.mould} cm` : ''})
            </button>
          )}
        </div>

        <section>
          <h2 className="h2" style={{ fontSize: 21 }}>Ingrédients</h2>
          <p className="small muted" style={{ margin: '2px 0 4px' }}>L’étiquette indique à quelle étape chaque ingrédient sert.</p>
          {r.parts.map((p) => (
            <div key={p.id}>
              {multi && p.name && <h3 className="part-name">{p.name}</h3>}
              {p.ingredients.map((ing) => (
                <div className="ing" key={ing.id}>
                  <span className="name">{ingredientLabel(ing, s.factor)}</span>
                  {ingredientTags(r, ing, s.factor).map((t, i) => (
                    <span key={i} className={`tag ${t.alt ? 'alt' : ''}`}>{t.label}</span>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </section>

        <section>
          <h2 className="h2" style={{ fontSize: 21, marginBottom: 10 }}>Étapes</h2>
          {r.parts.map((p) => (
            <div key={p.id}>
              {multi && p.name && <h3 className="part-name" style={{ marginBottom: 8 }}>{p.name}</h3>}
              <ol className="steps">
                {p.steps.map((st) => {
                  const hot = isPreheat(st.text)
                  return (
                    <li key={st.id} className={hot ? 'preheat' : undefined} data-no={flat.find((f) => f.step === st)?.no}>
                      {hot ? <div><b><Icon.flame size={18} />Pense au four !</b>{st.text}</div> : st.text}
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </section>

        <label className="notes">
          <span style={{ color: '#6b4a2f', marginTop: 2 }}><Icon.pen /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.5, color: '#6b4a2f' }}>Nos remarques</span>
            <textarea rows={2} placeholder="La prochaine fois…" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== r.notes && update({ notes })} />
          </span>
        </label>

        <a href={`#/cook/${r.id}`} className="btn"><Icon.toque /> En cuisine !</a>
        <div className="btns">
          <a href={`#/edit/${r.id}`} className="btn ghost">Modifier</a>
          <button className="btn danger" onClick={() => setConfirmDelete(true)}>Supprimer</button>
        </div>
        {confirmDelete && (
          <div className="warn" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <b>Supprimer « {r.title} » des deux téléphones ?</b>
            <div className="btns">
              <button className="btn small ghost" style={{ flex: 1 }} onClick={() => setConfirmDelete(false)}>Annuler</button>
              <button className="btn small" style={{ flex: 1 }} onClick={() => (ctx.store.remove(r.id), go(''))}>Supprimer</button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
