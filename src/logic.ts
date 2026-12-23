import type { Ingredient, Part, Recipe, Step, Use } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
}

// ---------- Lecture d'une ligne d'ingrédient ----------

const QTY_RE = /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾])(?:\s*(?:-|à)\s*\d+(?:[.,]\d+)?)?\s*/
const UNIT_RE =
  /^(kg|mg|gr|g|dl|cl|ml|l|c\.?\s?[àa]\s?s|c\.?\s?[àa]\s?c|cs|cc|cuill[eè]res?\s+[àa]\s+(?:soupe|caf[eé])|cuill[eè]res?|pinc[ée]es?|sachets?|feuilles?|gousses?|tranches?|verres?|tasses?|brins?|bo[iî]tes?|pots?|poign[ée]es?|bottes?)(?=[\s.]|$)\.?\s*/i

function parseNumber(s: string): number {
  if (s === '½') return 0.5
  if (s === '¼') return 0.25
  if (s === '¾') return 0.75
  if (s.includes('/')) {
    const [a, b] = s.split('/').map((x) => parseFloat(x.trim()))
    return b ? a / b : a
  }
  return parseFloat(s.replace(',', '.'))
}

export function parseIngredient(line: string, id = uid()): Ingredient {
  let s = line.trim().replace(/^[-•*]\s*/, '')
  let qty: number | null = null
  let unit = ''
  const q = s.match(QTY_RE)
  if (q) {
    qty = parseNumber(q[1])
    s = s.slice(q[0].length)
    const u = s.match(UNIT_RE)
    if (u) {
      unit = u[1].toLowerCase() === 'gr' ? 'g' : u[1].toLowerCase()
      s = s.slice(u[0].length)
    }
  }
  s = s.replace(/^(de\s+|d['’]\s*)/i, '').trim()
  return { id, qty, unit, name: s || line.trim() }
}

// ---------- Quantités ----------

const WEIGHT = new Set(['g', 'mg', 'ml'])

export function isEgg(ing: Ingredient) {
  const k = keywords(ing.name)
  return k.includes('oeuf') && !k.includes('jaune') && !k.includes('blanc')
}

/** Arrondit une quantité mise à l'échelle de façon lisible en cuisine. */
export function roundQty(n: number, unit: string, egg = false): number {
  if (egg) return Math.max(1, Math.round(n))
  if (WEIGHT.has(unit)) {
    if (n < 10) return Math.max(0.5, Math.round(n * 2) / 2)
    if (n < 100) return Math.round(n)
    return Math.round(n / 5) * 5
  }
  if (/^(pinc|sachet|gousse|feuille|tranche|pot|bo)/.test(unit)) return Math.max(1, Math.round(n))
  if (unit === 'kg' || unit === 'l') return Math.round(n * 100) / 100
  if (unit === 'cl' || unit === 'dl') return Math.round(n * 2) / 2
  return Math.max(0.25, Math.round(n * 4) / 4)
}

export function fmtNum(n: number): string {
  const whole = Math.floor(n)
  const frac = Math.round((n - whole) * 100) / 100
  const sym = frac === 0.5 ? '½' : frac === 0.25 ? '¼' : frac === 0.75 ? '¾' : null
  if (sym && n < 10) return whole ? `${whole}${sym}` : sym
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
}

export function scaled(ing: Ingredient, qty: number | null, factor: number): string {
  if (qty == null) return ''
  return fmtNum(factor === 1 ? qty : roundQty(qty * factor, ing.unit, isEgg(ing)))
}

function withDe(unit: string, name: string) {
  if (!unit) return name
  return /^[aeiouyhàâéèêîïôûœ]/i.test(name) ? `d'${name}` : `de ${name}`
}

/** « 200 g de farine », « 3 œufs », « sel » */
export function ingredientLabel(ing: Ingredient, factor = 1, qty: number | null = ing.qty): string {
  const q = scaled(ing, qty, factor)
  if (!q) return ing.name
  return [q, ing.unit, withDe(ing.unit, ing.name)].filter(Boolean).join(' ')
}

export function fmtDuration(min?: number): string {
  if (!min) return ''
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (!h) return `${m} min`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

export function parseDuration(s: string): number | undefined {
  const t = norm(s).trim()
  if (!t) return undefined
  if (/^\d+$/.test(t)) return parseInt(t)
  return detectMinutes(t)
}

// ---------- Rattachement automatique ingrédients ↔ étapes ----------

const STOP = new Set(
  'de d du des la le les l a au aux en et ou un une pour avec sans sur dans mou molle mous fondu fondue frais fraiche fraiches entier entiere entiers bien tres petit petite petits petites gros grosse grand grande bio doux douce tempere temperature ambiante'.split(
    ' ',
  ),
)
const UNIT_WORDS = new Set(
  'g gr kg mg ml cl dl l c s cs cc cuillere cuilleres soupe cafe pincee pincees sachet sachets feuille feuilles gousse gousses tranche tranches verre verres tasse tasses brin brins pot pots'.split(
    ' ',
  ),
)

const sing = (w: string) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w)

export function keywords(name: string): string[] {
  const t = norm(name.replace(/\(.*?\)/g, ' ')).match(/[a-z]+/g) || []
  return t.filter((w) => w.length >= 2 && !STOP.has(w)).map(sing)
}

type Tok = { w: string; num?: number }

function tokenize(text: string): Tok[] {
  const raw = norm(text).match(/\d+(?:[.,]\d+)?|[a-z]+/g) || []
  return raw.map((r) => (/\d/.test(r) ? { w: r, num: parseFloat(r.replace(',', '.')) } : { w: sing(r) }))
}

/** Trouve les ingrédients d'une partie cités dans le texte d'une étape. */
export function autoLink(ingredients: Ingredient[], text: string): Use[] {
  const toks = tokenize(text)
  const content = toks.map((t, i) => ({ ...t, i })).filter((t) => t.num == null && !STOP.has(t.w) && !UNIT_WORDS.has(t.w))
  const kws = ingredients.map((ing) => ({ ing, k: keywords(ing.name) })).filter((x) => x.k.length)
  const egg = ingredients.find(isEgg)
  const uses: Use[] = []
  const add = (u: Use) => {
    if (!uses.some((x) => x.ing === u.ing && x.portion === u.portion)) uses.push(u)
  }
  const qtyBefore = (i: number): number | undefined => {
    for (let j = i - 1, n = 0; j >= 0 && n < 5; j--, n++) {
      const t = toks[j]
      if (t.num != null) return t.num
      if (!STOP.has(t.w) && !UNIT_WORDS.has(t.w)) return undefined
    }
    return undefined
  }

  for (let c = 0; c < content.length; c++) {
    const t = content[c]
    // Candidats : ingrédients dont le premier mot-clé est ce mot
    let best: { ing: Ingredient; len: number; full: boolean; size: number } | null = null
    for (const { ing, k } of kws) {
      if (k[0] !== t.w) continue
      let len = 1
      while (len < k.length && content[c + len]?.w === k[len]) len++
      const cand = { ing, len, full: len === k.length, size: k.length }
      if (
        !best ||
        (cand.full && !best.full) ||
        (cand.full === best.full && cand.len > best.len) ||
        (cand.full === best.full && cand.len === best.len && cand.size < best.size)
      )
        best = cand
    }
    if (best) {
      const q = qtyBefore(t.i)
      const u: Use = { ing: best.ing.id }
      if (q != null && (best.ing.qty == null || q < best.ing.qty)) u.qty = q
      add(u)
      c += best.len - 1
      continue
    }
    if (egg && (t.w === 'jaune' || t.w === 'blanc')) {
      const portion = t.w === 'jaune' ? 'jaunes' : 'blancs'
      const q = qtyBefore(t.i)
      add(q != null ? { ing: egg.id, portion, qty: q } : { ing: egg.id, portion })
      if (content[c + 1]?.w === 'oeuf') c++
    }
  }
  return uses
}

export function detectMinutes(text: string): number | undefined {
  const t = norm(text)
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h|heures?)\b\s*(?:(\d{1,2})\s*(?:min|mn)?)?/)
  if (h) return Math.round(parseFloat(h[1].replace(',', '.')) * 60 + (h[2] ? parseInt(h[2]) : 0))
  const m = t.match(/(\d+)\s*(?:min|minutes?|mn)\b/)
  if (m) return parseInt(m[1])
  return undefined
}

export const isRest = (text: string) => /repos|reposer|refriger|frigo|congel|lever|pousse|nuit/.test(norm(text))

/** Étape où il faut allumer le four (« préchauffe », pas « dans le four préchauffé » : l'accent final compte). */
export const isPreheat = (text: string) =>
  /pr[ée]chauff(?:ez?|er|ons|age)(?!\p{L})|allum(?:ez?|er|ons) (?:le|ton|votre) four/u.test(text.normalize('NFC').toLowerCase())

// ---------- Construction depuis l'éditeur ----------

export type EditorPart = { id: string; name: string; ingredientsText: string; stepsText: string }

export function toEditorPart(p: Part): EditorPart {
  return {
    id: p.id,
    name: p.name,
    ingredientsText: p.ingredients.map((i) => ingredientLabel(i)).join('\n'),
    stepsText: p.steps.map((s) => s.text).join('\n'),
  }
}

/** Lit les textes de l'éditeur ; garde les liens corrigés à la main des étapes inchangées. */
export function buildPart(ed: EditorPart, prev?: Part): Part {
  const ingredients = ed.ingredientsText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const fresh = parseIngredient(l)
      const old = prev?.ingredients.find((o) => norm(o.name) === norm(fresh.name))
      return old ? { ...fresh, id: old.id } : fresh
    })
  const ids = new Set(ingredients.map((i) => i.id))
  const steps: Step[] = ed.stepsText
    .split('\n')
    .map((l) => l.trim().replace(/^(\d+\s*[.)-]|[-•*])\s*/, ''))
    .filter(Boolean)
    .map((text) => {
      const old = prev?.steps.find((s) => s.text === text)
      const uses = old ? old.uses.filter((u) => ids.has(u.ing)) : autoLink(ingredients, text)
      const step: Step = { id: old?.id ?? uid(), text, uses }
      const minutes = detectMinutes(text)
      if (minutes) step.minutes = minutes
      return step
    })
  return { id: ed.id, name: ed.name.trim(), ingredients, steps }
}

