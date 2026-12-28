/* Échiquier en 3D (three.js) : un miroir de l'échiquier 2D de board.js.
   Les cases, les pièces et les règles restent dans le DOM (invisible en 3D) : ce module lit leur état
   et le dessine en relief. Plateau et pièces : models/plateau.glb (converti par tools/blender/plateau.py) ;
   en attendant son chargement, un cadre simple et des cylindres.
   Second style (réglage S.style3d) : models/chevaliers.glb, sculpté par tools/blender/chevaliers.py. Les pièces prises sont éjectées du plateau.
   Seul module ES du jeu : three.js n'existe plus qu'en module. Réglage par joueur : S.vue ("3d" ou "2d"). */
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

const H=.08; // hauteur du dessus de l'échiquier
const GLYTYPE={"♚":"k","♛":"q","♜":"r","♝":"b","♞":"n","♟":"p"};
let renderer,scene,camera,dessus,tex,ctx2,modeles=null,mats,cadre,liseré,actif=false,boucle=false,derniereSig="",calme=0;
// Lot 19 : lumières de l'ambiance, caméra (secousse à la prise, tour du roi au mat), halo d'échec, éclat de promotion.
let hemi,sol,bougie,halo,eclat,secousse=0,orbite=null;const camBase={p:new THREE.Vector3(),c:new THREE.Vector3(0,0,.3)};
const meshes=new Map(); // élément .pc du DOM → pièce 3D
const ejectees=[]; // pièces prises en vol hors du plateau
const souris={x:0,y:0};
const ray=new THREE.Raycaster(),plan=new THREE.Plane(new THREE.Vector3(0,1,0),-H);

// Petite tablette (3 Go de mémoire ou moins, ex. Galaxy Tab A7) : 2D par défaut et 3D allégée ; la 3D reste au choix du joueur.
const FAIBLE=!!(navigator.deviceMemory&&navigator.deviceMemory<=3);
window.VUE_DEFAUT=FAIBLE?"2d":"3d";
const veut3d=()=>typeof S==="object"&&S&&(S.vue||window.VUE_DEFAUT)==="3d";
const WEBGL=(()=>{try{const c=document.createElement("canvas");return !!(c.getContext("webgl2")||c.getContext("webgl"));}catch(e){return false;}})();
let retour=false; // contexte perdu pendant que l'appli était en arrière-plan : la 3D revient toute seule au retour
let ecoute=false,perdu=false; // contexte WebGL perdu (mémoire saturée) : on repasse en 2D au lieu d'un échiquier vide
const webglOk=()=>WEBGL&&!perdu;
document.body.classList.toggle("sans3d",!WEBGL);

