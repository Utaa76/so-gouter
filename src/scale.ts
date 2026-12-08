import { useState } from 'react'
import type { Recipe } from './types'

/** Facteur de mise à l'échelle d'une recette, partagé entre la fiche et le mode cuisine. */
export function useFactor(r: Recipe) {
  const key = 'sogouter.factor.' + r.id
  const [factor, setRaw] = useState(() => parseFloat(sessionStorage.getItem(key) || '1'))
  const set = (f: number) => {
    sessionStorage.setItem(key, String(f))
    setRaw(f)
  }
  const servings = Math.max(1, Math.round(r.servings * factor))
  const mould = r.mould ? Math.round(r.mould * Math.sqrt(factor)) : undefined
  return {
    factor,
    servings,
    mould,
    setServings: (n: number) => set(Math.max(1, n) / r.servings),
    setMould: (d: number) => r.mould && set((Math.max(8, d) / r.mould) ** 2),
    reset: () => set(1),
  }
}
