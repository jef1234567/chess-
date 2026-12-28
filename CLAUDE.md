# La Salle d'armes — règles du projet

Jeu d'échecs d'entraînement pour un enfant de 8 ans qui joue déjà relativement bien. Univers chevaliers. Web app installable (PWA), hors ligne d'abord.

Licence : GPL-3 (fichier `LICENSE`), imposée par Stockfish.

## Public et ton
- Joueurs (lot 15) : la famille, avec des règles selon l'âge (`REGLES` dans `js/profile.js`) : Jean-François et Eva (adultes), Charles (8 ans, lecteur), Gautier (5 ans, débutant). Phrases courtes, vocabulaire simple, tutoiement, ton encourageant.
- Toute l'interface est en français.
- Univers : chevaliers (grades Page → Duc, salle d'armes, tournoi, conseil de guerre, blason).

## Cibles techniques
- Appareil principal : tablette Samsung Android (achetée vers 2022), Chrome. Test de développement : smartphone Android.
- L'iPad 1re génération n'est PAS une cible.
- Hors ligne obligatoire pour tout sauf le mode connecté (lot 5), le duel à distance (lot 13, relais ntfy.sh, coups chiffrés) et la bataille navale à distance (lot 21, même relais). Aucun appel réseau ailleurs.
- Pas de framework, pas d'étape de build : HTML, CSS et JavaScript simples servis tels quels par GitHub Pages.
- Toute ressource (police, script, image, son) est dans le dépôt et listée dans `sw.js`. Changer `V` dans `sw.js` à chaque version.

## Architecture
- `index.html` : squelette de la page ; charge `css/app.css` et `css/famille.css` puis les scripts dans l'ordre ci-dessous (scripts classiques, sans module ni build).
- `js/puzzles.js` (thèmes, problèmes faits main, finales à gagner, ouvertures, détection des menaces), `js/lichess.js` (problèmes Lichess, généré par `tools/importer-lichess.js` via `.github/workflows/import-lichess.yml`, ne pas modifier à la main), `js/profile.js` (grades, sauvegarde), `js/sound.js` (sons), `js/board.js` (échiquier, animations), `js/tournoi.js` (partie contre Stockfish), `js/conseil.js` (débrief des parties), `js/connecte.js` (mode connecté : explications par l'API Claude), `js/recompenses.js` (hauts faits, apparence, sceau, adoubement), `js/quetes.js` (étoiles, quête du jour, carte du royaume, joute contre la montre), `js/duel.js` (duel à distance entre deux appareils), `js/partie.js` (promotion, liste des coups, pendule, partie nulle expliquée), `js/ecole.js` (leçons d'ouvertures, trouve la menace), `js/famille.js` (choix du joueur, règles et conseils selon l'âge, « Les pièces », voix, progrès), `js/app.js` (logique d'épreuve, onglets, blason, interface), `js/effets.js` (ambiance, musique, rejouer un coup ou la partie).
- `js/board3d.js` : vue 3D (three.js), seul module ES (chargé après les scripts classiques, via une carte d'import) ; miroir de l'échiquier 2D, qui garde toute la logique.
- `vendor/three/` : three.js r180 (MIT) et trois extensions, ne pas modifier. `models/plateau.glb` : plateau et pièces 3D (modèle de Flo, CC BY 4.0), convertis depuis `tools/blender/source/chess.fbx` par `tools/blender/plateau.py` et `sculpture.py` (tête du cavalier, veines, ombres cuites ; ne pas modifier à la main, relancer le script). `models/chevaliers.glb` : second style 3D (lot 27, réglage `style3d`), créé par `tools/blender/chevaliers.py` (volumes dans `figures.py`, calcul dans `champs.py`, plateau dans `plateau_chevaliers.py`) ; ne pas modifier à la main non plus.
- `vendor/stockfish/` : Stockfish.js 19 lite mono-fil (npm `stockfish` 19.0.1, GPL-3), ne pas modifier ; lancé en Web Worker.
- `tools/verif-lib.js` : règles de vérification partagées ; `tools/verifier.js` : vérification des problèmes ; `tools/verifier-regles.js` : règles des échecs (coups possibles, roque, nulles, temps écoulé) ; `tools/verifier-cache.js` : contrôle de la liste de `sw.js`. Lancés par `.github/workflows/verifier.yml`.
- `chess.js` : règles du jeu (chess.js 0.10.3, BSD-2), ne pas modifier.
- `sw.js` + `manifest.webmanifest` : installation et cache hors ligne.
- `fonts/`, `icons/`, `pieces/` (jeux de pièces SVG, MIT) : ressources locales.
- `bataille/` (lot 21) : bataille navale, appli à part avec ses propres `sw.js` (à tenir à jour, changer `V`), manifeste et icônes ; `js/regles.js` (règles, ordinateur, aussi pour node), `js/jeu.js` (écrans, 2D, effets), `js/distance.js` (relais, comme `js/duel.js`), `js/vue3d.js` (module three.js), `modeles/flotte.glb` et `images/` générés par `tools/blender/flotte.py` (ne pas modifier à la main). Vérifiée par `tools/verifier-bataille.js`.

## Règles de travail
- Une branche par lot (`lot-1-socle`, …), fusion dans `main` après vérification.
- Chaque problème d'échecs ajouté doit être vérifié automatiquement (position légale, ligne jouable, mat réel pour les thèmes de mat, gain matériel pour les autres).
- Progression enregistrée dans `localStorage`, une sauvegarde par joueur (clé `salle-armes-v1:<id>`, registre `salle-armes-famille` ; l'ancienne clé `salle-armes-v1` est gardée intacte) ; toute évolution du format doit migrer les anciennes données, jamais les effacer.
- Animations fluides sur tablette milieu de gamme ; respecter `prefers-reduced-motion`.
- Ressources tierces : licence libre vérifiée et citée dans le README.
- Clé d'API (lot 5) : saisie par l'utilisateur, stockée sur l'appareil, jamais dans le dépôt.

## Suivi
L'état des lots est dans `ROADMAP.md`. Le mettre à jour à la fin de chaque séance.