/* ---------- Scène ---------- */
function creer(){
  renderer=new THREE.WebGLRenderer({antialias:!FAIBLE,alpha:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,FAIBLE?1:2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=FAIBLE?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;
  const cv=renderer.domElement;cv.className="vue3d";cv.setAttribute("aria-hidden","true");
  const cree=renderer;
  cv.addEventListener("webglcontextlost",e=>{if(renderer!==cree)return;e.preventDefault();perdu=true;retour=document.hidden;majVue();if(typeof draw==="function")try{draw();}catch(x){}});
  scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(salle(),.02).texture;pm.dispose();
  camera=new THREE.PerspectiveCamera(32,1,.1,100);
  hemi=new THREE.HemisphereLight(0xfff4e0,0x2a3557,.35);scene.add(hemi);
  sol=new THREE.DirectionalLight(0xfff1d6,2.3);sol.position.set(-5,7,2.5);sol.castShadow=true;
  sol.shadow.mapSize.set(FAIBLE?512:1024,FAIBLE?512:1024);Object.assign(sol.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:25});sol.shadow.bias=-.0005;sol.shadow.normalBias=.02;
  scene.add(sol);
  bougie=new THREE.PointLight(0xff9a3c,0,16,1.6);bougie.position.set(4.6,2.4,-1.2);scene.add(bougie); // toujours là (éteinte) : pas de recompilation des matériaux
  creerPieds();halo=lueur(255,40,30);eclat=lueur(255,225,140);
  ambiance();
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
  charger();
  if(ecoute)return;ecoute=true; // 3D recréée après une perte de contexte : les écouteurs sont déjà posés
  new ResizeObserver(taille).observe(B);
  new MutationObserver(reveil).observe(B,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
  B.addEventListener("pointermove",e=>{souris.x=e.clientX;souris.y=e.clientY;if(actif)reveil();},true);
  B.addEventListener("pointerdown",e=>{souris.x=e.clientX;souris.y=e.clientY;
    if(orbite){orbite=null;cameraMaj(performance.now());camera.updateMatrixWorld();reveil();} // on touche pour jouer : la caméra revient tout de suite
    gesteDebut(e);},true);
  for(const t of["pointermove","pointerup","pointercancel"])B.addEventListener(t,gesteSuite,true);
  B.addEventListener("wheel",e=>{if(!actif)return;e.preventDefault();VUE.zoom*=Math.exp(e.deltaY*.0012);placerCamera();vueGarder();},{passive:false});
  B.addEventListener("contextmenu",e=>{if(actif)e.preventDefault();});
}
/* Styles 3D (lot 27) : « chevaliers » (personnages sculptés, bronze et ivoire, marbre) ou « flo » (le jeu de Flo).
   b : demi-largeur du cadre ; hp : hauteur des pièces du fond ; pente : recul de la caméra par rapport à sa hauteur. */
const STYLES={chevaliers:{f:"models/chevaliers.glb",b:4.93,hp:2.4,pente:.56,cl:"#e4e4e0",sb:"#26232c"},flo:{f:"models/plateau.glb",b:4.62,hp:2.3,pente:.358,cl:"#f0dcb8",sb:"#5a3518"}};
let styleVoulu="",style=STYLES.flo; // style demandé (peut être en cours de chargement), style affiché
const styleChoisi=()=>typeof S==="object"&&S&&STYLES[S.style3d]?S.style3d:"chevaliers";
function charger(k=styleChoisi(),secours=false){
  const pour=renderer;styleVoulu=styleChoisi();
  const garde=()=>renderer===pour&&(secours||styleVoulu===k); // le joueur a pu changer de style entre-temps
  const rate=()=>{if(garde()&&!modeles&&!secours)charger(k==="flo"?"chevaliers":"flo",true);}; // style absent du cache : l'autre dépanne
  new GLTFLoader().load(STYLES[k].f,g=>{if(!garde())return;
    const tous={};let bronze=null;g.scene.traverse(o=>{if(/^([wb][KQRBNP]|Plateau)$/.test(o.name))tous[o.name]=o;else if(o.name==="Bronze")bronze=o.material;});
    if(!tous.Plateau)return rate();
    if(bronze)for(const t of "KQRBNP"){const o=tous["b"+t]=tous["w"+t].clone();o.material=bronze;}
    g.scene.traverse(o=>{if(o.isMesh)alleger(o.material);});
    if(bronze)bronze.color.setScalar(1.55); // un peu plus clair que le modèle : lisible sur les cases noires
    if(modeles)jeter(modeles);
    tous.Plateau.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});tous.Plateau.position.set(0,H,0);scene.add(tous.Plateau);
    cadre.visible=liseré.visible=false;dessus.position.y=H+.003;dessus.receiveShadow=false;dessus.material.depthWrite=false;
    modeles=tous;style=STYLES[k];derniereSig="";for(const m of meshes.values())habiller(m);taille();},undefined,rate);
}
/* Textures : nettes en vue rasante ; moitié moins grandes sur une petite tablette. */
function alleger(m){for(const t of [m.map,m.normalMap]){if(!t||t.userData.vu)continue;t.userData.vu=true;
  t.anisotropy=FAIBLE?1:Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const i=t.image;if(!FAIBLE||!i||i.width<=1024)continue;
  const c=document.createElement("canvas");c.width=c.height=1024;c.getContext("2d").drawImage(i,0,0,1024,1024);if(i.close)i.close();t.image=c;t.needsUpdate=true;}}
function jeter(tous){scene.remove(tous.Plateau); // l'ancien style rend sa mémoire
  for(const r of Object.values(tous))r.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();
    for(const m of [].concat(o.material)){if(m.map)m.map.dispose();if(m.normalMap)m.normalMap.dispose();m.dispose();}});}
/* Lot 24 : la pièce que les matières reflètent (cuivre, ivoire, ébène) : murs sombres, deux hautes fenêtres et un lustre.
   Calculée une seule fois au départ : des reflets contrastés sans rien coûter ensuite. */
