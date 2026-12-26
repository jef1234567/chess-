/* Sons synthétisés (Web Audio), aucun fichier externe.
   Bois posé, choc d'épées, trompette d'échec, cor de victoire, fanfare. */
let AC=null,BRUIT=null,SORTIE=null; // SORTIE : tous les bruitages passent par ce volume, coupé d'un coup par sonCouper()
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==="suspended")AC.resume().catch(()=>{});return AC;}
function sortie(){if(!SORTIE){SORTIE=AC.createGain();SORTIE.connect(AC.destination);}return SORTIE;}
/* Son coupé = silence complet, tout de suite : bruitages en cours ou déjà programmés, musique et voix. */
function voixTaire(){try{if("speechSynthesis" in window)speechSynthesis.cancel();}catch(e){}}
function sonCouper(){if(SORTIE){SORTIE.disconnect();SORTIE=null;}musiqueArreter(true);voixTaire();}
function tone(f,d,type,vol,when=0,filtre){const a=ac();if(!a||!S.son)return;const t=a.currentTime+when,o=a.createOscillator(),g=a.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  let n=o;if(filtre){const b=a.createBiquadFilter();b.type="lowpass";b.frequency.value=filtre;o.connect(b);n=b;}
  n.connect(g).connect(sortie());o.start(t);o.stop(t+d+.02);}
function bruit(d,freq,q,vol,when=0){const a=ac();if(!a||!S.son)return;
  if(!BRUIT){BRUIT=a.createBuffer(1,a.sampleRate*.5,a.sampleRate);const x=BRUIT.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;}
  const t=a.currentTime+when,s=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain();s.buffer=BRUIT;b.type="bandpass";b.frequency.value=freq;b.Q.value=q;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(b).connect(g).connect(sortie());s.start(t);s.stop(t+d+.02);}
function cor(notes,pas,vol=.12){notes.forEach((f,i)=>{const d=i===notes.length-1?.7:pas*1.1;tone(f,d,"sawtooth",vol,i*pas,1800);tone(f/2,d,"triangle",vol*.6,i*pas);});}
const SON={
  coup(){bruit(.07,1100,2.5,.5);tone(140,.09,"sine",.35)},                         // pièce de bois posée
  prise(){[523,1381,2213,3170].forEach((f,i)=>tone(f,.55-i*.1,"sine",.09));bruit(.12,3200,1.2,.35);tone(120,.12,"triangle",.3)}, // choc métallique
  victoire(){cor([392,523,659,784],.13)},
  rate(){tone(220,.25,"sawtooth",.07,0,900);tone(165,.45,"sawtooth",.07,.18,700)},
  echec(){tone(880,.14,"sawtooth",.06,.02,2500);tone(660,.22,"sawtooth",.06,.16,2500)}, // « échec ! » : deux coups de trompette brefs
  fanfare(){cor([392,523,659,784,659,1046],.12,.1)},                                  // haut fait débloqué
  adoube(){cor([262,330,392,523,392,523,659,784],.2,.11);bruit(1.2,5000,.7,.05,1.4)},  // adoubement : grand cor
  mat(){for(let i=0;i<9;i++)tone(92+(i%2)*9,.14,"sine",.1+i*.02,i*.055);tone(62,1.4,"sine",.32,.52);bruit(.8,380,.7,.22,.52);cor([523,659,784,1046],.11,.08)}, // échec et mat : roulement de timbales, coup sourd, petite fanfare
  promo(){[784,988,1175,1568,1976,2349].forEach((f,i)=>tone(f,.6,"sine",.055,i*.055));bruit(.6,6500,.6,.07,.05)}                  // promotion : carillon qui monte
};

/* ---------- Musique douce (lot 19) ----------
   Un luth invente une mélodie lente (mode de ré) sur un bourdon ré-la. Rien n'est enregistré : tout est synthétisé.
   Coupée par défaut (S.musique) ; s'arrête quand l'appli passe en arrière-plan. */
const MUS={on:false,g:null,t:0,timer:null,pas:0,note:7};
const GAMME=[146.8,164.8,174.6,196,220,246.9,261.6,293.7,329.6,349.2,392,440];
function pince(f,t,d,vol){const a=AC,o=a.createOscillator(),o2=a.createOscillator(),b=a.createBiquadFilter(),g=a.createGain();
  o.type="triangle";o2.type="sine";o.frequency.value=f;o2.frequency.value=f*2.003;
  b.type="lowpass";b.frequency.setValueAtTime(f*6,t);b.frequency.exponentialRampToValueAtTime(f*1.5,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(b);o2.connect(b);b.connect(g).connect(MUS.g);o.start(t);o2.start(t);o.stop(t+d+.05);o2.stop(t+d+.05);}
function musiquePlanifier(){const a=AC;if(!MUS.on||!a||!MUS.g)return;
  if(MUS.t<a.currentTime)MUS.t=a.currentTime+.05;
  while(MUS.t<a.currentTime+.8){const t=MUS.t,p=MUS.pas%16;
    if(p===0){pince(73.4,t,5.5,.06);pince(110,t,5.5,.04);}
    if(Math.random()<(p%2?.3:.7)){MUS.note=Math.max(2,Math.min(GAMME.length-1,MUS.note+[-2,-1,-1,0,1,1,2][Math.floor(Math.random()*7)]));pince(GAMME[MUS.note],t,1.6,.05);}
    MUS.t+=.45;MUS.pas++;}}
function musiqueDemarrer(){if(MUS.on||!S.musique||!S.son||document.hidden)return;const a=ac();if(!a)return;MUS.on=true;
  MUS.g=a.createGain();MUS.g.gain.setValueAtTime(.0001,a.currentTime);MUS.g.gain.exponentialRampToValueAtTime(.6,a.currentTime+2.5);MUS.g.connect(a.destination);
  MUS.t=a.currentTime+.1;MUS.timer=setInterval(musiquePlanifier,250);musiquePlanifier();}
function musiqueArreter(net){if(!MUS.on)return;MUS.on=false;clearInterval(MUS.timer);const g=MUS.g;MUS.g=null;
  if(net&&g){g.disconnect();return;}
  if(AC&&g){g.gain.cancelScheduledValues(AC.currentTime);g.gain.setTargetAtTime(.0001,AC.currentTime,.25);setTimeout(()=>g.disconnect(),1500);}}
document.addEventListener("visibilitychange",()=>{if(document.hidden){musiqueArreter();voixTaire();}else if(typeof S==="object"&&S.musique)musiqueDemarrer();});
