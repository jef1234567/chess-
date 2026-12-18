/* Bataille navale : écrans, placement, partie contre l'ordinateur ou à distance, vue 2D et effets.
   La vue 3D (js/vue3d.js) s'inscrit dans window.NB3D quand elle est prête ; sinon tout se joue en 2D.
   Sauvegarde « bataille-navale-v1 » : {joueur, mer, niveau, son, vue, stats:{id:{v,d}}, solo, distance}. */
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const CLE="bataille-navale-v1";
const MOINS_DE_MOUVEMENT=matchMedia("(prefers-reduced-motion: reduce)").matches;
const NIVEAUX={mousse:{nom:"Mousse",detail:"facile"},capitaine:{nom:"Capitaine",detail:"moyen"},amiral:{nom:"Amiral",detail:"difficile"}};
const FAMILLE_DEFAUT=[{id:"jf",nom:"Jean-François",adulte:true},{id:"eva",nom:"Eva",adulte:true},{id:"charles",nom:"Charles",age:8},{id:"gauthier",nom:"Gautier",age:5}];

function lire(k){try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}}
const S=Object.assign({joueur:null,mer:null,niveau:null,son:true,vue:null,stats:{},solo:null,distance:null},lire(CLE)||{});
function save(){try{localStorage.setItem(CLE,JSON.stringify(S));}catch(e){}}
const FAM=(()=>{const f=lire("salle-armes-famille");return f&&Array.isArray(f.profils)&&f.profils.length?f.profils:FAMILLE_DEFAUT;})();
function joueur(){return FAM.find(p=>p.id===S.joueur)||FAM.find(p=>p.id===(lire("salle-armes-famille")||{}).dernier)||FAM[0];}
function age(p=joueur()){return p.adulte?"adulte":!p.age?"enfant":p.age<=6?"petit":p.age>=13?"adulte":"enfant";}
function nomJoueur(){return (joueur().nom||"Capitaine").slice(0,24);}

/* ---------- État de jeu ---------- */
let MODE=null,P=null,MOI="h",NVU=0,ANIM=false,ORDI=null,BROUILLON=null,REVELE=false;
const adv=()=>nbAutre(MOI);
function etatVu(){return nbEtat(Object.assign({},P,{tirs:P.tirs.slice(0,NVU)}));}
function nomAdv(){return MODE==="solo"?"L'ordinateur":(S.distance&&S.distance.adv)||"Ton adversaire";}
function sujetAdv(){return MODE==="solo"?"l'ordinateur":(S.distance&&S.distance.adv)||"ton adversaire";}
function navNom(t,nation){return NB_TYPES[t][nation];}
function sauverPartie(){if(MODE==="solo")S.solo.partie=P;else if(MODE==="distance")S.distance.partie=P;save();}

/* ---------- Écrans ---------- */
function ecran(e){for(const x of ["eAccueil","ePlace","eJeu"])$(x).hidden=x!==e;document.body.dataset.ecran=e;
  if(e!=="eJeu")document.body.classList.remove("plein");
  if(e!=="eJeu"&&window.NB3D)NB3D.cacher&&NB3D.cacher();window.scrollTo(0,0);}
function puces(el,items,actif,surChoix){
  el.innerHTML=items.map(([k,h])=>`<button type="button" class="puce${k===actif?" on":""}" data-k="${k}">${h}</button>`).join("");
  el.onclick=e=>{const b=e.target.closest(".puce");if(!b)return;SON.clic();el.querySelectorAll(".puce").forEach(x=>x.classList.toggle("on",x===b));surChoix(b.dataset.k);};
}
function accueil(){
  MODE=null;P=null;clearTimeout(ORDI);
  const j=joueur();S.joueur=j.id;
  if(!S.mer)S.mer={petit:"petite",enfant:"moyenne",adulte:"grande"}[age()];
  if(!S.niveau)S.niveau={petit:"mousse",enfant:"capitaine",adulte:"amiral"}[age()];
  SON.voix=age()==="petit";
  puces($("joueurs"),FAM.map(p=>[p.id,esc(p.nom)]),j.id,k=>{S.joueur=k;S.mer=null;S.niveau=null;save();accueil();});
  puces($("mers"),Object.entries(NB_MERS).map(([k,m])=>[k,`<b>${m.nom}</b><small>${m.detail}</small>`]),S.mer,k=>{S.mer=k;save();});
  puces($("niveaux"),Object.entries(NIVEAUX).map(([k,v])=>[k,`<b>${v.nom}</b><small>${v.detail}</small>`]),S.niveau,k=>{S.niveau=k;save();});
  const s=S.stats[j.id]||{v:0,d:0};
  $("bilan").textContent=s.v+s.d?`${j.nom} : ${s.v} victoire${s.v>1?"s":""}, ${s.d} défaite${s.d>1?"s":""}.`:"";
  $("bReprendre").hidden=!(S.solo&&S.solo.partie&&!nbEtat(S.solo.partie).gagnant&&S.solo.joueur===j.id);
  $("bRetour").hidden=!(S.distance&&S.distance.code);
  $("bCreer").hidden=!!(S.distance&&S.distance.code);
  $("erreur").textContent=RL.possible()?"":"Ce navigateur ne permet pas le jeu à distance.";
  ecran("eAccueil");
}

