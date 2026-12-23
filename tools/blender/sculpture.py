"""Outils de sculpture pour plateau.py : formes par champ de distance (numpy), maillage, ombres cuites.

Le cavalier est sculpté ici : on additionne des volumes simples (encolure, joue, chanfrein, naseaux…)
fondus les uns dans les autres, puis on en tire une surface (« surface nets »).
Repère : une case = 1, le cavalier regarde vers +x, il est symétrique gauche/droite (axe y).
"""
import bpy, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


# ---------- Champs de distance ----------
def capsule(P, a, b, ra, rb, ey=1.0):
    """Capsule de a à b, rayon ra puis rb ; ey < 1 aplatit la forme en épaisseur (y)."""
    k = np.array([1, 1 / ey, 1], np.float32)
    a, b, Q = np.array(a, np.float32) * k, np.array(b, np.float32) * k, P * k
    d = b - a
    t = np.clip(((Q - a) @ d) / max(float(d @ d), 1e-9), 0, 1)
    return np.linalg.norm(Q - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)


def chaine(P, points, k, ey=1.0):
    """Suite de capsules (x, y, z, rayon) fondues entre elles."""
    d = None
    for p, q in zip(points, points[1:]):
        c = capsule(P, p[:3], q[:3], p[3], q[3], ey)
        d = c if d is None else fondre(d, c, k)
    return d


def fondre(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def creuser(a, b, k):
    return -fondre(-a, b, k)


def surface(champ, mini, maxi, pas, nom, materiau):
    """Maille la surface champ = 0 (« naive surface nets ») et renvoie un objet Blender."""
    axes = [np.arange(mini[i], maxi[i] + pas, pas, dtype=np.float32) for i in range(3)]
    P = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    D = champ(P)
    n = np.array(D.shape) - 1
    somme, compte = np.zeros((*n, 3), np.float32), np.zeros(n, np.float32)
    coins = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    vue = lambda c: D[c[0]:c[0] + n[0], c[1]:c[1] + n[1], c[2]:c[2] + n[2]]
    for c in coins:
        for ax in range(3):
            if c[ax]:
                continue
            e = list(c); e[ax] = 1
            a, b = vue(c), vue(e)
            coupe = (a < 0) != (b < 0)
            t = np.where(coupe, a / np.where(coupe, a - b, 1), 0)
            for i in range(3):
                somme[..., i] += coupe * (c[i] + (t if i == ax else 0))
            compte += coupe
    plein = compte > 0
    num = np.full(n, -1, np.int64); num[plein] = np.arange(plein.sum())
    base = np.argwhere(plein)
    V = np.array(mini) + (base + somme[plein] / compte[plein][:, None]) * pas
    F = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        s = [slice(1, n[i]) for i in range(3)]; s[ax] = slice(0, n[ax])
        s2 = list(s); s2[ax] = slice(1, n[ax] + 1)
        a, b = D[tuple(s)] < 0, D[tuple(s2)] < 0
        for sens in (0, 1):
            I = np.argwhere(a & ~b if sens == 0 else b & ~a)
            I = I + np.array([0 if i == ax else 1 for i in range(3)])
            du, dv = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
            q = [num[tuple((I - x).T)] for x in (du + dv, dv, 0 * du, du)]
            F.append(np.stack(q if sens == 0 else q[::-1], 1))
    me = bpy.data.meshes.new(nom)
    me.from_pydata(V.tolist(), [], np.concatenate(F).tolist())
    me.materials.append(materiau)
    ob = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(ob)
    return ob


# ---------- Tête de cheval ----------
def tete(P):
    P = P.copy(); P[..., 1] = np.abs(P[..., 1])  # symétrie
    # encolure arquée, poitrail
    d = chaine(P, [(-.005, 0, .36, .215), (-.05, 0, .60, .205), (-.075, 0, .82, .180), (-.035, 0, 1.03, .150), (.035, 0, 1.16, .120)], .05, .80)
    d = fondre(d, capsule(P, (.07, 0, .42), (.075, 0, .60), .155, .115, .95), .09)
    # crâne, joue, chanfrein, bout du nez, menton
    t = capsule(P, (.055, 0, 1.17), (.20, 0, 1.06), .112, .088, .86)
    t = fondre(t, capsule(P, (.20, 0, 1.06), (.345, 0, .885), .086, .066, .86), .04)
    t = fondre(t, capsule(P, (.075, .035, 1.05), (.115, .030, 1.00), .108, .090, .62), .035)
    t = fondre(t, capsule(P, (.355, .018, .875), (.375, .018, .845), .066, .060, .95), .035)
    t = fondre(t, capsule(P, (.17, 0, .955), (.305, 0, .805), .050, .042, .9), .035)
    d = fondre(d, t, .045)
    # arcade, œil dans son creux, pommette
    d = fondre(d, capsule(P, (.110, .088, 1.165), (.185, .080, 1.130), .026, .020), .022)
    d = creuser(d, capsule(P, (.140, .108, 1.122), (.172, .100, 1.105), .026, .020), .016)
    d = fondre(d, capsule(P, (.175, .072, 1.050), (.290, .052, .925), .014, .010), .03)
    # naseau, bouche, ligne de la joue
    d = fondre(d, capsule(P, (.385, .052, .900), (.405, .050, .872), .024, .022), .018)
    d = creuser(d, capsule(P, (.402, .078, .893), (.418, .072, .868), .021, .015), .010)
    d = creuser(d, capsule(P, (.440, .055, .812), (.275, .078, .880), .012, .008), .010)
    d = creuser(d, chaine(P, [(.165, .098, .925, .010), (.070, .118, .915, .013), (-.020, .122, .975, .013), (-.045, .118, 1.07, .008)], .01), .022)
    # oreilles creusées vers l'avant
    o = capsule(P, (.000, .062, 1.235), (.004, .078, 1.330), .046, .034, .8)
    o = fondre(o, capsule(P, (.004, .078, 1.330), (.022, .074, 1.435), .034, .007, .8), .02)
    o = creuser(o, capsule(P, (.052, .080, 1.280), (.050, .080, 1.385), .026, .010), .010)
    return fondre(d, o, .018)


def yeux(P):
    P = P.copy(); P[..., 1] = np.abs(P[..., 1])
    return capsule(P, (.150, .079, 1.120), (.160, .078, 1.114), .031, .028)


def criniere(P):
    """Mèches qui tombent de chaque côté de la crête, et un toupet sur le front."""
    P = P.copy(); P[..., 1] = np.abs(P[..., 1])
    crete = [(.055, 1.285), (-.055, 1.285), (-.150, 1.210), (-.218, 1.100), (-.258, .975), (-.275, .845), (-.274, .715), (-.258, .590)]
    d = chaine(P, [(x, 0, z, .045) for x, z in crete], .03)
    for i, (x, z) in enumerate(crete[1:]):
        l = 1 - .06 * i
        y = .070 + .012 * min(i, 5)
        m = chaine(P, [(x + .010, .012, z + .012, .038), (x + .055 * l, y, z - .035, .036),
                       (x + .085 * l, y + .042, z - .115 * l, .028), (x + .070 * l, y + .050, z - .205 * l, .007)], .02)
        d = fondre(d, m, .006)
    toupet = chaine(P, [(.045, .010, 1.290, .036), (.120, .020, 1.255, .030), (.180, .016, 1.185, .008)], .02)
    return fondre(d, toupet, .008)


def cavalier(corps, metal):
    return [surface(tete, (-.36, -.32, .34), (.50, .32, 1.47), .0075, "tete", corps),
            surface(criniere, (-.36, -.30, .34), (.26, .30, 1.36), .0075, "criniere", metal),
            surface(yeux, (.09, -.13, 1.06), (.21, .13, 1.17), .0075, "yeux", metal)]


# ---------- Ombres cuites ----------
def cuire_ombres(ob, rayons=128, portee=.55, force=.85):
    """Occlusion ambiante par sommet (couleur « ombre ») : du relief sans aucun calcul sur la tablette."""
    me = ob.data
    vs = [v.co.copy() for v in me.vertices]
    arbre = BVHTree.FromPolygons(vs, [p.vertices[:] for p in me.polygons])
    dirs = []
    for i in range(rayons):  # directions réparties en cosinus
        r, a = math.sqrt((i + .5) / rayons), i * 2.399963
        dirs.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r))))
    att = me.color_attributes.new("ombre", "FLOAT_COLOR", "POINT")
    metal = {i for p in me.polygons if me.materials[p.material_index].name in ("Coppper", "gold") for i in p.vertices}
    for v in me.vertices:
        n = v.normal
        q = Vector((0, 0, 1)).rotation_difference(n)
        o = v.co + n * .004
        cache = 0.0
        for d in dirs:
            w = q @ d
            dist = arbre.ray_cast(o, w, portee)[3]
            if w.z < -1e-4:  # le plateau, sous la pièce
                s = -o.z / w.z
                if 0 <= s < portee and (dist is None or s < dist):
                    dist = s
            if dist is not None:
                cache += 1 - dist / portee
        g = 1 - (force * .5 if v.index in metal else force) * cache / rayons  # le métal vit surtout de ses reflets
        att.data[v.index].color = (g, g, g, 1)
    me.color_attributes.active_color = att
    me.color_attributes.render_color_index = me.color_attributes.find("ombre")


