"""Les six pièces « chevaliers », sculptées en champs de distance (voir champs.py). Créations originales.

Personnages : hauteur 1 (pieds à z=0), regard vers +y, main droite côté +x ; chaque pièce les agrandit et les pose sur son socle.
"""
import math
import numpy as np
from champs import Forme, rot, lisse

PI = math.pi


# ---------- Morceaux communs ----------
def socle(F, h=.28, r=.40, colonnes=True):
    """Socle octogonal à colonnettes ; le personnage se pose à z=h."""
    F.tour([(r, 0), (r, .055), (r - .012, .065), (r - .035, .085), (r - .035, .10)], octogone=True)
    if colonnes:
        F.tour([(r - .12, .09), (r - .12, h - .07)], octogone=True)
        for i in range(8):
            a = PI / 8 + i * PI / 4; q = (r - .062) / math.cos(PI / 8); x, y = q * math.sin(a), q * math.cos(a)
            F.cap((x, y, .09), (x, y, h - .07), .026, k=.002)
            for z in (.108, h - .092):
                F.tore((x, y, z), .026, .010, k=.002)
            b = i * PI / 4; q = r - .118  # petite niche en ogive entre deux colonnettes
            F.cap((q * math.sin(b), q * math.cos(b), .09), (q * math.sin(b), q * math.cos(b), h - .12), .05, .035, k=.002, creuse=True)
    F.tour([(r - .045, h - .085), (r - .03, h - .07), (r - .02, h - .06), (r - .02, h - .03), (r - .045, h - .012), (r - .06, h)], octogone=True)
    F.ell((0, 0, h - .02), (r - .08, r - .08, .045), k=.03)  # terre sous les pieds


def mailles(F, c, r, pas=.022, prof=.0035):
    """Cotte de mailles gravée."""
    w = 2 * PI / pas
    F.relief(lambda P: prof * np.sin(P[:, 2] * w) * np.sin((np.arctan2(P[:, 0], P[:, 1]) * .12 + .5 * P[:, 0]) * w), c, r)


def bras(F, epaule, coude, main, r=.036):
    s = 1 if epaule[0] > 0 else -1
    F.cap(epaule, coude, r + .006, r - .002)
    F.cap(coude, main, r + .001, r - .008, k=.006)
    e, m, c = np.array(epaule), np.array(main), np.array(coude)
    F.ell(c, (r + .005, r + .009, r + .005), k=.003)                      # cubitière et son aile
    F.ell(c + np.array([s * .020, -.012, 0]), (.012, r + .012, r + .010), R=rot(0, 0, s * 25), k=.004)
    u = m - c; p = c + u * .52; q = c + u * .86
    F.cap(q, p, r - .006, r + .009, k=.002)                               # crispin du gantelet
    F.ell(m, (.027, .027, .025), k=.006)
    # épaulière à trois lames
    d = (c - e) / np.linalg.norm(c - e)
    for av in (.066, .044, .022):
        F.cap(e + d * (av - .012), e + d * (av + .010), r + .003, r + .012, k=.001)
    pente = rot(0, s * 32, 0)
    F.ell(e + np.array([-s * .004, 0, .004]), (.070, .064, .046), R=pente, k=.002)
    F.ell(e + np.array([-s * .010, 0, .014]), (.056, .054, .046), R=pente, k=.0015)
    F.tore(e + np.array([-s * .004, 0, .002]), .064, .0055, R=pente, k=.003, ey=.94)


def torse(F, plastron=True):
    F.ell((0, 0, .52), (.098, .078, .075))
    F.ell((0, 0, .605), (.086, .068, .085), k=.03)
    F.ell((0, .004, .715), (.120, .090, .115), k=.03)
    F.cap((0, 0, .79), (0, .005, .855), .055, .045, k=.03)
    if plastron:
        F.ell((0, .022, .700), (.098, .082, .098), k=.004)                # plastron, son arête et ses filets
        F.cap((0, .098, .640), (0, .096, .760), .008, .005, k=.018)
        for s in (-1, 1):
            F.fil([(s * .012, .104, .640, .0045), (s * .055, .088, .700, .0045), (s * .078, .056, .770, .0045)], k=.003)
        F.tour([(.060, .800), (.066, .812), (.056, .840), (.060, .852), (.050, .858)], ey=.95)  # gorgerin


def ceinture(F, z=.575, r=.094):
    F.tour([(r, z - .014), (r + .006, z - .010), (r + .006, z + .010), (r, z + .014)], ey=.80)
    F.boite((0, (r + .006) * .80, z), (.018, .008, .018), .003)
    F.ell((0, (r + .012) * .80, z), (.009, .007, .009), k=.002)