// ---------- Déroulé : mise en place et rappels ----------

export type FlatStep = { no: number; part: Part; step: Step }
type UseAt = { no: number; use: Use }

export function flatSteps(r: Recipe): FlatStep[] {
  const out: FlatStep[] = []
  for (const part of r.parts) for (const step of part.steps) out.push({ no: out.length + 1, part, step })
  return out
}

export function findIngredient(r: Recipe, id: string): Ingredient | undefined {
  for (const p of r.parts) {
    const i = p.ingredients.find((x) => x.id === id)
    if (i) return i
  }
  return undefined
}

function usesByIngredient(r: Recipe): Map<string, UseAt[]> {
  const m = new Map<string, UseAt[]>()
  for (const { no, step } of flatSteps(r))
    for (const use of step.uses) {
      if (!m.has(use.ing)) m.set(use.ing, [])
      m.get(use.ing)!.push({ no, use })
    }
  return m
}

const stepsWord = (nos: number[]) => {
  const u = [...new Set(nos)]
  return u.length === 1 ? `étape ${u[0]}` : `étapes ${u.slice(0, -1).join(', ')} et ${u[u.length - 1]}`
}

/** Quantité réellement utilisée à cette étape (partielle, ou le reste). */
function effectiveQty(ing: Ingredient, all: UseAt[], at: UseAt): number | null {
  if (at.use.qty != null) return at.use.qty
  if (ing.qty == null) return null
  const same = all.filter((x) => x.use.portion === at.use.portion)
  const missing = same.filter((x) => x.use.qty == null)
  if (missing.length !== 1) return same.length === 1 ? ing.qty : null
  const rest = ing.qty - same.reduce((s, x) => s + (x.use.qty ?? 0), 0)
  return rest > 0 ? rest : null
}

