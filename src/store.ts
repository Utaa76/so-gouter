import { initializeApp } from 'firebase/app'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  type Firestore,
} from 'firebase/firestore'
import { firebaseConfig } from './firebase-config'
import type { Recipe } from './types'

export const cloudEnabled = !!firebaseConfig.projectId
const KEY = 'sogouter.carnet'

let db: Firestore | null = null
function firestore() {
  if (!db) {
    const app = initializeApp(firebaseConfig)
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  }
  return db
}

/** Identifiant du carnet dérivé du mot de passe (le mot de passe lui-même n'est jamais envoyé). */
export async function carnetIdFrom(password: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(password.trim().toLowerCase().normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('so-gouter/carnet/v1'), iterations: 210000, hash: 'SHA-256' }, key, 256)
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const savedCarnet = () => localStorage.getItem(KEY)
export const forgetCarnet = () => localStorage.removeItem(KEY)
export const rememberCarnet = (id: string) => localStorage.setItem(KEY, id)

/** true si un carnet existe déjà pour cet identifiant (nécessite le réseau). */
export async function carnetExists(id: string): Promise<boolean> {
  if (!cloudEnabled) return true
  return (await getDocFromServer(doc(firestore(), 'carnets', id, 'meta', 'info'))).exists()
}

export async function createCarnet(id: string) {
  if (cloudEnabled) await setDoc(doc(firestore(), 'carnets', id, 'meta', 'info'), { createdAt: Date.now() })
}

export interface Store {
  subscribe(cb: (recipes: Recipe[]) => void, onError: (e: Error) => void): () => void
  save(r: Recipe): void
  remove(id: string): void
  savePhoto(id: string, data: string | null): void
  getPhoto(id: string): Promise<string | null>
}

const strip = (r: Recipe) => JSON.parse(JSON.stringify(r)) as Recipe // retire les undefined (refusés par Firestore)
const report = (e: unknown) => console.error('So’Goûter : échec de synchronisation', e)

function cloudStore(carnet: string): Store {
  const fs = firestore()
  const recettes = collection(fs, 'carnets', carnet, 'recettes')
  return {
    subscribe(cb, onError) {
      return onSnapshot(recettes, (snap) => cb(snap.docs.map((d) => d.data() as Recipe)), onError)
    },
    // Pas d'await : hors connexion, l'écriture est gardée et envoyée au retour du réseau.
    save: (r) => void setDoc(doc(recettes, r.id), strip(r)).catch(report),
    remove(id) {
      deleteDoc(doc(recettes, id)).catch(report)
      deleteDoc(doc(fs, 'carnets', carnet, 'photos', id)).catch(report)
    },
    savePhoto(id, data) {
      const ref = doc(fs, 'carnets', carnet, 'photos', id)
      ;(data ? setDoc(ref, { data }) : deleteDoc(ref)).catch(report)
    },
    async getPhoto(id) {
      const snap = await getDoc(doc(fs, 'carnets', carnet, 'photos', id))
      return (snap.data()?.data as string) ?? null
    },
  }
}

/** Mode essai sans Firebase : tout reste dans ce navigateur. */
function localStore(): Store {
  const listeners = new Set<(r: Recipe[]) => void>()
  const read = (): Recipe[] => JSON.parse(localStorage.getItem('sogouter.local') || '[]')
  const write = (rs: Recipe[]) => {
    localStorage.setItem('sogouter.local', JSON.stringify(rs))
    listeners.forEach((l) => l(rs))
  }
  return {
    subscribe(cb) {
      listeners.add(cb)
      cb(read())
      return () => listeners.delete(cb)
    },
    save: (r) => write([...read().filter((x) => x.id !== r.id), strip(r)]),
    remove: (id) => {
      write(read().filter((x) => x.id !== id))
      localStorage.removeItem('sogouter.photo.' + id)
    },
    savePhoto: (id, data) => (data ? localStorage.setItem('sogouter.photo.' + id, data) : localStorage.removeItem('sogouter.photo.' + id)),
    getPhoto: async (id) => localStorage.getItem('sogouter.photo.' + id),
  }
}

export const makeStore = (carnet: string): Store => (cloudEnabled ? cloudStore(carnet) : localStore())