/* ---------- Grilles 2D ---------- */
function grille(el,n){
  el.style.setProperty("--n",n);
  let h=`<div class="coin"></div>`;
  for(let x=0;x<n;x++)h+=`<div class="lab" style="grid-column:${x+2};grid-row:1">${NB_LETTRES[x]}</div>`;
  for(let y=0;y<n;y++)h+=`<div class="lab" style="grid-column:1;grid-row:${y+2}">${y+1}</div>`;
  h+=`<div class="eau" style="grid-column:2/span ${n};grid-row:2/span ${n}"></div>`;
  for(let c=0;c<n*n;c++)h+=`<div class="c" data-c="${c}" style="grid-column:${c%n+2};grid-row:${Math.floor(c/n)+2}"></div>`;
  el.innerHTML=h;
}
function navireEl(nav,i,nation,classe=""){
  const l=NB_TYPES[nav.t].l,d=document.createElement("div");
  d.className="nav "+(nav.h?"h ":"v ")+classe;d.dataset.i=i;d.style.setProperty("--l",l);
  d.style.gridColumn=`${nav.x+2}/span ${nav.h?l:1}`;d.style.gridRow=`${nav.y+2}/span ${nav.h?1:l}`;
  d.innerHTML=`<img src="images/${nation}_${nav.t}.webp" alt="${navNom(nav.t,nation)}" draggable="false">`;
  return d;
}
function caseEl(el,c){return el.querySelector(`.c[data-c="${c}"]`);}
function centre(e){const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width};}

/* ---------- Placement ---------- */
function placement(){
  const n=NB_MERS[P.mer].n;
  if(!BROUILLON||!nbFlotteValide(BROUILLON,P.mer))BROUILLON=nbHasard(P.mer);
  grille($("gPlace"),n);dessinerPlace();
  $("invitation").hidden=!(MODE==="distance"&&S.distance.role==="h"&&!S.distance.vu);
  if(!$("invitation").hidden)$("codeTxt").textContent=RL.joli(S.distance.code);
  ecran("ePlace");
}
function dessinerPlace(){
  const g=$("gPlace");g.querySelectorAll(".nav").forEach(x=>x.remove());
  BROUILLON.forEach((nav,i)=>g.appendChild(navireEl(nav,i,"fr","pose")));
}
(function glisser(){
  const g=$("gPlace");let d=null;
  g.addEventListener("pointerdown",e=>{const el=e.target.closest(".nav");if(!el)return;e.preventDefault();
    const i=+el.dataset.i,nav=BROUILLON[i],n=NB_MERS[P.mer].n,eau=g.querySelector(".eau").getBoundingClientRect(),t=eau.width/n;
    const r=el.getBoundingClientRect(),k=Math.max(0,Math.min(NB_TYPES[nav.t].l-1,Math.floor(nav.h?(e.clientX-r.left)/t:(e.clientY-r.top)/t)));
    d={el,i,k,x0:e.clientX,y0:e.clientY,bouge:false,cand:null,eau,t,n};el.setPointerCapture(e.pointerId);el.classList.add("tenu");SON.reveil();});
  g.addEventListener("pointermove",e=>{if(!d)return;
    if(!d.bouge&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<8)return;d.bouge=true;
    const nav=BROUILLON[d.i],cx=Math.floor((e.clientX-d.eau.left)/d.t),cy=Math.floor((e.clientY-d.eau.top)/d.t);
    const cand=Object.assign({},nav,nav.h?{x:cx-d.k,y:cy}:{x:cx,y:cy-d.k});
    if(!nbDansMer(cand,d.n))return;
    if(!d.cand||cand.x!==d.cand.x||cand.y!==d.cand.y){d.cand=cand;
      const l=NB_TYPES[nav.t].l;d.el.style.gridColumn=`${cand.x+2}/span ${cand.h?l:1}`;d.el.style.gridRow=`${cand.y+2}/span ${cand.h?1:l}`;
      d.el.classList.toggle("ko",!nbPeutPoser(BROUILLON,cand,d.n,d.i));}});
  const fin=e=>{if(!d)return;const {el,i,k,n}=d,nav=BROUILLON[i];el.classList.remove("tenu","ko");
    if(d.bouge){if(d.cand&&nbPeutPoser(BROUILLON,d.cand,n,i)){BROUILLON[i]=d.cand;SON.pose();}else SON.erreur();}
    else{ // toucher : on tourne autour de la case touchée
      const l=NB_TYPES[nav.t].l,cx=nav.h?nav.x+k:nav.x,cy=nav.h?nav.y:nav.y+k,essais=[];
      for(let j=0;j<l;j++)essais.push(nav.h?{x:cx,y:cy-j}:{x:cx-j,y:cy});
      const ok=essais.map(p=>Object.assign({},nav,p,{h:!nav.h})).find(c=>nbPeutPoser(BROUILLON,c,n,i));
      if(ok){BROUILLON[i]=ok;SON.pose();}else{SON.erreur();el.classList.add("non");setTimeout(()=>el.classList.remove("non"),400);
        $("consigne").innerHTML="Pas de place pour le tourner ici. <b>Glisse-le</b> d'abord ailleurs.";}}
    d=null;dessinerPlace();};
  g.addEventListener("pointerup",fin);g.addEventListener("pointercancel",fin);
})();
$("bHasard").onclick=()=>{BROUILLON=nbHasard(P.mer);SON.pose();dessinerPlace();};
$("bPret").onclick=()=>{
  if(!nbFlotteValide(BROUILLON,P.mer)){SON.erreur();return;}
  SON.clic();P.flottes[MOI]=BROUILLON.map(a=>Object.assign({},a));sauverPartie();
  if(MODE==="distance")envoyerEtat();
  bataille();
};
$("bQuitterP").onclick=()=>{if(MODE==="distance")quitterDistance();else{S.solo=null;save();accueil();}};

