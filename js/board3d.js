/* Échiquier en 3D (three.js) : un miroir de l'échiquier 2D de board.js.
   Les cases, les pièces et les règles restent dans le DOM (invisible en 3D) : ce module lit leur état
   et le dessine en relief. Plateau et pièces : models/plateau.glb (converti par tools/blender/plateau.py) ;
   en attendant son chargement, un cadre simple et des cylindres. Les pièces prises sont éjectées du plateau.
   Seul module ES du jeu : three.js n'existe plus qu'en module. Réglage par joueur : S.vue ("3d" ou "2d"). */
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

const H=.08; // hauteur du dessus de l'échiquier
const GLYTYPE={"♚":"k","♛":"q","♜":"r","♝":"b","♞":"n","♟":"p"};
let renderer,scene,camera,dessus,tex,ctx2,modeles=null,mats,cadre,liseré,actif=false,boucle=false,derniereSig="",calme=0;
const meshes=new Map(); // élément .pc du DOM → pièce 3D
const ejectees=[]; // pièces prises en vol hors du plateau
const souris={x:0,y:0};
const ray=new THREE.Raycaster(),plan=new THREE.Plane(new THREE.Vector3(0,1,0),-H);

const veut3d=()=>typeof S==="object"&&S&&S.vue!=="2d";
const WEBGL=(()=>{try{const c=document.createElement("canvas");return !!(c.getContext("webgl2")||c.getContext("webgl"));}catch(e){return false;}})();
const webglOk=()=>WEBGL;
document.body.classList.toggle("sans3d",!WEBGL);

/* ---------- Scène ---------- */
function creer(){
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;
  const cv=renderer.domElement;cv.className="vue3d";cv.setAttribute("aria-hidden","true");
  scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();scene.environmentIntensity=.6;
  camera=new THREE.PerspectiveCamera(32,1,.1,100);
  scene.add(new THREE.HemisphereLight(0xfff4e0,0x2a3557,.35));
  const sol=new THREE.DirectionalLight(0xfff1d6,1.8);sol.position.set(-5,7,2.5);sol.castShadow=true;
  sol.shadow.mapSize.set(1024,1024);Object.assign(sol.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:25});sol.shadow.bias=-.0005;sol.shadow.normalBias=.02;
  scene.add(sol);
  // Cadre en bois et dessus peint (cases, marques, flèches) sur une texture.
  const bois=new THREE.MeshStandardMaterial({color:0x4a2a12,roughness:.5,metalness:.05});
  cadre=new THREE.Mesh(new THREE.BoxGeometry(8.9,.5,8.9),bois);cadre.position.y=H-.25-.002;cadre.receiveShadow=true;scene.add(cadre);
  liseré=new THREE.Mesh(new THREE.BoxGeometry(8.24,.04,8.24),new THREE.MeshStandardMaterial({color:0xe3b84b,roughness:.3,metalness:.8}));liseré.position.y=H-.03;scene.add(liseré);
  const c=document.createElement("canvas");c.width=c.height=1024;ctx2=c.getContext("2d");
  tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  dessus=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshStandardMaterial({map:tex,roughness:.45,metalness:0,transparent:true}));
  dessus.rotation.x=-Math.PI/2;dessus.position.y=H;dessus.receiveShadow=true;scene.add(dessus);
  mats={w:new THREE.MeshStandardMaterial({color:0xf1dfb6,roughness:.3,metalness:0}),
        b:new THREE.MeshStandardMaterial({color:0x2c2533,roughness:.28,metalness:.1})};
  new GLTFLoader().load("models/plateau.glb",g=>{const tous={};g.scene.traverse(o=>{if(/^([wb][KQRBNP]|Plateau)$/.test(o.name))tous[o.name]=o;});
    if(!tous.Plateau)return;
    tous.Plateau.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});tous.Plateau.position.set(0,H,0);scene.add(tous.Plateau);
    cadre.visible=liseré.visible=false;dessus.position.y=H+.003;dessus.receiveShadow=false;dessus.material.depthWrite=false;
    modeles=tous;derniereSig="";for(const m of meshes.values())habiller(m);taille();},undefined,()=>{modeles=null;});
  new ResizeObserver(taille).observe(B);
  new MutationObserver(reveil).observe(B,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
  B.addEventListener("pointermove",e=>{souris.x=e.clientX;souris.y=e.clientY;if(actif)reveil();},true);
  B.addEventListener("pointerdown",e=>{souris.x=e.clientX;souris.y=e.clientY;},true);
}
function taille(){if(!renderer)return;const w=B.clientWidth,h=B.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;
  // Vue du joueur, un peu penchée ; recul calculé pour que tout l'échiquier tienne, même en format étroit.
  // On recule jusqu'à ce que les quatre coins du cadre (et le haut des pièces du fond) tiennent dans l'image.
  const b=modeles?4.62:4.45,hp=modeles?2.3:1.1;
  const coins=[[-b,0,-b],[b,0,-b],[-b,0,b],[b,0,b],[-4,hp,-3.5],[4,hp,-3.5]].map(c=>new THREE.Vector3(...c));
  for(let d=8;d<60;d+=.2){camera.position.set(0,d*.95,d*.34);camera.lookAt(0,0,.3);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(coins.every(c=>{const v=c.clone().project(camera);return Math.abs(v.x)<=.985&&Math.abs(v.y)<=.985;}))break;}
  reveil();}

