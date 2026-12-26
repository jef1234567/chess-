#!/usr/bin/env node
/*
 * Vérifie les règles du jeu d'échecs telles que l'appli les applique (chess.js, puis js/partie.js) :
 *  - nombre exact de coups possibles sur des positions de référence connues (« perft ») : roque, prise en passant,
 *    promotion, clouage, échec double ;
 *  - roque interdit (roi en échec, case traversée attaquée, pièce déjà bougée), prise en passant au coup suivant seulement ;
 *  - mat, pat, matériel insuffisant, triple répétition, 50 coups ;
 *  - temps écoulé : nulle si l'adversaire ne peut plus faire mat (peutMater).
 * Usage : node tools/verifier-regles.js   (code de sortie 1 si une règle échoue)
 */
"use strict";
const fs = require("fs"), path = require("path");
const { Chess } = require("./verif-lib.js");
let ko = 0;
function test(nom, obtenu, attendu) {
  const ok = JSON.stringify(obtenu) === JSON.stringify(attendu);
  if (!ok) ko++;
  console.log(`${ok ? "✓" : "✗"} ${nom}${ok ? "" : ` : obtenu ${JSON.stringify(obtenu)}, attendu ${JSON.stringify(attendu)}`}`);
}

// Valeurs de référence : https://www.chessprogramming.org/Perft_Results
for (const [nom, fen, prof, attendu] of [
  ["départ", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 3, 8902],
  ["roques et clouages (Kiwipete)", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862],
  ["prise en passant clouée", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 4, 43238],
  ["promotions et roques", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 3, 9467],
  ["promotion avec prise", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 3, 62379],
  ["milieu de partie", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", 3, 89890],
]) test(`coups possibles, ${nom}`, new Chess(fen).perft(prof), attendu);

const coups = (fen, c) => new Chess(fen).moves().filter(m => c.test(m));
test("roque des deux côtés", coups("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", /O-O/).sort(), ["O-O", "O-O-O"]);
test("pas de roque quand le roi est en échec", coups("4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1", /O-O/), []);
test("pas de roque à travers une case attaquée", coups("4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1", /O-O/), ["O-O-O"]);
test("grand roque permis si seule la case b1 est attaquée", coups("1r2k3/8/8/8/8/8/8/R3K3 w Q - 0 1", /O-O/), ["O-O-O"]);
const jouer = (liste, fen) => { const g = fen ? new Chess(fen) : new Chess(); for (const c of liste.split(" ")) if (!g.move(c)) throw new Error("coup refusé : " + c); return g; };
test("pas de roque après avoir bougé le roi", jouer("Kf1 Kf8 Ke1 Ke8", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1").moves().filter(m => /O-O/.test(m)), []);
test("prise en passant tout de suite", jouer("e4 a6 e5 d5").moves().includes("exd6"), true);
test("prise en passant trop tard", jouer("e4 a6 e5 d5 a3 a5").moves().includes("exd6"), false);
test("promotion : quatre pièces au choix", coups("8/P6k/8/8/8/8/8/K7 w - - 0 1", /=/).sort(), ["a8=B", "a8=N", "a8=Q", "a8=R"]);

const mat = jouer("f3 e5 g4 Qh4#");
test("échec et mat", [mat.in_checkmate(), mat.game_over(), mat.in_stalemate()], [true, true, false]);
const pat = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
test("pat", [pat.in_stalemate(), pat.in_checkmate(), pat.game_over()], [true, false, true]);
for (const [nom, fen, att] of [["roi contre roi", "8/8/4k3/8/8/3K4/8/8 w - - 0 1", true], ["roi et fou contre roi", "8/8/4k3/8/8/3KB3/8/8 w - - 0 1", true],
  ["roi et cavalier contre roi", "8/8/4k3/8/8/3KN3/8/8 w - - 0 1", true], ["roi et pion contre roi", "8/8/4k3/8/8/3KP3/8/8 w - - 0 1", false]])
  test(`matériel insuffisant : ${nom}`, new Chess(fen).insufficient_material(), att);
test("triple répétition", [jouer("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1").in_threefold_repetition(), jouer("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8").in_threefold_repetition()], [false, true]);
test("50 coups", [jouer("Kd2", "8/8/4k3/8/8/3K3R/8/8 w - - 98 80").game_over(), jouer("Kd2", "8/8/4k3/8/8/3K3R/8/8 w - - 99 80").game_over()], [false, true]);

// Fonction de js/partie.js, extraite telle quelle (le reste du fichier a besoin de la page).
const src = fs.readFileSync(path.join(__dirname, "..", "js", "partie.js"), "utf8").match(/function peutMater\(g,c\)\{[\s\S]*?\n\}/)[0];
const peutMater = new Function(src + ";return peutMater;")();
for (const [nom, fen, att] of [
  ["roi seul", "4k3/8/8/8/8/8/4q3/K7 w - - 0 1", false], ["un pion", "4k3/8/8/8/8/8/P7/K6q w - - 0 1", true],
  ["cavalier contre roi et dame", "4k3/3q4/8/8/8/8/8/KN6 w - - 0 1", false], ["cavalier contre roi et pion", "4k3/3p4/8/8/8/8/8/KN6 w - - 0 1", true],
  ["fou contre roi et tour", "4k3/3r4/8/8/8/8/8/KB6 w - - 0 1", false], ["fou contre roi et cavalier", "4k3/3n4/8/8/8/8/8/KB6 w - - 0 1", true],
  ["fous de même couleur", "2b1k3/8/8/8/8/8/8/KB6 w - - 0 1", false], ["fous de couleurs différentes", "4kb2/8/8/8/8/8/8/KB6 w - - 0 1", true],
  ["deux cavaliers", "4k3/8/8/8/8/8/8/KNN5 w - - 0 1", true], ["une tour", "4k3/8/8/8/8/8/8/KR6 w - - 0 1", true]]) {
  test(`temps écoulé, ${nom} : peut encore gagner ?`, peutMater(new Chess(fen), "w"), att);
}
if (ko) { console.error(`✗ ${ko} règle(s) en échec.`); process.exit(1); }
console.log("✓ Règles des échecs vérifiées.");
