#!/usr/bin/env node
/* Vérifie les règles de la bataille navale (bataille/js/regles.js) : flottes au hasard valides,
 * parties complètes jouées par l'ordinateur à chaque niveau, et l'amiral meilleur que le mousse. Code de sortie 1 sinon. */
"use strict";
const B = require("../bataille/js/regles.js");
let ko = 0;
const echec = m => { console.log("✗ " + m); ko++; };
let graine = 12345;
const rnd = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);
for (const mer of Object.keys(B.NB_MERS)) {
  for (let i = 0; i < 200; i++) if (!B.nbFlotteValide(B.nbHasard(mer, rnd), mer)) { echec(`flotte au hasard invalide (${mer})`); break; }
  const moyenne = {};
  for (const niv of ["mousse", "capitaine", "amiral"]) {
    let total = 0;
    for (let g = 0; g < 40; g++) {
      const p = { p: 1, mer, premier: "h", flottes: { h: B.nbHasard(mer, rnd), i: B.nbHasard(mer, rnd) }, tirs: [], fin: null };
      let e = B.nbEtat(p), garde = 0;
      while (!e.gagnant && garde++ < 1000) {
        const c = B.nbOrdi(niv, p, e.tour, rnd);
        if (!Number.isInteger(c) || c < 0 || c >= e.n * e.n || e.tirs[e.tour].has(c)) { echec(`${niv} tire mal (${mer}) : ${c}`); break; }
        p.tirs.push(c); e = B.nbEtat(p);
      }
      if (!e.gagnant) { echec(`partie sans fin (${niv}, ${mer})`); break; }
      total += e.tirs.h.size;
    }
    moyenne[niv] = total / 40;
  }
  console.log(`${mer} : tirs moyens pour gagner — mousse ${moyenne.mousse.toFixed(1)}, capitaine ${moyenne.capitaine.toFixed(1)}, amiral ${moyenne.amiral.toFixed(1)}`);
  if (!(moyenne.amiral < moyenne.capitaine && moyenne.capitaine < moyenne.mousse)) echec(`niveaux mal rangés (${mer})`);
}
// tour et coulé
const p = { p: 1, mer: "petite", premier: "i", flottes: { h: [{ t: "FR", x: 0, y: 0, h: true }, { t: "SM", x: 0, y: 2, h: true }, { t: "PT", x: 0, y: 4, h: true }], i: B.nbHasard("petite", rnd) }, tirs: [], fin: null };
if (B.nbEtat(p).tour !== "i") echec("le premier tir n'est pas au bon camp");
p.tirs.push(0, 35, 1, 34, 2);
const e = B.nbEtat(p);
if (!e.tirs.i.get(2).coule || e.coules.i[0] !== 0) echec("frégate non coulée");
if (e.tour !== "h") echec("mauvais tour après 5 tirs");
console.log(ko ? `${ko} erreur(s).` : "✓ Règles de la bataille navale vérifiées.");
process.exit(ko ? 1 : 0);