/* ---------- Correspondance case ↔ position ---------- */
function versXZ(sq){const[c,r]=xy(sq);return[c-3.5,r-3.5];}
function depuisXZ(x,z){let c=Math.floor(x+4),r=Math.floor(z+4);if(c<0||c>7||r<0||r>7)return null;if(flip){c=7-c;r=7-r;}return files[c]+(8-r);}
function pointeur(cx,cy){const rc=B.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((cx-rc.left)/rc.width*2-1,-(cy-rc.top)/rc.height*2+1),camera);
  const p=new THREE.Vector3();return ray.ray.intersectPlane(plan,p)?p:null;}
function ecran(x,y,z){const rc=B.getBoundingClientRect(),v=new THREE.Vector3(x,y,z).project(camera);
  return[rc.left+(v.x+1)/2*rc.width,rc.top+(1-v.y)/2*rc.height];}

/* ---------- Pièces ---------- */
function typeDe(el){const i=el.querySelector("img");if(i){const m=/([wb])([KQRBNP])\.svg/.exec(i.src);if(m)return m[2].toLowerCase();}
  const s=el.textContent.trim()[0];return GLYTYPE[s]||"p";}
const CYL=new THREE.CylinderGeometry(.25,.32,.5,24).translate(0,.25,0);
function habiller(m){const u=m.userData,mod=modeles&&modeles[u.coul+u.t.toUpperCase()];m.clear();
  const c=mod?mod.clone():new THREE.Mesh(CYL,mats[u.coul]);c.position.set(0,0,0);c.rotation.set(0,0,0);
  c.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});m.add(c);}
function nouvelle(el){const coul=el.classList.contains("b")?"b":"w";
  const m=new THREE.Group();
  m.userData={t:typeDe(el),coul,sq:null,anim:null,leve:0};habiller(m);scene.add(m);meshes.set(el,m);return m;}
function orienter(m){ // cavaliers tournés vers l'adversaire, de trois quarts pour voir la tête
  const bas=(m.userData.coul==="w")!==flip;m.rotation.y=m.userData.t==="n"?(bas?Math.PI/2-.55:-Math.PI/2+.55):(bas?0:Math.PI);}

