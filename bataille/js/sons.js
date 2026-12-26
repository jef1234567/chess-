/* Sons synthétisés (aucun fichier), vibrations et voix. Rien ne sonne tant que les sons sont coupés. */
"use strict";
const SON=(()=>{
  let ctx=null,sortie=null,actif=true,voix=false; // sortie : volume commun, débranché quand on coupe le son (les bruits en cours s'arrêtent)
  function taire(){if(sortie){sortie.disconnect();sortie=null;}try{if("speechSynthesis" in window)speechSynthesis.cancel();}catch(e){}}
  function ac(){if(!actif)return null;try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==="suspended")ctx.resume();}catch(e){ctx=null;}return ctx;}
  function bruit(d){const c=ctx,b=c.createBuffer(1,Math.max(1,c.sampleRate*d|0),c.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;
    const s=c.createBufferSource();s.buffer=b;return s;}
  function env(g,t,a,v,d){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+d);}
  function son(f){const c=ac();if(!c)return;try{if(!sortie){sortie=c.createGain();sortie.connect(c.destination);}f(c,c.currentTime,sortie);}catch(e){}}
  // bruit filtré (souffle, grondement, eau)
  function souffle(c,t,dest,{d=.5,f1=800,f2=800,q=1,type="lowpass",v=.5,a=.01,dt=0}={}){
    const s=bruit(d),fl=c.createBiquadFilter(),g=c.createGain();fl.type=type;fl.Q.value=q;
    fl.frequency.setValueAtTime(f1,t+dt);fl.frequency.exponentialRampToValueAtTime(f2,t+dt+d);env(g,t+dt,a,v,d);
    s.connect(fl).connect(g).connect(dest);s.start(t+dt);s.stop(t+dt+d+.05);}
  function ton(c,t,dest,{f1=440,f2=f1,d=.3,v=.2,type="sine",a=.01,dt=0}={}){
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f1,t+dt);o.frequency.exponentialRampToValueAtTime(f2,t+dt+d);
    env(g,t+dt,a,v,d);o.connect(g).connect(dest);o.start(t+dt);o.stop(t+dt+d+.05);}
  return {
    get actif(){return actif;},set actif(v){actif=!!v;if(!actif)taire();},
    get voix(){return voix;},set voix(v){voix=!!v;},
    reveil:ac,
    clic(){son((c,t,d)=>ton(c,t,d,{f1:900,f2:600,d:.06,v:.08,type:"triangle"}));},
    pose(){son((c,t,d)=>{souffle(c,t,d,{d:.18,f1:500,f2:200,v:.25});ton(c,t,d,{f1:180,f2:120,d:.12,v:.15});});},
    erreur(){son((c,t,d)=>{ton(c,t,d,{f1:220,d:.12,v:.12,type:"square"});ton(c,t,d,{f1:180,d:.16,v:.12,type:"square",dt:.12});});},
    // départ du missile : poussée qui monte
    tir(){son((c,t,d)=>{souffle(c,t,d,{d:.9,f1:300,f2:2500,type:"bandpass",q:.8,v:.6,a:.04});ton(c,t,d,{f1:90,f2:50,d:.35,v:.35});});},
    // sifflement d'arrivée
    sifflet(duree=.9){son((c,t,d)=>ton(c,t,d,{f1:1800,f2:500,d:duree,v:.06,type:"sine",a:.1}));},
    plouf(){son((c,t,d)=>{souffle(c,t,d,{d:.7,f1:1800,f2:250,v:.6,a:.005});ton(c,t,d,{f1:300,f2:80,d:.25,v:.3});
      souffle(c,t,d,{d:.9,f1:3000,f2:1200,type:"highpass",v:.12,dt:.15});});},
    boum(){son((c,t,d)=>{ton(c,t,d,{f1:120,f2:35,d:.8,v:.9,a:.003});souffle(c,t,d,{d:1.2,f1:2500,f2:120,v:.9,a:.003});
      souffle(c,t,d,{d:1.6,f1:400,f2:60,v:.5,dt:.1});});},
    coule(){son((c,t,d)=>{ton(c,t,d,{f1:90,f2:25,d:1.6,v:.9,a:.003});souffle(c,t,d,{d:2.2,f1:1500,f2:60,v:.9,a:.003});
      souffle(c,t,d,{d:1.8,f1:600,f2:100,v:.35,dt:.9,type:"bandpass",q:2}); // bouillonnement
      [523,392,330,262].forEach((f,i)=>ton(c,t,d,{f1:f,d:.35,v:.12,type:"triangle",dt:1.1+i*.22}));});},
    victoire(){son((c,t,d)=>{[523,659,784,1047,784,1047].forEach((f,i)=>ton(c,t,d,{f1:f,d:i>3?.6:.22,v:.18,type:"triangle",dt:i*.16}));
      souffle(c,t,d,{d:.4,f1:6000,f2:3000,type:"highpass",v:.08,dt:.5});});},
    defaite(){son((c,t,d)=>[392,349,330,262].forEach((f,i)=>ton(c,t,d,{f1:f,f2:f*.97,d:.5,v:.14,type:"triangle",dt:i*.3})));},
    vibrer(motif){if(!actif)return;try{navigator.vibrate&&navigator.vibrate(motif);}catch(e){}},
    dire(txt){if(!voix||!actif||!("speechSynthesis" in window)||!txt)return;
      try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(txt);u.lang="fr-FR";u.rate=.95;speechSynthesis.speak(u);}catch(e){}}
  };
})();
