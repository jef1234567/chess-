"""Modélise les six pièces d'échecs dans Blender et les exporte en models/pieces.glb.

Lancement (Blender 4 ou 5) :
  blender --background --python tools/blender/pieces.py
ou, sans interface, avec le module Python « bpy » :
  python3 tools/blender/pieces.py
Unité : une case mesure 1. Chaque pièce est un objet nommé K, Q, R, B, N ou P, posé sur z=0,
sans matériau (les couleurs sont données par js/board3d.js).
"""
import bpy, bmesh, math, os
from mathutils import Vector

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "models", "pieces.glb")

def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def tour_de_potier(nom, profil, pas=40):
    """Profil (rayon, hauteur) du bas vers le haut, tourné autour de l'axe vertical."""
    me = bpy.data.meshes.new(nom); bm = bmesh.new()
    anneaux = []
    for i in range(pas):
        a = 2 * math.pi * i / pas
        anneaux.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in profil])
    n = len(profil)
    for i in range(pas):
        A, Bn = anneaux[i], anneaux[(i + 1) % pas]
        for j in range(n - 1):
            bm.faces.new((A[j], Bn[j], Bn[j + 1], A[j + 1]))
    # fonds : bas et haut fermés
    bm.faces.new([anneaux[i][0] for i in reversed(range(pas))])
    if profil[-1][0] > 1e-4:
        bm.faces.new([anneaux[i][-1] for i in range(pas)])
    bm.normal_update(); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(ob)
    return ob

def lisse(ob, angle=40):
    for p in ob.data.polygons: p.use_smooth = True
    if hasattr(ob.data, "set_sharp_from_angle"):
        ob.data.set_sharp_from_angle(angle=math.radians(angle))
    else:
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))

def appliquer(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

def soustraire(ob, outil):
    m = ob.modifiers.new("trou", "BOOLEAN"); m.operation = "DIFFERENCE"; m.object = outil; m.solver = "EXACT"
    appliquer(ob); bpy.data.objects.remove(outil, do_unlink=True)

def unir(ob, autre):
    m = ob.modifiers.new("union", "BOOLEAN"); m.operation = "UNION"; m.object = autre; m.solver = "EXACT"
    appliquer(ob); bpy.data.objects.remove(autre, do_unlink=True)

def cube(dim, pos, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=rot)
    ob = bpy.context.active_object; ob.scale = dim
    bpy.ops.object.transform_apply(scale=True, rotation=True, location=True); return ob

def sphere(r, pos):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=pos, segments=20, ring_count=12)
    return bpy.context.active_object

# Socle commun : un pied large et bombé, comme les pièces de tournoi.
def socle(r=0.36):
    return [(0, 0), (r, 0), (r, .035), (r * .97, .06), (r * .86, .075), (r * .82, .11), (r * .70, .125)]

def pion():
    p = socle(.30) + [(.20, .14), (.15, .17), (.12, .30), (.17, .32), (.17, .34), (.10, .36)]
    p += [(.12 * math.sin(a), .47 + .12 * -math.cos(a)) for a in [i * math.pi / 8 for i in range(1, 9)]]
    return tour_de_potier("P", p)

def tour():
    p = socle(.34) + [(.25, .15), (.21, .20), (.19, .46), (.24, .48), (.25, .53), (.25, .64), (.17, .64), (.17, .58), (0, .58)]
    ob = tour_de_potier("R", p)
    for i in range(3):  # créneaux
        a = i * math.pi / 3
        soustraire(ob, cube((.6, .08, .12), (0, 0, .64), (0, 0, a)))
    return ob

def fou():
    p = socle(.33) + [(.22, .15), (.16, .19), (.12, .42), (.19, .45), (.19, .48), (.11, .50)]
    p += [(.15 * math.sin(a) * (1 - .35 * (1 - math.cos(a))), .62 - .13 * math.cos(a)) for a in [i * math.pi / 10 for i in range(1, 10)]]
    p += [(.04, .76), (.05, .79), (.04, .82), (0, .83)]
    ob = tour_de_potier("B", p)
    soustraire(ob, cube((.04, .4, .16), (.06, 0, .66), (0, math.radians(-35), 0)))  # entaille de la mitre
    return ob

def dame():
    p = socle(.37) + [(.25, .15), (.17, .20), (.12, .52), (.20, .55), (.20, .58), (.13, .61), (.16, .74), (.22, .84), (.21, .86), (.12, .86), (.09, .90), (0, .90)]
    ob = tour_de_potier("Q", p)
    for i in range(8):  # couronne de perles
        a = i * math.pi / 4
        unir(ob, sphere(.035, (.205 * math.cos(a), .205 * math.sin(a), .875)))
    unir(ob, sphere(.055, (0, 0, .95)))
    return ob

def roi():
    p = socle(.38) + [(.26, .15), (.18, .20), (.13, .56), (.21, .59), (.21, .62), (.14, .65), (.19, .84), (.18, .87), (.08, .89), (0, .89)]
    ob = tour_de_potier("K", p)
    unir(ob, cube((.06, .06, .22), (0, 0, .98)))
    unir(ob, cube((.17, .06, .06), (0, 0, 1.01)))
    return ob

def cavalier():
    # Silhouette de la tête de cheval (vue de côté, le museau vers +x), extrudée puis biseautée.
    s = [(-.20, 0), (.20, 0), (.20, .10), (.12, .22), (.10, .32), (.24, .42), (.30, .50), (.29, .56),
         (.20, .62), (.10, .70), (.06, .78), (.02, .84), (-.03, .79), (-.08, .78), (-.15, .70),
         (-.20, .55), (-.22, .40), (-.21, .22), (-.24, .10)]
    me = bpy.data.meshes.new("Ntete"); bm = bmesh.new()
    bas = [bm.verts.new((x, -.12, z + .13)) for x, z in s]
    f = bm.faces.new(bas)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.y += .24
    bm.normal_update(); bm.to_mesh(me); bm.free()
    tete = bpy.data.objects.new("Ntete", me); bpy.context.collection.objects.link(tete)
    bpy.context.view_layer.objects.active = tete
    bpy.ops.object.select_all(action="DESELECT"); tete.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT")
    m = tete.modifiers.new("biseau", "BEVEL"); m.width = .045; m.segments = 4; m.limit_method = "ANGLE"
    appliquer(tete)
    # Le cou s'affine vers le haut : on pince l'épaisseur selon la hauteur.
    for v in tete.data.vertices:
        k = 1 - .25 * max(0, (v.co.z - .30) / .6)
        v.co.y *= k
    ob = tour_de_potier("N", socle(.35) + [(.25, .15), (.21, .17), (0, .17)])
    unir(ob, tete)
    for sgn in (-1, 1):  # les yeux
        soustraire(ob, sphere(.03, (.10, sgn * .085, .68)))
    return ob

vider()
objets = [pion(), tour(), fou(), dame(), roi(), cavalier()]
for ob in objets:
    lisse(ob)
    ob.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT")
for ob in objets: ob.select_set(True)
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=SORTIE, export_format="GLB", use_selection=True, export_materials="NONE",
                          export_yup=True, export_apply=True, export_normals=True)
print("Exporté :", os.path.abspath(SORTIE), [o.name for o in objets])
