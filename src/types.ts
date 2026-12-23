export type Ingredient = { id: string; qty: number | null; unit: string; name: string }

/** Un ingrédient utilisé par une étape. qty : quantité partielle (sinon tout / le reste). */
export type Use = { ing: string; qty?: number; portion?: 'jaunes' | 'blancs' }

export type Step = { id: string; text: string; uses: Use[]; minutes?: number }

export type Part = { id: string; name: string; ingredients: Ingredient[]; steps: Step[] }

export type Recipe = {
  id: string
  title: string
  category: string
  servings: number
  mould?: number // diamètre du moule rond, en cm
  duration?: number // minutes
  baking?: number // cuisson, en minutes
  rest?: number // minutes
  parts: Part[]
  thumb?: string // miniature JPEG (data URL)
  hasPhoto?: boolean
  favorite: boolean
  rating: number // 0 à 3 cœurs
  notes: string
  createdAt: number
  updatedAt: number
}

/** Catégories d'un carnet neuf ; ensuite, elles se modifient dans les réglages. */
export const DEFAULT_CATEGORIES = ['Gâteaux', 'Tartes', 'Biscuits', 'Viennoiseries', 'Desserts', 'Salé', 'Autre']