def tassettes(F, z=.565, r=.094, n=4, pas=.030, ey=.84):
    """Lames d'acier de la jupe d'armure."""
    for i in range(n):
        a, b = r + .010 * i, r + .010 * (i + 1)
        F.tour([(b + .004, z - pas * (i + 1)), (b + .005, z - pas * (i + 1) + .006), (a, z - pas * i)], ey=ey, k=.001)


def jambes(F, hanche, genou, pied, bout):
    for s in (-1, 1):
        h, g, p, b = ([s * v[0], v[1], v[2]] for v in (hanche, genou, pied, bout))
        F.cap(h, g, .056, .042); F.cap(g, p, .042, .028, k=.006)
        m = np.array(g) * .68 + np.array(p) * .32
        F.ell(m - np.array([0, .012, 0]), (.040, .042, .065), k=.01)      # mollet
        F.ell(np.array(g) + (0, .016, 0), (.046, .042, .042), k=.002)     # genouillère
        F.cap(np.array(g) + (s * .036, .004, 0), np.array(g) + (s * .054, -.004, 0), .024, .016, k=.003)
        F.cap(p, b, .031, .019, k=.004)
        for t in (.3, .55, .8):                                          # lames du soleret
            q = np.array(p) * (1 - t) + np.array(b) * t
            F.tore(q, .031 - .012 * t, .0035, R=rot(75, 0, 0), k=.002)


def epee(F, bas, haut, l=.021, ep=.0085, poignee=.105, garde=.075):
    """Épée de la pointe « bas » à la garde « haut », poignée au-delà."""
    a, b = np.array(bas, float), np.array(haut, float)
    z = (b - a) / np.linalg.norm(b - a)
    x = np.cross([0, 1, 0], z); x = x / np.linalg.norm(x)
    with F.repere(a, np.stack([x, np.cross(z, x), z], 1)):
        L = np.linalg.norm(b - a)

        def lame(P):
            larg = l * lisse(-.002, .07, P[:, 2]) * (1 - .10 * P[:, 2] / L) + .001
            u, e = np.abs(P[:, 0]), np.abs(P[:, 1])
            d = (u / larg + e / ep - 1) * ep * .9 + .0035 * (u < .005) * (P[:, 2] > .12)
            return np.maximum(d, np.maximum(-P[:, 2], P[:, 2] - L))
        F.op("+", lame, (0, 0, L / 2), L / 2 + l, .001)
        F.cap((-garde, 0, L - .008), (0, 0, L), .010, .012); F.cap((garde, 0, L - .008), (0, 0, L), .010, .012)
        for s in (-1, 1):
            F.ell((s * garde, 0, L - .008), (.015, .013, .015), k=.004)
        F.cap((0, 0, L), (0, 0, L + poignee), .0115, .0105)
        F.relief(lambda P: .002 * np.sin(P[:, 2] * 420 + np.arctan2(P[:, 0], P[:, 1])), (0, 0, L + poignee * .5), poignee * .42)
        F.ell((0, 0, L + poignee + .010), (.021, .014, .021), k=.003)


def croix_pattee(u, v, l, h, cy=0.0):
    """Croix aux branches évasées, bordée d'un filet : 1 dessus, 0 ailleurs."""
    v = v - cy
    a = np.minimum(l * (.16 + .20 * np.abs(v) / h), 9) - np.abs(u)
    b = l * (.16 + .26 * np.abs(u) / l) - np.abs(v)
    d = np.maximum(np.minimum(a, h * .80 - np.abs(v)), np.minimum(b, l * .82 - np.abs(u)))
    return lisse(-.002, .002, d) - .5 * lisse(.008, .012, d) + .45 * lisse(.016, .020, d)


def armoiries(l, h, haut=.0065):
    """Relief d'un écu : bordure à clous, croix pattée, losanges gravés dans le champ."""
    def orne(u, v, bord):
        r = lisse(-.026, -.022, bord)
        c = croix_pattee(u, v, l, h, .18 * h) * (1 - r)
        g = np.abs(np.sin((u + v * .7) * 55)) * np.abs(np.sin((u - v * .7) * 55))
        champ = .30 * lisse(.12, .3, g) * (1 - r) * (c < .05)
        clou = .5 * r * lisse(.55, .9, np.sin(np.arctan2(u / l, v / h) * 26)) * lisse(.012, .006, np.abs(bord + .012))
        return haut * (r + c + champ + clou)
    return orne


