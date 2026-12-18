/* Vue 3D de la bataille navale (three.js, seul module ES de la bataille). Miroir de l'état tenu par jeu.js :
   elle ne décide rien, elle montre. Deux mers côte à côte : la tienne (navires français, près de toi) et celle de
   l'adversaire (navires anglais, cachés tant qu'ils ne sont pas coulés). Les missiles volent d'une mer à l'autre.
   Repère : une case = 1 ; la case (x, y) est en (x - n/2 + 0,5 ; 0 ; z0 + y - n/2 + 0,5) ; la mer ennemie est au loin (z < 0). */
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

const MOINS=matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer,scene,camera,clock,eau,modeles=null,hote=null,actif=false;
let plateaux={},n=10,ecart=0,navires={moi:[],adv:[]},marques=new THREE.Group(),effets=[],secousse=0;
let vueVoulue="adv",vueForcee=null,cam={de:null,vers:null,t:1,duree:.8},survol=null,cadre=null,etatCourant=null;
const tmpV=new THREE.Vector3(),ray=new THREE.Raycaster(),plan=new THREE.Plane(new THREE.Vector3(0,1,0),0);

function webgl(){try{const c=document.createElement("canvas");return !!(c.getContext("webgl2")||c.getContext("webgl"));}catch(e){return false;}}

/* ---------- Mise en place ---------- */
function init(){
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x9cc7e6);scene.fog=new THREE.Fog(0x9cc7e6,40,110);
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();scene.environmentIntensity=.55;
  camera=new THREE.PerspectiveCamera(42,1,.1,300);
  scene.add(new THREE.HemisphereLight(0xdfefff,0x1b4a6b,1.1));
  const soleil=new THREE.DirectionalLight(0xfff1d6,2.2);soleil.position.set(-20,30,10);scene.add(soleil);
  eau=creerEau();scene.add(eau);scene.add(marques);
  clock=new THREE.Clock();
  gestes(renderer.domElement);
  addEventListener("resize",taille);
  document.getElementById("bAutreMer").onclick=()=>{vueForcee=(vueForcee||vueVoulue)==="adv"?"moi":"adv";allerVers(vueForcee);majBouton();};
  document.getElementById("bRecentre").onclick=()=>{Object.assign(VUE,{az:0,el:0,zoom:1,px:0,pz:0});vueGarder();appliquerVue(true);};
}

/* ---------- Vue libre : tourner, pencher, zoomer, déplacer (comme les échecs, lot 20) ----------
   Un doigt qui glisse : tourner et pencher. Un doigt qui touche sans glisser : tirer. Deux doigts : pincer pour zoomer,
   tourner les doigts pour tourner, les glisser ensemble pour déplacer la mer. Souris : glisser, molette.
   Angle et zoom gardés sur l'appareil (bataille-vue3d) ; bouton ⌖ pour revenir à la vue normale. */
