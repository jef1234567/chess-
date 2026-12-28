# La Salle d'armes

Web app d'entraînement aux échecs pour enfants, univers chevaliers. Fonctionne hors ligne une fois installée.

- Épreuves par thème : mat en 1, mat en 2, fourchette, attaque double, pièce gratuite, enfilade, clouage, découverte, défense, finale
- Révision : les épreuves ratées reviennent, les thèmes difficiles sortent plus souvent
- Indices, correction animée, difficulté qui s'adapte (cote d'armes)
- Tournoi : partie contre Stockfish, du Page au Duc, avec un adversaire qui commente ses coups
- Conseil de guerre : après la partie, les coups clés rejoués avec la flèche du meilleur coup
- Mode connecté (facultatif) : avec une clé d'API Claude saisie dans le blason, le maître d'armes explique les erreurs en mots d'enfant
- Hauts faits qui débloquent des jeux de pièces et des échiquiers
- Étoiles, quête du jour avec son coffre, carte du royaume à conquérir, joute de 3 minutes
- Tournoi contre des chevaliers nommés, finales à gagner, jokers pour annuler un coup (Page et Écuyer)
- Blason : grades de Page à Duc, maîtrise par thème, historique (sauvegardé sur l'appareil)

## Installer sur la tablette
Ouvrir l'adresse GitHub Pages dans Chrome, menu ⋮ puis « Ajouter à l'écran d'accueil ».

## Vérifier les problèmes
`node tools/verifier.js` contrôle chaque épreuve (position légale, ligne jouable, mat réel ou gain matériel). `node tools/verifier-cache.js` contrôle que `sw.js` liste toutes les ressources. Les deux tournent automatiquement sur GitHub à chaque envoi.

Problèmes : en plus des épreuves faites main, une sélection de la [base de problèmes Lichess](https://database.lichess.org/#puzzles) (CC0, domaine public), importée par `tools/importer-lichess.js`.

Pièces illustrées : jeux « fantasy » et « celtic » de Maurizio Monge ([chess-art](https://github.com/maurimo/chess-art), licence MIT, texte dans `pieces/LICENSE-chess-art.txt`), récupérés depuis le dépôt de Lichess.

Échiquier en 3D : [three.js](https://threejs.org) r180 (licence MIT, texte dans `vendor/three/LICENSE`), copié dans `vendor/three/`. Plateau et pièces 3D : modèle de Flo, sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) (source `tools/blender/source/chess.fbx`), converti avec [Blender](https://www.blender.org) par `tools/blender/plateau.py` en `models/plateau.glb` (modifications : couleurs et veines des matériaux, simplification, tête du cavalier resculptée, couronne du roi et entaille du fou en cuivre, ombres cuites).

Second style 3D « Chevaliers » (`models/chevaliers.glb`) : sculptures et plateau originaux du projet (GPL-3), générés par `python3 tools/blender/chevaliers.py`. Le style se choisit dans « Mon blason », « Pièces en 3D ».

Moteur : [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19 lite (GPL-3), basé sur [Stockfish](https://github.com/official-stockfish/Stockfish).

Règles du jeu : [chess.js](https://github.com/jhlywa/chess.js) (BSD-2). Polices : Uncial Antiqua, Nunito, Noto Sans Symbols 2 (SIL OFL).

## Duel à distance
L'onglet « Duel » permet de jouer à deux sur deux appareils. L'un crée le duel et envoie le code (ou le lien) à l'autre, qui le tape dans « Rejoindre ».
- Aucun compte à créer, aucun serveur à nous : les messages passent par le relais public gratuit [ntfy.sh](https://ntfy.sh) (logiciel libre, Apache-2.0/GPL-2), sans compte.
- Seuls les coups et le nom de chevalier sont envoyés, chiffrés de bout en bout (AES-GCM, clé tirée du code, jamais envoyée). Le relais voit l'adresse IP des appareils et l'heure des messages ; il garde les messages chiffrés 12 heures.
- Limites du relais gratuit, lues dans ses réponses (novembre 2026) : 60 requêtes par 5 minutes et 250 messages par jour et par adresse IP (un coup = un message, soit 5 parties environ par jour) ; aucune garantie de disponibilité. Les conditions de ntfy.sh demandent un utilisateur majeur : c'est le parent qui met en place le duel.
- Pour un autre relais ntfy (par exemple auto-hébergé) : `localStorage.setItem("salle-armes-relais","https://mon-relais")` dans la console.
- L'Action « Test du relais du duel » vérifie que ntfy.sh accepte les envois depuis un navigateur.

## Bataille navale
Deuxième jeu de la famille, dans le dossier `bataille/` (adresse : `…/bataille/`, lien « ⚓ Jouer à la bataille navale » dans le choix du joueur). S'installe à part sur l'écran d'accueil et marche hors ligne (cache `bataille/sw.js`).
- Ta flotte française contre une flotte anglaise : porte-avions (5 cases), porte-hélicoptères ou destroyer (4), frégate (3), sous-marin (3), patrouilleur (2). Les navires ne se touchent pas.
- Trois mers : petite (6 × 6, 3 navires, pour les petits), moyenne (8 × 8, 4 navires), grand océan (10 × 10, 5 navires).
- Contre l'ordinateur : Mousse (au hasard), Capitaine (finit les navires touchés), Amiral (calcule où les navires ont le plus de chances d'être).
- À distance, téléphone contre téléphone : « Inviter quelqu'un » donne un code et un lien à partager ; même relais ntfy.sh et même chiffrement que le duel des échecs. Chaque message porte la flotte de son auteur (chiffrée) et la liste des tirs.
- Vue 3D (three.js) ou 2D : missiles qui volent d'une mer à l'autre, explosions, gerbes d'eau, navires qui coulent, secousses, vibrations du téléphone, sons synthétisés ; « Touché ! », « Coulé ! » dits à voix haute pour les petits. Rien ne bouge avec « réduire les animations ».
- Règles vérifiées par `node tools/verifier-bataille.js` (flottes valides, parties complètes à chaque niveau).

Navires 3D, tous sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr), pris sur [Sketchfab](https://sketchfab.com), convertis avec Blender par `tools/blender/flotte.py` en `bataille/modeles/flotte.glb` et en images vues de dessus `bataille/images/` (simplifiés, mis à l'échelle, textures réduites ; frégate Gowind recolorée) :
- « Charles De Gaulle Aircraft Carrier », « MISTRAL CLASS LHD », « HMS Queen Elizabeth R08 Aircraft Carrier », « TYPE-45 DESTROYER CLASS », « TYPE-23 CLASS FRIGATE » par MirzaArrafiERV_45
- « Gowind 3100 frigate » par ammar_ssr
- « Submarine : Le Triomphant » par matteomansion
- « Lowpoly Uss hurricane (PC-3) » par S1Priv
- « HMS Vanguard S28 » par hrd4588
- « HMS Clyde » par zaklloyd

Les adresses Sketchfab exactes (identifiants des modèles) sont en tête de `tools/blender/flotte.py`.

## Licence
GPL-3.0 (voir `LICENSE`). Le code source complet est dans ce dépôt ; celui de Stockfish.js est sur https://github.com/nmrugg/stockfish.js.