/* ---------- Bataille ---------- */
function bataille(){
  const n=NB_MERS[P.mer].n;
  grille($("gAdv"),n);grille($("gMoi"),n);
  NVU=P.tirs.length;REVELE=false;
  ecran("eJeu");vue();dessiner();
  if(window.NB3D&&vue3d())NB3D.preparer(P,MOI,etatVu());
  suite();
}
function vue3d(){return !!(window.NB3D&&NB3D.ok&&S.vue!=="2d");}
function vue(){ // 2D ou 3D
  const t=vue3d()&&document.body.dataset.ecran==="eJeu";
  $("scene3d").hidden=!t;document.body.classList.toggle("plein",t);$("mers2d").classList.toggle("cache3d",t);
  $("bVue").hidden=!(window.NB3D&&NB3D.ok);$("bVue").textContent=S.vue==="2d"?"3D":"2D";
  if(window.NB3D&&NB3D.ok){if(t)NB3D.montrer($("scene3d"));else NB3D.cacher();}
}
$("bVue").onclick=()=>{S.vue=S.vue==="2d"?"3d":"2d";save();SON.clic();vue();if(P&&document.body.dataset.ecran==="eJeu"){if(vue3d())NB3D.preparer(P,MOI,etatVu());dessiner();}};

function dessiner(){
  const e=etatVu(),n=e.n;
  for(const [g,r,flotte,nation] of [[$("gAdv"),MOI,P.flottes[adv()],"uk"],[$("gMoi"),adv(),P.flottes[MOI],"fr"]]){
    g.querySelectorAll(".nav").forEach(x=>x.remove());
    for(const c of g.querySelectorAll(".c"))c.className="c";
    const coules=e.coules[r];
    if(flotte)flotte.forEach((nav,i)=>{
      const montre=g.id==="gMoi"||coules.includes(i)||REVELE;
      if(montre)g.appendChild(navireEl(nav,i,nation,coules.includes(i)?"coule":g.id==="gAdv"&&!coules.includes(i)?"revele":""));});
    for(const [c,t] of e.tirs[r]){const el=caseEl(g,c);el.classList.add(t.touche?"feu":"plouf");if(t.touche&&coules.includes(t.nav))el.classList.add("eteint");}
    const der=e.coups.length&&e.coups[e.coups.length-1];
    if(der&&der.r===r)caseEl(g,der.c).classList.add("dernier");
  }
  const vise=e.tour===MOI&&e.pret&&!ANIM&&NVU===P.tirs.length&&!P.fin;
  $("gAdv").classList.toggle("vise",vise);
  flotteListe($("fAdv"),P.flottes[adv()],e.coules[MOI],"uk",P.mer);
  flotteListe($("fMoi"),P.flottes[MOI],e.coules[adv()],"fr",P.mer);
  if(vue3d()){flotteListe($("i3Adv"),P.flottes[adv()],e.coules[MOI],"uk",P.mer);flotteListe($("i3Moi"),P.flottes[MOI],e.coules[adv()],"fr",P.mer);}
  $("tAdv").textContent=MODE==="solo"?"Flotte de l'ordinateur":`Flotte de ${(S.distance&&S.distance.adv)||"ton adversaire"}`;
  // bandeau
  const fini=e.gagnant;
  let t,c;
  if(!e.pret){t=P.flottes[MOI]?`${nomAdv()} place ses navires…`:"Place tes navires.";c="attente";}
  else if(fini){t=fini===MOI?"Victoire ! 🎉":`${nomAdv()} a gagné.`;c=fini===MOI?"moi":"lui";}
  else if(e.tour===MOI){t=ANIM?"Feu !":"À toi de tirer !";c="moi";}
  else{t=`${nomAdv()} vise…`;c="lui";}
  $("statut").textContent=t;$("bandeau").className="bandeau "+c;
  $("bDrap").className="drapeau "+(c==="moi"?"fr":c==="lui"?"uk":"");
  $("bRevanche").hidden=!fini;$("bAbandon").hidden=!!fini||!e.pret;
  if(vue3d())NB3D.maj(P,MOI,e,{vise,revele:REVELE});
}
// le joueur touche une case de la mer ennemie
function viser(c){
  const e=nbEtat(P);
  if(ANIM||NVU!==P.tirs.length||!e.pret||e.gagnant||e.tour!==MOI)return;
  if(e.tirs[MOI].has(c)){SON.erreur();message("Tu as déjà tiré là. Choisis une autre case !");return;}
  P.tirs.push(c);sauverPartie();if(MODE==="distance")envoyerEtat();suite();
}
$("gAdv").addEventListener("click",e=>{const c=e.target.closest(".c");if(c)viser(+c.dataset.c);});

