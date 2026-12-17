/* Bataille navale : règles, flottes et ordinateur. Aucun accès à la page : utilisable aussi par node (tools/verifier-bataille.js).
   Une partie : {p (numéro), mer ("petite"|"moyenne"|"grande"), premier ("h"|"i"), flottes:{h,i}, tirs:[case], fin}.
   Les tirs alternent : le tir n° k est à « premier » si k est pair, à l'autre sinon. Une case = y*n + x.
   Une flotte : [{t:"PA", x, y, h (vrai = couché, vers la droite)}], dans l'ordre de MERS[mer].flotte.
   Les navires ne se touchent pas, même en diagonale (règle classique, plus claire pour les enfants). */
"use strict";
const NB_TYPES={
  PA:{l:5,fr:"le porte-avions",uk:"le porte-avions",nomFr:"Charles de Gaulle",nomUk:"Queen Elizabeth"},
  PH:{l:4,fr:"le porte-hélicoptères",uk:"le destroyer",nomFr:"Mistral",nomUk:"Daring"},
  FR:{l:3,fr:"la frégate",uk:"la frégate",nomFr:"Gowind",nomUk:"Type 23"},
  SM:{l:3,fr:"le sous-marin",uk:"le sous-marin",nomFr:"Le Triomphant",nomUk:"Vanguard"},
  PT:{l:2,fr:"le patrouilleur",uk:"le patrouilleur",nomFr:"PC-3",nomUk:"Clyde"}};
const NB_MERS={
  petite:{n:6,flotte:["FR","SM","PT"],nom:"Petite mer",detail:"6 × 6, 3 navires"},
  moyenne:{n:8,flotte:["PH","FR","SM","PT"],nom:"Mer moyenne",detail:"8 × 8, 4 navires"},
  grande:{n:10,flotte:["PA","PH","FR","SM","PT"],nom:"Grand océan",detail:"10 × 10, 5 navires"}};
const NB_LETTRES="ABCDEFGHIJ";

function nbAutre(r){return r==="h"?"i":"h";}
function nbNom(c,n){return NB_LETTRES[c%n]+(Math.floor(c/n)+1);}
function nbCases(nav,n){const l=NB_TYPES[nav.t].l,r=[];for(let k=0;k<l;k++)r.push(nav.h?nav.y*n+nav.x+k:(nav.y+k)*n+nav.x);return r;}
function nbDansMer(nav,n){const l=NB_TYPES[nav.t].l;return nav.x>=0&&nav.y>=0&&(nav.h?nav.x+l<=n&&nav.y<n:nav.y+l<=n&&nav.x<n);}
/* Peut-on poser ce navire ? (sauf : indice du navire à ignorer, celui qu'on déplace) */
function nbPeutPoser(flotte,nav,n,sauf){
  if(!nbDansMer(nav,n))return false;
  const pris=new Set();
  flotte.forEach((a,i)=>{if(i===sauf||!a)return;for(const c of nbCases(a,n)){const x=c%n,y=Math.floor(c/n);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<n&&Y<n)pris.add(Y*n+X);}}});
  return nbCases(nav,n).every(c=>!pris.has(c));
}
function nbFlotteValide(flotte,mer){
  const M=NB_MERS[mer];if(!M||!Array.isArray(flotte)||flotte.length!==M.flotte.length)return false;
  for(let i=0;i<flotte.length;i++){const a=flotte[i];
    if(!a||a.t!==M.flotte[i]||![a.x,a.y].every(Number.isInteger)||typeof a.h!=="boolean")return false;
    if(!nbPeutPoser(flotte.slice(0,i),a,M.n))return false;}
  return true;
}
function nbHasard(mer,rnd=Math.random){
  const M=NB_MERS[mer];
  for(;;){const f=[];let ok=true;
    for(const t of M.flotte){let pose=false;
      for(let essai=0;essai<200&&!pose;essai++){const h=rnd()<.5,l=NB_TYPES[t].l;
        const nav={t,h,x:Math.floor(rnd()*(h?M.n-l+1:M.n)),y:Math.floor(rnd()*(h?M.n:M.n-l+1))};
        if(nbPeutPoser(f,nav,M.n)){f.push(nav);pose=true;}}
      if(!pose){ok=false;break;}}
    if(ok)return f;}
}
function nbTireur(partie,k){return k%2===0?partie.premier:nbAutre(partie.premier);}

/* Tout ce qui découle des tirs. Pour chaque camp r : tirs[r] = Map(case → {k, touche, nav}), coules[r] = navires
   de l'ADVERSAIRE coulés par r (indices), dans l'ordre. gagnant : camp qui a tout coulé ; tour : à qui de tirer. */