function salle(){const s=new THREE.Scene(),mur=new THREE.BoxGeometry(1,1,1);
  const piece=new THREE.Mesh(mur,new THREE.MeshBasicMaterial({color:new THREE.Color(.42,.37,.33),side:THREE.BackSide}));piece.scale.set(20,12,20);piece.position.y=4;s.add(piece);
  const pan=(x,y,z,l,h,p,r,v,b)=>{const m=new THREE.Mesh(mur,new THREE.MeshBasicMaterial({color:new THREE.Color(r,v,b)}));m.position.set(x,y,z);m.scale.set(l,h,p);s.add(m);};
  pan(0,-1.9,0,20,.1,20,.16,.10,.06);                                   // sol en bois
  pan(-9.8,5,-3,.1,7,3.2,9,8.6,7.8);pan(-9.8,5,3,.1,7,3.2,9,8.6,7.8);    // fenêtres, à gauche
  pan(3,4,-9.8,9,3.5,.1,4.2,4.6,5.6);                                    // jour froid au fond : liseré sur les pièces sombres
  pan(9.8,3,2,.1,4,5,1.6,1.1,.7);                                        // mur chaud à droite
  pan(0,9.8,0,9,.1,9,3.4,3.2,2.9);                                           // lustre
  return s;}
/* Ombre douce au pied de chaque pièce : un disque flou par pièce, tous dessinés en un seul appel. */
let pieds;const PIEDS_MAX=64,mPied=new THREE.Matrix4();
function creerPieds(){const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),d=x.createRadialGradient(32,32,0,32,32,32);
  d.addColorStop(0,"rgba(0,0,0,.75)");d.addColorStop(.62,"rgba(0,0,0,.6)");d.addColorStop(.8,"rgba(0,0,0,.2)");d.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=d;x.fillRect(0,0,64,64);
  pieds=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.24,1.24).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),PIEDS_MAX);
  pieds.count=0;pieds.frustumCulled=false;pieds.renderOrder=1;scene.add(pieds);}
function majPieds(){let n=0;
  for(const m of meshes.values()){const u=m.userData;if(n>=PIEDS_MAX||u.tombe||u.vol)continue;
    const k=(1-Math.min(1,Math.max(0,m.position.y-H)/.9))*(u.t==="p"||u.t==="n"?.88:1);if(k<=0)continue; // pièce soulevée : l'ombre se resserre
    mPied.makeScale(k,1,k).setPosition(m.position.x,H+.006,m.position.z);pieds.setMatrixAt(n++,mPied);}
  pieds.count=n;pieds.instanceMatrix.needsUpdate=true;}
function lueur(r,g,b){const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d"),d=x.createRadialGradient(64,64,0,64,64,64);
  d.addColorStop(0,`rgba(${r},${g},${b},1)`);d.addColorStop(.35,`rgba(${r},${g},${b},.45)`);d.addColorStop(1,`rgba(${r},${g},${b},0)`);x.fillStyle=d;x.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));s.visible=false;s.renderOrder=5;scene.add(s);return s;}
/* Ambiances (réglage S.decor) : jour (la salle d'armes), nuit (clair de lune), bougie (lueur chaude qui vacille). */
const AMB={jour:{h:.25,hc:0xfff4e0,s:2.3,sc:0xfff1d6,env:.6,expo:.9,b:0},
  nuit:{h:.22,hc:0x9db4ff,s:.95,sc:0xb4c8ff,env:.28,expo:.78,b:0},
  bougie:{h:.06,hc:0xffc890,s:.3,sc:0xffb070,env:.14,expo:.9,b:26}};
function amb(){return AMB[typeof S==="object"&&S&&S.decor]||AMB.jour;}
function ambiance(){if(!renderer)return;const a=amb();hemi.intensity=a.h;hemi.color.setHex(a.hc);sol.intensity=a.s;sol.color.setHex(a.sc);
  scene.environmentIntensity=a.env;renderer.toneMappingExposure=a.expo;bougie.intensity=a.b;reveil();}
