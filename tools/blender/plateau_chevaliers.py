"""Plateau du style « Chevaliers » : marbre blanc et noir, filets de mosaïque, cadre noir mouluré,
frise de losanges, cabochons rouges et médaillons de nacre aux angles. Appelé par chevaliers.py."""
import bpy, bmesh, math
import numpy as np
from champs import lisse, bruit

DEMI = 4.0                                                               # demi-largeur de la zone de jeu
BORD = 4.90                                                              # demi-largeur du cadre


def image(nom, rvb, donnees=False):
    h, l = rvb.shape[:2]
    im = bpy.data.images.new(nom, l, h, is_data=donnees)
    im.pixels.foreach_set(np.concatenate([np.clip(rvb, 0, 1), np.ones((h, l, 1))], -1).astype(np.float32).ravel()); im.update(); im.pack()
    return im


_images = {}


def matiere(nom, couleur, metal, rug, relief=None, nom_relief=None):
    m = bpy.data.materials.new(nom)
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    p.inputs["Metallic"].default_value = metal; p.inputs["Roughness"].default_value = rug
    if isinstance(couleur, tuple):
        p.inputs["Base Color"].default_value = (*couleur, 1)
    else:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = image(nom, couleur); nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
    if relief is not None:
        if nom_relief not in _images:
            _images[nom_relief] = image(nom_relief, relief, True)
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = _images[nom_relief]
        n = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(t.outputs["Color"], n.inputs["Color"]); nt.links.new(n.outputs["Normal"], p.inputs["Normal"])
    return m


def marbre(T=2048):
    """Les 64 cases ; a1 (en bas à gauche) est sombre."""
    y, x = np.mgrid[0:T, 0:T].astype(np.float32) / T * 8
    cx, cy = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - cx, y - cy
    P = np.stack([x + cx * 3.7 + cy * 1.3, y + cy * 2.9 + cx * .7, (cx * 5 + cy * 11) % 7 * 1.7], -1).reshape(-1, 3)
    b = lambda f, d=0: bruit(P + d, f).reshape(T, T)
    tx, ty = b(1.6) - .5, b(1.6, 9) - .5
    Q = P + np.stack([tx, ty, 0 * tx], -1).reshape(-1, 3) * .9
    q = lambda f, d=0: bruit(Q + d, f).reshape(T, T)
    veine = lambda f, d, l: lisse(l, 0, np.abs(q(f, d) - .5)) * lisse(.35, .65, b(2.2, d + 3))
    v = np.maximum(veine(1.7, 2, .012), .7 * veine(3.1, 5, .012)); eclats = lisse(.60, .70, q(7, 1)) * lisse(.4, .6, b(2.5, 4))
    grain = b(40) - .5
    m = lambda c, d, t: np.array(c, np.float32) / 255 * (1 - t[..., None]) + np.array(d, np.float32) / 255 * t[..., None]
    clair = m((186, 188, 186), (134, 141, 146), np.clip(eclats * .75 + lisse(.4, .8, q(2.2, 6)) * .35 + v * .6, 0, 1))
    sombre = m((25, 23, 30), (62, 59, 72), np.clip(eclats * .75 + lisse(.5, .85, q(2.2, 8)) * .3, 0, 1)); sombre = sombre * (1 - v[..., None]) + np.array([.60, .58, .63]) * v[..., None]
    im = np.where(((cx + cy) % 2 == 0)[..., None], sombre, clair) + grain[..., None] * .03
    # filet de mosaïque entre les cases
    bx = np.minimum(fx, 1 - fx); by = np.minimum(fy, 1 - fy); bd = np.minimum(bx, by)
    alea = np.random.default_rng(3).random((512, 512)); t = alea[(y * 100).astype(int) % 512, (x * 100).astype(int) % 512]
    mos = np.where((t > .62)[..., None], (.50, .45, .40), np.where((t > .45)[..., None], (.30, .15, .14), (.13, .11, .12)))
    im = np.where((bd < .020)[..., None], mos, im); im = np.where(((bd > .020) & (bd < .028))[..., None], .07, im)
    return im


def frise():
    """Motif répété : losange clair hachuré, losange sombre."""
    y, x = np.mgrid[0:128, 0:256] / 128.0
    u = (x % 1) - .5; v = y - .5; clair = x < 1
    d = np.abs(u) + np.abs(v)
    hach = .5 + .5 * np.sin((u + v) * 2 * math.pi * 9)
    c = np.where(clair[..., None], np.array([.80, .77, .69]) * (.72 + .28 * hach)[..., None], np.array([.13, .12, .13]) * (.7 + .6 * hach)[..., None])
    fond = np.where(clair[..., None], (.055, .05, .055), (.52, .49, .43))
    im = np.where((d < .43)[..., None], c, fond); im = np.where(((d > .43) & (d < .47))[..., None], (.62, .47, .26), im)
    return im