function sync(t){
  const vus=new Set(),dragEl=typeof glis!=="undefined"&&glis&&glis.bouge?glis.el:null;
  let occupe=false;
  for(const[sq,el]of Object.entries(pieces)){if(!el)continue;vus.add(el);
    const m=meshes.get(el)||nouvelle(el),u=m.userData;
    const ty=typeDe(el);if(ty!==u.t){u.t=ty;habiller(m);}
    orienter(m);
    if(el===dragEl){const p=pointeur(souris.x,souris.y);if(p)m.position.set(p.x,H+.35,p.z-.25);u.sq=sq;u.drag=true;occupe=true;continue;}
    const[x,z]=versXZ(sq);
    if(u.sq!==sq||u.drag){ // la pièce change de case : saut en arc (ou pose directe après un glisser)
      const de=u.sq===null?null:m.position.clone();
      u.anim=de&&!REDUIT()?{de,t0:t,dur:u.drag?120:Math.round(300+Math.hypot(de.x-x,de.z-z)*35),haut:u.drag?0:Math.min(1.3,.45+de.distanceTo(new THREE.Vector3(x,H,z))*.12)}:null;
      u.sq=sq;u.drag=false;}
    const sel=sqEl(sq);const viseLeve=sel&&sel.classList.contains("sel")?.14:0;
    u.leve+=(viseLeve-u.leve)*.25;if(Math.abs(viseLeve-u.leve)>.003)occupe=true;
    if(u.anim){const a=u.anim,k=Math.min(1,(t-a.t0)/a.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
      m.position.set(a.de.x+(x-a.de.x)*e,H+Math.sin(Math.PI*k)*a.haut+u.leve,a.de.z+(z-a.de.z)*e);
      if(k>=1){u.anim=null;if(!REDUIT())u.rebond=t;}occupe=true;}
    else m.position.set(x,H+u.leve,z);
    if(u.rebond){const k=(t-u.rebond)/220;if(k>=1){u.rebond=0;m.scale.setScalar(1);}else{const s=1-.12*Math.sin(Math.PI*k)*(1-k);m.scale.set(1/Math.sqrt(s),s,1/Math.sqrt(s));occupe=true;}}
    if(u.tombe){const k=Math.min(1,(t-u.tombe)/900);m.rotation.z=(k<.3?-.2*k/.3:-.2+(1.45)*((k-.3)/.7))*(u.coul==="w"?1:-1);if(k<1)occupe=true;}
  }
  // Pièces sorties du jeu. Une prise (encore dans le DOM le temps de l'animation 2D) attend que l'attaquant
  // arrive sur sa case, puis elle est éjectée du plateau. Le reste (nouvelle position) s'efface tout de suite.
  for(const[el,m]of meshes){if(vus.has(el))continue;const u=m.userData;
    if(el.isConnected&&!REDUIT()){
      if(!u.prise){u.prise=t;u.att=null;for(const m2 of meshes.values())if(m2!==m&&m2.userData.sq===u.sq)u.att=m2;
        const an=u.att&&u.att.userData.anim;u.de=an?an.de.clone():null;}
      const a=u.att&&u.att.userData.anim,arrive=u.att?!a||(t-a.t0)/a.dur>.8:false;
      if(!arrive&&t-u.prise<1500){occupe=true;continue;}}
    else if(!u.prise||REDUIT()){scene.remove(m);meshes.delete(el);continue;}
    ejecter(m,t);meshes.delete(el);occupe=true;}
  for(let i=ejectees.length-1;i>=0;i--)if(vol(ejectees[i],t))occupe=true;else{scene.remove(ejectees[i]);ejectees.splice(i,1);}
  return occupe;
}
/* Éjection : la pièce prise part en tournoyant, poussée dans le sens de l'attaque, et sort du plateau. */
function ejecter(m,t){const u=m.userData,de=u.de;
  let dx=0,dz=0;if(de){dx=m.position.x-de.x;dz=m.position.z-de.z;const n=Math.hypot(dx,dz)||1;dx/=n;dz/=n;}
  // surtout vers le bord le plus proche (gauche ou droite) : la pièce reste visible et ne traverse pas les autres
  dx+=1.6*(Math.sign(m.position.x)||(Math.random()<.5?-1:1));dz*=.5;
  const n=Math.hypot(dx,dz)||1;dx/=n;dz/=n;
  m.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone();}});
  u.vol={t0:t,tp:t,p:m.position.clone(),v:new THREE.Vector3(dx*5,7,dz*5),axe:new THREE.Vector3(dz,0,-dx),w:9+Math.random()*5};
  ejectees.push(m);}