/** « 100 g de sucre », « 3 jaunes », « les blancs » */
export function useLabel(r: Recipe, use: Use, no: number, factor = 1): string {
  const ing = findIngredient(r, use.ing)
  if (!ing) return '?'
  const all = usesByIngredient(r).get(ing.id) ?? []
  const at = all.find((x) => x.no === no && x.use === use) ?? { no, use }
  const q = effectiveQty(ing, all, at)
  if (use.portion) {
    const n = use.qty ?? ing.qty
    return n != null ? `${scaled(ing, n, factor)} ${use.portion}` : `les ${use.portion}`
  }
  if (q != null) return ingredientLabel(ing, factor, q)
  if (all.some((x) => !x.use.portion && x.use.qty != null)) return `le reste : ${ing.name}`
  const first = all.find((x) => !x.use.portion)
  return first && first.no < no ? ing.name : ingredientLabel(ing, factor)
}

export type PlanItem = { title: string; lines: string[] }

/** Mise en place : œufs à séparer, quantités à diviser, ingrédients qui servent plusieurs fois. */
export function miseEnPlace(r: Recipe, factor = 1): PlanItem[] {
  const items: PlanItem[] = []
  for (const [id, all] of usesByIngredient(r)) {
    const ing = findIngredient(r, id)
    if (!ing) continue
    const portions = all.filter((x) => x.use.portion)
    if (portions.length) {
      const lines = (['jaunes', 'blancs'] as const)
        .map((p) => ({ p, at: all.filter((x) => x.use.portion === p) }))
        .filter((x) => x.at.length)
        .sort((a, b) => a.at[0].no - b.at[0].no)
        .map(({ p, at }) => `${p[0].toUpperCase()}${p.slice(1)} → ${stepsWord(at.map((x) => x.no))}`)
      if (!all.some((x) => x.use.portion === 'jaunes')) lines.push('Jaunes → pas utilisés dans cette recette')
      if (!all.some((x) => x.use.portion === 'blancs')) lines.push('Blancs → pas utilisés dans cette recette')
      const whole = all.filter((x) => !x.use.portion)
      if (whole.length) lines.push(`Entiers → ${stepsWord(whole.map((x) => x.no))}`)
      const n = portions[0].use.qty ?? ing.qty
      items.push({ title: `Sépare ${n != null ? scaled(ing, n, factor) + ' ' : 'les '}${ing.name}`, lines })
      continue
    }
    // Seulement si la quantité est vraiment divisée entre plusieurs étapes
    if (new Set(all.map((x) => x.no)).size < 2 || !all.some((x) => x.use.qty != null)) continue
    const lines = all.map((x) => {
      const q = effectiveQty(ing, all, x)
      return q != null ? `${scaled(ing, q, factor)} ${ing.unit} → étape ${x.no}`.replace('  ', ' ') : `le reste → étape ${x.no}`
    })
    items.push({ title: `${ingredientLabel(ing, factor)} : en ${all.length} fois`, lines })
  }
  return items
}

