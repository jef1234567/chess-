# Feuille de route

Légende : ✅ fait · 🔄 en cours · ⏳ à faire

## Lot 0 — Prototype ✅
- Salle d'armes : 19 épreuves vérifiées (mat en 1, mat en 2, fourchette, pièce gratuite, enfilade, clouage), indices, correction par flèche, cote adaptative, blason et grades.
- Web app hors ligne (manifeste, service worker, polices locales).

## Lot 1 — Socle 🔄 (code fusionné ; reste la publication)
- ✅ `index.html` découpé en modules : `js/puzzles.js`, `js/profile.js`, `js/sound.js`, `js/board.js`, `js/app.js`, `css/app.css`.
- ✅ Script de vérification des problèmes (`tools/verifier.js`, Node + chess.js) et GitHub Action qui le lance à chaque envoi, avec le contrôle du cache hors ligne (`tools/verifier-cache.js`).
- ✅ Corrections trouvées en route : les pièces ne s'affichaient pas (chess.js 0.10.3 ne donne pas la case dans `board()`) ; positions illégales dans m2 et m10 (roi noir déjà en échec) ; f1 ne gagnait que la qualité (cavalier piégé en a8), roi blanc rapproché.
- ⏳ Publication GitHub Pages. **Action de Jean-François** : passer le dépôt en public puis activer Pages (branche `main`, dossier racine) depuis un ordinateur.
- Terminé quand : l'appli tourne sur `jef1234567.github.io/chess-/`, s'installe sur la tablette et la vérification passe au vert.

## Lot 2 — Salle d'armes v2 ✅ (sauf essai sur tablette)
- ✅ Import de la base libre Lichess (CC0) : `tools/importer-lichess.js`, lancé par la GitHub Action « Import Lichess » (le réseau des sessions Claude ne joint pas database.lichess.org). Filtre : cotes 400–1500, problèmes populaires et bien notés, au plus 3 coups du joueur, tirage stable par tranche de 100 points de cote.
- ✅ Les problèmes importés commencent par le coup de l'adversaire, joué automatiquement ; lignes de plusieurs coups gérées.
- ✅ Révision ciblée : une épreuve ratée revient plus tard, les thèmes les moins réussis sortent plus souvent, les épreuves déjà réussies passent après les nouvelles. Sauvegarde migrée sans perte (champs `aRevoir`, `reussis`).
- ✅ Nouveaux thèmes : attaque double, découverte, défense, finales (pions et tours).
- ✅ 2 373 problèmes Lichess importés et vérifiés (2 392 au total). Chargement mesuré à 0,5 s avec un processeur ralenti 6 fois ; 40 problèmes tirés au hasard résolus par l'interface.
- ⏳ Confirmer la fluidité sur la vraie tablette (après publication).
- Terminé quand : au moins 2 000 problèmes vérifiés, chargés hors ligne sans ralentir la tablette.

## Lot 3 — Le tournoi ✅ (sauf essai sur tablette)
- ✅ Onglet « Tournoi » : partie contre Stockfish 19 lite (WebAssembly, un seul fil, 1,8 Mo, hors ligne) dans un Web Worker. Projet passé sous GPL-3 (choix de Jean-François, 23/11/2026).
- ✅ Niveaux Page, Écuyer, Chevalier, Baron, Duc : « Skill Level », profondeur et part de coups au hasard (réglages de départ, à ajuster avec le joueur).
- ✅ L'adversaire commente brièvement ses coups (prises, échecs, roque, et réaction quand l'évaluation bascule).
- ✅ Partie en cours gardée sur l'appareil et reprise au retour ; bilan par niveau dans le blason ; XP pour victoires et nulles.
- ✅ Testé dans Chromium : partie complète jusqu'au mat (90 demi-coups), réponse de l'adversaire en moins de 0,7 s (Page) et 1 s (Duc), reprise après rechargement, changement d'onglet en pleine réflexion.
- ⏳ Essai sur la tablette ; calibrage des niveaux avec le joueur.
- Terminé quand : une partie complète se joue sur la tablette sans saccade.