function cameraMaj(t){ // la caméra part de sa place normale (camBase) ; secousse et tour du roi s'y ajoutent
  const pos=camBase.p.clone(),vise=camBase.c.clone();let occ=false;
  if(orbite){const k=(t-orbite.t0)/orbite.dur;
    if(k>=1)orbite=null;else{occ=true;const e=k<.18?k/.18:k>.78?(1-k)/.22:1,s=e*e*(3-2*e),ang=orbite.a0+(k-.1)*2.2;
      pos.lerp(new THREE.Vector3(orbite.x*.5+Math.sin(ang)*8,7.5,orbite.z*.5+Math.cos(ang)*8),s);vise.lerp(new THREE.Vector3(orbite.x*.6,.6,orbite.z*.6),s);}}
  if(secousse){const k=(t-secousse)/380;if(k>=1)secousse=0;else{occ=true;const a=.07*(1-k)*(1-k);pos.x+=Math.sin(t*.11)*a;pos.y+=Math.cos(t*.13)*a;pos.z+=Math.sin(t*.07)*a*.5;}}
  camera.position.copy(pos);camera.lookAt(vise);return occ;}
/* ---------- Vue libre (lots 20 et 26) : tourner, pencher, zoomer, déplacer ----------
   Un doigt (ou le bouton gauche) qui glisse, posé n'importe où sauf sur une pièce à jouer : tourner et pencher.
   S'il touche sans glisser, c'est un toucher normal de la case, joué quand le doigt se lève.
   Deux doigts : le plateau suit les doigts (déplacer, pincer pour zoomer, tourner). Souris : clic droit pour tourner, molette pour zoomer.
   Le glisser-déposer des pièces ne change pas. Vue gardée sur l'appareil (salle-armes-vue3d) ; bouton ⌖ pour revenir. */
const VUE={az:0,el:0,zoom:1,px:0,pz:0};try{const v=JSON.parse(localStorage.getItem("salle-armes-vue3d"));if(v)for(const k in VUE)if(typeof v[k]==="number"&&isFinite(v[k]))VUE[k]=v[k];}catch(e){}
const base={r:12,el:1.2},CENTRE=new THREE.Vector3(0,0,.3);
function placerCamera(){
  VUE.zoom=Math.min(1.7,Math.max(.4,VUE.zoom));VUE.az=Math.atan2(Math.sin(VUE.az),Math.cos(VUE.az));
  const el=Math.min(1.53,Math.max(.22,base.el+VUE.el));VUE.el=el-base.el;
  VUE.px=Math.min(4,Math.max(-4,VUE.px));VUE.pz=Math.min(4,Math.max(-4,VUE.pz)); // on regarde toujours un point du plateau
  const r=base.r*VUE.zoom,c=camBase.c.set(CENTRE.x+VUE.px,0,CENTRE.z+VUE.pz);
  camBase.p.set(c.x+Math.sin(VUE.az)*Math.cos(el)*r,c.y+Math.sin(el)*r,c.z+Math.cos(VUE.az)*Math.cos(el)*r);
  document.body.classList.toggle("vueBougee",Math.abs(VUE.az)>.01||Math.abs(VUE.el)>.01||Math.abs(VUE.zoom-1)>.01||Math.abs(VUE.px)>.05||Math.abs(VUE.pz)>.05);
  if(renderer){cameraMaj(performance.now());camera.updateMatrixWorld();}reveil();}
function vueGarder(){try{localStorage.setItem("salle-armes-vue3d",JSON.stringify(VUE));}catch(e){}}
function vueNormale(){VUE.az=VUE.el=VUE.px=VUE.pz=0;VUE.zoom=1;placerCamera();vueGarder();}
const doigts=new Map();let geste=null;
function mesure(){const p=[...doigts.values()];if(p.length<2)return null;const[a,b]=p;
  return{d:Math.hypot(b.x-a.x,b.y-a.y)||1,ang:Math.atan2(b.y-a.y,b.x-a.x),mx:(a.x+b.x)/2,my:(a.y+b.y)/2};}
function annulerPiece(){ // un 2e doigt arrive : la pièce prise au 1er doigt retourne à sa place
  if(typeof glis!=="undefined"&&glis){if(glis.el){glis.el.style.zIndex="";place(glis.el,glis.de);}glis=null;}
  if(typeof clearMarks==="function")clearMarks();if(typeof sel!=="undefined")sel=null;}
const SEUIL=12; // en pixels : en dessous, le doigt touche ; au-dessus, il glisse
function gesteDebut(e){if(!actif||e.target.closest(".promo"))return;
  if(e.isPrimary){doigts.clear();geste=null;} // premier doigt posé : on oublie un doigt dont le lever aurait été perdu
  doigts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(doigts.size>=2){if(glis)annulerPiece();geste={t:"deux",m:mesure(),tour:0};}
  else{const sq=window.caseDe(e);
    if(e.button===2||(e.button===0&&!sq))geste={t:"un",x:e.clientX,y:e.clientY};
    else if(e.button===0&&!pieceAPrendre(sq))geste={t:"attente",e};
    else return;} // pièce à jouer : app.js la prend
  e.stopImmediatePropagation();e.preventDefault();try{B.setPointerCapture(e.pointerId);}catch(x){}}