function vol(m,t){const v=m.userData.vol,dt=Math.min(.05,(t-v.tp)/1000),age=(v.age=(v.age||0)+dt);v.tp=t; // temps simulé : même trajet si l'appareil rame
  v.v.y-=16*dt;v.p.addScaledVector(v.v,dt);m.position.copy(v.p);m.rotateOnWorldAxis(v.axe,v.w*dt);
  const fade=Math.max(0,Math.min(1,(age-.8)/.4));
  m.traverse(o=>{if(o.isMesh)for(const x of[].concat(o.material)){x.transparent=fade>0;x.opacity=1-fade;}});
  return age<1.2;}

/* ---------- Dessus de l'échiquier : cases, marques, coordonnées, flèches ---------- */
function signature(){let s=flip+"|"+getComputedStyle(document.documentElement).getPropertyValue("--case-claire")+getComputedStyle(document.documentElement).getPropertyValue("--case-sombre");
  for(const q of B.querySelectorAll(".sq"))s+=q.className+(q.querySelector(".dot")?"•":"")+(q.querySelector(".ring")?"○":"");
  const f=$("fl");if(f)for(const l of f.querySelectorAll("line"))s+=l.getAttribute("x1")+l.getAttribute("y1")+l.getAttribute("x2")+l.getAttribute("y2")+l.getAttribute("stroke");
  return s;}
function peindre(t){
  const c=ctx2,u=128,cs=getComputedStyle(document.documentElement);
  // Avec le plateau modélisé, les cases sont dans le modèle : on ne peint ici que les marques, sur fond transparent.
  const cl=modeles?"#f0dcb8":cs.getPropertyValue("--case-claire").trim()||"#d6cfbd",sb=modeles?"#5a3518":cs.getPropertyValue("--case-sombre").trim()||"#56739a";
  const puls=.5+.5*Math.sin(t/260);let anime=false;
  if(modeles)c.clearRect(0,0,8*u,8*u);
  for(const q of B.querySelectorAll(".sq")){const[cc,r]=xy(q.dataset.sq),x=cc*u,y=r*u,k=q.classList;
    if(!modeles){c.fillStyle=k.contains("l")?cl:sb;c.fillRect(x,y,u,u);
      const g=c.createLinearGradient(x,y,x+u,y+u);g.addColorStop(0,"#ffffff18");g.addColorStop(1,"#00000014");c.fillStyle=g;c.fillRect(x,y,u,u);}
    if(k.contains("last")){c.fillStyle="#e3b84b55";c.fillRect(x,y,u,u);}
    if(k.contains("sel")){c.fillStyle="#e3b84b88";c.fillRect(x,y,u,u);c.strokeStyle="#f3dc94";c.lineWidth=8;c.strokeRect(x+4,y+4,u-8,u-8);}
    if(k.contains("hint")){anime=true;c.fillStyle=`rgba(255,240,170,${.25+.45*puls})`;c.fillRect(x,y,u,u);}
    if(k.contains("echec")){anime=true;const rg=c.createRadialGradient(x+u/2,y+u/2,4,x+u/2,y+u/2,u*.7);rg.addColorStop(0,`rgba(230,40,40,${.6+.3*puls})`);rg.addColorStop(1,"rgba(184,52,62,0)");c.fillStyle=rg;c.fillRect(x,y,u,u);}
    if(k.contains("pat")){anime=true;c.fillStyle=`rgba(243,220,148,${.4+.4*puls})`;c.fillRect(x,y,u,u);}
    if(q.querySelector(".dot")){c.fillStyle="#10172e77";c.beginPath();c.arc(x+u/2,y+u/2,u*.14,0,7);c.fill();}
    if(q.querySelector(".ring")){c.strokeStyle="#10172e77";c.lineWidth=u*.07;c.beginPath();c.arc(x+u/2,y+u/2,u*.42,0,7);c.stroke();}
    for(const co of q.querySelectorAll(".co")){c.fillStyle=k.contains("l")?sb:cl;c.font="800 22px Nunito, sans-serif";
      if(co.classList.contains("r")){c.textAlign="left";c.textBaseline="top";c.fillText(co.textContent,x+6,y+5);}
      else{c.textAlign="right";c.textBaseline="bottom";c.fillText(co.textContent,x+u-6,y+u-4);}}
  }
  const f=$("fl");if(f)for(const l of f.querySelectorAll("line")){
    const x1=+l.getAttribute("x1")*u,y1=+l.getAttribute("y1")*u,x2=+l.getAttribute("x2")*u,y2=+l.getAttribute("y2")*u,a=Math.atan2(y2-y1,x2-x1),col=l.getAttribute("stroke");
    c.strokeStyle=c.fillStyle=col;c.globalAlpha=.85;c.lineWidth=u*.2;c.lineCap="round";
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2-Math.cos(a)*u*.3,y2-Math.sin(a)*u*.3);c.stroke();
    c.beginPath();c.moveTo(x2+Math.cos(a)*u*.15,y2+Math.sin(a)*u*.15);c.lineTo(x2-Math.cos(a)*u*.45+Math.sin(a)*u*.3,y2-Math.sin(a)*u*.45-Math.cos(a)*u*.3);
    c.lineTo(x2-Math.cos(a)*u*.45-Math.sin(a)*u*.3,y2-Math.sin(a)*u*.45+Math.cos(a)*u*.3);c.closePath();c.fill();c.globalAlpha=1;}
  tex.needsUpdate=true;return anime;
}

