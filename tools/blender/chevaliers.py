"""Second style 3D « Chevaliers » : sculpte les six pièces et le plateau, puis écrit models/chevaliers.glb.

Lancement : python3 tools/blender/chevaliers.py   (module Python « bpy », environ 2 minutes)

Créations originales, dans l'esprit des échiquiers de chevaliers : bronze noirci aux arêtes dorées contre ivoire patiné,
marbre blanc et noir, cadre noir à cabochons rouges.
1. figures.py décrit les volumes, champs.py en tire une surface très fine ;
2. Blender la simplifie (MAX_TRIANGLES) et la déplie sur un atlas commun aux six pièces ;
3. les détails perdus reviennent dans deux images calculées sur le volume exact : relief (normales) et patine (creux, arêtes).
Mêmes repères que plateau.glb (wK … wP, Plateau ; case = 1, dessus des cases à z=0). Les pièces noires sont les blanches
habillées de la matière de l'objet « Bronze » : js/board3d.js s'en charge, le fichier est deux fois plus léger. Autre différence : toutes les pièces regardent vers +y (l'adversaire), cavaliers compris.
"""
import math, os, sys
from multiprocessing import Pool
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import champs, figures

SORTIE = os.path.normpath(os.path.join(ICI, "..", "..", "models", "chevaliers.glb"))
MAX_TRIANGLES = {"K": 6500, "Q": 6000, "B": 6000, "N": 7500, "R": 5000, "P": 3000}
ATLAS = 2048
FORMES = {}


def forme(nom):
    if nom not in FORMES:
        FORMES[nom] = figures.PIECES[nom]()
    return FORMES[nom]


def sculpter(nom):
    F, h = forme(nom)
    return champs.mailler(F, (-.55, -.65, -.02), (.55, .65, h), .006)


def cuire(lot):
    """Pour des points de la surface simplifiée : normale exacte, creux et arêtes."""
    nom, P, N = lot
    F = forme(nom)[0]; P = P.astype(np.float32); N = N.astype(np.float32)
    axes = np.eye(3, dtype=np.float32)
    # ramener chaque point sur la vraie surface
    for _ in range(3):
        d = np.clip(F.valeur(P), -.012, .012); P = P - N * d[:, None] * .9
    def gradient(e):
        v = [F.valeur(P + s * e * a) for a in axes for s in (1, -1)]
        return np.stack([v[0] - v[1], v[2] - v[3], v[4] - v[5]], 1), sum(v) / 6
    g, moy = gradient(.0028)
    n = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    n = np.where((n * N).sum(1, keepdims=True) < .05, N, n)               # point mal retombé : on garde la normale simple
    d0 = F.valeur(P)
    fin = (moy - d0) / .0028                                              # > 0 arête, < 0 creux
    _, moy2 = gradient(.010)
    large = (moy2 - d0) / .010
    ao = np.zeros(len(P), np.float32)
    for h, p in ((.02, .30), (.05, .30), (.10, .25), (.17, .15)):
        ao += p * np.clip((F.valeur(P + n * h, marge=.2) - d0) / h, 0, 1)
        ao -= p * .5 * np.clip(1 - (P[:, 2] + n[:, 2] * h) / h, 0, 1)     # le plateau, dessous
    return n, fin, large, np.clip(ao, 0, 1), P