// joue (anime) les tirs pas encore montrés, puis fait jouer l'ordinateur si c'est son tour
async function suite(){
  if(ANIM)return;
  while(NVU<P.tirs.length){
    const e=nbEtat(Object.assign({},P,{tirs:P.tirs.slice(0,NVU+1)})),coup=e.coups.find(x=>x.k===NVU);
    if(!coup){NVU++;continue;}
    ANIM=true;dessiner();
    try{await animerTir(coup,e);}catch(x){console.error(x);}
    NVU++;ANIM=false;dessiner();
    if(e.gagnant){finPartie(e);return;}
  }
  const e=etatVu();
  if(e.gagnant){finPartie(e);return;}
  if(MODE==="solo"&&e.pret&&e.tour===adv()){clearTimeout(ORDI);ORDI=setTimeout(()=>{if(MODE!=="solo"||ANIM)return;
    const c=nbOrdi(S.solo.niveau,P,adv());P.tirs.push(c);sauverPartie();suite();},MOINS_DE_MOUVEMENT?500:900);}
  if(e.pret&&e.tour===MOI&&!e.gagnant)message(NVU?"À toi ! Touche une case de la mer ennemie.":"À toi de tirer en premier ! Touche une case de la mer ennemie.",true);
  if(e.pret&&e.tour===adv()&&!e.gagnant&&!NVU)message(`${nomAdv()} tire en premier.`,true);
}
let MSG_TEMPS=0;
function message(h,doux){if(doux&&Date.now()-MSG_TEMPS<1800)return;$("message").innerHTML=h;if(!doux)MSG_TEMPS=Date.now();}