function gesteSuite(e){if(!doigts.has(e.pointerId))return;
  if(e.type!=="pointermove"){doigts.delete(e.pointerId);
    if(geste){e.stopImmediatePropagation();
      if(!doigts.size){const g=geste;geste=null;
        if(g.t!=="attente")vueGarder();
        else if(e.type==="pointerup"){toucher(g.e);glis=null;}} // le doigt n'a pas glissé : il touchait la case
      else if(geste.t==="deux"){
        if(doigts.size===1){const p=[...doigts.values()][0];geste={t:"un",x:p.x,y:p.y};} // il reste un doigt : il continue à tourner
        else geste.m=mesure();}}
    return;}
  doigts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!geste)return;e.stopImmediatePropagation();
  if(geste.t==="attente"){if(Math.hypot(e.clientX-geste.e.clientX,e.clientY-geste.e.clientY)<SEUIL)return;
    geste={t:"un",x:e.clientX,y:e.clientY};}
  else if(geste.t==="un"){
    VUE.az-=(e.clientX-geste.x)*.006;VUE.el+=(e.clientY-geste.y)*.006;geste.x=e.clientX;geste.y=e.clientY;placerCamera();}
  else if(geste.t==="deux")deuxDoigts(mesure());}
/* Le point du plateau pris entre les deux doigts reste sous eux : on zoome là où l'on pince, et glisser déplace le plateau. */
function deuxDoigts(m){const a=geste.m;geste.m=m;
  cameraMaj(performance.now());camera.updateMatrixWorld();
  const avant=pointeur(a.mx,a.my);
  let da=m.ang-a.ang;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;
  if(Math.abs(geste.tour)<.14)geste.tour+=da;else VUE.az-=da; // un pincement un peu de travers ne fait pas tourner le plateau
  VUE.zoom*=a.d/m.d;placerCamera();
  const apres=pointeur(m.mx,m.my),loin=p=>!p||Math.hypot(p.x,p.z)>12;
  if(!loin(avant)&&!loin(apres)){VUE.px+=avant.x-apres.x;VUE.pz+=avant.z-apres.z;}
  else{ // doigts au-dessus de l'horizon (vue presque à plat) : déplacement calculé au centre de l'image
    const f=2*base.r*VUE.zoom*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/(B.clientHeight||600),dx=(m.mx-a.mx)*f,dy=(m.my-a.my)*f/Math.max(.5,Math.sin(base.el+VUE.el)),ca=Math.cos(VUE.az),sa=Math.sin(VUE.az);
    VUE.px-=dx*ca+dy*sa;VUE.pz+=dx*sa-dy*ca;}
  placerCamera();}
document.addEventListener("click",e=>{if(e.target.closest(".bRecentre"))vueNormale();});
document.querySelectorAll(".jeu .mission .outils .bVue").forEach(b=>b.insertAdjacentHTML("beforebegin",'<button type="button" class="bRecentre" aria-label="Revenir à la vue normale" title="Revenir à la vue normale">⌖</button>'));
function taille(){if(!renderer)return;const w=B.clientWidth,h=B.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;
  // Vue du joueur, un peu penchée ; recul calculé pour que tout l'échiquier tienne, même en format étroit.
  // On recule jusqu'à ce que les quatre coins du cadre (et le haut des pièces du fond) tiennent dans l'image.
  const b=modeles?style.b:4.45,hp=modeles?style.hp:1.1,pente=modeles&&w>h*.9?style.pente:.358; // en portrait, vue plus haute : des cases plus grandes sous le doigt
  const coins=[[-b,0,-b],[b,0,-b],[-b,0,b],[b,0,b],[-4,hp,-3.5],[4,hp,-3.5]].map(c=>new THREE.Vector3(...c));
  for(let d=8;d<60;d+=.2){camera.position.set(0,d*.95,d*.95*pente);camera.lookAt(0,0,.3);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(coins.every(c=>{const v=c.clone().project(camera);return Math.abs(v.x)<=.985&&Math.abs(v.y)<=.985;}))break;}
  base.r=camera.position.distanceTo(CENTRE);base.el=Math.asin(camera.position.y/base.r);
  placerCamera();}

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
function habiller(m){const u=m.userData,mod=modeles&&modeles[u.coul+u.t.toUpperCase()];m.clear();u.propre=false;u.rouge=false;
  const c=mod?mod.clone():new THREE.Mesh(CYL,mats[u.coul]);c.position.set(0,0,0);c.rotation.set(0,0,0);
  c.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});m.add(c);}