const VUE={az:0,el:0,zoom:1,px:0,pz:0};
try{const v=JSON.parse(localStorage.getItem("bataille-vue3d"));if(v)for(const k of ["az","el","zoom"])if(typeof v[k]==="number"&&isFinite(v[k]))VUE[k]=v[k];}catch(e){}
function vueGarder(){try{localStorage.setItem("bataille-vue3d",JSON.stringify({az:VUE.az,el:VUE.el,zoom:VUE.zoom}));}catch(e){}}
function appliquerVue(doux){
  VUE.zoom=Math.min(1.6,Math.max(.3,VUE.zoom));VUE.az=Math.atan2(Math.sin(VUE.az),Math.cos(VUE.az));
  const m=n/2+.5;VUE.px=Math.min(m,Math.max(-m,VUE.px));VUE.pz=Math.min(m,Math.max(-m,VUE.pz));
  const b=document.getElementById("bRecentre");
  if(b)b.hidden=!(Math.abs(VUE.az)>.02||Math.abs(VUE.el)>.02||Math.abs(VUE.zoom-1)>.02||Math.abs(VUE.px)>.05||Math.abs(VUE.pz)>.05);
  if(!camera)return;
  if(doux){allerVers(vueVoulue,.6);return;}
  const p=pose(vueVoulue);cam.vers=p;if(cam.t>=1)placerCam(p);
}
function gestes(c){
  const doigts=new Map();let geste=null,tir=false;
  const mesure=()=>{const[a,b]=[...doigts.values()];return{d:Math.hypot(b.x-a.x,b.y-a.y)||1,ang:Math.atan2(b.y-a.y,b.x-a.x),mx:(a.x+b.x)/2,my:(a.y+b.y)/2};};
  const aide=document.getElementById("aide3d");
  const cacherAide=()=>{if(aide&&!aide.classList.contains("parti")){aide.classList.add("parti");try{localStorage.setItem("bataille-aide3d","1");}catch(e){}}};
  if(aide){try{if(localStorage.getItem("bataille-aide3d"))aide.classList.add("parti");}catch(e){}}
  c.addEventListener("contextmenu",e=>e.preventDefault());
  c.addEventListener("pointerdown",e=>{
    doigts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{c.setPointerCapture(e.pointerId);}catch(x){}
    if(doigts.size===1){geste={t:"un",x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,bouge:e.button===2};tir=e.button===0;survol=caseSous(e);}
    else{geste={t:"deux",m:mesure()};tir=false;}
  });
  c.addEventListener("pointermove",e=>{
    if(!doigts.has(e.pointerId)){survol=caseSous(e);return;}
    doigts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(!geste)return;
    if(geste.t==="un"&&doigts.size===1){
      if(!geste.bouge&&Math.hypot(e.clientX-geste.x0,e.clientY-geste.y0)>12){geste.bouge=true;tir=false;survol=null;cacherAide();}
      if(!geste.bouge){survol=caseSous(e);return;}
      VUE.az-=(e.clientX-geste.x)*.005;VUE.el+=(e.clientY-geste.y)*.006;geste.x=e.clientX;geste.y=e.clientY;appliquerVue();}
    else if(geste.t==="deux"&&doigts.size>=2){
      const m=mesure(),a=geste.m;cacherAide();survol=null;
      VUE.zoom*=a.d/m.d;let da=m.ang-a.ang;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;VUE.az-=da;
      // glisser les deux doigts : la mer suit les doigts
      const r=hote?hote.getBoundingClientRect():{height:600},d=camera.position.distanceTo(cam.cible||camera.position);
      const f=d*2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/(r.height||600),dx=(m.mx-a.mx)*f,dy=(m.my-a.my)*f;
      const el=Math.max(.5,Math.sin(elevation())),ca=Math.cos(VUE.az),sa=Math.sin(VUE.az);
      VUE.px+=-dx*ca-dy/el*sa;VUE.pz+=dx*sa-dy/el*ca;
      geste.m=m;appliquerVue();}
  });
  const fin=e=>{if(!doigts.has(e.pointerId))return;doigts.delete(e.pointerId);
    if(e.type==="pointerup"&&tir&&!doigts.size){tir=false;const c2=caseSous(e);if(c2!=null&&window.NB)NB.viser(c2);}
    if(!doigts.size){if(geste&&geste.bouge!==false)vueGarder();geste=null;}
    else if(doigts.size===1){const p=[...doigts.values()][0];geste={t:"un",x:p.x,y:p.y,x0:p.x,y0:p.y,bouge:true};}
  };
  c.addEventListener("pointerup",fin);c.addEventListener("pointercancel",fin);
  c.addEventListener("wheel",e=>{e.preventDefault();VUE.zoom*=Math.exp(e.deltaY*.0012);cacherAide();appliquerVue();vueGarder();},{passive:false});
  if(aide)setTimeout(cacherAide,9000);
}
function creerEau(){
  const g=new THREE.PlaneGeometry(220,220,180,180);g.rotateX(-Math.PI/2);
  const m=new THREE.ShaderMaterial({fog:true,
    uniforms:Object.assign({t:{value:0},profond:{value:new THREE.Color(0x0b4f86)},clair:{value:new THREE.Color(0x3aa0d8)},ciel:{value:new THREE.Color(0xcfe6f7)}},THREE.UniformsLib.fog),
    vertexShader:`uniform float t;varying vec3 vP;varying vec3 vN;
      #include <fog_pars_vertex>
      float h(vec2 p){return .05*sin(p.x*.9+t*1.3)+.04*sin(p.y*1.1+t*1.1)+.025*sin((p.x+p.y)*2.3+t*2.1);}
      void main(){vec3 p=position;p.y+=h(p.xz);
        float e=.05;vN=normalize(vec3(h(p.xz-vec2(e,0.))-h(p.xz+vec2(e,0.)),2.*e,h(p.xz-vec2(0.,e))-h(p.xz+vec2(0.,e))));
        vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`uniform float t;uniform vec3 profond,clair,ciel;varying vec3 vP;varying vec3 vN;
      #include <fog_pars_fragment>
      void main(){vec3 v=normalize(cameraPosition-vP);vec3 nn=normalize(vN);
        float f=pow(1.-max(dot(v,nn),0.),3.);vec3 c=mix(profond,clair,.35+.3*nn.x)+ciel*f*.55;
        vec3 l=normalize(vec3(-.5,.8,.3));float s=pow(max(dot(reflect(-l,nn),v),0.),90.);c+=vec3(1.,.95,.8)*s*.9;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`});
  return new THREE.Mesh(g,m);
}
/* quadrillage, lettres et chiffres d'une mer, peints sur une toile posée sur l'eau */
function creerPlateau(z0,teinte){
  const g=new THREE.Group();g.position.z=z0;
  const px=96,marge=.9,taille=n+2*marge,cv=document.createElement("canvas");cv.width=cv.height=Math.round(taille*px);
  const x=cv.getContext("2d"),o=marge*px;
  x.fillStyle=teinte;x.fillRect(o,o,n*px,n*px);
  x.strokeStyle="rgba(255,255,255,.55)";x.lineWidth=3;
  for(let i=0;i<=n;i++){x.beginPath();x.moveTo(o+i*px,o);x.lineTo(o+i*px,o+n*px);x.stroke();x.beginPath();x.moveTo(o,o+i*px);x.lineTo(o+n*px,o+i*px);x.stroke();}
  x.lineWidth=6;x.strokeStyle="rgba(255,255,255,.85)";x.strokeRect(o,o,n*px,n*px);
  x.fillStyle="#fff";x.font=`800 ${px*.5}px Nunito, sans-serif`;x.textAlign="center";x.textBaseline="middle";
  x.shadowColor="rgba(0,0,0,.6)";x.shadowBlur=8;
  for(let i=0;i<n;i++){x.fillText("ABCDEFGHIJ"[i],o+(i+.5)*px,o*.5);x.fillText(String(i+1),o*.5,o+(i+.5)*px);}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(taille,taille),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,fog:false}));
  m.rotation.x=-Math.PI/2;m.position.y=.17;m.renderOrder=1;g.add(m);
  scene.add(g);return g;
}
function posCase(c,cote){const x=c%n,y=Math.floor(c/n);return new THREE.Vector3(x-n/2+.5,0,(cote==="moi"?ecart:-ecart)+y-n/2+.5);}
function caseSous(e){
  const r=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);
  if(!ray.ray.intersectPlane(plan,tmpV))return null;
  const x=Math.floor(tmpV.x+n/2),y=Math.floor(tmpV.z+ecart+n/2);
  return x>=0&&y>=0&&x<n&&y<n?y*n+x:null;
}

/* ---------- Navires ---------- */
function navire(id,l){
  const src=modeles.getObjectByName(id);if(!src)return new THREE.Group();
  const o=src.clone(true);o.position.set(0,0,0);o.rotation.set(0,0,0);
  o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();}});
  // Le navire remplit 90 % de ses cases en longueur et ne déborde jamais de sa rangée en largeur
  // (le modèle du porte-avions est trop court, et un élargissement fixe faisait sortir les gros navires de la grille).
  const t=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  o.scale.set(l*.9/t.x,1.4,Math.min(2.1,.85/t.z)); // plus hauts et plus larges que nature, mais dans leurs cases
  const g=new THREE.Group();g.add(o);return g;
}
function poserNavire(nav,cote){
  const l=NB_TYPES[nav.t].l,g=navire((cote==="moi"?"fr_":"uk_")+nav.t,l);
  const a=posCase(nav.y*n+nav.x,cote);
  g.position.set(a.x+(nav.h?(l-1)/2:0),0,a.z+(nav.h?0:(l-1)/2));
  g.rotation.order="YXZ"; // x : gîte (le navire penche sur le côté), z : la proue se lève quand il coule
  g.rotation.y=nav.h?0:-Math.PI/2;
  g.userData={nav,cote,phase:Math.random()*6,coule:0,coulant:false};
  scene.add(g);return g;
}
function teinter(g,k){g.traverse(m=>{if(m.isMesh&&m.material.color){if(!m.userData.c0)m.userData.c0=m.material.color.clone();m.material.color.copy(m.userData.c0).multiplyScalar(k);}});}

/* ---------- Marques : bouées (à l'eau), feux (touché) ---------- */
const texRond=(()=>{const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d");const g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.4,"rgba(255,255,255,.6)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(c);return t;})();
function sprite(couleur,opacite,additif){return new THREE.Sprite(new THREE.SpriteMaterial({map:texRond,color:couleur,transparent:true,opacity:opacite,depthWrite:false,
  blending:additif?THREE.AdditiveBlending:THREE.NormalBlending,fog:false}));}
function bouee(p){
  const g=new THREE.Group();g.position.copy(p);
  const b=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.22,12),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5}));b.position.y=.1;g.add(b);
  const r=new THREE.Mesh(new THREE.RingGeometry(.24,.3,24),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}));
  r.rotation.x=-Math.PI/2;r.position.y=.1;g.add(r);g.userData.type="bouee";g.userData.phase=Math.random()*6;return g;
}
function feu(p){
  const g=new THREE.Group();g.position.copy(p);g.userData.type="feu";
  const flammes=[];for(let i=0;i<3;i++){const s=sprite(i?0xff7a1a:0xffd27a,.95,true);s.scale.setScalar(.5);flammes.push(s);g.add(s);}
  const fumees=[];for(let i=0;i<4;i++){const s=sprite(0x3a3a3a,.55,false);s.userData.t=i/4;fumees.push(s);g.add(s);}
  g.userData.flammes=flammes;g.userData.fumees=fumees;g.userData.phase=Math.random()*6;return g;
}
function epave(g){
  const l=NB_TYPES[g.userData.nav.t].l,e=new THREE.Group();e.position.copy(g.position).setY(0);e.rotation.y=g.rotation.y;e.userData.type="epave";
  const nappe=new THREE.Mesh(new THREE.CircleGeometry(.5,28),new THREE.MeshBasicMaterial({color:0x101418,transparent:true,opacity:.45,depthWrite:false}));
  nappe.rotation.x=-Math.PI/2;nappe.scale.set(l*.75+.4,.9,1);nappe.position.y=.1;e.add(nappe);
  const fumees=[];for(let i=0;i<7;i++){const s=sprite(i%2?0x2c2c2c:0x4a4a4a,.7,false);s.userData.t=i/7;s.userData.x=(Math.random()-.5)*(l-.6);fumees.push(s);e.add(s);}
  e.userData.fumees=fumees;e.userData.phase=Math.random()*6;return e;
}
function animerMarques(t,dt){
  for(const g of marques.children){const u=g.userData;
    if(u.type==="bouee"){g.position.y=.04*Math.sin(t*2+u.phase);}
    else if(u.type==="feu"){
      u.flammes.forEach((s,i)=>{const k=.45+.15*Math.sin(t*14+i*2+u.phase);s.scale.set(k*(1-i*.2),k*1.3,1);s.position.set(.06*Math.sin(t*9+i),.25+i*.08,0);});
      for(const s of u.fumees){s.userData.t=(s.userData.t+dt*.35)%1;const a=s.userData.t;s.position.set(.15*Math.sin(a*5+u.phase),.35+a*2.2,-a*.4);
        s.scale.setScalar(.35+a*1.2);s.material.opacity=.55*(1-a);}}
    else if(u.type==="epave"){
      for(const s of u.fumees){s.userData.t=(s.userData.t+dt*.18)%1;const a=s.userData.t;
        s.position.set(s.userData.x+.3*Math.sin(a*4+u.phase),.3+a*4.5,-a*.8);s.scale.setScalar(.5+a*2.4);s.material.opacity=.7*Math.sin(Math.PI*Math.min(1,a*1.15));}}
  }
}

/* ---------- Caméra ---------- */
function base(){ // distance et hauteur de la vue normale
  const asp=camera.aspect,v=THREE.MathUtils.degToRad(camera.fov);
  const r=(n/2+1.1)*1.05,hf=2*Math.atan(Math.tan(v/2)*asp),ang=Math.min(v,hf);
  return {d:r/Math.tan(ang/2)*1.02,el:asp<.9?Math.atan2(1.7,.55):Math.atan2(1.25,.8)}; // portrait : vue plus plongeante, la mer remplit l'écran
}
function elevation(){return Math.min(1.5,Math.max(.28,base().el+VUE.el));}
function pose(vue){
  const z=vue==="moi"?ecart:-ecart,b=base(),el=elevation();VUE.el=el-b.el;
  const r=b.d*VUE.zoom,cible=new THREE.Vector3(VUE.px,0,z+n*.04+VUE.pz);
  const dir=new THREE.Vector3(Math.sin(VUE.az)*Math.cos(el),Math.sin(el),Math.cos(VUE.az)*Math.cos(el));
  return {pos:cible.clone().addScaledVector(dir,r),cible};
}
function allerVers(vue,duree=.9){vueVoulue=vue;const p=pose(vue);
  if(MOINS||!cam.vers){cam.de=cam.vers=p;cam.t=1;placerCam(p);return;}
  cam.de={pos:camera.position.clone(),cible:cam.cible?cam.cible.clone():p.cible.clone()};cam.vers=p;cam.t=0;cam.duree=duree;}
function placerCam(p){camera.position.copy(p.pos);cam.cible=p.cible.clone();camera.lookAt(p.cible);}
function majBouton(){document.getElementById("bAutreMer").textContent=(vueForcee||vueVoulue)==="adv"?"Voir ma flotte":"Voir la mer ennemie";}
const attendre=s=>new Promise(r=>{if(cam.t>=1)return r();const f=()=>cam.t>=1?r():setTimeout(f,30);setTimeout(f,s?s*1000:0);});

/* ---------- Effets : missile, explosion, gerbe d'eau ---------- */
function missile(){
  const g=new THREE.Group(),blanc=new THREE.MeshStandardMaterial({color:0xe6e9ee,metalness:.3,roughness:.4});
  const corps=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.7,12),blanc);corps.rotation.z=-Math.PI/2;g.add(corps);
  const nez=new THREE.Mesh(new THREE.ConeGeometry(.07,.22,12),new THREE.MeshStandardMaterial({color:0xd23a3a,roughness:.4}));nez.rotation.z=-Math.PI/2;nez.position.x=.46;g.add(nez);
  const ail=new THREE.MeshStandardMaterial({color:0x59606b});
  for(let i=0;i<4;i++){const a=new THREE.Mesh(new THREE.BoxGeometry(.16,.02,.14),ail);a.position.x=-.28;a.rotation.x=i*Math.PI/2;a.translateZ(.09);g.add(a);}
  const fl=sprite(0xffa030,1,true);fl.scale.set(.5,.5,1);fl.position.x=-.45;g.add(fl);g.userData.flamme=fl;
  const lum=new THREE.PointLight(0xffa040,3,4);lum.position.x=-.5;g.add(lum);
  return g;
}
function particules(p,nb,{couleur,additif=false,vitesse=3,haut=2,taille=.4,vie=1,gravite=-6,opacite=1,disque=false}){
  for(let i=0;i<nb;i++){const s=sprite(couleur,opacite,additif);s.position.copy(p);
    const a=Math.random()*Math.PI*2,r=disque?vitesse*(.5+Math.random()*.5):vitesse*Math.random();
    effets.push({o:s,v:new THREE.Vector3(Math.cos(a)*r,haut*(.6+Math.random()*.8),Math.sin(a)*r),t:0,vie:vie*(.7+Math.random()*.6),taille,gravite,opacite});scene.add(s);}
}
function explosion(p,grand){
  const k=grand?1.7:1;
  const flash=new THREE.PointLight(0xffb050,30*k,10*k);flash.position.copy(p).y+=.6;scene.add(flash);effets.push({lum:flash,t:0,vie:.5,i0:30*k});
  particules(p.clone().setY(.3),grand?40:24,{couleur:0xffb030,additif:true,vitesse:2.2*k,haut:2.4*k,taille:.9*k,vie:.7,gravite:-3});
  particules(p.clone().setY(.3),grand?20:10,{couleur:0xfff0a0,additif:true,vitesse:1.2*k,haut:1.5*k,taille:1.3*k,vie:.35,gravite:0});
  particules(p.clone().setY(.4),grand?18:9,{couleur:0x2e2e2e,vitesse:.9*k,haut:1.6,taille:1.4*k,vie:2,gravite:.4,opacite:.75});
  particules(p.clone().setY(.3),grand?30:16,{couleur:0xffe2a0,additif:true,vitesse:4*k,haut:4,taille:.15,vie:1.1,gravite:-9}); // étincelles
  secousse=grand?.45:.25;
}
function gerbe(p){
  particules(p.clone().setY(.1),46,{couleur:0xeaf6ff,vitesse:.8,haut:4.2,taille:.35,vie:1.1,gravite:-8,opacite:.95});
  particules(p.clone().setY(.1),18,{couleur:0xffffff,vitesse:1.6,haut:1.2,taille:.5,vie:.8,gravite:-4,opacite:.8,disque:true});
  const r=new THREE.Mesh(new THREE.RingGeometry(.2,.32,32),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthWrite:false}));
  r.rotation.x=-Math.PI/2;r.position.copy(p).setY(.12);scene.add(r);effets.push({anneau:r,t:0,vie:1.2});
}
function animerEffets(dt){
  for(let i=effets.length-1;i>=0;i--){const e=effets[i];e.t+=dt;const a=e.t/e.vie;
    if(e.o){e.v.y+=e.gravite*dt;e.o.position.addScaledVector(e.v,dt);if(e.o.position.y<.05&&e.gravite<-1)e.o.position.y=.05;
      e.o.scale.setScalar(e.taille*(1+a*1.5));e.o.material.opacity=e.opacite*Math.max(0,1-a);}
    if(e.lum)e.lum.intensity=e.i0*Math.max(0,1-a);
    if(e.anneau){e.anneau.scale.setScalar(1+a*6);e.anneau.material.opacity=.9*(1-a);}
    if(e.fumee){e.fumee.scale.setScalar(.25+a*1.2);e.fumee.material.opacity=.6*(1-a);}
    if(a>=1){const o=e.o||e.lum||e.anneau||e.fumee;scene.remove(o);if(o.material)o.material.dispose();if(o.geometry&&o.geometry!==undefined&&e.anneau)o.geometry.dispose();effets.splice(i,1);}}
}
function vol(depart,arrivee,duree,surFin){
  return new Promise(res=>{
    const m=missile();m.scale.setScalar(1.7);scene.add(m);const h=3+depart.distanceTo(arrivee)*.32;
    const ctrl=depart.clone().add(arrivee).multiplyScalar(.5);ctrl.y+=h;
    let t=0,trace=0,siffle=false;const b=new THREE.Vector3(),d=new THREE.Vector3();
    m.userData.tick=dt=>{t=Math.min(1,t+dt/duree);const u=1-t;
      b.set(0,0,0).addScaledVector(depart,u*u).addScaledVector(ctrl,2*u*t).addScaledVector(arrivee,t*t);
      d.set(0,0,0).addScaledVector(ctrl.clone().sub(depart),2*u).addScaledVector(arrivee.clone().sub(ctrl),2*t).normalize();
      m.position.copy(b);m.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),d);
      m.userData.flamme.scale.setScalar(.4+Math.random()*.3);
      trace+=dt;if(trace>.016){trace=0;const s=sprite(0xdedede,.6,false);s.position.copy(b).addScaledVector(d,-.5);s.scale.setScalar(.25);scene.add(s);effets.push({fumee:s,t:0,vie:1.1});}
      if(t>.5&&!siffle){siffle=true;window.SON&&SON.sifflet(duree*.5);}
      if(t>=1){scene.remove(m);m.userData.tick=null;surFin();res();}};
    volants.push(m);
  });
}
let volants=[];

/* ---------- Boucle ---------- */
function boucle(){
  if(!actif)return;
  const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
  eau.material.uniforms.t.value=t;
  for(const cote of ["moi","adv"])for(const g of navires[cote]){const u=g.userData;
    if(u.coulant){u.coule=Math.min(1,u.coule+dt/3.4);}
    // il coule : il gîte d'abord, puis la poupe s'enfonce, la proue se lève, et il ne reste qu'une épave qui dépasse
    const s=u.coule,a=Math.min(1,s*2.2),b=s*s*(3-2*s),vit=MOINS?0:1-s;
    g.position.y=vit*.03*Math.sin(t*1.2+u.phase)-b*.36;
    g.rotation.x=a*a*.32+(MOINS?0:.02*vit*Math.sin(t*.9+u.phase));g.rotation.z=b*.24;
    if(u.coulant&&s>=1)u.coulant=false;}
  animerMarques(t,dt);animerEffets(dt);
  volants=volants.filter(m=>{if(m.userData.tick)m.userData.tick(dt);return !!m.userData.tick;});
  if(cam.t<1){cam.t=Math.min(1,cam.t+dt/cam.duree);const k=cam.t<.5?2*cam.t*cam.t:1-Math.pow(-2*cam.t+2,2)/2;
    camera.position.lerpVectors(cam.de.pos,cam.vers.pos,k);cam.cible=cam.de.cible.clone().lerp(cam.vers.cible,k);camera.lookAt(cam.cible);}
  else if(cam.vers)placerCam(cam.vers);
  if(secousse>0){secousse=Math.max(0,secousse-dt);const a=secousse*.6;camera.position.x+=(Math.random()-.5)*a;camera.position.y+=(Math.random()-.5)*a;}
  if(cadre){cadre.visible=!!cadre.userData.on;cadre.material.opacity=.55+.4*Math.sin(t*4);}
  if(survolMesh){const ok=cadre&&cadre.userData.on&&survol!=null&&!(etatCourant&&etatCourant.tirs[NB.MOI].has(survol));survolMesh.visible=ok;
    if(ok){survolMesh.position.copy(posCase(survol,"adv")).setY(.18);}}
  renderer.render(scene,camera);
}
let survolMesh=null;
function taille(){if(!hote||!actif)return;const r=hote.getBoundingClientRect();if(!r.width||!r.height)return;
  renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();
  const p=pose(vueVoulue);cam.vers=p;if(cam.t>=1)placerCam(p);}

/* ---------- Interface pour jeu.js ---------- */
const NB3D={ok:false,
  montrer(el){hote=el;if(renderer.domElement.parentNode!==el)el.prepend(renderer.domElement);actif=true;clock.getDelta();
    renderer.setAnimationLoop(boucle);requestAnimationFrame(taille);setTimeout(taille,60);},
  cacher(){actif=false;renderer.setAnimationLoop(null);},
  preparer(P,moi,e){
    for(const k of Object.keys(plateaux))scene.remove(plateaux[k]);
    for(const c of ["moi","adv"]){for(const g of navires[c])scene.remove(g);navires[c]=[];}
    marques.clear();
    n=NB_MERS[P.mer].n;ecart=n/2+1.8;
    plateaux.moi=creerPlateau(ecart,"rgba(40,90,160,.18)");plateaux.adv=creerPlateau(-ecart,"rgba(160,40,50,.14)");
    if(cadre)scene.remove(cadre);
    const pts=[[-n/2,-n/2],[n/2,-n/2],[n/2,n/2],[-n/2,n/2]].map(([x,z])=>new THREE.Vector3(x,.19,z-ecart));
    cadre=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xf5c542,transparent:true}));scene.add(cadre);
    if(!survolMesh){survolMesh=new THREE.Mesh(new THREE.PlaneGeometry(.94,.94),new THREE.MeshBasicMaterial({color:0xf5c542,transparent:true,opacity:.45,depthWrite:false}));
      survolMesh.rotation.x=-Math.PI/2;scene.add(survolMesh);}
    if(P.flottes[moi])navires.moi=P.flottes[moi].map(a=>poserNavire(a,"moi"));
    if(P.flottes[nbAutre(moi)])navires.adv=P.flottes[nbAutre(moi)].map(a=>{const g=poserNavire(a,"adv");g.visible=false;return g;});
    vueForcee=null;cam.vers=null;allerVers(e.tour===moi||!e.pret?"adv":"moi");majBouton();taille();
    this.maj(P,moi,e,{});
  },
  maj(P,moi,e,{vise,revele}={}){
    etatCourant=e;const lui=nbAutre(moi);
    marques.clear();
    for(const [r,cote] of [[moi,"adv"],[lui,"moi"]])for(const [c,t] of e.tirs[r]){const p=posCase(c,cote);
      if(t.touche)marques.add(feu(p));else marques.add(bouee(p));}
    navires.adv.forEach((g,i)=>{const c=e.coules[moi].includes(i);g.visible=c||!!revele;if(c&&!g.userData.coulant){g.userData.coule=1;teinter(g,.6);}if(!c&&revele)teinter(g,.8);});
    navires.moi.forEach((g,i)=>{if(e.coules[lui].includes(i)&&!g.userData.coulant){g.userData.coule=1;teinter(g,.45);}});
    navires.adv.forEach((g,i)=>{if(e.coules[moi].includes(i))marques.add(epave(g));});
    navires.moi.forEach((g,i)=>{if(e.coules[lui].includes(i))marques.add(epave(g));});
    if(cadre)cadre.userData.on=!!vise&&(vueForcee||vueVoulue)==="adv";
    // la caméra suit le tour, sauf si l'enfant a choisi une vue (jusqu'au prochain changement de tour)
    const voulue=e.gagnant?(e.gagnant===moi?"adv":"moi"):e.tour===moi?"adv":"moi";
    if(this._tour!==e.tour){this._tour=e.tour;vueForcee=null;}
    if(!vueForcee&&voulue!==vueVoulue&&e.pret)allerVers(voulue);
    majBouton();
  },
  async tir(coup,moi,impact,e){
    const cote=coup.r===moi?"adv":"moi";
    vueForcee=null;if(vueVoulue!==cote){allerVers(cote,.7);await attendre(.1);}
    if(cadre)cadre.userData.on=false;
    const arrivee=posCase(coup.c,cote).setY(.15);let depart;
    if(coup.r===moi){const vivants=navires.moi.filter(g=>g.userData.coule<1);const g=vivants[Math.floor(Math.random()*vivants.length)]||navires.moi[0];
      depart=g?g.position.clone().setY(.4):new THREE.Vector3(0,.3,ecart);}
    else depart=new THREE.Vector3((Math.random()-.5)*n*.8,.2,-ecart+(Math.random()-.5)*n*.6);
    const dist=depart.distanceTo(arrivee),duree=Math.min(2.3,1.2+dist*.045);
    await vol(depart,arrivee,duree,()=>{
      if(coup.touche){explosion(arrivee,coup.coule);marques.add(feu(arrivee.clone().setY(0)));}else{gerbe(arrivee);marques.add(bouee(arrivee.clone().setY(0)));}
      impact();});
    if(coup.coule){const g=(cote==="adv"?navires.adv:navires.moi)[coup.nav];
      if(g){g.visible=true;g.userData.coule=0;g.userData.coulant=true;teinter(g,cote==="moi"?.45:.6);
        const c=g.position.clone(),l=NB_TYPES[g.userData.nav.t].l,axe=new THREE.Vector3(1,0,0).applyAxisAngle(new THREE.Vector3(0,1,0),g.rotation.y);
        marques.add(epave(g));
        setTimeout(()=>explosion(c.clone().setY(.2),true),450);
        // gerbes et remous le long de la coque pendant qu'il s'enfonce
        for(let k=0;k<5;k++)setTimeout(()=>gerbe(c.clone().addScaledVector(axe,(Math.random()-.5)*(l-.4))),1100+k*420);
        secousse=.35;
        await new Promise(r=>setTimeout(r,3400));}}
    else await new Promise(r=>setTimeout(r,coup.touche?900:700));
  }
};

if(webgl()){
  init();
  new GLTFLoader().load("modeles/flotte.glb",g=>{modeles=g.scene;NB3D.ok=true;window.NB3D=NB3D;dispatchEvent(new Event("nb3d-pret"));},
    undefined,e=>{console.warn("flotte 3D indisponible",e);});
}