export type Reminder = { kind: 'keep' | 'take'; title: string; text: string }

/**
 * Rappels d'une étape. On ne parle de « garder » que pour ce qui est réellement mis de côté :
 * l'autre partie des œufs séparés, ou le reste d'un ingrédient dont on n'a pris qu'une partie.
 */
export function remindersFor(r: Recipe, no: number, factor = 1): Reminder[] {
  const out: Reminder[] = []
  for (const [id, all] of usesByIngredient(r)) {
    const ing = findIngredient(r, id)
    const here = all.filter((x) => x.no === no)
    if (!ing || !here.length) continue
    const before = all.filter((x) => x.no < no)
    const later = all.filter((x) => x.no > no)
    const upTo = all.filter((x) => x.no <= no)

    // À garder
    for (const p of ['jaunes', 'blancs'] as const) {
      const next = later.find((x) => x.use.portion === p)
      // seulement à l'étape où l'on sépare les œufs (premier usage d'une partie)
      if (next && here.some((x) => x.use.portion) && !before.some((x) => x.use.portion) && !upTo.some((x) => x.use.portion === p))
        out.push({ kind: 'keep', title: `Ne jette pas les ${p} !`, text: `Garde-les au frais : ils serviront à l'étape\u00a0${next.no}.` })
    }
    const partialHere = here.some((x) => !x.use.portion && x.use.qty != null)
    const nextWhole = later.find((x) => !x.use.portion)
    if (partialHere && nextWhole)
      out.push({ kind: 'keep', title: `À garder pour l'étape ${nextWhole.no}`, text: useLabel(r, nextWhole.use, nextWhole.no, factor) })

    // À reprendre
    for (const x of here) {
      if (x.use.portion) {
        const firstOfPortion = !before.some((b) => b.use.portion === x.use.portion)
        const separated = before.find((b) => b.use.portion && b.use.portion !== x.use.portion)
        if (firstOfPortion && separated)
          out.push({ kind: 'take', title: `Mis de côté à l'étape ${separated.no}`, text: useLabel(r, x.use, no, factor) })
      } else {
        const partialBefore = [...before].reverse().find((b) => !b.use.portion && b.use.qty != null)
        if (partialBefore)
          out.push({ kind: 'take', title: `Mis de côté à l'étape ${partialBefore.no}`, text: useLabel(r, x.use, no, factor) })
      }
    }
  }
  return out
}