function nouvelle(el){const coul=el.classList.contains("b")?"b":"w";
  const m=new THREE.Group();
  m.userData={t:typeDe(el),coul,sq:null,anim:null,leve:0};habiller(m);scene.add(m);meshes.set(el,m);return m;}
function orienter(m){ // cavaliers presque de profil : on reconnaît la tête de cheval, tournée un peu vers l'adversaire ; l'entaille des fous reste face au joueur
  // style « chevaliers » : chacun fait face à l'adversaire, le cavalier un peu de profil
  const bas=(m.userData.coul==="w")!==flip;if(modeles&&style===STYLES.chevaliers){m.rotation.y=(bas?0:Math.PI)+(m.userData.t==="n"?(bas?-.6:.6):0);return;}
  m.rotation.y=m.userData.t==="n"?(bas?.4:-.4):m.userData.t==="b"||bas?0:Math.PI;}

function sync(t){
  const vus=new Set(),dragEl=typeof glis!=="undefined"&&glis&&glis.bouge?glis.el:null;
  let occupe=false,haloSur=null,haloP=0;
  for(const[sq,el]of Object.entries(pieces)){if(!el)continue;vus.add(el);
    const m=meshes.get(el)||nouvelle(el),u=m.userData;
    const ty=typeDe(el);if(ty!==u.t){u.t=ty;habiller(m);if(u.sq!==null&&!REDUIT())u.promo=t;}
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
    if(u.tombe){const k=Math.max(0,Math.min(1,(t-u.tombe)/900));m.rotation.z=(k<.3?-.2*k/.3:-.2+(1.45)*((k-.3)/.7))*(u.sens||(u.coul==="w"?1:-1));if(k<1)occupe=true;}
    if(u.promo){const k=(t-u.promo)/900;if(k>=1){u.promo=0;eclat.visible=false;m.scale.setScalar(1);}
      else{occupe=true;eclat.visible=true;eclat.position.set(m.position.x,H+.8,m.position.z);eclat.scale.setScalar(.5+k*4.5);eclat.material.opacity=1-k;
        m.scale.setScalar(k<.4?.3+k/.4*.95:1.25-(k-.4)/.6*.25);}}
    // échec : le roi rougeoie (matériaux copiés pour ne pas teinter les autres pièces) avec un halo
    const enEchec=u.t==="k"&&sel&&sel.classList.contains("echec");
    if(enEchec||u.rouge){if(!u.propre){m.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone();});u.propre=true;}
      const p=enEchec&&!REDUIT()?.5+.5*Math.sin(t/180):enEchec?.6:0;
      m.traverse(o=>{if(o.isMesh)for(const x of[].concat(o.material))if(x.emissive)x.emissive.setRGB(.55*p+(enEchec?.15:0),0,0);});
      u.rouge=enEchec;if(enEchec){occupe=true;haloSur=m;haloP=p;}}
  }
  halo.visible=!!haloSur;if(haloSur){halo.position.set(haloSur.position.x,H+.75,haloSur.position.z);halo.scale.setScalar(1.7+.5*haloP);halo.material.opacity=.55+.35*haloP;}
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
  if(!REDUIT())secousse=t;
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
  const cl=modeles?style.cl:cs.getPropertyValue("--case-claire").trim()||"#d6cfbd",sb=modeles?style.sb:cs.getPropertyValue("--case-sombre").trim()||"#56739a";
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
    // coups possibles : points et anneaux qui battent doucement (lot 19)
    const pp=REDUIT()?.5:puls;
    if(q.querySelector(".dot")){anime=true;c.fillStyle=`rgba(16,23,46,${.4+.3*pp})`;c.beginPath();c.arc(x+u/2,y+u/2,u*(.11+.05*pp),0,7);c.fill();
      c.strokeStyle=`rgba(243,220,148,${.25+.35*pp})`;c.lineWidth=3;c.stroke();}
    if(q.querySelector(".ring")){anime=true;c.strokeStyle=`rgba(16,23,46,${.35+.35*pp})`;c.lineWidth=u*.07;c.beginPath();c.arc(x+u/2,y+u/2,u*(.4+.03*pp),0,7);c.stroke();}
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
  if(sig!==derniereSig||B.querySelector(".sq.hint,.sq.echec,.sq.pat,.sq .dot,.sq .ring")){anime=peindre(t);derniereSig=sig;}
  majPieds();
  if(cameraMaj(t))occupe=true;
  if(bougie.intensity>0)bougie.intensity=amb().b*(.9+.07*Math.sin(t/97)+.05*Math.sin(t/41)); // la flamme vacille
  renderer.render(scene,camera);
  if(occupe||anime)calme=0;else calme++;
  if(calme<20)requestAnimationFrame(image);else boucle=false;
}