def patine(fin, large, ao, P, N):
    """Couleurs sRVB : bronze noirci frotté d'or, ivoire bruni dans les creux."""
    g = champs.bruit(P, 9) * .5 + champs.bruit(P, 31) * .3 + champs.bruit(P, 90) * .2
    fil = champs.bruit(P * np.array([1, 1, .22], np.float32), 60)
    L = champs.lisse; mix = lambda a, b, t: a * (1 - t[:, None]) + b * t[:, None]
    c = lambda *v: np.array(v, np.float32) / 255
    arete = np.clip(L(.10, .55, fin) * .75 + L(.05, .30, large) * .75, 0, 1)
    creux = np.clip(L(.05, .45, -fin) * .7 + L(.03, .28, -large) * .5 + L(.75, .25, ao) * .8, 0, 1)
    frotte = L(.40, .72, g + .20 * (fil - .5) + .10 * N[:, 2] + .25 * large)
    noir = mix(c(48, 44, 40), c(112, 90, 58), frotte * .8)
    noir = mix(noir, c(238, 198, 124), np.clip(arete * (.6 + .7 * g), 0, 1))
    noir = mix(noir, c(15, 14, 16), creux * .92)
    blanc = mix(c(226, 213, 186), c(204, 184, 148), L(.42, .75, g + .22 * (fil - .5)))
    blanc = mix(blanc, c(247, 240, 222), arete * .85)
    blanc = mix(blanc, c(112, 78, 44), creux * .90)
    ombre = (.45 + .55 * ao ** .8)[:, None]
    return noir * ombre, blanc * (.62 + .38 * ao)[:, None]