## Lot 4 — Le conseil de guerre ✅ (sauf essai sur tablette)
- ✅ Débrief hors ligne (`js/conseil.js`) : Stockfish à pleine force (profondeur 12) évalue chaque coup du joueur ; les 3 coups qui ont fait perdre le plus (au moins 1,2 pion) sont rejoués avec la flèche rouge (ton coup), la flèche verte (le meilleur) et une phrase simple (mat manqué, pièce laissée en prise, prise oubliée, échec possible).
- ✅ Bouton « Montre le bon coup » qui joue le meilleur coup sur l'échiquier.
- ✅ Les 20 dernières parties sont gardées dans le blason (« Mes parties ») avec un bouton « Conseil » ; sauvegarde migrée sans perte.
- ✅ Testé dans Chromium : mat manqué bien repéré ; partie de 80 demi-coups analysée en 3 s avec un processeur ralenti 4 fois.
- ✅ Cause trouvée sur photo de la tablette : après réinitialisation, Chrome est revenu à sa version d'usine, sans requêtes de conteneur (`cqw`, `container-type`) ; l'échiquier retombait à 120 px. Repli ajouté (fin de `js/app.js` et `css/app.css`, fin de `bataille/js/jeu.js` et `bataille/bataille.css`) : le plateau et les navires verticaux sont dimensionnés en JavaScript quand le navigateur ne connaît pas ces unités. Testé en simulant un tel navigateur (2D, 3D, paysage, portrait). Caches : `salle-armes-v24`, `bataille-navale-v4`.
- ⏳ Essai sur la tablette.

## Lot 5 — Mode connecté ✅ (sauf essai avec une vraie clé)
- ✅ Bouton « Explique-moi » après une épreuve ratée ou la solution, et sur chaque coup clé du conseil de guerre (`js/connecte.js`). Le maître d'armes répond en 3 phrases au plus, en s'appuyant sur les coups donnés par le moteur ou la solution.
- ✅ Clé saisie dans le blason, gardée sur l'appareil (clé `salle-armes-cle`, hors de la sauvegarde), bouton « Oublier la clé ». Sans clé ou sans réseau, les boutons restent cachés.
- ✅ Modèle `claude-opus-5-5`, effort bas, repli automatique en cas de refus ; appel direct depuis le navigateur (CORS vérifié). Environ 1 centime par explication (estimation).
- ✅ Testé dans Chromium avec une API simulée : requête, affichage (texte échappé), clé refusée, oubli de la clé.
- ⏳ Essai avec une vraie clé (Jean-François).

