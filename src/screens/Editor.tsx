import { useState } from 'react'
import { back, go, type Ctx } from '../App'
import { buildPart, flatSteps, fmtDuration, isEgg, parseDuration, toEditorPart, uid, unusedIngredients, type EditorPart } from '../logic'
import { compressPhoto } from '../photo'
import { type Part, type Recipe, type Use } from '../types'
import { Icon } from '../ui'

const emptyPart = (): EditorPart => ({ id: uid(), name: '', ingredientsText: '', stepsText: '' })

export function Editor({ ctx, recipe }: { ctx: Ctx; recipe?: Recipe }) {
  const [title, setTitle] = useState(recipe?.title ?? '')
  const [picked, setCategory] = useState(recipe?.category)
  // Une catégorie peut être renommée ou supprimée depuis l'autre téléphone pendant la saisie.
  const category = [picked, recipe?.category].find((c) => c && ctx.categories.includes(c)) ?? ctx.categories[0]
  const [servings, setServings] = useState(String(recipe?.servings ?? 6))
  const [mould, setMould] = useState(recipe?.mould ? String(recipe.mould) : '')
  const [duration, setDuration] = useState(fmtDuration(recipe?.duration))
  const [baking, setBaking] = useState(fmtDuration(recipe?.baking))
  const [rest, setRest] = useState(fmtDuration(recipe?.rest))
  const [parts, setParts] = useState<EditorPart[]>(recipe?.parts.length ? recipe.parts.map(toEditorPart) : [emptyPart()])
  const [photo, setPhoto] = useState<{ photo: string; thumb: string } | null | undefined>(undefined) // undefined = inchangée
  const [busyPhoto, setBusyPhoto] = useState(false)
  const [draft, setDraft] = useState<Recipe | null>(null) // étape 2 : vérification des liens
  const [linked, setLinked] = useState<Part[] | undefined>(recipe?.parts)
  const [error, setError] = useState('')

  const setPart = (i: number, patch: Partial<EditorPart>) => setParts(parts.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  const thumb = photo === undefined ? recipe?.thumb : photo?.thumb

  async function pickPhoto(file?: File) {
    if (!file) return
    setBusyPhoto(true)
    try {
      setPhoto(await compressPhoto(file))
    } catch {
      setError('Cette photo n’a pas pu être lue.')
    }
    setBusyPhoto(false)
  }

  function next() {
    if (!title.trim()) return setError('Donne un nom à la recette.')
    const builtParts = parts
      .map((ed) => buildPart(ed, linked?.find((p) => p.id === ed.id)))
      .filter((p) => p.ingredients.length || p.steps.length || p.name)
    const now = Date.now()
    setDraft({
      id: recipe?.id ?? uid(),
      title: title.trim(),
      category,
      servings: Math.max(1, parseInt(servings) || 1),
      mould: parseInt(mould) || undefined,
      duration: parseDuration(duration),
      baking: parseDuration(baking),
      rest: parseDuration(rest),
      parts: builtParts,
      thumb,
      hasPhoto: photo === undefined ? recipe?.hasPhoto : !!photo,
      favorite: recipe?.favorite ?? false,
      rating: recipe?.rating ?? 0,
      notes: recipe?.notes ?? '',
      createdAt: recipe?.createdAt ?? now,
      updatedAt: now,
    })
    setError('')
    window.scrollTo(0, 0)
  }

  function save(r: Recipe) {
    if (photo !== undefined) ctx.store.savePhoto(r.id, photo?.photo ?? null)
    ctx.store.save(r)
    if (recipe) back(`r/${r.id}`)
    else location.replace(`#/r/${r.id}`)
  }

  if (draft)
    return (
      <Links
        draft={draft}
        onChange={setDraft}
        onBack={() => {
          setLinked(draft.parts)
          setDraft(null)
        }}
        onSave={() => save(draft)}
      />
    )

  return (
    <div>
      <div className="awning thin" />
      <main className="page" style={{ paddingTop: 16, paddingBottom: 'calc(30px + var(--safe-b))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="round" aria-label="Annuler" onClick={() => (recipe ? back(`r/${recipe.id}`) : go(''))}><Icon.close /></button>
          <h1 className="h2" style={{ flex: 1 }}>{recipe ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
        </div>

        <label className="photo-pick" style={{ backgroundImage: thumb ? `url(${thumb})` : undefined }}>
          {!thumb && (busyPhoto ? 'Préparation…' : <><Icon.camera /> Ajouter une photo</>)}
          <input type="file" accept="image/*" aria-label="Choisir une photo" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        </label>
        {thumb && (
          <button className="small" style={{ border: 0, background: 'none', color: 'var(--rasp)', fontWeight: 800, alignSelf: 'flex-start', padding: 0, marginTop: -10 }} onClick={() => setPhoto(null)}>
            Retirer la photo
          </button>
        )}

        <label className="field">
          <span>Nom</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tarte au citron meringuée" />
        </label>
        <label className="field">
          <span>Catégorie</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {ctx.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <div className="fields2">
          <label className="field"><span>Parts</span><input className="input" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} /></label>
          <label className="field"><span>Moule rond (cm)</span><input className="input" inputMode="numeric" placeholder="facultatif" value={mould} onChange={(e) => setMould(e.target.value)} /></label>
        </div>
        <div className="fields2 fields3">
          <label className="field"><span>Durée</span><input className="input" placeholder="1 h 30" value={duration} onChange={(e) => setDuration(e.target.value)} /></label>
          <label className="field"><span>Cuisson</span><input className="input" placeholder="35 min" value={baking} onChange={(e) => setBaking(e.target.value)} /></label>
          <label className="field"><span>Repos</span><input className="input" placeholder="—" value={rest} onChange={(e) => setRest(e.target.value)} /></label>
        </div>

        {parts.map((p, i) => (
          <div key={p.id} className={parts.length > 1 ? 'part-box' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {parts.length > 1 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <label className="field" style={{ flex: 1 }}>
                  <span>Partie {i + 1}</span>
                  <input className="input" value={p.name} onChange={(e) => setPart(i, { name: e.target.value })} placeholder="Pâte sablée, crème, glaçage…" />
                </label>
                <button className="round" aria-label={`Retirer la partie ${i + 1}`} onClick={() => setParts(parts.filter((_, j) => j !== i))}><Icon.close /></button>
              </div>
            )}
            <label className="field">
              <span>Ingrédients</span>
              <textarea className="input" rows={Math.max(4, p.ingredientsText.split('\n').length + 1)} value={p.ingredientsText} onChange={(e) => setPart(i, { ingredientsText: e.target.value })} placeholder={'Un par ligne :\n250 g de farine\n3 œufs\n1 pincée de sel'} />
            </label>
            <label className="field">
              <span>Étapes</span>
              <textarea className="input" rows={Math.max(4, p.stepsText.split('\n').length + 2)} value={p.stepsText} onChange={(e) => setPart(i, { stepsText: e.target.value })} placeholder={'Une par ligne :\nFouette les jaunes avec 100 g de sucre.\nEnfourne 25 min à 180 °C.'} />
            </label>
          </div>
        ))}
        <button className="btn ghost" onClick={() => setParts([...parts, emptyPart()])}>
          <Icon.plus size={20} /> {parts.length > 1 ? 'Ajouter une partie' : 'Découper en parties (pâte, crème…)'}
        </button>

        {error && <div className="warn" role="alert">{error}</div>}
        <button className="btn" onClick={next}>Suivant : vérifier les étapes <Icon.next /></button>
      </main>
    </div>
  )
}

/** Étape 2 : l'app a relié les ingrédients aux étapes ; on corrige si besoin. */
function Links({ draft, onChange, onBack, onSave }: { draft: Recipe; onChange: (r: Recipe) => void; onBack: () => void; onSave: () => void }) {
  const steps = flatSteps(draft)
  const unused = unusedIngredients(draft)
  const setUses = (stepId: string, uses: Use[]) =>
    onChange({ ...draft, parts: draft.parts.map((p) => ({ ...p, steps: p.steps.map((s) => (s.id === stepId ? { ...s, uses } : s)) })) })

  return (
    <div>
      <div className="awning thin" />
      <main className="page" style={{ paddingTop: 16, paddingBottom: 'calc(30px + var(--safe-b))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="round" aria-label="Revenir à la saisie" onClick={onBack}><Icon.back /></button>
          <h1 className="h2" style={{ flex: 1 }}>Ingrédients par étape</h1>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.45 }}>
          J’ai repéré les ingrédients cités dans chaque étape. Corrige si besoin : c’est ce qui sert pour la mise en place et les rappels « à garder pour plus tard ».
          Laisse la quantité vide quand l’étape utilise tout (ou le reste).
        </p>

        {steps.length === 0 && <div className="warn">Aucune étape pour l’instant : tu peux enregistrer, ou revenir en ajouter.</div>}
        {steps.map(({ no, part, step }) => {
          const options = part.ingredients.flatMap((ing) =>
            isEgg(ing)
              ? [{ v: `${ing.id}|`, l: ing.name }, { v: `${ing.id}|jaunes`, l: 'jaunes (œufs)' }, { v: `${ing.id}|blancs`, l: 'blancs (œufs)' }]
              : [{ v: `${ing.id}|`, l: ing.name }],
          )
          return (
            <div key={step.id} className="link-step">
              <span className="small muted" style={{ fontWeight: 800 }}>Étape {no}{part.name ? ` · ${part.name}` : ''}</span>
              <span style={{ lineHeight: 1.4 }}>{step.text}</span>
              <div className="link-chips">
                {step.uses.map((u, k) => {
                  const ing = part.ingredients.find((x) => x.id === u.ing)
                  if (!ing) return null
                  const label = u.portion ? u.portion : ing.name
                  return (
                    <span key={k} className="lchip">
                      {ing.qty != null && (
                        <input
                          inputMode="decimal"
                          aria-label={`Quantité de ${label} à l’étape ${no}`}
                          placeholder={u.portion ? String(ing.qty) : 'tout'}
                          value={u.qty ?? ''}
                          onChange={(e) => {
                            const q = parseFloat(e.target.value.replace(',', '.'))
                            setUses(step.id, step.uses.map((x, j) => (j === k ? { ...x, qty: isNaN(q) ? undefined : q } : x)))
                          }}
                        />
                      )}
                      {!u.portion && ing.unit && <span>{ing.unit}</span>}
                      {label}
                      <button aria-label={`Retirer ${label} de l’étape ${no}`} onClick={() => setUses(step.id, step.uses.filter((_, j) => j !== k))}><Icon.close size={14} /></button>
                    </span>
                  )
                })}
                <select
                  className="add-select"
                  aria-label={`Ajouter un ingrédient à l’étape ${no}`}
                  value=""
                  onChange={(e) => {
                    const [ing, portion] = e.target.value.split('|')
                    const u: Use = portion ? { ing, portion: portion as Use['portion'] } : { ing }
                    if (!step.uses.some((x) => x.ing === ing && x.portion === u.portion)) setUses(step.id, [...step.uses, u])
                  }}
                >
                  <option value="">+ ingrédient</option>
                  {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              </div>
            </div>
          )
        })}

        {unused.length > 0 && steps.length > 0 && (
          <div className="warn">Pas encore relié à une étape : <b>{unused.map((i) => i.name).join(', ')}</b>. Ce n’est pas grave, ils seront dans la mise en place.</div>
        )}
        <button className="btn" onClick={onSave}><Icon.check /> Enregistrer la recette</button>
      </main>
    </div>
  )
}