/* ---------- Boucle : on ne dessine que si quelque chose bouge (batterie de la tablette) ---------- */
function reveil(){if(!actif||boucle)return;boucle=true;calme=0;requestAnimationFrame(image);}
function image(t){if(!actif){boucle=false;return;}
  let occupe=sync(t);
  const sig=signature();let anime=false;
  if(sig!==derniereSig||B.querySelector(".sq.hint,.sq.echec,.sq.pat")){anime=peindre(t);derniereSig=sig;}
  renderer.render(scene,camera);
  if(occupe||anime)calme=0;else calme++;
  if(calme<20)requestAnimationFrame(image);else boucle=false;
}

/* ---------- Bascule 2D ↔ 3D ---------- */
function majVue(){
  const veut=veut3d()&&webglOk();
  if(veut&&!renderer)creer();
  if(veut===actif){if(actif&&renderer.domElement.parentNode!==B){B.appendChild(renderer.domElement);derniereSig="";}return reveil();} // draw() vide l'échiquier
  actif=veut;B.classList.toggle("v3d",actif);document.body.classList.toggle("v3d",actif);
  if(actif){B.appendChild(renderer.domElement);derniereSig="";taille();}
  else if(renderer){renderer.domElement.remove();for(const m of[...meshes.values(),...ejectees])scene.remove(m);meshes.clear();ejectees.length=0;}
}

/* Branchements sur board.js et app.js (scripts classiques, fonctions globales). */
const caseDe2d=window.caseDe;
window.caseDe=e=>{if(!actif)return caseDe2d(e);const p=pointeur(e.clientX,e.clientY);return p?depuisXZ(p.x,p.z):null;};
const centre2d=window.centre;
window.centre=el=>{if(!actif||!el||!B.contains(el)||el===B)return centre2d(el);
  const sq=el.dataset&&el.dataset.sq,m=meshes.get(el);let x,y,z;
  if(m){x=m.position.x;y=m.position.y+.35;z=m.position.z;}else if(sq){[x,z]=versXZ(sq);y=H;}else return centre2d(el);
  const[a,b]=ecran(x,y,z),[c]=ecran(x+.5,y,z),[d]=ecran(x-.5,y,z);return[a,b,c-d];};
const bascule2d=window.basculeRoi;
window.basculeRoi=couleur=>{bascule2d(couleur);if(!actif||REDUIT())return;
  for(const[el,m]of meshes)if(m.userData.t==="k"&&m.userData.coul===couleur)m.userData.tombe=performance.now();reveil();};
const draw2d=window.draw;
window.draw=(...a)=>{draw2d(...a);majVue();};
window.B3={majVue,actif:()=>actif};
majVue();