if __name__ == "__main__":
    bassin = Pool(4)                                                      # avant bpy : les calculs lourds se font à part
    noms = "KQBNRP"
    brut = dict(zip(noms, bassin.map(sculpter, noms, 1)))

    import bpy
    import plateau_chevaliers
    bpy.ops.wm.read_factory_settings(use_empty=True)

    def objet(nom, V, F):
        me = bpy.data.meshes.new(nom); me.from_pydata(V.tolist(), [], F.tolist())
        ob = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(ob); return ob

    pieces = {}
    for n in noms:
        ob = pieces[n] = objet(n, *brut[n])
        d = ob.modifiers.new("d", "DECIMATE"); d.ratio = MAX_TRIANGLES[n] / (2 * len(brut[n][1])); d.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier="d")
        ob.data.validate(); ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=math.radians(62))
    # dépliage commun
    for ob in bpy.data.objects:
        ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0012, margin_method="FRACTION", area_weight=.3, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.0010, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")

    nor = np.zeros((ATLAS, ATLAS, 3), np.float32); nor[:] = (.5, .5, 1)
    alb = {c: np.zeros((ATLAS, ATLAS, 3), np.float32) for c in "wb"}
    plein = np.zeros((ATLAS, ATLAS), bool)
    lots, places = [], []
    for n in noms:
        me = pieces[n].data; me.calc_loop_triangles(); T = len(me.loop_triangles)
        tl = np.empty(T * 3, np.int32); me.loop_triangles.foreach_get("loops", tl)
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", lv)
        cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3)
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
        A, B, C = tl.reshape(-1, 3).T
        ix, iy, PP, NN, TT, BB = [], [], [], [], [], []
        for a, b, c in zip(A, B, C):                                      # remplissage de chaque triangle de l'atlas
            t = np.array([uv[a], uv[b], uv[c]]) * ATLAS - .5
            e1, e2 = t[1] - t[0], t[2] - t[0]; det = e1[0] * e2[1] - e1[1] * e2[0]
            if abs(det) < 1e-6:
                continue
            x0, y0 = np.floor(t.min(0) - .5).astype(int); x1, y1 = np.ceil(t.max(0) + .5).astype(int)
            X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1, ATLAS - 1) + 1), np.arange(max(y0, 0), min(y1, ATLAS - 1) + 1)); X, Y = X.ravel(), Y.ravel()
            u = ((X - t[0, 0]) * e2[1] - (Y - t[0, 1]) * e2[0]) / det; v = ((Y - t[0, 1]) * e1[0] - (X - t[0, 0]) * e1[1]) / det
            m = .75 / math.sqrt(abs(det)); ok = (u > -m) & (v > -m) & (u + v < 1 + m)      # un peu au-delà du bord
            if not ok.any():
                continue
            X, Y, u, v = X[ok], Y[ok], np.clip(u[ok], 0, 1), np.clip(v[ok], 0, 1); s = np.maximum(u + v, 1); u, v = u / s, v / s
            p = [co[lv[i]] for i in (a, b, c)]
            P = p[0] + u[:, None] * (p[1] - p[0]) + v[:, None] * (p[2] - p[0])
            N = cn[a] + u[:, None] * (cn[b] - cn[a]) + v[:, None] * (cn[c] - cn[a]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            # même repère tangent que three.js (getTangentFrame), avec les coordonnées glTF (v vers le bas)
            q0, q1 = p[1] - p[0], p[2] - p[0]
            s0, s1 = (e1[0], -e1[1]), (e2[0], -e2[1])
            a1, a0 = np.cross(q1, N), np.cross(N, q0)
            Tg, Bt = a1 * s0[0] + a0 * s1[0], a1 * s0[1] + a0 * s1[1]
            k = np.sqrt(np.maximum(np.maximum((Tg ** 2).sum(1), (Bt ** 2).sum(1)), 1e-20))[:, None]
            for l, w in zip((ix, iy, PP, NN, TT, BB), (X, Y, P, N, Tg / k, Bt / k)):
                l.append(w)
        ix, iy, PP, NN, TT, BB = (np.concatenate(l) for l in (ix, iy, PP, NN, TT, BB))
        _, un = np.unique(iy.astype(np.int64) * ATLAS + ix, return_index=True)
        print(n, T, "triangles,", len(un), "points d'atlas", flush=True)
        ordre = un[np.lexsort((PP[un, 0] // .09, PP[un, 1] // .09, PP[un, 2] // .09))]
        for m in np.array_split(ordre, max(1, len(ordre) // 60000)):
            lots.append((n, PP[m], NN[m])); places.append((ix[m], iy[m], TT[m], BB[m]))
    for (n, P0, N0), (x, y, Tg, Bt), (nv, fin, large, ao, P) in zip(lots, places, bassin.imap(cuire, lots, 1)):
        M = np.stack([Tg, Bt, N0], 2) + np.eye(3) * 1e-6                  # n = T a + B b + N c
        abc = np.linalg.solve(M.astype(np.float64), nv[..., None].astype(np.float64))[..., 0]
        abc[:, 2] = np.maximum(abc[:, 2], .05); abc /= np.linalg.norm(abc, axis=1, keepdims=True)
        abc[:, 1] *= -1                                                   # three.js inverse y à la lecture d'un glTF
        nor[y, x] = abc * .5 + .5; plein[y, x] = True
        alb["b"][y, x], alb["w"][y, x] = patine(fin, large, ao, P, nv)
    # déborder autour des îlots : pas de liseré quand l'image est réduite
    reste = plein.copy()
    for _ in range(6):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            v = np.roll(reste, (dy, dx), (0, 1)) & ~reste
            for im in (nor, alb["w"], alb["b"]):
                im[v] = np.roll(im, (dy, dx), (0, 1))[v]
            reste |= v
    for im, c in ((alb["w"], (.75, .68, .55)), (alb["b"], (.25, .2, .14))):
        im[~reste] = c

    matieres = {}
    for c, nom, metal, rug in (("w", "ivoire", 0, .52), ("b", "bronze", .55, .38)):
        matieres[c] = plateau_chevaliers.matiere(nom, alb[c], metal, rug, nor, "relief")
    export = [plateau_chevaliers.plateau()]
    for n, ob in pieces.items():
        ob.name = "w" + n; ob.data.materials.clear(); ob.data.materials.append(matieres["w"]); export.append(ob)
    me = bpy.data.meshes.new("Bronze"); me.from_pydata([(0, 0, 0), (.01, 0, 0), (0, .01, 0)], [], [(0, 1, 2)]); me.uv_layers.new()
    me.materials.append(matieres["b"]); o = bpy.data.objects.new("Bronze", me); bpy.context.collection.objects.link(o); export.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in export:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=SORTIE, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_texcoords=True, export_image_format="JPEG", export_image_quality=86)
    print("écrit", SORTIE, os.path.getsize(SORTIE))
