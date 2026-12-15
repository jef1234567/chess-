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
"""
import bpy, math, os
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(ICI, "source", "chess.fbx")
SORTIE = os.path.join(ICI, "..", "..", "models", "plateau.glb")
CASE = 286.9 / 8          # largeur d'une case dans le FBX (zone de jeu de -143,45 à 143,45)
DESSUS = -8.45            # hauteur du dessus des cases dans le FBX
MAX_SOMMETS = 5000        # au-delà, on simplifie (tablette)

# couleur (r, v, b), métal, rugosité
COULEURS = {
    "white":   ((0.93, 0.89, 0.80), 0.0, 0.35),
    "black":   ((0.035, 0.03, 0.04), 0.0, 0.30),
    "Coppper": ((0.80, 0.42, 0.24), 1.0, 0.32),
    "gold":    ((0.95, 0.70, 0.30), 1.0, 0.28),
    "light":   ((0.80, 0.62, 0.40), 0.0, 0.45),
    "dark":    ((0.25, 0.12, 0.05), 0.0, 0.45),
    "Shedua":  ((0.33, 0.16, 0.07), 0.0, 0.50),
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
    if len(ob.data.vertices) > MAX_SOMMETS:
        d = ob.modifiers.new("simplifier", "DECIMATE")
        d.ratio = MAX_SOMMETS / len(ob.data.vertices)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=d.name)

assert len(gardes) == 12, sorted(gardes)
for ob in bpy.data.objects:
    ob.select_set(True)
    print(ob.name, len(ob.data.vertices), [m.name for m in ob.data.materials])
bpy.ops.export_scene.gltf(filepath=os.path.normpath(SORTIE), export_format="GLB", use_selection=True,
                          export_yup=True, export_apply=True, export_normals=True, export_texcoords=False)
print("écrit", os.path.normpath(SORTIE), os.path.getsize(SORTIE))
