"""Convertit le jeu d'échecs fourni (tools/blender/source/chess.fbx : plateau + 32 pièces)
en models/plateau.glb, prêt pour js/board3d.js.

Lancement (Blender 4 ou 5) :
  blender --background --python tools/blender/plateau.py
ou, avec le module Python « bpy » :
  python3 tools/blender/plateau.py

Sortie : une case mesure 1, le dessus des cases est à z=0.
- « Plateau » : cadre et cases, centré, la case a1 (sombre) en bas à gauche vu des Blancs.
- wK, wQ, wR, wB, wN, wP, bK, … : une pièce de chaque sorte et couleur, posée sur z=0,
  centrée sur l'origine ; les cavaliers regardent vers +x (comme dans pieces.py).
Les matériaux du FBX n'ont pas de couleur (textures absentes) : on les règle ici.
Lot 24, ajouts au modèle de Flo (formes et veines dans sculpture.py) : vraie tête de cheval sur le socle
du cavalier, couronne fermée et croix à quatre branches du roi, entaille du fou doublée de cuivre, veines de
l'ivoire et de l'ébène, ombres cuites dans les sommets.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import sculpture
SOURCE = os.path.join(ICI, "source", "chess.fbx")
SORTIE = os.path.join(ICI, "..", "..", "models", "plateau.glb")
CASE = 286.9 / 8          # largeur d'une case dans le FBX (zone de jeu de -143,45 à 143,45)
DESSUS = -8.45            # hauteur du dessus des cases dans le FBX
# triangles gardés par pièce (tablette) : au-delà, on simplifie
MAX_TRIANGLES = {"K": 9000, "Q": 8500, "B": 5500, "N": 10200, "R": 5000, "P": 3400}
COL_CAVALIER = .40        # hauteur où la tête de cheval remplace celle du modèle

# couleur (r, v, b), métal, rugosité
COULEURS = {
    "white":   ((0.93, 0.89, 0.80), 0.0, 0.35),
    "black":   ((0.035, 0.03, 0.04), 0.0, 0.34),
    "Coppper": ((0.80, 0.36, 0.18), 1.0, 0.24),
    "gold":    ((0.95, 0.70, 0.30), 1.0, 0.26),
    "light":   ((0.80, 0.62, 0.40), 0.0, 0.45),
    "dark":    ((0.25, 0.12, 0.05), 0.0, 0.45),
    "Shedua":  ((0.33, 0.16, 0.07), 0.0, 0.50),
}

# matières veinées : couleur claire, couleur foncée (sRVB), graine, nombre de veines
VEINES = {
    "white": ((0.965, 0.930, 0.850), (0.905, 0.840, 0.725), 3, 14),
    "black": ((0.170, 0.150, 0.165), (0.235, 0.185, 0.175), 11, 18),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SOURCE)

for m in bpy.data.materials:
    c, metal, rug = COULEURS[m.name]
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"):
            nt.nodes.remove(n)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rug
    if m.name in VEINES:
        im = nt.nodes.new("ShaderNodeTexImage")
        im.image = sculpture.texture_veinee(m.name, *VEINES[m.name])
        nt.links.new(im.outputs["Color"], p.inputs["Base Color"])

def appliquer_transfo(ob):
    ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix.Identity(4)

def boite(ob):
    vs = [v.co for v in ob.data.vertices]
    return (Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))),
            Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))))

for ob in bpy.data.objects:
    appliquer_transfo(ob)

# Les Blancs sont du côté +y dans le FBX : demi-tour pour les mettre côté -y (vers le joueur).
demi = Matrix.Rotation(math.pi, 4, "Z")
echelle = Matrix.Scale(1 / CASE, 4)
for ob in bpy.data.objects:
    ob.data.transform(Matrix.Translation((0, 0, -DESSUS)))
    ob.data.transform(echelle @ demi)

HAUTEURS = {"P": 49.5, "R": 52.7, "B": 69.2, "Q": 74.8, "K": 87.0, "N": 46.5}
gardes = {}
for ob in list(bpy.data.objects):
    if ob.name == "Plane":
        # quart de tour : la case a1 (en bas à gauche) doit être sombre
        ob.name = "Plateau"; ob.data.transform(Matrix.Rotation(math.pi / 2, 4, "Z")); continue
    mn, mx = boite(ob)
    h = (mx.z - mn.z) * CASE
    t = min(HAUTEURS, key=lambda k: abs(HAUTEURS[k] - h))
    coul = "w" if (mn.y + mx.y) / 2 < 0 else "b"
    nom = coul + t
    if nom in gardes:
        bpy.data.objects.remove(ob, do_unlink=True); continue
    gardes[nom] = ob; ob.name = nom
    # centrer sur l'origine, base à z=0
    c = (mn + mx) / 2
    ob.data.transform(Matrix.Translation((-c.x, -c.y, -mn.z)))
    if t == "N":
        # tête : sommets du haut ; le museau est du côté où la tête dépasse le plus
        hz = (mx.z - mn.z)
        haut = [v.co for v in ob.data.vertices if v.co.z > hz * .6]
        g = sum(haut, Vector()) / len(haut)
        ang = math.atan2(g.y, g.x)
        ob.data.transform(Matrix.Rotation(-ang, 4, "Z"))
        # recentrer le socle après rotation
        mn, mx = boite(ob)
        socle = [v.co for v in ob.data.vertices if v.co.z < hz * .1]
        cx = (min(v.x for v in socle) + max(v.x for v in socle)) / 2
        cy = (min(v.y for v in socle) + max(v.y for v in socle)) / 2
        ob.data.transform(Matrix.Translation((-cx, -cy, 0)))

assert len(gardes) == 12, sorted(gardes)


# ---------- Retouches du modèle (lot 24) ----------
def materiau(ob, metal):
    return next(m for m in ob.data.materials if (m.name in ("Coppper", "gold")) == metal)

def joindre(ob, autres):
    with bpy.context.temp_override(active_object=ob, object=ob, selected_editable_objects=[ob, *autres], selected_objects=[ob, *autres]):
        bpy.ops.object.join()

def modifier(ob, sorte, **reglages):
    d = ob.modifiers.new(sorte, sorte)
    for k, v in reglages.items():
        setattr(d, k, v)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=d.name)

def simplifier(ob, triangles):
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > triangles:
        modifier(ob, "DECIMATE", ratio=triangles / n)

def objet(nom, bm, mat):
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    ob = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(ob)
    return ob

def tete_de_cheval(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, COL_CAVALIER), plane_no=(0, 0, 1), clear_outer=True)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(ob.data); bm.free()
    simplifier(ob, 2600)
    parties = sculpture.cavalier(materiau(ob, False), materiau(ob, True))
    simplifier(parties[0], 4400); simplifier(parties[1], 2900); simplifier(parties[2], 240)
    for p in parties:  # tête un peu plus grande que nature : on la reconnaît de loin
        p.data.transform(Matrix.Translation((0, 0, COL_CAVALIER)) @ Matrix.Diagonal((1.1, 1.06, 1.1, 1)) @ Matrix.Translation((0, 0, -COL_CAVALIER)))
    joindre(ob, parties)

def couronne_du_roi(ob):
    """Croix à quatre branches et arceaux : le roi se reconnaît aussi vu de dessus."""
    me, metal = ob.data, materiau(ob, True)
    bm = bmesh.new(); bm.from_mesh(me)
    reste, iles = set(bm.verts), []
    while reste:
        pile = [reste.pop()]; ile = list(pile)
        while pile:
            for e in pile.pop().link_edges:
                for v in e.verts:
                    if v in reste:
                        reste.remove(v); pile.append(v); ile.append(v)
        iles.append(ile)
    croix = next(i for i in iles if min(v.co.z for v in i) > 2.05 and max(v.co.z for v in i) < 2.4)
    boule = next(i for i in iles if min(v.co.z for v in i) > 2.3)
    bas = min(v.co.z for v in croix); haut = max(v.co.z for v in croix)
    for v in croix:
        v.co = Vector((v.co.x * 1.35, v.co.y * 1.5, bas + (v.co.z - bas) * 1.18))
    for v in boule:
        v.co.z += (haut - bas) * .18
    faces = list({f for v in croix for f in v.link_faces})
    double = bmesh.ops.duplicate(bm, geom=croix + list({e for f in faces for e in f.edges}) + faces)["geom"]
    bmesh.ops.rotate(bm, verts=[g for g in double if isinstance(g, bmesh.types.BMVert)], cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Z"))
    bm.to_mesh(me)
    # profil du dessus de la tête (rayon → hauteur), pour y poser les arceaux
    from mathutils.bvhtree import BVHTree
    arbre = BVHTree.FromBMesh(bm)
    z = lambda x, y: arbre.ray_cast(Vector((x, y, 2.09)), Vector((0, 0, -1)))[0].z
    rayon = max(math.hypot(v.co.x, v.co.y) for v in bm.verts if v.co.z > 1.8)
    bm.free()
    ajouts = []
    arc = bmesh.new()
    for k in range(4):
        a = k * math.pi / 2; c, s = math.cos(a), math.sin(a); rangs = []
        for i in range(9):
            r = .07 + (rayon - .012 - .07) * i / 8
            h = z(r * c, r * s)
            rangs.append([arc.verts.new((r * c - e * s, r * s + e * c, h + dz)) for e, dz in ((-.034, -.02), (-.026, .016), (0, .026), (.026, .016), (.034, -.02))])
        for p, q in zip(rangs, rangs[1:]):
            for j in range(4):
                arc.faces.new((p[j], q[j], q[j + 1], p[j + 1]))
        arc.faces.new(rangs[-1])
    ajouts.append(objet("arceaux", arc, metal))
    bpy.ops.mesh.primitive_torus_add(major_radius=rayon - .004, minor_radius=.024, major_segments=48, minor_segments=8,
                                     location=(0, 0, z(rayon - .012, 0) - .004))
    cercle = bpy.context.object; cercle.data.materials.append(metal); appliquer_transfo(cercle); ajouts.append(cercle)
    joindre(ob, ajouts)

def mitre_du_fou(ob):
    """L'entaille de la mitre existe dans le modèle de Flo : on la double de métal et on la tourne vers le joueur."""
    metal = [m.name for m in ob.data.materials].index(materiau(ob, True).name)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
    mitre = {f for f in bm.faces if f.material_index != metal and 1.3 < f.calc_center_median().z < 1.84}
    # départ : les faces tournées vers l'axe de la pièce ; on s'étend jusqu'aux arêtes vives de l'entaille
    vers_axe = lambda f: f.normal.dot(Vector((*f.calc_center_median().xy, 0)).normalized()) < -.15
    pile = [f for f in mitre if vers_axe(f)]
    entaille = set(pile)
    while pile:
        for e in pile.pop().edges:
            if len(e.link_faces) == 2 and e.calc_face_angle() < math.radians(30):
                for f in e.link_faces:
                    if f in mitre and f not in entaille:
                        entaille.add(f); pile.append(f)
    # la paroi du haut est l'autre côté du pli : ses faces sont en retrait du profil de la mitre
    cote = 1 if sum(f.calc_center_median().y for f in entaille) > 0 else -1
    profil = sorted((v.co.z, v.co.xy.length) for v in bm.verts if v.co.y * cote < -.02 and v.co.z > 1.25)
    def rayon(z):
        return max(r for h, r in profil if abs(h - z) < .012) if any(abs(h - z) < .012 for h, r in profil) else 9
    profonds = [f for f in mitre - entaille if f.calc_center_median().y * cote > 0 and f.calc_center_median().z < 1.75
                and f.calc_center_median().xy.length < .7 * rayon(f.calc_center_median().z) < 6]
    pile = list(profonds); entaille |= set(pile)
    while pile:
        for e in pile.pop().edges:
            if len(e.link_faces) == 2 and e.calc_face_angle() < math.radians(30):
                for f in e.link_faces:
                    if f in mitre and f not in entaille:
                        entaille.add(f); pile.append(f)
    print("entaille du fou :", len(entaille), "faces sur", len(mitre), "côté", cote)
    assert 0 < len(entaille) < .5 * len(mitre)
    for f in entaille:
        f.material_index = metal
    bm.to_mesh(ob.data); bm.free()
    ob.data.transform(Matrix.Rotation(math.radians(-90 * cote - 35), 4, "Z"))

