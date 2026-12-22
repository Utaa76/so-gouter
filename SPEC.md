# So'Goûter — cahier des charges (V1)

Application de recettes de pâtisserie (et cuisine) pour iPhone, partagée à deux.
Décisions validées le 2026-12-08.

## Plateforme
- PWA installable depuis Safari (écran d'accueil, plein écran), pas d'app native.
- Hébergement : GitHub Pages, dépôt public `so-gouter` (compte `Utaa76`).
- Français, unités métriques. Budget : 0 €/mois.

## Données
- Une seule base Firebase Firestore commune (offre gratuite Spark, sans carte).
- Pas de compte, pas de connexion Google.
- Protection : « mot de passe du carnet » saisi une fois par appareil ; absent du code public.
- Hors connexion obligatoire (persistance Firestore), synchro au retour du réseau.
- Photos compressées (~150 Ko) stockées dans Firestore (pas de Firebase Storage).
- Conflits : la dernière sauvegarde gagne.
- Carnet vide au départ (aucune recette fournie).

## Style
- Salon de thé rétro : rayures, rose et crème. Mignon, donne envie de pâtisser.
- Accueil : les catégories non vides en liste, sans image ; en toucher une ouvre ses recettes.
- Pâtisserie en vedette, catégorie « salé » secondaire.
- Maquette du style à valider avant la construction.

## Recettes
- Saisie manuelle ; ingrédients saisis en liste classique en début de recette.
- Parties optionnelles (pâte, crème, glaçage…), chacune avec ingrédients + étapes.

## Catégories
- Une seule catégorie par recette ; liste commune aux deux téléphones (`meta/categories`).
- Dans les réglages : ajouter, renommer, supprimer, changer l'ordre (celui de l'accueil) en glissant une poignée.
- Supprimer une catégorie non vide déplace d'abord ses recettes : aucune recette n'est supprimée.

## Étapes & ingrédients (point clé)
- Rattachement automatique ingrédient ↔ étape(s) par détection dans le texte, corrigeable.
- Quantités partielles possibles (« 200 g de sucre dont 50 g à l'étape 3 »).
- Écran de mise en place avant de commencer (ex. « sépare 3 œufs : blancs → étape 1, jaunes → à garder pour l'étape 4 »).
- Rappels « 🫙 à garder pour l'étape N » et « reprends les … mis de côté ».

## Fonctions V1
- Mode cuisine étape par étape, gros caractères, écran maintenu allumé.
- Minuteurs (sonnent app ouverte) + heure de fin pour les longs repos.
- Ajustement des quantités (nombre de parts, taille du moule).
- Photos des réalisations.
- Favoris et recherche.
- Note en cœurs + remarques communes (« la prochaine fois, moins de sucre »).

## Plus tard
- V2 : import d'une recette depuis une photo → vraie recette numérique éditable (IA à choisir, gratuite si possible).
- Ensuite : liste de courses, planning des repas.
