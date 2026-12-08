import { useState } from 'react'
import { carnetExists, carnetIdFrom, cloudEnabled, createCarnet, rememberCarnet } from '../store'

export function Unlock({ onDone }: { onDone: (id: string) => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<string | null>(null) // carnet introuvable : proposer de le créer

  const finish = (id: string) => {
    rememberCarnet(id)
    onDone(id)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.trim().length < 6) return setMsg('Choisis au moins 6 caractères (une petite phrase, c’est encore mieux).')
    setBusy(true)
    setMsg('')
    try {
      const id = await carnetIdFrom(password)
      if (await carnetExists(id)) finish(id)
      else setPending(id)
    } catch {
      setMsg('Impossible de joindre le carnet. Vérifie ta connexion : la première ouverture a besoin d’Internet.')
    }
    setBusy(false)
  }

  async function create() {
    if (!pending) return
    setBusy(true)
    try {
      await createCarnet(pending)
      finish(pending)
    } catch {
      setMsg('La création a échoué. Vérifie ta connexion et réessaie.')
      setBusy(false)
    }
  }

  return (
    <div className="center-page">
      <div className="awning" />
      <div className="scallop" />
      <form className="page" onSubmit={submit} style={{ paddingTop: 40, gap: 22 }}>
        <div className="brand">
          <span className="kicker">Salon de pâtisserie</span>
          <h1>So'Goûter</h1>
          <p>Bienvenue ! Ouvrons votre carnet.</p>
        </div>
        {pending ? (
          <div className="box" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, lineHeight: 1.45 }}>
              Aucun carnet n’existe avec ce mot de passe. <b>Tu veux en créer un nouveau ?</b>
            </p>
            <p className="small muted" style={{ margin: 0 }}>Si vous avez déjà un carnet, c’est sûrement une faute de frappe : reviens en arrière.</p>
            <button type="button" className="btn" disabled={busy} onClick={create}>Créer notre carnet</button>
            <button type="button" className="btn ghost" onClick={() => setPending(null)}>Retour</button>
          </div>
        ) : (
          <>
            <label className="field">
              <span>Mot de passe du carnet</span>
              <input className="input" type="password" autoComplete="current-password" autoCapitalize="none" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <p className="small muted" style={{ margin: '-8px 0 0', lineHeight: 1.45 }}>
              À taper une seule fois sur chaque téléphone. Le même mot de passe donne accès au même carnet : partagez-le seulement entre vous.
              {!cloudEnabled && ' (Mode essai : les recettes restent sur cet appareil.)'}
            </p>
            <button className="btn" disabled={busy}>{busy ? 'Ouverture…' : 'Ouvrir le carnet'}</button>
          </>
        )}
        {msg && <div className="warn" role="alert">{msg}</div>}
      </form>
    </div>
  )
}