RETOUCHES = {"N": tete_de_cheval, "K": couronne_du_roi, "B": mitre_du_fou}
for nom, ob in gardes.items():
    me = ob.data
    if me.has_custom_normals:
        with bpy.context.temp_override(active_object=ob, object=ob, mesh=me):
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
    if nom[1] in RETOUCHES:
        RETOUCHES[nom[1]](ob)
    simplifier(ob, MAX_TRIANGLES[nom[1]])
    me = ob.data
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(70 if nom[1] == "N" else 38))
    # veines : la pièce est taillée dans un bloc, le fil est vertical
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name="veines")
    for b in me.loops:
        c = me.vertices[b.vertex_index].co
        uv.data[b.index].uv = (.5 + .8 * c.x + .6 * c.y, c.z / 2.6)
    sculpture.cuire_ombres(ob)

plat = bpy.data.objects["Plateau"].data
while plat.uv_layers:
    plat.uv_layers.remove(plat.uv_layers[0])
for ob in bpy.data.objects:
    ob.select_set(True)
    print(ob.name, len(ob.data.vertices), sum(len(p.vertices) - 2 for p in ob.data.polygons), [m.name for m in ob.data.materials])
bpy.ops.export_scene.gltf(filepath=os.path.normpath(SORTIE), export_format="GLB", use_selection=True,
                          export_yup=True, export_apply=True, export_normals=True, export_texcoords=True,
                          export_vertex_color="ACTIVE", export_image_format="JPEG", export_image_quality=88)
print("écrit", os.path.normpath(SORTIE), os.path.getsize(SORTIE))
