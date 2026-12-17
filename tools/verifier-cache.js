#!/usr/bin/env node
/* Vérifie que chaque ressource de l'appli (js/, css/, fonts/, icons/, vendor/stockfish/, vendor/three/, models/, pieces/ et fichiers racine ; les textes de licence exceptés)
 * est listée dans sw.js, et que chaque fichier listé existe ; de même pour la bataille navale (bataille/sw.js). Code de sortie 1 sinon. */
"use strict";
const fs = require("fs");
const path = require("path");
const racine = path.join(__dirname, "..");
const sw = fs.readFileSync(path.join(racine, "sw.js"), "utf8");
const liste = JSON.parse(sw.match(/const FICHIERS=(\[[^\]]*\])/)[1]);
const attendus = ["index.html", "chess.js", "manifest.webmanifest"];
for (const d of ["js", "css", "fonts", "icons", "vendor/stockfish", "pieces/fantasy", "pieces/celtic", "vendor/three", "vendor/three/addons/loaders", "vendor/three/addons/utils", "vendor/three/addons/environments", "models"])
  if (fs.existsSync(path.join(racine, d)))
    for (const f of fs.readdirSync(path.join(racine, d))) if (!/\.txt$|LICENSE/.test(f) && fs.statSync(path.join(racine, d, f)).isFile()) attendus.push(`${d}/${f}`);
let ko = 0;
for (const f of attendus) if (!liste.includes(f)) { console.log(`✗ absent de sw.js : ${f}`); ko++; }
for (const f of liste) if (f !== "./" && !fs.existsSync(path.join(racine, f))) { console.log(`✗ listé dans sw.js mais introuvable : ${f}`); ko++; }
// Bataille navale (bataille/sw.js, cache à part) : mêmes contrôles, chemins relatifs au dossier bataille/
const bn = path.join(racine, "bataille");
const listeBn = JSON.parse(fs.readFileSync(path.join(bn, "sw.js"), "utf8").match(/const FICHIERS=(\[[^\]]*\])/)[1]);
const attendusBn = ["index.html", "bataille.css", "manifest.webmanifest"];
for (const d of ["js", "images", "icons", "modeles"])
  for (const f of fs.readdirSync(path.join(bn, d))) if (fs.statSync(path.join(bn, d, f)).isFile()) attendusBn.push(`${d}/${f}`);
for (const f of attendusBn) if (!listeBn.includes(f)) { console.log(`✗ absent de bataille/sw.js : ${f}`); ko++; }
for (const f of listeBn) if (f !== "./" && !fs.existsSync(path.join(bn, f))) { console.log(`✗ listé dans bataille/sw.js mais introuvable : ${f}`); ko++; }
console.log(ko ? `${ko} erreur(s).` : `✓ ${liste.length} ressources en cache (échecs) et ${listeBn.length} (bataille navale), toutes présentes.`);
process.exit(ko ? 1 : 0);