function nbEtat(partie){
  const M=NB_MERS[partie.mer],n=M.n,e={n,tirs:{h:new Map(),i:new Map()},coules:{h:[],i:[]},coups:[],gagnant:null,tour:null,pret:!!(partie.flottes.h&&partie.flottes.i)};
  if(!e.pret)return e;
  const cases={h:partie.flottes.h.map(a=>nbCases(a,n)),i:partie.flottes.i.map(a=>nbCases(a,n))};
  for(let k=0;k<partie.tirs.length&&!e.gagnant;k++){
    const r=nbTireur(partie,k),c=partie.tirs[k],cible=cases[nbAutre(r)];
    if(e.tirs[r].has(c))continue; // tir déjà fait : ignoré (ne devrait pas arriver)
    const nav=cible.findIndex(cs=>cs.includes(c)),coup={k,r,c,touche:nav>=0,nav,coule:false};
    e.tirs[r].set(c,coup);
    if(nav>=0&&cible[nav].every(x=>e.tirs[r].has(x))){coup.coule=true;e.coules[r].push(nav);if(e.coules[r].length===cible.length)e.gagnant=r;}
    e.coups.push(coup);
  }
  if(partie.fin&&partie.fin.abandon)e.gagnant=nbAutre(partie.fin.abandon);
  if(!e.gagnant)e.tour=partie.tirs.length%2===0?partie.premier:nbAutre(partie.premier);
  return e;
}

/* ---------- L'ordinateur ----------
   Il ne voit que ce qu'un joueur voit : ses tirs, touché ou non, et les navires coulés (révélés).
   mousse : au hasard, et suit parfois une touche. capitaine : chasse puis cible (finit les navires touchés).
   amiral : compte, pour chaque case, combien de positions de navires restants la couvrent, et vise la plus probable. */
function nbOrdi(niveau,partie,r,rnd=Math.random){
  const e=nbEtat(partie),n=e.n,adv=nbAutre(r),flotteAdv=partie.flottes[adv],mes=e.tirs[r];
  const libre=[];for(let c=0;c<n*n;c++)if(!mes.has(c))libre.push(c);
  const auHasard=l=>l[Math.floor(rnd()*l.length)];
  // cases interdites : déjà tirées, autour des navires coulés, en diagonale des touches (navires droits qui ne se touchent pas)
  const coules=new Set(),interdit=new Set(mes.keys());
  for(const i of e.coules[r])for(const c of nbCases(flotteAdv[i],n))coules.add(c);
  const voisins=(c,diag)=>{const x=c%n,y=Math.floor(c/n),v=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;if(!diag&&dx&&dy)continue;if(diag===1&&!(dx&&dy))continue;const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<n&&Y<n)v.push(Y*n+X);}return v;};
  for(const c of coules)for(const v of voisins(c,true))interdit.add(v);
  const touches=[...mes.values()].filter(t=>t.touche&&!coules.has(t.c)).map(t=>t.c);
  for(const c of touches)for(const v of voisins(c,1))interdit.add(v);
  const ok=libre.filter(c=>!interdit.has(c)),base=ok.length?ok:libre;
  if(niveau==="mousse"){
    if(touches.length&&rnd()<.5){const v=touches.flatMap(c=>voisins(c,false)).filter(c=>!mes.has(c));if(v.length)return auHasard(v);}
    return auHasard(libre);
  }
  if(niveau==="capitaine"){
    if(touches.length){
      if(touches.length>=2){ // touches alignées : on prolonge la ligne
        const xs=touches.map(c=>c%n),ys=touches.map(c=>Math.floor(c/n)),cand=[];
        if(ys.every(y=>y===ys[0])){const a=Math.min(...xs),b=Math.max(...xs);if(a>0)cand.push(ys[0]*n+a-1);if(b<n-1)cand.push(ys[0]*n+b+1);}
        else if(xs.every(x=>x===xs[0])){const a=Math.min(...ys),b=Math.max(...ys);if(a>0)cand.push((a-1)*n+xs[0]);if(b<n-1)cand.push((b+1)*n+xs[0]);}
        const v=cand.filter(c=>base.includes(c));if(v.length)return auHasard(v);}
      const v=touches.flatMap(c=>voisins(c,false)).filter(c=>base.includes(c));if(v.length)return auHasard(v);
    }
    const damier=base.filter(c=>(c%n+Math.floor(c/n))%2===0);return auHasard(damier.length?damier:base);
  }
  // amiral
  const restants=flotteAdv.map((a,i)=>i).filter(i=>!e.coules[r].includes(i)).map(i=>NB_TYPES[flotteAdv[i].t].l);
  const bloque=new Set([...interdit].filter(c=>!touches.includes(c)));
  const poids=new Map(),cible=new Set(touches);
  for(const l of restants)for(const h of [true,false])for(let y=0;y<(h?n:n-l+1);y++)for(let x=0;x<(h?n-l+1:n);x++){
    const cs=nbCases({t:Object.keys(NB_TYPES).find(t=>NB_TYPES[t].l===l),x,y,h},n);
    if(cs.some(c=>bloque.has(c)))continue;
    const k=cs.filter(c=>cible.has(c)).length;if(touches.length&&!k)continue;
    const w=k?Math.pow(30,k):1;for(const c of cs)if(!mes.has(c))poids.set(c,(poids.get(c)||0)+w);}
  let meilleur=-1,choix=[];for(const [c,w] of poids){if(w>meilleur){meilleur=w;choix=[c];}else if(w===meilleur)choix.push(c);}
  return choix.length?auHasard(choix):auHasard(base);
}

if(typeof module!=="undefined")module.exports={NB_TYPES,NB_MERS,NB_LETTRES,nbAutre,nbNom,nbCases,nbDansMer,nbPeutPoser,nbFlotteValide,nbHasard,nbTireur,nbEtat,nbOrdi};
