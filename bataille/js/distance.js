/* Jeu à distance : même mécanisme que le duel des échecs (js/duel.js).
   Relais public gratuit ntfy.sh (sans compte), messages chiffrés de bout en bout (AES-GCM, clé tirée du code, jamais envoyée).
   Le sujet et la clé sont dérivés du code : qui n'a pas le code ne trouve ni ne lit rien.
   Chaque message porte tout l'état de son auteur : un message perdu est rattrapé par le suivant.
   Rôles : « h » (l'hôte, qui invite) et « i » (l'invité).
   Ici, l'app ne fait que transporter : jeu.js décide quoi envoyer (RL.envoyer) et quoi faire d'un message (RL.surMessage). */
"use strict";
const RL=(()=>{
  const RELAIS=(()=>{try{return localStorage.getItem("salle-armes-relais")||"https://ntfy.sh";}catch(e){return "https://ntfy.sh";}})();
  const ALPHA="ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans 0, O, 1, I, L : rien à confondre en le dictant
  const enc=new TextEncoder(),dec=new TextDecoder();
  const R={code:null,sujet:null,cle:null,es:null,dernier:null,attente:null,envoi:false,delai:2000,prochain:null,
    surMessage:null,surEtat:null,surOuverture:null};
  const hache=async t=>new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(t)));
  const b64=u=>{let s="";for(const x of u)s+=String.fromCharCode(x);return btoa(s);};
  const deb64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
  async function chiffrer(o){const iv=crypto.getRandomValues(new Uint8Array(12));
    const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},R.cle,enc.encode(JSON.stringify(o))));
    const t=new Uint8Array(12+c.length);t.set(iv);t.set(c,12);return "bn1:"+b64(t);}
  async function dechiffrer(s){if(typeof s!=="string"||!s.startsWith("bn1:"))return null;
    try{const t=deb64(s.slice(4));return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:t.slice(0,12)},R.cle,t.slice(12))));}catch(e){return null;}}
  function etat(e){R.etat=e;R.surEtat&&R.surEtat(e);}
  function ecouter(){
    fermer();if(!R.sujet)return;
    const es=new EventSource(`${RELAIS}/${R.sujet}/sse?since=${R.dernier||"all"}`);R.es=es;
    es.onopen=()=>{R.delai=2000;etat("ok");R.surOuverture&&R.surOuverture();};
    es.onmessage=async e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}
      if(!m||m.event!=="message")return;R.dernier=m.id;const o=await dechiffrer(m.message);if(o&&R.surMessage)R.surMessage(o,m.id);};
    es.onerror=()=>{if(R.es!==es)return;fermer();etat("perdu");R.prochain=setTimeout(ecouter,R.delai);R.delai=Math.min(R.delai*2,30000);};
  }
  function fermer(){clearTimeout(R.prochain);if(R.es){const es=R.es;R.es=null;es.close();}}
  // Envoi : seul le dernier état compte, il remplace un envoi encore en attente. Nouvel essai si le réseau manque.
  function envoyer(o){R.attente=o;if(!R.envoi)vider();}
  async function vider(){
    R.envoi=true;let essai=0;
    while(R.attente&&R.cle){const o=R.attente;
      try{const r=await fetch(`${RELAIS}/${R.sujet}?firebase=no`,{method:"POST",body:await chiffrer(o)});
        if(!r.ok)throw new Error(r.status);if(R.attente===o)R.attente=null;essai=0;}
      catch(e){essai++;etat("perdu");await new Promise(r=>setTimeout(r,Math.min(2000*2**essai,30000)));}}
    R.envoi=false;
  }
  return Object.assign(R,{
    possible:()=>!!(window.crypto&&crypto.subtle&&window.EventSource),
    nouveauCode(){const a=new Uint32Array(12);crypto.getRandomValues(a);return [...a].map(x=>ALPHA[x%ALPHA.length]).join("");},
    normaliser:c=>String(c||"").toUpperCase().split("").filter(x=>ALPHA.includes(x)).join(""),
    joli:c=>c.replace(/(.{4})(?=.)/g,"$1-"),
    async ouvrir(code,dernier){
      const h=await hache("bataille-navale/sujet/"+code);
      R.sujet="bataille-navale-"+[...h.slice(0,16)].map(x=>x.toString(16).padStart(2,"0")).join("");
      R.cle=await crypto.subtle.importKey("raw",await hache("bataille-navale/cle/"+code),"AES-GCM",false,["encrypt","decrypt"]);
      R.code=code;R.dernier=dernier||null;ecouter();},
    fermer(){fermer();R.code=R.sujet=R.cle=R.attente=null;R.dernier=null;etat("hors");},
    ecouter,envoyer,
    vivant:()=>!!(R.es&&R.es.readyState!==2),
    relancer(){if(R.code&&(!R.es||R.es.readyState===2))ecouter();if(R.attente&&!R.envoi)vider();}
  });
})();
addEventListener("online",()=>RL.relancer());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)RL.relancer();});