def heaume(F, z=.905, r=.068, fentes=True):
    """Heaume fermé : timbre rond, arête devant, vue étroite et trous d'aération."""
    F.tour([(.046, z - .078), (r - .004, z - .066), (r, z - .02), (r, z + .015), (r * .90, z + .046), (r * .60, z + .070), (.012, z + .080)], ey=1.08, k=.003)
    F.cap((0, r * 1.05, z - .062), (0, r * 1.10, z + .010), .009, .007, k=.020)
    F.cap((0, r * .98, z + .030), (0, 0, z + .078), .006, .008, k=.010); F.cap((0, 0, z + .078), (0, -r * .98, z + .02), .008, .006, k=.010)
    F.tour([(r + .002, z + .010), (r + .007, z + .015), (r + .002, z + .022)], ey=1.08, k=.002)
    if fentes:
        for s in (-1, 1):
            F.cap((s * .009, r * 1.14, z - .003), (s * .062, r * .66, z), .0088, k=.001, creuse=True)
            for i in range(3):
                for j in range(2):
                    F.cap((s * (.018 + .013 * i), r * 1.2, z - .024 - .015 * j), (s * (.014 + .011 * i), r * .8, z - .024 - .015 * j), .0040, k=.001, creuse=True)


def couronne(F, z, r, n, h, pointe=.0115, perle=.0125, evase=1.18, ey=1.08):
    F.tour([(r, z - .012), (r + .007, z - .010), (r + .007, z - .003), (r + .003, z), (r + .009, z + .010), (r + .002, z + .014)], ey=ey, k=.001)
    for i in range(n):
        a = 2 * PI * i / n; g = 1 if i % 2 == 0 else .62
        x, y = math.sin(a), math.cos(a) * ey
        F.cap((r * x, r * y, z), (r * evase * x, r * evase * y, z + h * g), pointe * 1.5, pointe * .45, k=.004)
        F.ell((r * evase * x, r * evase * y, z + h * g + .004), (perle * g ** .5,) * 3, k=.002)


# ---------- Les pièces ----------
def roi():
    F = Forme(); socle(F, .28)
    with F.repere((0, -.02, .28), s=1.90):
        jambes(F, (.058, 0, .50), (.078, .022, .285), (.082, -.005, .045), (.095, .085, .020))
        torse(F); tassettes(F); ceinture(F)
        F.relief(lambda P: .0022 * np.sin(np.arctan2(P[:, 0], P[:, 1]) * 26) * (P[:, 2] < .56) * (P[:, 2] > .44), (0, 0, .50), .15)
        for s in (-1, 1):
            bras(F, (s * .148, .0, .785), (s * .205, .050, .625), (s * .024, .172, .572))
            for i in range(3):
                F.cap((s * .030, .190, .578 - .013 * i), (-s * .006, .198, .574 - .013 * i), .0085, .007, k=.003)
        epee(F, (0, .172, .012), (0, .172, .470), l=.025, ep=.010, poignee=.10, garde=.088)
        # manteau à col de fourrure
        plis = lambda a, z: (.011 * np.cos(a * 11 + np.sin(z * 6)) + .004 * np.cos(a * 25)) * lisse(.84, .45, z)
        F.voile([(.205, .012), (.192, .20), (.165, .50), (.140, .72), (.105, .815)], lambda z: 1.45 + .5 * lisse(.5, .8, z), ey=.86, plis=plis)
        for i in range(17):
            a = .95 + (2 * PI - 1.9) * i / 16
            F.ell((.104 * math.sin(a), .096 * math.cos(a) - .004, .822 + .006 * (i % 2)), (.024, .024, .021), k=.014)
        with F.repere((0, -.196, .47), rot(-4, 0, 0)):                    # grand écu dans le dos
            F.ecu(.128, .285, orne=armoiries(.128, .285))
        heaume(F, .915, .070); couronne(F, .945, .068, 8, .062)
        F.boite((0, 0, 1.055), (.007, .006, .030), .002); F.boite((0, 0, 1.060), (.022, .006, .007), .002)
        F.ell((0, 0, 1.010), (.018,) * 3, k=.004)
    return F, 2.45