# ---------- Veines de l'ivoire et de l'ébène ----------
def _bruit(l, h, fx, fy, graine):
    """Bruit lisse, étiré : fx × fy taches."""
    g = np.random.default_rng(graine).random((fy + 1, fx + 1))
    x, y = np.linspace(0, fx, l, endpoint=False), np.linspace(0, fy, h, endpoint=False)
    i, j = x.astype(int), y.astype(int)
    s = lambda t: t * t * (3 - 2 * t)
    u, v = s(x - i)[None], s(y - j)[:, None]
    return (g[j][:, i] * (1 - u) + g[j][:, i + 1] * u) * (1 - v) + (g[j + 1][:, i] * (1 - u) + g[j + 1][:, i + 1] * u) * v


def texture_veinee(nom, clair, fonce, graine, lignes, l=256, h=512):
    """Image de veines verticales entre deux couleurs sRVB (0 à 1)."""
    onde = _bruit(l, h, 3, 4, graine) * 1.6 + _bruit(l, h, 6, 9, graine + 1) * .5
    x = np.linspace(0, 1, l)[None]
    v = .5 + .5 * np.sin((x * lignes + onde * 2.2) * 2 * math.pi)
    v = .45 * v ** 3 + .35 * _bruit(l, h, 60, 6, graine + 2) + .20 * _bruit(l, h, 8, 5, graine + 3)
    v = np.clip(v, 0, 1)[..., None]
    rvb = np.array(clair) * (1 - v) + np.array(fonce) * v
    im = bpy.data.images.new(nom, l, h)
    im.pixels.foreach_set(np.concatenate([rvb, np.ones((h, l, 1))], -1).astype(np.float32).ravel())
    im.update(); im.pack()
    return im