/* Un tir : missile, impact, son, vibration, message. */
async function animerTir(coup,e){
  const moi=coup.r===MOI,nation=moi?"uk":"fr",flotte=P.flottes[nbAutre(coup.r)];
  const nom=nbNom(coup.c,e.n);
  message(moi?`Tu tires en <b>${nom}</b>…`:`${esc(nomAdv())} tire en <b>${nom}</b>…`);
  SON.tir();SON.vibrer(15);
  const impact=()=>{
    if(coup.coule){SON.coule();SON.vibrer([120,60,120,60,500]);}
    else if(coup.touche){SON.boum();SON.vibrer([70,40,160]);}
    else{SON.plouf();SON.vibrer(25);}
    let t;
    const nv=coup.nav>=0?navNom(flotte[coup.nav].t,nation):"";
    if(coup.coule){t=moi?`<b class="ok">Coulé !</b> Tu as coulé ${nv} ${nation==="uk"?"anglais":"français"} !`:`<b class="ko">Coulé !</b> ${esc(nomAdv())} a coulé ${nv.replace(/^le /,"ton ").replace(/^la /,"ta ")}.`;SON.dire("Coulé !");}
    else if(coup.touche){t=moi?`<b>${nom}</b> : <b class="ok">touché !</b> Continue, il n'est pas encore coulé.`:`<b>${nom}</b> : <b class="ko">touché !</b> ${nv.replace(/^le /,"Ton ").replace(/^la /,"Ta ")} est touché${/^la /.test(nv)?"e":""}.`;SON.dire("Touché !");}
    else{t=moi?`<b>${nom}</b> : plouf, à l'eau.`:`<b>${nom}</b> : plouf, raté !`;SON.dire("À l'eau !");}
    message(t);
  };
  if(MOINS_DE_MOUVEMENT){impact();await pause(700);return;}
  if(vue3d())await NB3D.tir(coup,MOI,impact,e);
  else await tir2d(coup,impact);
  await pause(coup.coule?900:350);
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- Effets 2D ---------- */
function tir2d(coup,impact){
  const moi=coup.r===MOI,gCible=moi?$("gAdv"):$("gMoi"),gSource=moi?$("gMoi"):$("gAdv");
  const cible=centre(caseEl(gCible,coup.c));
  let src;
  if(moi){const navs=[...gSource.querySelectorAll(".nav:not(.coule)")];const n=navs.length?navs[Math.floor(Math.random()*navs.length)]:gSource;src=centre(n);}
  else{const r=gSource.getBoundingClientRect();src={x:r.left+r.width*(.2+.6*Math.random()),y:r.top-40};}
  return new Promise(res=>{
    const fx=$("fx"),m=document.createElement("div");m.className="missile";m.innerHTML=MISSILE_SVG;fx.appendChild(m);
    const dist=Math.hypot(cible.x-src.x,cible.y-src.y),haut=Math.min(260,80+dist*.45),duree=Math.max(900,Math.min(1500,500+dist*1.6));
    const ctrl={x:(src.x+cible.x)/2,y:Math.min(src.y,cible.y)-haut};
    const t0=performance.now();let n=0,siffle=false;
    (function f(now){
      const t=Math.min(1,(now-t0)/duree),u=1-t;
      const x=u*u*src.x+2*u*t*ctrl.x+t*t*cible.x,y=u*u*src.y+2*u*t*ctrl.y+t*t*cible.y;
      const dx=2*u*(ctrl.x-src.x)+2*t*(cible.x-ctrl.x),dy=2*u*(ctrl.y-src.y)+2*t*(cible.y-ctrl.y);
      const s=.7+.5*Math.sin(Math.PI*t); // plus gros en haut de la courbe : il « monte » vers nous
      m.style.transform=`translate(${x}px,${y}px) rotate(${Math.atan2(dy,dx)}rad) scale(${s})`;
      if(n++%2===0){const p=document.createElement("i");p.className="fumee";p.style.left=x+"px";p.style.top=y+"px";fx.appendChild(p);p.addEventListener("animationend",()=>p.remove());}
      if(t>.55&&!siffle){siffle=true;SON.sifflet(duree*.45/1000);}
      if(t<1)requestAnimationFrame(f);
      else{m.remove();(coup.touche?explosion2d:gerbe2d)(cible,coup.coule);impact();setTimeout(res,coup.touche?650:450);}
    })(t0);
  });
}
const MISSILE_SVG=`<svg viewBox="0 0 60 20" width="60" height="20"><path d="M2 6 L-14 2 L-8 10 L-14 18 L2 14Z" fill="#ffb347" class="flamme"/><path d="M2 6h40l14 4-14 4H2z" fill="#d9dde3" stroke="#59606b" stroke-width="1.2"/><path d="M42 6l14 4-14 4z" fill="#d23a3a"/><path d="M6 6l-6-6h8l6 6zM6 14l-6 6h8l6-6z" fill="#7c8592"/><rect x="18" y="6" width="3" height="8" fill="#2a5db0"/><rect x="21" y="6" width="3" height="8" fill="#fff"/><rect x="24" y="6" width="3" height="8" fill="#d23a3a"/></svg>`;
function explosion2d(p,grand){
  const fx=$("fx"),k=grand?1.8:1;
  const b=document.createElement("div");b.className="boum";b.style.left=p.x+"px";b.style.top=p.y+"px";b.style.setProperty("--k",k*Math.max(1,p.w/40));fx.appendChild(b);
  setTimeout(()=>b.remove(),900);
  for(let i=0;i<(grand?26:14);i++){const s=document.createElement("i");s.className="eclat";const a=Math.random()*Math.PI*2,r=(40+Math.random()*70)*k;
    s.style.left=p.x+"px";s.style.top=p.y+"px";s.style.setProperty("--dx",Math.cos(a)*r+"px");s.style.setProperty("--dy",Math.sin(a)*r+"px");
    fx.appendChild(s);s.addEventListener("animationend",()=>s.remove());}
  for(let i=0;i<(grand?8:4);i++){const s=document.createElement("i");s.className="nuage";s.style.left=p.x+(Math.random()-.5)*30*k+"px";s.style.top=p.y+(Math.random()-.5)*20*k+"px";
    s.style.animationDelay=i*60+"ms";fx.appendChild(s);s.addEventListener("animationend",()=>s.remove());}
  document.body.classList.remove("secousse","grosse");void document.body.offsetWidth;document.body.classList.add(grand?"grosse":"secousse");
  setTimeout(()=>document.body.classList.remove("secousse","grosse"),700);
}
function gerbe2d(p){
  const fx=$("fx");
  for(let i=0;i<3;i++){const r=document.createElement("i");r.className="rond";r.style.left=p.x+"px";r.style.top=p.y+"px";r.style.animationDelay=i*120+"ms";fx.appendChild(r);r.addEventListener("animationend",()=>r.remove());}
  for(let i=0;i<12;i++){const g=document.createElement("i");g.className="goutte";g.style.left=p.x+"px";g.style.top=p.y+"px";
    g.style.setProperty("--dx",(Math.random()-.5)*70+"px");g.style.setProperty("--h",-(40+Math.random()*60)+"px");g.style.animationDelay=Math.random()*80+"ms";
    fx.appendChild(g);g.addEventListener("animationend",()=>g.remove());}
}
function confettis(){if(MOINS_DE_MOUVEMENT)return;const fx=$("fx"),col=["#2a5db0","#ffffff","#d23a3a","#f5c542"];
  for(let i=0;i<80;i++){const c=document.createElement("i");c.className="confetti";c.style.left=Math.random()*100+"vw";c.style.background=col[i%4];
    c.style.animationDelay=Math.random()*.8+"s";c.style.setProperty("--r",(Math.random()*720-360)+"deg");fx.appendChild(c);c.addEventListener("animationend",()=>c.remove());}}

function flotteListe(el,flotte,coules,nation,mer){
  const types=NB_MERS[mer].flotte;
  el.innerHTML=types.map((t,i)=>{const c=coules.includes(i);
    return `<span class="mini${c?" coule":""}${nation==="uk"&&!c?" ombre":""}" style="--l:${NB_TYPES[t].l}" title="${navNom(t,nation)}"><img src="images/${nation}_${t}.webp" alt=""></span>`;}).join("");
}

function finPartie(e){
  const gagne=e.gagnant===MOI;REVELE=true;
  const cle=(MODE==="solo"?"s:":"d:"+S.distance.code+":")+P.p+":"+(P.debut||"");
  if(S.fini!==cle){S.fini=cle;const s=S.stats[S.joueur]||(S.stats[S.joueur]={v:0,d:0});s[gagne?"v":"d"]++;save();
    if(gagne){setTimeout(()=>{SON.victoire();SON.vibrer([60,60,60,60,300]);confettis();SON.dire("Victoire !");},600);}
    else setTimeout(()=>{SON.defaite();},600);}
  const ab=P.fin&&P.fin.abandon;
  message(gagne?(ab?`<b class="ok">${esc(nomAdv())} abandonne : tu gagnes !</b>`:`<b class="ok">Victoire !</b> Tu as coulé toute la flotte de ${esc(sujetAdv())} !`)
    :(ab?"Tu as abandonné. Ce n'est que partie remise !":`${esc(nomAdv())} a coulé toute ta flotte. Revanche ?`));
  dessiner();
}
$("bAbandon").onclick=()=>{const b=$("bAbandon");
  if(!b.dataset.sur){b.dataset.sur=1;b.textContent="Sûr ?";setTimeout(()=>{delete b.dataset.sur;b.textContent="Abandonner";},3000);return;}
  delete b.dataset.sur;b.textContent="Abandonner";clearTimeout(ORDI);
  P.fin={abandon:MOI};sauverPartie();if(MODE==="distance")envoyerEtat();suite();};
$("bRevanche").onclick=()=>{SON.clic();
  if(MODE==="solo"){nouvellePartieSolo(P.p+1,nbAutre(P.premier));return;}
  P={p:P.p+1,mer:P.mer,premier:nbAutre(P.premier),flottes:{h:null,i:null},tirs:[],fin:null};BROUILLON=S.distance.partie&&S.distance.partie.flottes[MOI]||BROUILLON;
  sauverPartie();envoyerEtat();placement();};
$("bQuitter").onclick=()=>{clearTimeout(ORDI);if(MODE==="distance")quitterDistance(true);else accueil();};

/* ---------- Contre l'ordinateur ---------- */
function nouvellePartieSolo(p=1,premier){
  MODE="solo";MOI="h";
  P={p,mer:S.mer,premier:premier||(Math.random()<.5?"h":"i"),flottes:{h:null,i:nbHasard(S.mer)},tirs:[],fin:null,debut:Date.now()};
  S.solo={partie:P,niveau:S.niveau,joueur:S.joueur};save();
  BROUILLON=BROUILLON&&nbFlotteValide(BROUILLON,P.mer)?BROUILLON:null;placement();
}
$("bSolo").onclick=()=>{SON.reveil();SON.clic();nouvellePartieSolo();};
$("bReprendre").onclick=()=>{SON.reveil();MODE="solo";MOI="h";P=S.solo.partie;if(!P.flottes.h)placement();else bataille();};

/* ---------- À distance ---------- */
function D(){return S.distance;}
function envoyerEtat(){const d=D();if(!d)return;
  RL.envoyer({de:d.role,nom:nomJoueur(),jeu:d.partie?{p:d.partie.p,mer:d.partie.mer,premier:d.partie.premier,flotte:d.partie.flottes[d.role],tirs:d.partie.tirs,fin:d.partie.fin}:null,
    aFlotte:!!(d.partie&&d.partie.flottes[nbAutre(d.role)])});}
function jeuValide(j){
  if(!j||typeof j!=="object"||!Number.isInteger(j.p)||j.p<1||!NB_MERS[j.mer]||(j.premier!=="h"&&j.premier!=="i")||!Array.isArray(j.tirs))return false;
  const n=NB_MERS[j.mer].n;if(j.tirs.length>2*n*n||!j.tirs.every(c=>Number.isInteger(c)&&c>=0&&c<n*n))return false;
  if(j.flotte!=null&&!nbFlotteValide(j.flotte,j.mer))return false;
  return true;
}
function recevoir(o){
  const d=D();if(!d||!o||o.de===d.role||(o.de!=="h"&&o.de!=="i"))return;
  const moi=d.role,lui=nbAutre(moi);
  if(typeof o.nom==="string"&&o.nom.slice(0,24)!==d.adv){d.adv=o.nom.slice(0,24);save();}
  if(!d.vu){d.vu=true;save();if(moi==="h"){$("etatInv").textContent=`${d.adv} a rejoint la partie !`;SON.victoire();
    $("invitation").hidden=true;message(`<b>${esc(d.adv)}</b> a rejoint la partie !`);}}
  const j=o.jeu,l=d.partie;
  if(!jeuValide(j)){if(l)envoyerEtat();return;}
  if(!l||j.p>l.p){ // nouvelle partie (ou revanche lancée par l'autre)
    const garde=l&&l.flottes[moi];
    d.partie={p:j.p,mer:j.mer,premier:j.premier,flottes:{[lui]:j.flotte||null,[moi]:null},tirs:j.tirs.slice(),fin:j.fin||null};
    if(garde)BROUILLON=garde;save();
    if(MODE==="distance"){P=d.partie;placement();}
    return;}
  if(j.p<l.p){envoyerEtat();return;}
  let change=false,renvoyer=false;
  if(j.flotte&&!l.flottes[lui]){l.flottes[lui]=j.flotte;change=true;}
  if(l.flottes[moi]&&!o.aFlotte)renvoyer=true;
  const n=l.tirs.length,pref=j.tirs.slice(0,n).every((c,i)=>c===l.tirs[i]);
  if(pref&&j.tirs.length>n){l.tirs=j.tirs.slice();change=true;}
  else if(!pref||j.tirs.length<n)renvoyer=true;
  if(j.fin&&!l.fin){l.fin=j.fin;change=true;}else if(l.fin&&!j.fin)renvoyer=true;
  if(change){save();if(MODE==="distance"&&P===l){
    if(document.body.dataset.ecran==="eJeu"){
      if(vue3d())NB3D.preparer(P,MOI,etatVu());dessiner();suite();}}}
  if(renvoyer)envoyerEtat();
}
function etatLien(e){$("lien").textContent={ok:"● en ligne",perdu:"● hors ligne",hors:""}[e]||"";$("lien").className="lien "+(e||"");
  if(e==="perdu"&&MODE==="distance")message("Connexion perdue… je réessaie tout seul.",true);}
RL.surMessage=recevoir;RL.surEtat=etatLien;
RL.surOuverture=()=>{if(!RL.annonce){RL.annonce=true;envoyerEtat();}}; // une annonce par ouverture (le relais limite le nombre de messages)
setInterval(()=>{if(D()&&D().dernier!==RL.dernier&&RL.dernier){D().dernier=RL.dernier;save();}},5000);

async function ouvrirDistance(code,role){
  if(!RL.possible()){$("erreur").textContent="Ce navigateur ne permet pas le jeu à distance.";return;}
  SON.reveil();RL.fermer();RL.annonce=false;
  S.distance={code,role,adv:"",vu:false,dernier:null,partie:role==="h"?{p:1,mer:S.mer,premier:Math.random()<.5?"h":"i",flottes:{h:null,i:null},tirs:[],fin:null}:null};save();
  MODE="distance";MOI=role;P=S.distance.partie;BROUILLON=null;
  await RL.ouvrir(code);
  if(role==="h")placement();else attendre();
}
function attendre(){ // l'invité n'a pas encore reçu la partie
  ecran("eJeu");$("gAdv").innerHTML="";$("gMoi").innerHTML="";$("fAdv").innerHTML="";$("fMoi").innerHTML="";
  $("statut").textContent="Je cherche la partie…";$("bandeau").className="bandeau attente";$("bRevanche").hidden=true;$("bAbandon").hidden=true;
  $("scene3d").hidden=true;document.body.classList.remove("plein");message("Le code est bon. J'attends la réponse de ton adversaire (son appli doit être ouverte).");
}
async function reprendreDistance(){
  const d=D();if(!d||!d.code)return;MODE="distance";MOI=d.role;P=d.partie;RL.annonce=false;
  await RL.ouvrir(d.code,d.dernier);
  if(!P)attendre();else if(!P.flottes[MOI])placement();else bataille();
}
function quitterDistance(demander){
  const d=D();
  if(demander&&d&&d.partie&&!nbEtat(d.partie).gagnant&&d.partie.tirs.length){const b=$("bQuitter");
    if(!b.dataset.sur){b.dataset.sur=1;b.textContent="Sûr ?";setTimeout(()=>{delete b.dataset.sur;b.textContent="Quitter";},3000);return;}
    delete b.dataset.sur;b.textContent="Quitter";}
  RL.fermer();S.distance=null;save();accueil();
}
function lienInvitation(){return location.origin+location.pathname+"#partie="+D().code;}
$("bCreer").onclick=()=>{SON.clic();ouvrirDistance(RL.nouveauCode(),"h");};
$("bRetour").onclick=()=>{SON.clic();reprendreDistance();};
$("bRejoindre").onclick=()=>{const c=RL.normaliser($("code").value);
  if(c.length!==12){$("erreur").textContent="Le code a 12 lettres et chiffres. Vérifie-le !";SON.erreur();return;}
  $("erreur").textContent="";ouvrirDistance(c,"i");};
$("bPartager").onclick=()=>{const url=lienInvitation(),texte=`Viens jouer à la bataille navale contre moi ! Code : ${RL.joli(D().code)}`;
  if(navigator.share)navigator.share({title:"Bataille navale",text:texte,url}).catch(()=>{});else $("bCopier").onclick();};
$("bCopier").onclick=()=>{const t=`${RL.joli(D().code)} ${lienInvitation()}`;
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>$("etatInv").textContent="Copié ! Colle-le dans un message.",()=>$("etatInv").textContent=`Code : ${RL.joli(D().code)}`);};
$("bAnnuler").onclick=()=>quitterDistance();