def dame():
    F = Forme(); socle(F, .28)
    with F.repere((0, 0, .28), s=1.80):
        plis = lambda a, z: (.0095 * np.cos(a * 11 + 1.5 * np.sin(z * 7)) + .004 * np.cos(a * 23 + z * 9)) * lisse(.56, .30, z)
        F.tour([(.190, .0), (.186, .02), (.158, .12), (.128, .30), (.104, .46), (.082, .575)], ey=.94, plis=plis)
        F.relief(lambda P: .0030 * lisse(.2, .8, np.sin(P[:, 2] * 330)) * (P[:, 2] < .050) * (P[:, 2] > .012), (0, 0, .03), .21)   # galon du bas
        F.ell((0, 0, .600), (.074, .060, .080), k=.02); F.ell((0, .004, .700), (.102, .078, .100), k=.03)
        F.cap((0, 0, .77), (0, .004, .86), .046, .038, k=.03)
        for s in (-1, 1):
            F.ell((s * .042, .052, .712), (.044, .038, .044), k=.016)
        mailles(F, (0, 0, .69), .125)
        F.tour([(.082, .556), (.089, .562), (.089, .580), (.082, .586)], ey=.82)
        F.fil([(-.055, .072, .572, .008), (0, .086, .540, .009), (.055, .072, .572, .008)])                      # cordelière
        F.fil([(0, .088, .540, .008), (.006, .118, .40, .007), (0, .150, .23, .008)]); F.ell((0, .152, .215), (.014, .012, .024), k=.004)
        F.tour([(.066, .790), (.074, .800), (.050, .845), (.054, .856), (.044, .860)], ey=.95)
        for s in (-1, 1):
            bras(F, (s * .118, .0, .775), (s * .165, .042, .625), (s * .018, .132, .665), r=.029)
            F.voile([(.052, .47), (.040, .56), (.030, .625)], lambda z: 0 * z, ep=.005, c=(s * .160, .040))       # manches tombantes
        # sceptre à fleur
        F.cap((0, .148, .555), (0, .148, .800), .0075); F.ell((0, .148, .815), (.017,) * 3, k=.003)
        F.ell((0, .148, .850), (.009, .009, .032), k=.003)
        for i in range(4):
            a = i * PI / 2; x, y = math.sin(a), math.cos(a)
            F.fil([(0, .148, .822, .008), (.026 * x, .148 + .026 * y, .845, .008), (.030 * x, .148 + .030 * y, .866, .004)], k=.003)
        F.ell((0, .148, .550), (.013,) * 3, k=.003)
        # casque effilé, voile, haute couronne en étoile
        F.tour([(.040, .835), (.056, .850), (.060, .895), (.058, .930), (.042, .965), (.010, .985)], ey=1.10, k=.003)
        F.cap((0, .058, .845), (0, .069, .925), .008, .006, k=.02)
        for s in (-1, 1):
            F.cap((s * .008, .078, .903), (s * .050, .048, .915), .0085, .0055, k=.001, creuse=True)
            for i in range(3):
                F.cap((s * .012, .080, .888 - .012 * i), (s * .032, .06, .884 - .012 * i), .0028, k=.001, creuse=True)
        pv = lambda a, z: (.010 * np.cos(a * 11 + np.sin(z * 5)) + .0035 * np.cos(a * 25)) * lisse(.95, .7, z)
        F.voile([(.205, .012), (.185, .25), (.150, .52), (.122, .74), (.092, .84), (.070, .905), (.050, .962)], lambda z: 1.75 - .30 * lisse(.80, .92, z), ey=.98, plis=pv)
        couronne(F, .945, .060, 10, .088, pointe=.0095, perle=.0105, evase=1.50, ey=1.06)
    return F, 2.24


