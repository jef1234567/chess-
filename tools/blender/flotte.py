"""Prépare les navires de la bataille navale : bataille/modeles/flotte.glb (vue 3D)
et bataille/images/<id>.webp (navires vus de dessus, pour la vue 2D).

Les modèles viennent de Sketchfab (licence CC BY 4.0, auteurs cités dans le README).
Ils ne sont pas gardés dans le dépôt : les télécharger au format glb dans
tools/blender/source/navires/<id>.glb (le dossier est ignoré par git), par exemple :
  curl -H "Authorization: Token $SKETCHFAB_TOKEN" https://api.sketchfab.com/v3/models/<uid>/download
puis télécharger l'adresse « glb » de la réponse.

Lancement (Blender 4 ou 5) :
  blender --background --python tools/blender/flotte.py
ou, avec le module Python « bpy » :
  python3 -I tools/blender/flotte.py

Sortie : une case mesure 1. Chaque navire est un objet nommé <id> (ex. « fr_PA »),
centré sur l'origine, proue vers +x, ligne de flottaison à z=0 (y=0 dans three.js).
"""
import bpy, math, os
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
SOURCES = os.path.join(ICI, "source", "navires")
RACINE = os.path.join(ICI, "..", "..", "bataille")
SORTIE = os.path.join(RACINE, "modeles", "flotte.glb")
IMAGES = os.path.join(RACINE, "images")

# id : (uid Sketchfab, auteur, nom, longueur en cases, part de la hauteur sous l'eau,
#       demi-tour (proue vers -x à l'origine), faces max)
NAVIRES = {
    "fr_PA": ("4ed9674d1adf406bb1b358dd4a8c93a1", "MirzaArrafiERV_45", "Charles De Gaulle Aircraft Carrier", 5, .16, True, 5000),
    "fr_PH": ("200f78ee68b44788833f097b88d5aad3", "MirzaArrafiERV_45", "MISTRAL CLASS LHD", 4, .16, True, 4500),
    "fr_FR": ("adada1b987fa489eb37087b6a7dca1b2", "ammar_ssr", "Gowind 3100 frigate", 3, .14, True, 4000),
    "fr_SM": ("16c5df26f1634177bbdb7d672f1e1ce2", "matteomansion", "Submarine : Le Triomphant", 3, .55, True, 2500),
    "fr_PT": ("9582af31655d43ddbb0d3d2af9a037eb", "S1Priv", "Lowpoly Uss hurricane (PC-3)", 2, .14, False, 3000),
    "uk_PA": ("b7394547685749ae9e1c48afe29586ab", "MirzaArrafiERV_45", "HMS Queen Elizabeth R08 Aircraft Carrier", 5, .16, False, 5000),
    "uk_PH": ("a471949e73d04c838416fca2f7813c8e", "MirzaArrafiERV_45", "TYPE-45 DESTROYER CLASS", 4, .14, True, 4500),
    "uk_FR": ("630e1ca50133477f855ce6422a3763b9", "MirzaArrafiERV_45", "TYPE-23 CLASS FRIGATE", 3, .14, True, 4000),
    "uk_SM": ("806c645990fc4157a10eda10bc4e1895", "hrd4588", "HMS Vanguard S28", 3, .55, True, 2500),
    "uk_PT": ("c395352ef9ec4985b53b015e6b395cdd", "zaklloyd", "HMS Clyde", 2, .14, False, 3000),
}
REMPLISSAGE = .9      # le navire occupe 90 % de ses cases en longueur
LARGEUR_MAX = .8      # et au plus 80 % d'une case en largeur
TEXTURE_MAX = 512     # côté maximal des textures (tablette)


def objets_maillage():
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