/* ---------- Réglages, démarrage ---------- */
function majSon(){SON.actif=S.son!==false;$("bSon").textContent=SON.actif?"🔊":"🔇";}
$("bSon").onclick=()=>{S.son=S.son===false;save();majSon();SON.clic();};
majSon();
window.NB={get P(){return P;},get MOI(){return MOI;},etatVu,viser,vue,dessiner,get anim(){return ANIM;}};
addEventListener("nb3d-pret",()=>{if(!S.vue)S.vue="3d";vue();if(P&&document.body.dataset.ecran==="eJeu"&&vue3d()){NB3D.preparer(P,MOI,etatVu());dessiner();}});

(function demarrer(){
  const m=/#partie=([A-Za-z0-9-]+)/.exec(location.hash);
  if(m){history.replaceState(null,"",location.pathname);const c=RL.normaliser(m[1]);
    accueil();if(c.length===12){if(D()&&D().code===c)reprendreDistance();else{if(D())RL.fermer();ouvrirDistance(c,"i");}}return;}
  accueil();
})();
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

/* Repli sans requêtes de conteneur (vieux Chrome, ex. Tab A7 réinitialisée) : les navires verticaux prenaient une taille fausse. */
(function(){
  if(window.CSS&&CSS.supports&&CSS.supports("container-type","inline-size"))return;
  const fit=g=>{const n=+getComputedStyle(g).getPropertyValue("--n")||10;const v=g.clientWidth/n+"px";if(g.clientWidth&&g.style.getPropertyValue("--cw")!==v)g.style.setProperty("--cw",v);};
  const ro=new ResizeObserver(es=>es.forEach(e=>fit(e.target)));
  document.querySelectorAll(".grille").forEach(g=>{ro.observe(g);new MutationObserver(()=>fit(g)).observe(g,{attributes:true,attributeFilter:["style"]});fit(g);});
})();