def plateau():
    cadre = matiere("laque", (.012, .011, .013), .15, .34); or_ = matiere("dorure", (.45, .29, .11), .9, .38)
    mats = [matiere("marbre", marbre(), 0, .16), cadre, or_, matiere("frise", frise(), .1, .38), matiere("rubis", (.38, .004, .02), .1, .08), matiere("nacre", (.55, .55, .52), .0, .14)]
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new("uv")

    def quad(pts, mat, uv=None, lisse_=False):
        f = bm.faces.new([bm.verts.new(p) for p in pts]); f.material_index = mat; f.smooth = lisse_
        for l, t in zip(f.loops, uv or [(0, 0)] * 4):
            l[uvl].uv = t
    quad([(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], 0, [(0, 0), (1, 0), (1, 1), (0, 1)])
    # cadre : profil (distance au centre, hauteur, matière du pan qui suit), tourné sur les quatre côtés
    profil = [(4.0, 0, 1), (4.0, .035, 2), (4.03, .05, 1), (4.05, .035, 1), (4.10, .035, 1), (4.13, .055, 1), (4.33, .055, 1), (4.36, .035, 1), (4.40, .035, 2),
              (4.42, .05, 3), (4.64, .05, 2), (4.66, .035, 1), (4.70, .035, 1), (4.74, .06, 1), (4.82, .06, 1), (4.86, .03, 1), (4.86, -.02, 2), (BORD, -.04, 1), (BORD, -.24, 1), (4.80, -.30, 1), (4.80, -.44, None)]
    for k in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
        t = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
        for (r0, z0, m), (r1, z1, _) in zip(profil, profil[1:]):
            n = 18
            quad([t(-r0, -r0, z0), t(-r1, -r1, z1), t(r1, -r1, z1), t(r0, -r0, z0)], m,
                 [(0 + .5, 1), (0 + .5 - (r1 - r0) / .44, 0), (n + .5 + (r1 - r0) / .44, 0), (n + .5, 1)] if m == 3 else None)

    def bosse(x, y, z, r, h, mat, n=14, anneaux=4):
        rangs = []
        for i in range(anneaux):
            a = i / anneaux * math.pi / 2
            rangs.append([bm.verts.new((x + r * math.cos(a) * math.cos(j * 2 * math.pi / n), y + r * math.cos(a) * math.sin(j * 2 * math.pi / n), z + h * math.sin(a))) for j in range(n)])
        haut = bm.verts.new((x, y, z + h))
        for p, q in zip(rangs, rangs[1:]):
            for j in range(n):
                f = bm.faces.new((p[j], p[(j + 1) % n], q[(j + 1) % n], q[j])); f.material_index = mat; f.smooth = True
        for j in range(n):
            f = bm.faces.new((rangs[-1][j], rangs[-1][(j + 1) % n], haut)); f.material_index = mat; f.smooth = True

    def anneau(x, y, prof, n):
        for (r0, z0, m), (r1, z1, _) in zip(prof, prof[1:]):
            for j in range(n):
                a, b = j * 2 * math.pi / n, (j + 1) * 2 * math.pi / n
                quad([(x + r0 * math.cos(a), y + r0 * math.sin(a), z0), (x + r0 * math.cos(b), y + r0 * math.sin(b), z0),
                      (x + r1 * math.cos(b), y + r1 * math.sin(b), z1), (x + r1 * math.cos(a), y + r1 * math.sin(a), z1)], m)
    for i in range(5):                                                   # cabochons
        q = -3.2 + 1.6 * i
        for x, y in ((q, -4.23), (q, 4.23), (-4.23, q), (4.23, q)):
            anneau(x, y, [(.070, .054, 2), (.066, .072, 2), (.050, .072, None)], 14); bosse(x, y, .066, .053, .036, 4)
    for x in (-1, 1):                                                    # médaillons des angles
        for y in (-1, 1):
            X, Y = x * 4.52, y * 4.52
            anneau(X, Y, [(.36, -.30, 1), (.36, .07, 1), (.34, .10, 2), (.315, .11, 1), (.285, .10, 1), (.265, .115, 2), (.245, .115, 2), (.235, .10, None)], 36); bosse(X, Y, .098, .237, .045, 5, 36, 5)
    me = bpy.data.meshes.new("Plateau"); bm.to_mesh(me); bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new("Plateau", me); bpy.context.collection.objects.link(ob)
    print("plateau", len(me.polygons), "faces")
    return ob