/** Étiquettes d'un ingrédient sur la fiche : « ét. 3 », « jaunes ét. 3 », « 100 g ét. 3 » */
export function ingredientTags(r: Recipe, ing: Ingredient, factor = 1): { label: string; alt: boolean }[] {
  const all = usesByIngredient(r).get(ing.id) ?? []
  const split = new Set(all.map((x) => x.no)).size > 1 || all.some((x) => x.use.portion)
  const groups: { prefix: string; nos: number[] }[] = []
  for (const x of all) {
    let prefix = ''
    if (x.use.portion) prefix = x.use.portion
    else if (split && x.use.qty != null) prefix = `${scaled(ing, x.use.qty, factor)} ${ing.unit}`.trim()
    else if (split && all.some((y) => y.use.qty != null)) {
      const q = effectiveQty(ing, all, x)
      prefix = q != null ? `${scaled(ing, q, factor)} ${ing.unit}`.trim() : 'reste'
    }
    const same = groups.find((g) => g.prefix === prefix)
    if (same) same.nos.push(x.no)
    else groups.push({ prefix, nos: [x.no] })
  }
  return groups.map((g, i) => ({ label: `${g.prefix} ét. ${[...new Set(g.nos)].join(', ')}`.trim(), alt: i % 2 === 1 }))
}

export function unusedIngredients(r: Recipe): Ingredient[] {
  const used = usesByIngredient(r)
  return r.parts.flatMap((p) => p.ingredients).filter((i) => !used.has(i.id))
}

export function searchText(r: Recipe) {
  return norm([r.title, r.category, ...r.parts.flatMap((p) => p.ingredients.map((i) => i.name))].join(' '))
}

/** Catégories du carnet, plus celles que seule une recette connaît encore : aucune recette ne devient introuvable. */
export function allCategories(list: string[], recipes: Recipe[]): string[] {
  return [...new Set([...list, ...recipes.map((r) => r.category)])]
}

/** Message d'erreur si ce nom de catégorie est vide ou déjà pris, sinon ''. `current` : la catégorie renommée. */
export function categoryError(name: string, cats: string[], current?: string): string {
  if (!name.trim()) return 'Donne un nom à la catégorie.'
  const twin = cats.find((c) => c !== current && norm(c) === norm(name.trim()))
  return twin ? `« ${twin} » existe déjà.` : ''
}
