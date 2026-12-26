/* Lot 19 : effets et ambiance.
   Ambiance au choix (jour, nuit, bougie), musique douce, boutons du bandeau de jeu (rejouer, revoir la partie, musique, son),
   rejouer le dernier coup ou toute la partie. Les effets sur l'échiquier sont dans board.js et board3d.js. */
const AMBIANCES={jour:"Jour",nuit:"Nuit",bougie:"Bougie"};
function majAmbiance(){
  const d=AMBIANCES[S.decor]?S.decor:"jour";
  for(const k in AMBIANCES)document.body.classList.toggle("amb-"+k,k===d);
  if(window.B3&&B3.ambiance)B3.ambiance();
  if(S.musique&&S.son)musiqueDemarrer();else musiqueArreter();
  majBoutonsSon();
}
function majBoutonsSon(){
  const mus=!!(S.musique&&S.son); // son coupé : la musique se tait aussi
  document.querySelectorAll(".bMus").forEach(b=>{b.setAttribute("aria-pressed",String(mus));b.classList.toggle("on",mus);});
  document.querySelectorAll(".bSon2").forEach(b=>{b.setAttribute("aria-pressed",String(!!S.son));b.textContent=S.son?"🔊":"🔇";});
  $("bSon").textContent="Son : "+(S.son?"oui":"non");$("bSon").setAttribute("aria-pressed",S.son);
  if($("apSon")){$("apSon").textContent="Sons : "+(S.son?"oui":"non");$("apSon").classList.toggle("on",!!S.son);$("apSon").setAttribute("aria-pressed",!!S.son);}
  if($("apMusique")){$("apMusique").textContent="Musique : "+(mus?"oui":"non");$("apMusique").classList.toggle("on",mus);$("apMusique").setAttribute("aria-pressed",mus);}
  if($("apDecor"))$("apDecor").innerHTML=Object.entries(AMBIANCES).map(([k,n])=>`<button type="button" class="chip${(S.decor||"jour")===k?" on":""}" data-decor="${k}">${n}</button>`).join("");
}
// Le bouton son coupe ou remet tout : bruitages, musique et voix. Demander la musique quand tout est coupé remet le son.
function basculeSon(){S.son=!S.son;save();if(!S.son)sonCouper();majAmbiance();if(S.son)SON.coup();}
function basculeMusique(){if(!S.son){S.son=true;S.musique=true;}else S.musique=!S.musique;save();majAmbiance();}

/* ---------- Rejouer ----------
   Tournoi et duel : on passe par la revue des coups (la partie n'est jamais modifiée ; un toucher sur l'échiquier arrête).
   Ailleurs (épreuves, conseil) : seulement le dernier coup, rejoué sur une copie ; l'échiquier ne répond pas pendant ce temps. */
let REJEU=null;
function rejouer(tout){
  if(B.querySelector(".promo"))return;
  if(REJEU&&REJEU.rv&&!RV.actif)REJEU=null;
  if(REJEU)return;
  const s=coupsSource();
  if(s){const n=s.coups.length;if(!n)return;
    const dep=tout?0:n-1,jeton={rv:true};REJEU=jeton;
    promoFermer();clearMarks();sel=null;
    const g=s.fen?new Chess(s.fen):new Chess();for(let j=0;j<dep;j++)g.move(s.coups[j]);
    RV.actif=true;RV.idx=dep-1;G=g;draw();clearArrows();coupsMaj();
    s.texte.textContent=tout?"Revois la partie. Touche l'échiquier pour arrêter.":"Le dernier coup, encore une fois.";
    let i=dep;
    const suivant=()=>{if(REJEU!==jeton)return;if(!RV.actif||G!==g){REJEU=null;return;}
      if(i>=n){setTimeout(()=>{if(REJEU!==jeton)return;REJEU=null;if(RV.actif&&G===g)revueQuitter();},tout?1500:700);return;}
      const m=g.move(s.coups[i]);RV.idx=i;i++;if(m)animMove(m);setTimeout(suivant,tout?1000:900);};
    setTimeout(suivant,tout?700:350);return;}
  if(mode==="salle"&&etat==="attente")return; // l'adversaire de l'épreuve va répondre
  const h=G&&G.history();if(!h||!h.length)return;
  const vrai=G,san=h[h.length-1];vrai.undo();const avant=vrai.fen();vrai.move(san);
  const g=new Chess(avant),jeton={};REJEU=jeton;
  promoFermer();clearMarks();sel=null;G=g;draw();
  setTimeout(()=>{if(REJEU!==jeton)return;if(G!==g){REJEU=null;return;}
    const m=g.move(san);if(m)animMove(m);
    setTimeout(()=>{if(REJEU!==jeton)return;REJEU=null;if(G===g)G=vrai;},1200);},350);
}

/* ---------- Boutons du bandeau ----------
   ⟲ rejoue le dernier coup ; ▶ (tournoi et duel) revoit toute la partie ; ♪ et 🔊 n'apparaissent que déplié (⋯). */
document.querySelectorAll(".jeu .mission .outils").forEach(o=>{
  const partie=!!o.closest("#tJeu,#dJeu");
  o.insertAdjacentHTML("afterbegin",
    '<button type="button" class="bMus deplie" aria-label="Musique douce" aria-pressed="false">♪</button>'+
    '<button type="button" class="bSon2 deplie" aria-label="Sons" aria-pressed="true">🔊</button>'+
    '<button type="button" class="bRejoue" aria-label="Rejouer le dernier coup">⟲</button>'+
    (partie?'<button type="button" class="bFilm" aria-label="Revoir toute la partie">▶</button>':""));
});
document.addEventListener("click",e=>{
  const b=e.target.closest(".bMus,.bSon2,.bRejoue,.bFilm,#apSon,#apMusique,[data-decor]");if(!b)return;ac();
  if(b.matches(".bMus,#apMusique"))basculeMusique();
  else if(b.matches(".bSon2,#apSon"))basculeSon();
  else if(b.matches(".bRejoue"))rejouer(false);
  else if(b.matches(".bFilm"))rejouer(true);
  else{S.decor=b.dataset.decor;save();majAmbiance();}
});
$("bSon").onclick=()=>{ac();basculeSon();};
addEventListener("pointerdown",()=>{if(S.musique)musiqueDemarrer();},{passive:true}); // le navigateur n'autorise le son qu'après un toucher
// Changement de joueur : chacun retrouve son ambiance et sa musique.
const majApparence19=majApparence;
majApparence=function(){majApparence19();majAmbiance();};
majAmbiance();