## Lot 6 — Habillage 🔄
- ✅ Pièces illustrées libres : jeux « Fantaisie » et « Celtiques » de Maurizio Monge ([chess-art](https://github.com/maurimo/chess-art), licence MIT vérifiée, fichiers tirés du dépôt de Lichess), plus les pièces classiques d'origine. Choix dans le blason.
- ✅ Sons : échec (trompette brève) et fanfare de haut fait, en plus des sons existants ; tous synthétisés, aucun fichier.
- ✅ Récompenses : 14 hauts faits (séries, mats, thèmes, grades, victoires au tournoi, conseil de guerre). Certains débloquent les pièces Celtiques et les échiquiers Forêt, Sable et Or royal.
- ⏳ Test réel avec l'enfant sur la Samsung (Jean-François, après publication) : fluidité, force des niveaux du tournoi, goût pour les pièces et les récompenses.

## Lot 7 — Plein écran ✅ (sauf essai sur tablette)
- ✅ L'appli tient dans la hauteur de l'écran : plus de défilement dans la Salle, le Tournoi et le Conseil ; le Blason défile seul.
- ✅ L'échiquier est le plus grand carré qui tient (requêtes de conteneur CSS) ; en-tête, thèmes, mission, parchemin et boutons réduits.
- ✅ Paysage : échiquier à gauche, texte et boutons à droite.
- ✅ Testé dans Chromium : tablette 800×1280 et 1280×800 (avec et sans barre de Chrome), téléphone 360×660 et 740×330 ; aucun défilement, échiquier de 745 px en portrait tablette.
- ⏳ Essai sur la tablette.

## Lot 8 — Graphisme et animations ✅ (sauf essai sur tablette)
Plan validé par Jean-François le 2026-11-23 (« je veux tout faire ») ; style « livre illustré » choisi par Claude, modifiable.
- ✅ Décor : mur de pierre éclairé par des torches, échiquier en bois sculpté avec filet doré, cases légèrement texturées.
- ✅ Coups : la pièce se lève, file en arc, se pose avec un rebond et un nuage de poussière ; le roque fait glisser la tour.
- ✅ Prise : la pièce prise éclate en éclats et étincelles, l'échiquier encaisse le choc.
- ✅ Échec : lueur rouge qui pulse sous le roi menacé. Mat : le roi vaincu bascule ; confettis aux couleurs du blason pour une victoire.
- ✅ Réussite : sceau de cire qui s'imprime, XP qui vole vers la barre. Montée de grade : écran d'adoubement (épée, nouveau titre en lettres d'or, grand cor).
- ✅ Indice : la case scintille ; flèches tracées progressivement.
- ✅ Sons plus riches, toujours synthétisés : bois posé, choc d'épées, trompette d'échec, cor de victoire.
- ✅ Vrai plein écran : appli installée en plein écran (manifeste), et dans Chrome au premier toucher ; réglage « Plein écran » dans le blason.
- ✅ Tout est coupé si l'appareil demande moins d'animations (vérifié : aucune animation ni particule).
- ✅ Testé dans Chromium : 60 images par seconde pendant une prise avec confettis, processeur ralenti 4 fois ; mise en page du lot 7 inchangée ; tests des lots 2, 4 et 6 au vert.
- ⏳ Essai sur la tablette.

## Lot 9 — Gameplay ✅ (sauf essai sur tablette)
- ✅ Indice gradué : 1er appui la pièce, 2e la case d'arrivée, 3e la solution. Étoiles par épreuve (3 sans indice, 2 avec un, 1 avec deux) ; XP de 10, 7 ou 5.
- ✅ Quête du jour : 5 épreuves tirées chaque jour (thèmes variés, proches de la cote), puis un coffre (+20 XP et 1 XP par étoile).
- ✅ Carte du royaume : 10 lieux (un par thème) ; un lieu est conquis après 5 épreuves réussies et ouvre le suivant. Toucher un lieu lance son thème.
- ✅ Joute de 3 minutes : un maximum d'épreuves sans indice, record gardé, 2 XP par épreuve.
- ✅ Tournoi : chaque niveau est un chevalier nommé avec blason et phrases (Tristan, Iseult, Perceval, le Baron Noir, le Duc d'Or).
- ✅ Finales à gagner contre Stockfish à pleine force (dame, tour, deux tours, pion), vérifiées par `tools/verifier.js`.
- ✅ Annuler un coup : 3 jokers par partie, contre le Page et l'Écuyer seulement.
- ✅ 5 nouveaux hauts faits ; blason : étoiles, record de joute, lieux conquis. Sauvegarde migrée sans perte (testé avec une sauvegarde du lot 6).
- ✅ Testé dans Chromium : quête complète jusqu'au coffre, carte, joute, jokers, finale gagnée et reprise après rechargement ; tests des lots précédents au vert.
- ⏳ Essai sur la tablette avec l'enfant (réglage des 5 épreuves par lieu, durée de la joute).

## Lot 10 — Rejouer le bon coup ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-11-23) : après une erreur, la flèche verte seule ne suffit pas à comprendre.
- ✅ Salle d'armes : après une erreur ou la solution, l'enfant joue lui-même le coup de la flèche verte ; l'adversaire répond, puis une nouvelle flèche montre le coup suivant, jusqu'à la fin de la ligne. L'explication vient à la fin. Un autre coup est refusé avec un message. (La joute garde l'enchaînement rapide.)
- ✅ Conseil de guerre : l'enfant peut jouer le coup vert (ou toucher « Bon coup ») ; Stockfish montre alors la meilleure réponse de l'adversaire.
- ✅ Corrigé au passage : toucher l'échiquier pendant le conseil ne joue plus de coup dans la partie du tournoi en cours.

## Lot 11 — Coups impossibles expliqués ✅ (sauf essai sur tablette)
Retour de Jean-François (2026-11-23) : « au tournoi, il me bloque des coups ». Vérifié : tout coup légal est accepté (48 coups au hasard joués par l'interface). Les coups refusés sont ceux que les règles interdisent ; ils l'étaient en silence.
- ✅ Chaque coup impossible est expliqué : pièce clouée, roi en échec qu'il faut sauver, case attaquée pour le roi, roque interdit, déplacement de la pièce (partout : salle, tournoi, conseil).
- ✅ Toucher pendant que l'adversaire réfléchit : message « Attends ton tour ».
- ✅ Glisser-déposer au doigt, en plus du toucher case par case.

## Lot 12 — Simulations et équilibrage ✅ (sauf essai avec le joueur)
Demande de Jean-François (2026-11-23) : simuler des centaines de parties et d'épreuves pour trouver bugs, équilibrage et ergonomie.
- ✅ 2 392 épreuves revérifiées par Stockfish (profondeur 12, 3 meilleurs coups) : aucune solution fausse ; 1 épreuve Lichess (LvDjYg) où un autre coup gagne autant que la solution, désormais écartée (`EXCLUS` dans `js/puzzles.js` et dans l'importeur).
- ✅ Les 2 391 épreuves jouées dans le navigateur (bon coup, puis erreur suivie de la correction) : aucune erreur, aucun blocage.
- ✅ Tournoi : 2 000 parties simulées entre niveaux. Avant, chaque niveau battait le précédent 9 fois sur 10 (Page→Écuyer 88 %, Écuyer→Chevalier 91 %, Chevalier→Baron 98 %) : des marches trop hautes. Après réglage (1 000 parties de plus), environ 3 sur 4 entre niveaux voisins pour les quatre premiers. 7 chevaliers : Page, Écuyer, Chevalier, Baron, Comte (Gauvain, nouveau), Duc, Roi (Arthur, nouveau, défi final), et un haut fait « Vainqueur du Roi ».
- ⏳ Constat non corrigé : la promotion se fait toujours en dame (aucun problème n'exige une sous-promotion). Le calibrage réel dépend du niveau de l'enfant : à ajuster après essais.

## Lot 13 — Duel à distance ✅ (sauf essai sur deux vrais téléphones)
Demande de Jean-François (2026-11-23) : jouer père contre fils sur deux téléphones, à distance.
- ✅ Onglet « Duel » (`js/duel.js`) : créer un duel (couleur au choix), envoyer le code de 12 caractères ou le lien, rejoindre en tapant le code. Abandon, revanche en changeant de couleur, partie gardée sur l'appareil et reprise au retour, bilan dans le blason, partie archivée pour le conseil de guerre, 30 XP par victoire.
- ✅ Relais public ntfy.sh sans compte ; coups chiffrés de bout en bout ; le service worker ne met plus en cache les requêtes vers d'autres sites.
- ✅ Testé dans Chromium avec un relais local imitant ntfy : 70 demi-coups entre deux « téléphones », rechargement d'un côté en pleine partie, coupure du relais, abandon, revanche. Envoi et lecture sur le vrai ntfy.sh vérifiés par l'Action « Test du relais du duel ».
- ⏳ Essai réel père et fils (4G et Wi-Fi).

## Lot 14 — Promotion, coups, nulles, ouvertures, pendule, menaces ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-11-24) : points 1 à 6 de la liste proposée, pendule facultative.
- ✅ Promotion au choix (dame, tour, fou, cavalier) : petite fenêtre sur l'échiquier, au tournoi, au duel et dans les épreuves. L'adversaire dit en quoi son pion se change.
- ✅ Liste des coups sous l'échiquier (tournoi et duel), en notation française (R, D, T, F, C) ; toucher un coup montre la position d'alors, toucher l'échiquier ramène à la partie. Les messages des coups passent aussi en notation française.
- ✅ Partie nulle expliquée : écran « Partie nulle » avec la raison (pat, plus assez de pièces, trois fois la même position, 50 coups) et un conseil ; au pat, le roi bloqué brille en jaune.
- ✅ Leçons d'ouvertures (puce « Ouvertures » de la salle) : italienne, espagnole, Londres, gambit dame (blancs) ; déjouer le coup du berger, scandinave, Caro-Kann (noirs). Passe 1 avec flèches et une phrase par coup, passe 2 de mémoire (au plus une erreur) : +15 XP la première fois. Coups vérifiés par `tools/verifier.js`.
- ✅ Pendule facultative (sans, 15, 10 ou 5 min) au tournoi et au duel. Elle ne tourne que quand l'échiquier est à l'écran. Au duel, chaque appareil décompte son temps et l'envoie avec ses coups ; seul celui dont le temps est fini déclare la défaite.
- ✅ « Trouve la menace » (puce de la salle) : dans une position d'épreuve vérifiée, l'enfant touche la pièce adverse qui menace un mat ou une prise gagnante ; deux essais, puis la réponse. 675 positions utilisables (contrôlé par `tools/verifier.js`). Bilan dans le blason.
- ✅ Sauvegarde migrée sans perte (champs `ouvertures`, `menaces`).
- ✅ Testé dans Chromium : promotion en cavalier, revue des coups pendant la réflexion de l'adversaire, temps écoulé, pat, leçon complète avec une erreur, menace trouvée et solution, duel entre deux « téléphones » (relais local) avec pendule, revue et perte au temps ; aucun défilement en 360×660, 800×1280, 1280×800 et 740×330.
- ⏳ Essai sur la tablette ; choix des ouvertures et durée des pendules à ajuster avec le joueur.

## Lot 15 — Profils famille et règles selon l'âge ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-11-26) : un profil par joueur (Jean-François, Eva, Charles, Gautier), suivi des progrès par profil, niveau, règles, exigences et conseils adaptés à l'âge, rendu plus ludique.
- ✅ Écran « Qui joue aujourd'hui ? » à chaque visite (écussons : roi, dame, cavalier, tour) ; écusson du joueur en haut pour changer ; une sauvegarde par joueur.
- ✅ L'ancienne progression est attribuée une fois (question à l'écran) et copiée ; l'originale reste intacte.
- ✅ Règles par âge (`REGLES` dans `js/profile.js`) : petits (Gautier, 5 ans) : mode « Les pièces » (12 étapes, une pièce et des pions à manger), seulement Mat en 1 et Pièce gratuite, indices gratuits, Marmiton (nouvel adversaire très facile), Page et Écuyer, annulation sans limite, pas de pendule, voix qui lit les messages, interface agrandie. Enfants (Charles, 8 ans) : comme avant. Adultes (Jean-François, Eva) : cote de départ 1100, un indice coûte deux étoiles, pas de joker, pas de points des coups possibles ni d'explication des coups impossibles (réglable), consignes techniques.
- ✅ Astuces et explications du mode connecté adaptées à l'âge.
- ✅ « Mes progrès » dans le blason : épreuves des 14 derniers jours, semaine comparée à la précédente, thèmes en progrès, thème à travailler.
- ✅ Habillage : couleur du joueur, onglets avec icônes, parchemin clair pour les enfants, boutons en relief.
- ✅ Testé dans Chromium : attribution de l'ancienne sauvegarde, changement de joueur, première leçon des pièces, adversaires et règles par profil, aucune erreur.
- ⏳ Essai sur la tablette avec chacun ; le Marmiton n'est pas calibré par simulation ; la voix dépend des voix françaises installées sur la tablette.

## Lot 16 — Échiquier en 3D ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-02) : « améliore avec three.js puis Blender ». Choix : 3D par défaut, 2D en option.
- ✅ Vue en relief avec three.js (`js/board3d.js`, three.js r180 dans `vendor/three/`) : cadre en bois, ombres, reflets. L'échiquier 2D reste en dessous pour les règles : la 3D en est le miroir (cases choisies, points des coups, dernier coup, échec, pat, indices, flèches, coordonnées).
- ✅ Pièces modélisées dans Blender par script (`tools/blender/pieces.py`, remplacé au lot 18, relançable avec Blender ou le module Python `bpy`) et exportées en `models/pieces.glb`.
- ✅ Saut en arc, rebond à la pose, pièce choisie qui se soulève, prise qui s'efface, roi maté qui tombe ; étincelles et poussière placées sur la pièce 3D ; rien de tout cela avec `prefers-reduced-motion`.
- ✅ Toucher et glisser au doigt sur la vue en relief (la case visée est calculée en 3D).
- ✅ Réglage par joueur dans le blason (Apparence → Vue : « En relief (3D) » ou « À plat (2D) ») ; sans WebGL, retour automatique en 2D. Champ `vue` ajouté à la sauvegarde (absent = 3D).
- ✅ Dessin seulement quand quelque chose bouge (économie de batterie).
- ✅ Testé dans Chromium : partie au tournoi en blancs et en noirs (retournement), toucher et glisser, mat en 1 avec roi qui tombe, flèche de la solution, bascule 2D ↔ 3D, en 800×1280 et 360×660.
- ⏳ Essai sur la tablette (fluidité, lisibilité des pièces blanches sur les cases claires) ; jeux de pièces 2D (fantaisie, celtiques) sans équivalent 3D.

## Lot 17 — L'échiquier d'abord ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-03) : le jeu doit prendre la majorité de l'écran, choix 2D/3D en un toucher, le reste replié.
- ✅ En 3D, la vue en relief occupe toute la place libre (plus de cadre CSS autour, caméra un peu plus haute) : l'échiquier prend toute la largeur en portrait et toute la hauteur en paysage.
- ✅ Bouton « 2D | 3D » dans le bandeau de chaque écran de jeu (salle, tournoi, conseil, duel), enregistré pour le joueur comme le réglage du blason ; caché sans WebGL.
- ✅ Bouton « ⋯ » : replié par défaut (en-tête, thèmes de la salle, liste des coups et niveau sur petit écran cachés) ; restent le tour de jeu, la pendule, l'échiquier, le message et les boutons. Choix gardé sur l'appareil (`salle-armes-replie`).
- ✅ Testé dans Chromium en 412×892, 800×1280 et 1280×800 : coups joués au toucher en 3D, bascule 2D/3D, dépliage, aucune erreur ni défilement.
- ⏳ Essai sur la tablette.

## Lot 18 — Le jeu de Flo, et les prises éjectées ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-15) : remplacer le plateau 3D par le jeu modélisé par Flo (fichier FBX), et éjecter du plateau les pièces prises.
- ✅ `tools/blender/source/chess.fbx` (plateau + 32 pièces, par Flo, CC BY 4.0) converti par `tools/blender/plateau.py` en `models/plateau.glb` (1,8 Mo) : une case = 1, a1 sombre, cavaliers vers +x, pièces lourdes simplifiées à 5 000 sommets, couleurs réglées dans le script (textures absentes du FBX : ivoire et cuivre, noir et or, cases érable et noyer). Remplace `pieces.py` et `pieces.glb`.
- ✅ En 3D, les cases du modèle restent visibles ; marques, flèches et coordonnées sont peintes sur un calque transparent par-dessus.
- ✅ Pièce prise éjectée : quand l'attaquant arrive, elle s'envole en tournoyant vers le bord le plus proche (poussée dans le sens de l'attaque), puis tombe hors du plateau et s'efface ; temps simulé, donc même trajet si l'appareil rame. En 2D, même idée (vol en tournoyant hors de l'échiquier). Rien avec `prefers-reduced-motion`.
- ✅ Testé dans Chromium : prise exd5 en 3D et en 2D, a1 sombre, aucune erreur ; `verifier-cache.js` vert.
- ⏳ Essai sur la tablette (fluidité avec les pièces plus détaillées).

## Lot 19 — Effets visuels et sonores ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-16) : « oui tout » aux huit idées d'effets, sans toucher aux règles.
- ✅ Sons : bois au déplacement et choc à la prise (déjà là), nouveau son de mat (timbales, coup sourd, petite fanfare), carillon de promotion.
- ✅ Caméra 3D : petite secousse à chaque prise ; au mat, la caméra tourne autour du roi vaincu puis revient (un toucher sur l'échiquier la ramène tout de suite).
- ✅ Échec : le roi rougeoie avec un halo (3D) ou une lueur rouge (2D), en plus de la case.
- ✅ Fin de partie : au mat, le roi tombe puis toute son armée ; confettis pour le gagnant (déjà là).
- ✅ Promotion : éclat de lumière et pièce qui grandit (2D et 3D).
- ✅ Coups possibles : points et anneaux qui battent doucement (2D et 3D).
- ✅ Ambiance par joueur (blason → Apparence) : jour, nuit (clair de lune), bougie (lueur chaude qui vacille). Musique douce synthétisée (luth sur un bourdon), coupée par défaut. Champs `decor` et `musique` ajoutés à la sauvegarde (absents = jour, sans musique).
- ✅ Bandeau de jeu : ⟲ rejoue le dernier coup ; ▶ (tournoi, duel) revoit toute la partie ; ♪ musique et 🔊 sons quand on déplie (⋯). Sur téléphone, ▶ n'apparaît que déplié.
- ✅ Rien de tout cela ne bouge avec `prefers-reduced-motion`. En 3D, l'image n'est redessinée que pendant un effet (points qui battent seulement quand une pièce est choisie).
- ✅ Testé dans Chromium en 800×1280 et 360×740 : échec, promotion, mat (2D et 3D), ambiances, musique, rejeu du dernier coup et de toute une partie du tournoi, aucune erreur ; `verifier-cache.js` vert.
- ⏳ Essai sur la tablette (fluidité de la caméra au mat, volume de la musique).

## Lot 20 — Vue libre en 3D ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-16) : tourner le plateau à la main, reculer, zoomer.
- ✅ Un doigt posé hors des cases (ou clic droit à la souris) : glisser pour tourner autour du plateau et le pencher (de presque à plat jusqu'à vu de dessus).
- ✅ Deux doigts : pincer pour zoomer ou reculer, tourner les doigts pour tourner, monter ou descendre pour pencher. Molette de la souris : zoom.
- ✅ Le glisser-déposer des pièces ne change pas ; si un 2e doigt arrive pendant qu'on tient une pièce, elle retourne à sa place.
- ✅ Bouton ⌖ dans le bandeau (visible seulement si la vue a bougé) pour revenir à la vue normale. Vue gardée sur l'appareil (`salle-armes-vue3d`, hors sauvegarde des joueurs).
- ✅ Testé dans Chromium : rotation à la souris, molette, pincement à deux doigts (simulé), coup e2-e4 joué au toucher sur la vue tournée, retour à la vue normale, aucune erreur.
- ⏳ Essai sur la tablette (sensibilité des gestes).

## Lot 21 — Bataille navale ✅ (sauf essai sur tablette et téléphones)
Demande de Jean-François (2026-12-17) : même chose que les échecs pour la bataille navale : seul sur la tablette contre l'ordinateur, et à distance téléphone contre téléphone avec une invitation ; navires 3D de Sketchfab (français contre anglais), très visuel (missiles, vibrations, bruit).
- ✅ Dossier `bataille/` : appli à part (sa page, son `sw.js`, son manifeste, ses icônes), lien depuis le choix du joueur des échecs. Le `sw.js` des échecs ne supprime plus que ses propres caches.
- ✅ Règles (`bataille/js/regles.js`) : trois mers (6, 8, 10 cases), navires qui ne se touchent pas, tirs alternés. Ordinateur Mousse, Capitaine, Amiral. Vérifiées par `tools/verifier-bataille.js` (ajouté à l'Action de vérification).
- ✅ Joueurs de la famille repris du registre des échecs ; mer et niveau proposés selon l'âge ; voix pour les 6 ans et moins ; victoires et défaites par joueur.
- ✅ Placement au doigt (glisser, toucher pour tourner, au hasard).
- ✅ À distance : même relais ntfy.sh et même chiffrement que le duel (`bataille/js/distance.js`), code et lien d'invitation `#partie=…`, revanche, abandon.
- ✅ Vue 3D (navires de Sketchfab CC BY, `tools/blender/flotte.py`) et vue 2D (mêmes navires vus de dessus) : missile avec traînée, explosion, gerbe, navire qui coule, secousse ; vibrations et sons synthétisés.
- ✅ Testé dans Chromium en 360×740, 412×892 et 1280×800 : placement, parties contre l'ordinateur en 2D et 3D, partie à distance entre deux navigateurs (relais simulé : ntfy.sh n'est pas joignable depuis les sessions Claude), aucune erreur ; vérifications vertes.
- ⏳ Essai sur la tablette et sur deux téléphones (vrai relais, fluidité de la 3D, vibrations, volume).

## Lot 22 — Bataille navale : plein écran, vue libre, navires qui coulent ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-17) : la mer prenait la moitié de l'écran ; jouer en plein écran, tourner autour des navires, zoomer, dézoomer ; voir les navires couler.
- ✅ Plein écran en 3D : la mer prend tout l'écran, le bandeau, le message et les boutons flottent par-dessus.
- ✅ Vue libre (comme les échecs, lot 20) : un doigt qui glisse tourne et penche, un doigt qui touche sans glisser tire ; deux doigts zooment, tournent et déplacent la mer ; souris : glisser et molette. Angle et zoom gardés sur l'appareil (`bataille-vue3d`), bouton ⌖ pour revenir. Aide affichée à la première partie.
- ✅ Navire coulé : il gîte, la poupe s'enfonce, la proue se lève, gerbes le long de la coque ; l'épave reste avec une nappe sombre et une colonne de fumée.
- ✅ Testé dans Chromium en 412×860 et 1280×800 (tir au doigt, glisser sans tirer, pincer), vérifications vertes.
- ⏳ Essai sur la tablette (fluidité, gestes).

## Lot 23 — Correctifs tablette Galaxy Tab A7 (SM-T500) ✅ (sauf essai sur tablette)
Retour de Jean-François (2026-12-18) : sur la Tab A7, rien ne se passe en partie, affichage inadapté ; bataille navale : navires décalés, certains hors de la grille.
- ✅ Échecs : petite tablette (3 Go de mémoire ou moins) → 2D par défaut, 3D allégée si choisie (pas d'anticrénelage, résolution 1, ombres réduites) ; si la 3D perd son contexte WebGL, retour automatique en 2D au lieu d'un échiquier vide. Réglage `vue` vide par défaut (suit l'appareil).
- ✅ Échecs : en paysage, le bandeau de la colonne de droite passe sur deux lignes (titre lisible, outils dessous) au lieu d'écraser le titre et de couper les boutons.
- ✅ Bataille navale 3D : chaque navire est mis à l'échelle de ses cases (90 % en longueur, jamais plus large que sa rangée) ; fini le porte-avions trop court et les gros navires qui sortent de la grille.
- ✅ Testé dans Chromium en 960×600, 1333×800 et 800×1333 (toucher pour jouer, bascule 2D/3D, perte de contexte), vérifications vertes. Caches : `salle-armes-v23`, `bataille-navale-v3`.
- ⏳ Essai sur la tablette.

## Lot 24 — De plus belles pièces 3D ✅ (sauf essai sur tablette)
Demande de Jean-François (2026-12-23) : améliorer le rendu des pièces, en gardant le style du jeu de Flo.
- ✅ Cavaliers : vraie tête de cheval (yeux, naseaux, oreilles, crinière de cuivre) sculptée dans `tools/blender/sculpture.py` sur le socle de Flo ; montrés presque de profil.
- ✅ Matières : ivoire et ébène finement veinés (deux petites images dans `plateau.glb`), cuivre plus profond qui reflète une salle dessinée dans `js/board3d.js` (fenêtres, lustre), calculée une seule fois au départ.
- ✅ Lumière : creux ombrés cuits dans le modèle, ombre douce au pied de chaque pièce (un seul appel de dessin), liseré clair sur les pièces sombres.
- ✅ Vu de haut : couronne à quatre arceaux et croix à quatre branches pour le roi, entaille du fou doublée de cuivre et tournée vers le joueur, couronne dentelée pour la dame.
- ✅ Fluidité : environ 172 000 triangles pour les 32 pièces au lieu de 206 000.
- ⏳ Essai sur la tablette.

## Lot 25 — Vérification totale, interface sur téléphone ✅ (sauf essai sur le téléphone)
Demande de Jean-François (2026-12-26) : vérifier tout le jeu, surtout l'interface sur téléphone (boutons du haut, son mal coupé, écran qui dépasse) et toutes les règles.
- ✅ Promotion : au doigt, en touchant la case d'arrivée, le choix de la pièce se refermait aussitôt et le pion ne pouvait pas être promu. Corrigé.
- ✅ Bandeau déplié (⋯) en portrait : il poussait l'écran jusqu'à 80 px trop large et écrasait le titre ; les boutons ont maintenant leur propre ligne. Téléphone couché et petits écrans : tout tient sans défiler.
- ✅ Son coupé = silence complet et immédiat (bruitages en cours, musique, voix), échecs et bataille navale. ♪ remet le son si tout était coupé.
- ✅ 2D/3D : si Android ferme la 3D, le bouton la relance (il restait sans effet) ; elle revient seule si c'est arrivé en arrière-plan.
- ✅ Règles : temps écoulé contre un adversaire qui ne peut plus faire mat = nulle (règle FIDE 6.9), au tournoi et au duel. Explications des coups de roi impossibles corrigées. Coups du duel en notation française.
- ✅ « Nouvelle » et « Abandonner » demandent « Sûr ? » pendant une partie.
- ✅ Bataille navale en 2D : message visible sous le bandeau en portrait, grilles côte à côte quand le téléphone est couché.
- ✅ Vérifié : `tools/verifier-regles.js` (nouveau, dans l'Action), les 2 392 problèmes, bataille navale ; écrans mesurés de 320×568 à 1280×800 pour un petit, un enfant et un adulte.
- ⏳ Essai sur le téléphone.

## Lot 26 — Bouger le plateau 3D de près ✅ (sauf essai sur le téléphone)
Demande de Jean-François (2026-12-26) : aux échecs, de près, le plateau ne bouge pas, il faut s'y reprendre à plusieurs fois.
- Cause : un doigt ne tournait la vue que posé hors des cases ; de près, les cases remplissent l'écran, donc plus aucune prise. Le zoom visait toujours le centre du plateau, impossible à déplacer.
- ✅ Un doigt qui glisse tourne et penche la vue depuis n'importe où, sauf depuis une pièce que le joueur peut jouer (elle se déplace, comme avant). Toucher une case sans glisser joue le coup quand le doigt se lève.
- ✅ Deux doigts : le plateau suit les doigts. On zoome là où l'on pince et on peut déplacer le plateau (avant : monter ou descendre penchait la vue, ce qui se fait maintenant à un doigt).
- ✅ Regarder à deux doigts ne désélectionne plus la pièce choisie ; une pièce déjà choisie peut être glissée.
- ✅ Vérifié dans Chromium en 412×860 avec de vrais touchers : de près, la vue répond à tous les glissements essayés (aucun avant). Cache : `salle-armes-v27`.
- ⏳ Essai sur le téléphone.

## Lot 27 — Pièces 3D « Chevaliers » (sauf essai sur téléphone et tablette)
Demande de Jean-François (2026-12-28), photos d'un échiquier de chevaliers à l'appui : refaire ce style dans le jeu, très ressemblant.
- Choix : le dépôt étant public, sculptures originales dans le même esprit (mêmes personnages, matières et plateau), pas de copie du modèle du commerce ; photos absentes du dépôt.
- ✅ Six personnages sculptés : roi couronné appuyé sur son épée, dame casquée en robe et voile, fou en évêque à crosse, cavalier sur cheval cabré, tour de briques et son guetteur, pion accroupi sous son écu. Bronze noirci aux arêtes dorées contre ivoire patiné.
- ✅ Plateau : marbre blanc et noir, filets de mosaïque, cadre noir, frise de losanges, cabochons rouges, médaillons aux angles.
- ✅ Style au choix par joueur (« Mon blason », « Pièces en 3D ») : Chevaliers (par défaut) ou Royaume de Flo. Caméra un peu plus basse en paysage pour voir les personnages.
- ✅ Fluidité : environ 153 000 triangles affichés au départ contre 174 000 pour le style de Flo ; textures réduites sur petite tablette. Fichier de 6 Mo de plus à télécharger une fois. Cache : `salle-armes-v28`.
- ⏳ Essai sur le téléphone et la tablette.