def fou():
    F = Forme(); socle(F, .28)
    with F.repere((0, 0, .28), s=1.68):
        plis = lambda a, z: .008 * np.cos(a * 10) * lisse(.60, .3, z)
        F.tour([(.158, .0), (.155, .02), (.135, .15), (.112, .36), (.094, .56)], ey=.92, plis=plis)
        torse(F); ceinture(F, .56, .096)
        F.relief(lambda P: .003 * np.abs(np.sin(P[:, 2] * 105)) * (P[:, 1] > .03) * (np.abs(P[:, 0]) > .034), (0, .06, .65), .11)
        # étole brodée
        prof = lambda z: np.interp(z, [.03, .15, .36, .56, .70, .79], [.158, .140, .118, .100, .106, .075]).astype(np.float32)

        def etole(P):
            u, v = np.abs(P[:, 0]), P[:, 2]
            l = .030 + .012 * lisse(.2, .05, v)
            brod = .0025 * np.cos(P[:, 0] * 170) * np.cos((v - .05) * 170) + .004 * (u > l - .008)
            return np.maximum(np.maximum(u - l, np.abs(P[:, 1] - prof(v)) - .009 - brod), np.maximum(.03 - v, v - .79)) * .9
        F.op("+", etole, (0, .11, .41), .40, .001)

        def traverse(P):
            v = np.abs(P[:, 2] - .735)
            return np.maximum(np.maximum(v - .021, np.abs(np.hypot(P[:, 0], P[:, 1] / .80) - .134) * .8 - .007 - .003 * (v > .014)), np.maximum(np.abs(P[:, 0]) - .105, -P[:, 1]))
        F.op("+", traverse, (0, .06, .735), .15, .001)
        # main droite qui bénit, main gauche à la crosse
        bras(F, (.140, 0, .780), (.212, .040, .655), (.205, .105, .800), r=.033)
        for x, h in ((.196, .062), (.210, .066)):
            F.cap((x, .108, .815), (x, .112, .815 + h), .0100, .0085, k=.002)
        for x in (.222, .188):
            F.cap((x, .122, .806), (x, .134, .822), .0095, .008, k=.002)
        bras(F, (-.140, 0, .780), (-.205, .020, .640), (-.215, .115, .675), r=.033)
        X, Y = -.215, .140
        F.cap((X, Y, .0), (X, Y, .93), .0105, .0095)
        for z in (.10, .60, .75, .90):
            F.ell((X, Y, z), (.017, .017, .012), k=.003)
        F.tour([(.012, .90), (.020, .915), (.020, .935), (.012, .95)], c=(X, Y))
        pts = []
        for i in range(17):                                              # volute de la crosse
            a = PI + i / 16 * PI * 2.45; r = .058 * (1 - .72 * i / 16)
            pts.append((X + .010 + r * math.cos(a) + .048, Y, 1.005 - r * math.sin(a), .0125 - .005 * i / 16))
        F.fil([(X, Y, .94, .0115), pts[0]] + pts, k=.003); F.ell(pts[-1][:3], (.017,) * 3, k=.003)
        for p in pts[1:11:2]:
            F.ell((p[0] * 1.0 + (p[0] - X - .058) * .20, Y, p[2] + (p[2] - 1.005) * .20), (.008,) * 3, k=.003)
        pc = lambda a, z: (.011 * np.cos(a * 11 + np.sin(z * 6 + 1)) + .004 * np.cos(a * 27)) * lisse(.84, .45, z)
        F.voile([(.200, .012), (.188, .25), (.160, .52), (.138, .72), (.100, .820)], lambda z: 1.30 + .3 * lisse(.45, .8, z), ey=.90, plis=pc)
        with F.repere((0, -.200, .47), rot(-7, 0, 0)):                    # écu plus étroit, à la croix
            F.ecu(.108, .250, orne=armoiries(.108, .250))
        # casque et mitre
        F.tour([(.044, .835), (.060, .848), (.062, .900), (.060, .935)], ey=1.06, k=.003)
        F.cap((0, .062, .845), (0, .068, .900), .008, k=.02)
        for s in (-1, 1):
            F.cap((s * .009, .078, .896), (s * .054, .046, .899), .0085, k=.001, creuse=True)
            for i in range(4):
                F.cap((s * .014, .08, .878 - .009 * i), (s * .036, .058, .878 - .009 * i), .0028, k=.001, creuse=True)

        def mitre(P):
            x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2] - .925
            l = .066 + .012 * np.sin(np.clip(z / .15, 0, 1) * PI) - .078 * np.clip(z / .175, 0, 1.2) ** 2.4
            e = .068 - .040 * np.clip(z / .175, 0, 1)
            q = np.sqrt((x / np.maximum(l, .004)) ** 2 + (y / e) ** 2)
            d = (q - 1) * np.minimum(np.maximum(l, .004), e) * .8
            gal = .0045 * ((z < .022) | (x < .0085)) + .003 * lisse(.9, .8, np.hypot((x - .030) / .010, (z - .062) / .014)) * (y != 0)
            return np.maximum(d - gal, np.maximum(-z, z - .19))
        F.op("+", mitre, (0, 0, 1.01), .125, .001)
        F.boite((0, 0, 1.105), (.09, .007, .055), .003, k=.004, creuse=True)  # fente entre les deux pointes
        for s in (-1, 1):                                                 # fanons
            F.fil([(s * .026, -.066, .93, .011), (s * .034, -.092, .84, .012), (s * .036, -.118, .75, .013)], k=.004)
    return F, 2.20


