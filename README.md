# So'Goûter

Notre carnet de recettes de pâtisserie : une web app (PWA) à installer sur iPhone, partagée entre plusieurs téléphones grâce au mot de passe du carnet.

App : https://utaa76.github.io/so-gouter/

## Installer sur l'iPhone

Ouvrir l'adresse dans **Safari**, toucher **Partager**, puis **« Sur l'écran d'accueil »**. Au premier lancement, taper le mot de passe du carnet (une seule fois par téléphone).

## Développer

```bash
npm install
npm run dev     # http://localhost:5173/so-gouter/
npm test        # tests de la logique ingrédients ↔ étapes
npm run build
```

Sans configuration Firebase (`src/firebase-config.ts` vide), l'app fonctionne en **mode essai** : les recettes restent dans le navigateur.

Chaque push sur `main` déploie automatiquement sur GitHub Pages (`.github/workflows/deploy.yml`).

## Brancher Firebase (une seule fois)

1. Sur https://console.firebase.google.com, créer un projet (Google Analytics inutile). Rester sur l'offre gratuite **Spark**.
2. **Créer › Firestore Database**, en mode production, région `eur3` (Europe).
3. Onglet **Règles** de Firestore : coller le contenu de `firestore.rules`, puis **Publier**.
4. **Paramètres du projet › Vos applications › Web (`</>`)** : enregistrer une app, puis copier `apiKey`, `authDomain`, `projectId` et `appId` dans `src/firebase-config.ts`.
5. Commit et push : l'app est déployée avec le carnet partagé.

Ces valeurs ne sont pas secrètes. Ce qui protège les recettes, c'est le mot de passe du carnet : l'identifiant du carnet en est dérivé (PBKDF2), et les règles interdisent de lister les carnets.
Choisissez une petite phrase plutôt qu'un mot : tous ceux qui la connaissent voient et modifient les mêmes recettes.

## Organisation

- `src/logic.ts` : lecture des ingrédients, rattachement automatique aux étapes, mise en place, rappels « à garder », mise à l'échelle.
- `src/store.ts` : stockage Firestore (hors connexion compris) ou local en mode essai.
- `src/screens/` : carnet, fiche, éditeur (saisie puis vérification des liens), mode cuisine, minuteurs, réglages.
