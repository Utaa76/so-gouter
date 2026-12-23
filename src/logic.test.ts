import { describe, expect, it } from 'vitest'
import { allCategories, buildPart, categoryError, detectMinutes, ingredientLabel, ingredientTags, isPreheat, miseEnPlace, parseIngredient, remindersFor } from './logic'
import type { Recipe } from './types'

const recipe = (ingredientsText: string, stepsText: string): Recipe => ({
  id: 'r',
  title: 'Test',
  category: 'Tartes',
  servings: 8,
  parts: [buildPart({ id: 'p', name: '', ingredientsText, stepsText })],
  favorite: false,
  rating: 0,
  notes: '',
  createdAt: 0,
  updatedAt: 0,
})

describe('parseIngredient', () => {
  it.each([
    ['200 g de farine', 200, 'g', 'farine'],
    ['3 œufs', 3, '', 'œufs'],
    ['1/2 citron', 0.5, '', 'citron'],
    ["2 c. à s. d'huile d'olive", 2, 'c. à s', "huile d'olive"],
    ['20cl de crème liquide', 20, 'cl', 'crème liquide'],
    ['Sel, poivre', null, '', 'Sel, poivre'],
    ['1 pincée de sel', 1, 'pincée', 'sel'],
    ['3 gousses d’ail', 3, 'gousses', 'ail'],
  ])('%s', (line, qty, unit, name) => {
    expect(parseIngredient(line)).toMatchObject({ qty, unit, name })
  })
})

describe('autoLink', () => {
  it('relie les ingrédients cités et les quantités partielles', () => {
    const r = recipe('250 g de sucre\n3 œufs\n3 citrons', 'Fouette les jaunes avec 100 g de sucre.\nAjoute le jus des citrons.\nMonte les blancs en neige avec le reste du sucre.')
    const [s1, s2, s3] = r.parts[0].steps
    const [sucre, oeufs, citrons] = r.parts[0].ingredients
    expect(s1.uses).toEqual([{ ing: oeufs.id, portion: 'jaunes' }, { ing: sucre.id, qty: 100 }])
    expect(s2.uses).toEqual([{ ing: citrons.id }])
    expect(s3.uses).toEqual([{ ing: oeufs.id, portion: 'blancs' }, { ing: sucre.id }])
  })

  it('préfère « sucre glace » à « sucre » quand le texte le dit', () => {
    const r = recipe('100 g de sucre\n50 g de sucre glace', 'Saupoudre de sucre glace.')
    expect(r.parts[0].steps[0].uses).toEqual([{ ing: r.parts[0].ingredients[1].id }])
  })

  it('ne confond pas « blanchisse » avec les blancs', () => {
    const r = recipe('3 œufs\n100 g de sucre', 'Fouette le sucre jusqu’à ce que le mélange blanchisse.')
    expect(r.parts[0].steps[0].uses.map((u) => u.portion)).toEqual([undefined])
  })
})

describe('déroulé', () => {
  const r = recipe('3 œufs\n150 g de sucre\n100 g de chocolat', 'Monte les blancs en neige.\nFais fondre le chocolat.\nAjoute 50 g de sucre.\nMélange les jaunes et le reste du sucre.')

  it('mise en place : séparer les œufs, diviser le sucre', () => {
    const plan = miseEnPlace(r)
    expect(plan[0]).toEqual({ title: 'Sépare 3 œufs', lines: ['Blancs → étape 1', 'Jaunes → étape 4'] })
    expect(plan[1].lines).toEqual(['50 g → étape 3', '100 g → étape 4'])
  })

  it('rappelle de garder les jaunes à l’étape 1', () => {
    expect(remindersFor(r, 1)).toEqual([{ kind: 'keep', title: 'Ne jette pas les jaunes !', text: "Garde-les au frais : ils serviront à l'étape\u00a04." }])
  })

  it('rappelle de reprendre ce qui a été mis de côté', () => {
    const rem = remindersFor(r, 4)
    expect(rem.map((x) => x.text)).toEqual(['3 jaunes', '100 g de sucre'])
  })

  it('rien à garder ni à reprendre quand on continue la même préparation', () => {
    const m = recipe('200 g de chocolat\n6 œufs', 'Fais fondre le chocolat.\nMonte les blancs.\nSerre les blancs.\nMélange les jaunes et le chocolat.\nIncorpore les blancs.')
    expect(remindersFor(m, 1)).toEqual([])
    expect(remindersFor(m, 2).map((x) => x.title)).toEqual(['Ne jette pas les jaunes !'])
    expect(remindersFor(m, 3)).toEqual([])
    expect(remindersFor(m, 4).map((x) => x.text)).toEqual(['6 jaunes'])
    expect(remindersFor(m, 5)).toEqual([])
    const oeufs = m.parts[0].ingredients[1]
    expect(ingredientTags(m, oeufs).map((t) => t.label)).toEqual(['blancs ét. 2, 3, 5', 'jaunes ét. 4'])
  })

  it('étiquettes de la fiche', () => {
    const sucre = r.parts[0].ingredients[1]
    expect(ingredientTags(r, sucre).map((t) => t.label)).toEqual(['50 g ét. 3', '100 g ét. 4'])
  })

  it('mise à l’échelle arrondie', () => {
    expect(ingredientLabel(r.parts[0].ingredients[0], 1.5)).toBe('5 œufs')
    expect(ingredientLabel(r.parts[0].ingredients[1], 1.25)).toBe('190 g de sucre')
  })
})

it('detectMinutes', () => {
  expect(detectMinutes('Enfourne 25 min')).toBe(25)
  expect(detectMinutes('Laisse reposer 1 h 30 au frais')).toBe(90)
  expect(detectMinutes('Cuire 1h')).toBe(60)
  expect(detectMinutes('Mélange')).toBeUndefined()
})

it('isPreheat', () => {
  for (const t of ['Préchauffer le four à 180 °C', 'PRÉCHAUFFEZ le four', 'Préchauffe le four.', 'Faire prechauffer le four', 'Allume le four à 200 °C']) expect(isPreheat(t)).toBe(true)
  for (const t of ['Enfourne 25 min dans le four préchauffé', 'Verse dans la poêle préchauffée', 'Enfourne 25 min']) expect(isPreheat(t)).toBe(false)
})

describe('catégories', () => {
  it('garde visibles les catégories connues seulement par une recette', () => {
    expect(allCategories(['Salé', 'Gâteaux'], [recipe('', ''), recipe('', '')])).toEqual(['Salé', 'Gâteaux', 'Tartes'])
  })
  it('refuse les noms vides et les doublons, mais accepte de corriger la casse', () => {
    expect(categoryError('  ', ['Tartes'])).not.toBe('')
    expect(categoryError(' tartes ', ['Tartes'])).toContain('Tartes')
    expect(categoryError('tartes', ['Tartes'], 'Tartes')).toBe('')
    expect(categoryError('Noël', ['Tartes'])).toBe('')
  })
})