def cavalier():
    F = Forme(); socle(F, .26)
    with F.repere((0, -.045, -.031), s=1.12):
        # cheval cabré
        F.ell((0, -.165, .70), (.135, .175, .155), R=rot(40, 0, 0))
        F.cap((0, -.13, .74), (0, .115, 1.00), .135, .140, k=.05)
        F.ell((0, .135, 1.02), (.125, .125, .155), R=rot(-25, 0, 0), k=.05)
        F.fil([(0, .13, 1.08, .118), (0, .195, 1.23, .092), (0, .225, 1.36, .074), (0, .250, 1.440, .062)], k=.04)
        for s in (-1, 1):
            F.fil([(s * .085, -.17, .68, .100), (s * .115, -.045, .515, .062), (s * .105, -.185, .385, .036), (s * .105, -.150, .295, .031)], k=.02)
            F.tour([(.052, .235), (.050, .25), (.036, .30)], c=(s * .105, -.135))
            y2, z2 = (.085, .035) if s > 0 else (0, 0)
            F.fil([(s * .075, .165, 1.00, .068), (s * .092, .355 + y2 * .3, 1.02 + z2 * 2, .046), (s * .088, .405 + y2, .885 + z2 * 2, .028), (s * .086, .375 + y2, .800 + z2 * 2, .027)], k=.015)
            F.ell((s * .092, .362 + y2 * .3, 1.02 + z2 * 2), (.050, .046, .050), k=.003)
            F.cap((s * .086, .372 + y2, .795 + z2 * 2), (s * .086, .355 + y2, .752 + z2 * 2), .029, .042, k=.004)
        # tête
        F.cap((0, .255, 1.445), (0, .335, 1.385), .064, .056, k=.02); F.cap((0, .335, 1.385), (0, .455, 1.270), .054, .037, k=.02)
        for s in (-1, 1):
            F.ell((s * .026, .300, 1.360), (.030, .055, .058), k=.015)
            F.ell((s * .018, .468, 1.262), (.024, .026, .028), k=.012)
            F.cap((s * .034, .490, 1.272), (s * .040, .478, 1.262), .0085, k=.004, creuse=True)
            F.ell((s * .050, .322, 1.418), (.014, .020, .016), k=.006); F.ell((s * .058, .328, 1.412), (.009, .012, .010), k=.001)
            F.cap((s * .036, .240, 1.480), (s * .046, .238, 1.575), .024, .006, k=.008)
            F.cap((s * .046, .258, 1.505), (s * .049, .250, 1.552), .010, .004, k=.003, creuse=True)
        F.cap((0, .330, 1.315), (0, .425, 1.215), .034, .022, k=.015)      # mâchoire
        F.cap((-.05, .486, 1.236), (.05, .486, 1.236), .0065, k=.003, creuse=True); F.cap((-.05, .425, 1.262), (.05, .425, 1.262), .006, k=.003, creuse=True)
        F.boite((0, .392, 1.392), (.030, .082, .012), .008, R=rot(-43, 0, 0), k=.003)   # chanfrein d'acier et sa pointe
        F.cap((0, .350, 1.440), (0, .420, 1.520), .017, .003, k=.004); F.tore((0, .352, 1.442), .020, .006, R=rot(-43, 0, 0))
        # crinière en mèches
        for i in range(8):
            t = i / 7; y, z = .205 - .150 * t - .02 * math.sin(t * PI), 1.505 - .385 * t
            F.cap((0, y + .01, z), (0, y - .055, z - .075), .030, .008, k=.004)
        # barde : lames de l'encolure, poitrail, caparaçon
        for i in range(6):
            t = i / 5; y, z, r = .150 + .080 * t, 1.150 + .235 * t, .113 - .036 * t
            F.tore((0, y, z), r, .010, R=rot(-24, 0, 0), k=.004)
        F.ell((0, .195, 1.00), (.118, .100, .125), R=rot(-25, 0, 0), k=.002)
        for s in (-1, 1):
            F.ell((s * .070, .272, 1.03), (.022, .014, .022), k=.003)

        def caparacon(P):
            y, z = P[:, 1] + .150, P[:, 2] - .69
            ca, sa = .72, .69; v, w = y * ca + z * sa, z * ca - y * sa    # le long du dos, perpendiculaire
            r = np.hypot(P[:, 0], np.where(w > 0, w, 0)) - (.168 - .10 * np.clip(v, -.1, .3) ** 2 + .008 * np.sin(v * 60))
            bas = -.165 - .018 * np.abs(np.sin(v * 24))
            gal = .005 * (w < bas + .030)
            return np.maximum(np.maximum(np.abs(r) - .010 - gal, bas - w), np.maximum(-.175 - v, v - .135)) * .8
        F.op("+", caparacon, (0, -.14, .70), .33, .002)
        F.relief(lambda P: .0035 * lisse(.35, .6, np.abs(np.sin((P[:, 1] + P[:, 2]) * 34)) * np.abs(np.sin((P[:, 2] - P[:, 1]) * 34))) * (np.abs(P[:, 0]) > .12), (0, -.15, .70), .24)
        F.fil([(0, -.315, .72, .040), (0, -.405, .68, .052), (.02, -.420, .53, .050), (.01, -.375, .36, .034), (0, -.33, .265, .018)], k=.01)   # queue
        F.relief(lambda P: .005 * np.sin(np.arctan2(P[:, 0], P[:, 1] + .36) * 9 + P[:, 2] * 14), (0, -.42, .50), .20)
        # selle et cavalier
        F.ell((0, -.165, .925), (.105, .040, .085), R=rot(20, 0, 0), k=.004)
        with F.repere((0, -.085, .405), rot(-6, 0, 0), 1.10):
            jambes(F, (.075, .0, .50), (.165, .135, .400), (.172, .060, .190), (.180, .150, .170))
            torse(F); tassettes(F, n=3); ceinture(F)
            bras(F, (.142, 0, .785), (.235, .015, .735), (.262, .080, .885), r=.034)      # bras levé
            with F.repere((.262, .080, .885), rot(-28, 14, 0)):                             # masse à ailettes
                F.cap((0, 0, -.085), (0, 0, .205), .0105); F.ell((0, 0, -.092), (.017,) * 3, k=.003)
                F.ell((0, 0, .235), (.026, .026, .045), k=.003)
                for i in range(6):
                    F.boite((0, 0, .235), (.052, .006, .034), .004, R=rot(0, 0, 60 * i), k=.002)
                F.cap((0, 0, .27), (0, 0, .305), .012, .003)
            bras(F, (-.142, 0, .785), (-.225, .020, .650), (-.180, .130, .620), r=.034)
            with F.repere((-.262, .040, .600), rot(0, 0, -78)):
                F.ecu(.100, .165, orne=armoiries(.100, .165, .0055))
            heaume(F, .915, .068)
            for i in range(7):                                                              # cimier en éventail
                a = -.9 + 1.8 * i / 6 - .25
                F.cap((0, .0, .985), (0, .085 * math.sin(a), .985 + .085 * math.cos(a)), .013, .009, k=.002)
            F.voile([(.165, .50), (.140, .65), (.095, .815)], lambda z: 1.9 + 0 * z, plis=lambda a, z: .008 * np.cos(a * 8), ey=.9)
    return F, 1.72