def importer(ident, longueur, sous_eau, demi_tour, faces_max):
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SOURCES, ident + ".glb"))
    neufs = [o for o in bpy.data.objects if o not in avant]
    maillages = [o for o in neufs if o.type == "MESH"]
    # on fige les transformations de toute la hiérarchie, puis on fusionne en un seul objet
    for o in maillages:
        m = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = m
    for o in neufs:
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in maillages:
        o.select_set(True)
    bpy.context.view_layer.objects.active = maillages[0]
    if len(maillages) > 1:
        bpy.ops.object.join()
    nav = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    nav.name = ident
    me = nav.data
    # longueur sur x
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
    if max(ys) - min(ys) > max(xs) - min(xs):
        me.transform(Matrix.Rotation(math.radians(-90), 4, "Z"))
    if demi_tour:
        me.transform(Matrix.Rotation(math.pi, 4, "Z"))
    # échelle et position
    co = [v.co for v in me.vertices]
    mn = Vector((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co)))
    mx = Vector((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
    taille = mx - mn
    k = min(longueur * REMPLISSAGE / taille.x, LARGEUR_MAX / taille.y)
    centre = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z + taille.z * sous_eau))
    me.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-centre))
    # simplification
    nb = len(me.polygons)
    if nb > faces_max:
        d = nav.modifiers.new("simplifier", "DECIMATE")
        d.ratio = faces_max / nb
        bpy.ops.object.modifier_apply(modifier=d.name)
    print(f"{ident}: {nb} -> {len(me.polygons)} faces, échelle {k:.4g}")
    return nav


def nettoyer_materiaux():
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        lie = bsdf.inputs["Base Color"].is_linked
        if not lie:
            c = bsdf.inputs["Base Color"].default_value
            if c[0] > .85 and c[1] > .85 and c[2] > .85:  # blanc pur (frégate Gowind sans texture) : gris marine
                bsdf.inputs["Base Color"].default_value = (.55, .58, .62, 1)
    for img in bpy.data.images:
        if img.size[0] > TEXTURE_MAX or img.size[1] > TEXTURE_MAX:
            r = TEXTURE_MAX / max(img.size)
            img.scale(max(1, int(img.size[0] * r)), max(1, int(img.size[1] * r)))


def rendre_vues_dessus(navires):
    """Une image vue de dessus par navire (96 pixels par case), fond transparent."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 24
    sc.cycles.use_denoising = False
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 85
    sc.render.image_settings.color_mode = "RGBA"
    monde = bpy.data.worlds.new("ciel")
    sc.world = monde
    monde.use_nodes = True
    monde.node_tree.nodes["Background"].inputs[0].default_value = (.85, .9, 1, 1)
    soleil = bpy.data.objects.new("soleil", bpy.data.lights.new("soleil", "SUN"))
    soleil.data.energy = 3.5
    soleil.rotation_euler = (math.radians(25), math.radians(10), 0)
    sc.collection.objects.link(soleil)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.location = (0, 0, 20)
    cam.rotation_euler = (0, 0, 0)
    os.makedirs(IMAGES, exist_ok=True)
    for nav in navires:
        for o in navires:
            o.hide_render = o is not nav
        L = NAVIRES[nav.name][3]
        cam.data.ortho_scale = L
        sc.render.resolution_x = 96 * L
        sc.render.resolution_y = 96
        sc.render.filepath = os.path.join(IMAGES, nav.name + ".webp")
        bpy.ops.render.render(write_still=True)
    for o in navires:
        o.hide_render = False


bpy.ops.wm.read_factory_settings(use_empty=True)
navires = [importer(i, *v[3:]) for i, v in NAVIRES.items()]
nettoyer_materiaux()
for n, nav in enumerate(navires):  # posés côte à côte pour l'export (le jeu les replace)
    nav.location = (0, 0, 0)
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=SORTIE, export_format="GLB", use_selection=True,
                          export_image_format="WEBP", export_image_quality=80,
                          export_apply=True, export_yup=True, export_animations=False)
rendre_vues_dessus(navires)
print("Écrit :", SORTIE)