/* ---------- Bascule 2D ↔ 3D ---------- */
function majVue(){
  const veut=veut3d()&&webglOk();
  if(veut&&!renderer)creer();
  else if(veut&&styleVoulu!==styleChoisi())charger(); // autre joueur ou autre style
  if(veut===actif){if(actif&&renderer.domElement.parentNode!==B){B.appendChild(renderer.domElement);derniereSig="";}return reveil();} // draw() vide l'échiquier
  actif=veut;B.classList.toggle("v3d",actif);document.body.classList.toggle("v3d",actif);
  if(actif){B.appendChild(renderer.domElement);derniereSig="";taille();}
  else if(renderer){renderer.domElement.remove();for(const m of[...meshes.values(),...ejectees])scene.remove(m);meshes.clear();ejectees.length=0;}
}

/* Choix du joueur (bouton 2D|3D, blason) : si la 3D avait planté, on la recrée au lieu de laisser le bouton sans effet. */
function relancer(){
  if(!perdu)return;
  if(renderer){try{renderer.dispose();}catch(e){}renderer.domElement.remove();}
  meshes.clear();ejectees.length=0;renderer=null;modeles=null;style=STYLES.flo;derniereSig="";orbite=null;secousse=0;perdu=retour=false;
}
function choisir(){if(veut3d()){relancer();try{majVue();}catch(e){perdu=true;renderer=null;actif=false;B.classList.remove("v3d");document.body.classList.remove("v3d");}}else majVue();}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&retour&&veut3d())choisir();});

/* Branchements sur board.js et app.js (scripts classiques, fonctions globales). */
const caseDe2d=window.caseDe;
window.caseDe=e=>{if(!actif)return caseDe2d(e);const p=pointeur(e.clientX,e.clientY);return p?depuisXZ(p.x,p.z):null;};
const centre2d=window.centre;
window.centre=el=>{if(!actif||!el||!B.contains(el)||el===B)return centre2d(el);
  const sq=el.dataset&&el.dataset.sq,m=meshes.get(el);let x,y,z;
  if(m){x=m.position.x;y=m.position.y+.35;z=m.position.z;}else if(sq){[x,z]=versXZ(sq);y=H;}else return centre2d(el);
  const[a,b]=ecran(x,y,z),[c,c2]=ecran(x+.5,y,z),[d,d2]=ecran(x-.5,y,z);return[a,b,Math.hypot(c-d,c2-d2)];}; // vue tournée : largeur toujours positive
const bascule2d=window.basculeRoi;
window.basculeRoi=couleur=>{bascule2d(couleur);if(!actif||REDUIT())return;
  // le roi tombe, la caméra tourne autour de lui, puis toute son armée tombe à son tour (lot 19)
  const t=performance.now();let n=0;
  for(const[el,m]of meshes){const u=m.userData;if(u.coul!==couleur)continue;
    if(u.t==="k"){u.tombe=t;orbite={t0:t,dur:4600,x:m.position.x,z:m.position.z,a0:Math.atan2(camBase.p.x-m.position.x,camBase.p.z-m.position.z)};}
    else{u.tombe=t+900+(n++)*70;u.sens=Math.random()<.5?-1:1;}}
  reveil();};
const draw2d=window.draw;
window.draw=(...a)=>{draw2d(...a);majVue();};
window.B3={majVue,choisir,actif:()=>actif,ambiance,infos:()=>renderer&&{triangles:renderer.info.render.triangles,appels:renderer.info.render.calls}};
majVue();