def tour():
    F = Forme()
    F.tour([(.40, 0), (.40, .070), (.385, .085), (.365, .10), (.365, .145), (.335, .175), (.325, .20), (.288, 1.06), (.300, 1.075), (.300, 1.10),
            (.355, 1.17), (.368, 1.18), (.368, 1.21), (.355, 1.22), (.355, 1.40)], octogone=True)
    F.tour([(.285, 1.26), (.285, 1.60)], octogone=True, creuse=True, k=.002)

    def briques(P):
        x, y, z = P.T; a = np.round(np.arctan2(x, y) / (PI / 4)) * (PI / 4)
        u = x * np.cos(a) - y * np.sin(a)
        rang = np.floor((z - .205) / .0835); v = (z - .205) - (rang + .5) * .0835
        L = .118; q = (u + (rang % 2) * L / 2) / L; du = (np.abs(q - np.round(q))) * L
        joint = lisse(.0085, .0035, np.minimum(du, .0418 - np.abs(v)))
        h = np.sin(np.floor(q + .5) * 12.9 + rang * 78.2 + a * 37.7) * .5 + .5
        return (.0095 * joint + .005 * h) * (z > .205) * (z < 1.055)
    F.relief(briques, (0, 0, .63), .56)
    for i in range(8):
        b = i * PI / 4; c, s = math.cos(b), math.sin(b); R = rot(0, 0, -45 * i)
        F.boite((.33 * s, .33 * c, 1.40), (.050, .07, .085), .003, R=R, creuse=True)   # créneaux
        for k in (-1, 1):                                                                 # corbeaux
            F.boite((.322 * s + k * .062 * c, .322 * c - k * .062 * s, 1.125), (.019, .034, .040), .006, R=R, k=.002)
        if i % 2 == 0:                                                                    # archères
            F.cap((.31 * s, .31 * c, .66), (.31 * s, .31 * c, .80), .017, k=.002, creuse=True)
            for k in (-1, 1):
                F.cap((.31 * s, .31 * c, .73), (.31 * s + k * .034 * c, .31 * c - k * .034 * s, .73), .013, k=.002, creuse=True)
    F.cap((0, .33, .20), (0, .33, .36), .070, k=.002); F.cap((0, .37, .185), (0, .37, .355), .050, k=.002, creuse=True)            # porte
    F.relief(lambda P: .006 * (np.abs(np.sin(P[:, 0] * 130)) < .25) * (P[:, 1] > .26), (0, .32, .28), .10)
    # guetteur
    with F.repere((0, .0, .60), rot(0, 0, 0), 1.32):
        torse(F); tassettes(F, n=3); ceinture(F)
        bras(F, (.142, 0, .785), (.215, .055, .675), (.085, .170, .690), r=.035)
        bras(F, (-.142, 0, .785), (-.225, .030, .665), (-.110, .150, .660), r=.035)
        epee(F, (-.300, .185, .800), (.045, .172, .702), l=.021, ep=.009, poignee=.085, garde=.055)
        with F.repere((-.150, -.120, .700), rot(-4, 0, -32)):
            F.ecu(.105, .195, orne=armoiries(.105, .195))
        # bassinet pointu à visière en bec
        z = .905
        F.tour([(.050, z - .075), (.066, z - .050), (.070, z), (.058, z + .045), (.032, z + .085), (.006, z + .118)], ey=1.06, k=.003)
        F.cap((0, .040, z - .010), (0, .118, z - .028), .052, .012, k=.006)
        F.cap((0, .062, z + .040), (0, .118, z - .020), .006, .005, k=.012)
        for s in (-1, 1):
            F.cap((s * .010, .092, z + .014), (s * .056, .040, z + .012), .0060, k=.001, creuse=True)
            F.ell((s * .070, .004, z + .004), (.010, .015, .015), k=.002)
            for i in range(3):
                F.cap((s * .012, .1 - .013 * i, z - .022), (s * .05, .088 - .013 * i, z - .024), .0036, k=.001, creuse=True)
        F.tour([(.092, .790), (.096, .800), (.070, .850), (.064, .858)], ey=.95); mailles(F, (0, 0, .825), .080, .018, .003)
    return F, 2.02


def pion():
    F = Forme(); socle(F, .28, .38)
    with F.repere((0, .005, .26), s=1.12):
        for s in (-1, 1):                                                 # accroupi, prêt à bondir
            F.cap((s * .085, -.120, .165), (s * .165, .105, .250), .082, .060, k=.02)
            F.cap((s * .165, .105, .250), (s * .150, .055, .045), .056, .040, k=.008)
            F.ell((s * .167, .128, .258), (.062, .056, .058), k=.003); F.tore((s * .167, .128, .258), .056, .008, R=rot(70, 0, 0))
            F.cap((s * .150, .060, .035), (s * .160, .215, .028), .044, .030, k=.005)
            for t in (.35, .6, .85):
                F.tore((s * .154, .060 + .155 * t, .032), .043 - .012 * t, .005, R=rot(80, 0, 0), k=.002)
        F.ell((0, -.130, .175), (.150, .125, .120), k=.03)
        F.cap((0, -.10, .24), (0, .075, .43), .135, .130, k=.04)
        F.ell((0, .075, .435), (.165, .125, .115), k=.03)
        for s in (-1, 1):
            F.ell((s * .160, .095, .430), (.088, .088, .078), k=.002); F.ell((s * .172, .100, .400), (.082, .084, .070), k=.0015)
            F.cap((s * .185, .105, .400), (s * .205, .205, .275), .055, .046)
            F.ell((s * .205, .205, .272), (.056, .054, .052), k=.003)
            F.cap((s * .205, .205, .272), (s * .055, .290, .235), .046, .036, k=.006); F.cap((s * .085, .275, .243), (s * .145, .243, .256), .038, .055, k=.002)
            F.ell((s * .038, .298, .235), (.042, .038, .040), k=.006)
            for i in range(3):
                F.cap((s * .050, .328, .258 - .020 * i), (-s * .012, .334, .254 - .020 * i), .0125, .011, k=.003)
        # salade à crête, visière baissée
        with F.repere((0, .195, .475), rot(-32, 0, 0), 1.0):
            F.ell((0, 0, .02), (.108, .122, .105), k=.004)
            F.tour([(.128, -.050), (.130, -.040), (.110, .010)], ey=1.14, k=.004)
            F.cap((0, -.120, .02), (0, .0, .128), .016, .018, k=.008); F.cap((0, .0, .128), (0, .118, .035), .018, .012, k=.008)
            for s in (-1, 1):
                F.fil([(s * .050, -.105, .03, .007), (s * .052, 0, .112, .007), (s * .046, .100, .045, .007)], k=.006)
                F.cap((s * .014, .150, -.006), (s * .085, .095, -.004), .0105, .008, k=.002, creuse=True)
                F.ell((s * .108, .0, .0), (.014, .022, .022), k=.003)
            F.cap((0, .085, -.05), (0, .105, -.085), .062, .040, k=.01)
            F.tore((0, 0, -.052), .128, .0075, k=.002)
        # l'écu sur le dos, comme une carapace
        with F.repere((0, -.140, .440), rot(-50, 0, 0)):
            F.ecu(.205, .330, ep=.014, courbe=1.5, orne=armoiries(.205, .330, .011), k=.002)
        F.relief(lambda P: .006 * np.abs(np.sin((P[:, 2] + .5 * P[:, 1]) * 75)) * (P[:, 1] < .04), (0, -.14, .20), .20)      # lames des reins
        F.fil([(-.13, .06, .52, .012), (-.05, .19, .40, .012), (.06, .215, .345, .012)], k=.003)   # baudrier
    return F, 1.12


PIECES = {"K": roi, "Q": dame, "B": fou, "N": cavalier, "R": tour, "P": pion}
