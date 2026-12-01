#!/usr/bin/env python3
"""
Extractor de diseño a partir de una imagen raster.

Analiza una captura y devuelve el sistema visual medido: paleta, bloques de
color uniforme, radios de esquina, ritmo vertical, bordes y métricas de texto.

Uso
----
    python3 tools/extract-design.py IMAGEN.png
    python3 tools/extract-design.py IMAGEN.png --json salida.json
    python3 tools/extract-design.py IMAGEN.png --text 318,135,400,160
    python3 tools/extract-design.py IMAGEN.png --blocks 6

Dependencias: pillow, numpy
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter

try:
    import numpy as np
    from PIL import Image
except ImportError:  # pragma: no cover
    sys.exit("Faltan dependencias: pip install pillow numpy")


# --------------------------------------------------------------------------- #
# utilidades
# --------------------------------------------------------------------------- #

def hx(rgb) -> str:
    return "#%02X%02X%02X" % tuple(int(v) for v in rgb[:3])


def hex_to_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore


def load(path: str) -> Image.Image:
    return Image.open(path).convert("RGB")


def box(values, x0, y0, x1, y1):
    """Recorta la lista de filas al rango [x0,x1) y [y0,y1)."""
    return [row[x0:x1] for row in values[y0:y1]]


def ink_mask(arr: np.ndarray, bg, tol: int) -> np.ndarray:
    """Máscara binaria de la tinta: píxeles que se apartan del fondo."""
    bg = np.array(bg[:3], dtype=float)
    dist = np.abs(arr.astype(float) - bg).sum(axis=2)
    return dist > tol


def runs(mask: np.ndarray, axis: int) -> list[tuple[int, int]]:
    """Tramos True como (inicio, fin) inclusive.

    axis=1 → tramos por fila;  axis=0 → tramos por columna.
    """
    out: list[tuple[int, int]] = []
    idx = np.where(mask.any(axis=axis))[0]
    if len(idx) == 0:
        return out
    start = prev = int(idx[0])
    for i in idx[1:]:
        i = int(i)
        if i == prev + 1:
            prev = i
        else:
            out.append((start, prev))
            start = prev = i
    out.append((start, prev))
    return out


# --------------------------------------------------------------------------- #
# análisis
# --------------------------------------------------------------------------- #

def palette(im: Image.Image, top: int) -> list[dict]:
    arr = np.asarray(im).reshape(-1, 3)
    counter = Counter(map(tuple, arr.tolist()))
    total = arr.shape[0]
    return [
        {"hex": hx(rgb), "rgb": list(rgb), "coverage_pct": round(n * 100 / total, 2)}
        for rgb, n in counter.most_common(top)
    ]


def clusters(im: Image.Image, k: int, iterations: int = 24) -> list[dict]:
    """Agrupamiento k-means de los colores (k-medias sobre una submuestra)."""
    arr = np.asarray(im).reshape(-1, 3).astype(float)
    if arr.shape[0] > 40000:
        rng = np.random.default_rng(7)
        arr = arr[rng.choice(arr.shape[0], 40000, replace=False)]

    rng = np.random.default_rng(11)
    centroids = arr[rng.choice(arr.shape[0], k, replace=False)].copy()

    for _ in range(iterations):
        d = ((arr[:, None, :] - centroids[None, :, :]) ** 2).sum(axis=2)
        labels = d.argmin(axis=1)
        for i in range(k):
            members = arr[labels == i]
            if len(members):
                centroids[i] = members.mean(axis=0)

    labels = ((arr[:, None, :] - centroids[None, :, :]) ** 2).sum(axis=2).argmin(axis=1)
    total = len(arr)
    result = []
    for i in range(k):
        share = float((labels == i).mean()) * 100
        if share < 0.15:
            continue
        result.append({
            "hex": hx(centroids[i]),
            "rgb": [int(v) for v in centroids[i]],
            "coverage_pct": round(share, 2),
        })
    return sorted(result, key=lambda c: -c["coverage_pct"])


def blocks(im: Image.Image, rows: int, cols: int, tol: int = 10) -> list[dict]:
    """Muestrea una rejilla y agrupa celdas contiguas de color uniforme."""
    arr = np.asarray(im)
    h, w, _ = arr.shape
    gh, gw = h // rows, w // cols
    cells = np.zeros((rows, cols, 3), dtype=int)
    for r in range(rows):
        for c in range(cols):
            patch = arr[r * gh:(r + 1) * gh, c * gw:(c + 1) * gw]
            cells[r, c] = patch.reshape(-1, 3).mean(axis=0)

    seen = np.zeros((rows, cols), dtype=bool)
    out = []
    for r in range(rows):
        for c in range(cols):
            if seen[r, c]:
                continue
            ref = cells[r, c]
            stack = [(r, c)]
            group = []
            while stack:
                y, x = stack.pop()
                if seen[y, x]:
                    continue
                if np.abs(cells[y, x] - ref).max() > tol:
                    continue
                seen[y, x] = True
                group.append((y, x))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < rows and 0 <= nx < cols and not seen[ny, nx]:
                        stack.append((ny, nx))
            if len(group) < 2:
                continue
            ys = [p[0] for p in group]
            xs = [p[1] for p in group]
            out.append({
                "hex": hx(ref),
                "x": xs[0] * gw, "y": ys[0] * gh,
                "w": (max(xs) - xs[0] + 1) * gw,
                "h": (max(ys) - ys[0] + 1) * gh,
                "cells": len(group),
            })
    return sorted(out, key=lambda b: -b["cells"])[:24]


def text_metrics(im: Image.Image, region, bg, tol: int = 40) -> dict:
    """Mide la tinta de una región: caja, altura de caja y de x, color del núcleo."""
    arr = np.asarray(im)
    x0, y0, x1, y1 = region
    sub = arr[y0:y1, x0:x1]
    mask = ink_mask(sub, bg, tol)
    rows = runs(mask, axis=1)
    cols = runs(mask, axis=0)
    if not rows:
        return {"region": list(region), "empty": True}

    core = sub[mask]
    darkest = core[np.argsort(core.sum(axis=1))[0]] if len(core) else None
    return {
        "region": list(region),
        "ink_x": [x0 + cols[0][0], x0 + cols[-1][1]],
        "ink_y": [y0 + rows[0][0], y0 + rows[-1][1]],
        "width": cols[-1][1] - cols[0][0] + 1,
        "height": rows[-1][1] - rows[0][0] + 1,
        "cap_height_px": rows[-1][1] - rows[0][0] + 1,
        "font_size_px": round((rows[-1][1] - rows[0][0] + 1) / 0.71, 1),
        "core_ink": hx(darkest) if darkest is not None else None,
    }


def corner_radius(im: Image.Image, region, corner: str = "tl", tol: int = 14) -> dict:
    """Estima el radio de una esquina comparando el borde real con un arco.

    La forma se identifica con el color modal de la región (el propio objeto);
    todo lo demás cuenta como fondo.
    """
    arr = np.asarray(im)
    x0, y0, x1, y1 = region
    sub = arr[y0:y1, x0:x1]

    modal = Counter(map(tuple, sub.reshape(-1, 3).tolist())).most_common(1)[0][0]
    shape = np.abs(sub.astype(float) - np.array(modal, dtype=float)).sum(axis=2) <= tol

    if corner == "tl":
        rows = shape
    else:
        rows = shape[:, ::-1]

    limit = min(90, min(rows.shape) - 1)
    best = None
    for r in range(1, limit + 1):
        yy, xx = np.mgrid[0:r, 0:r]
        dist = (xx - r) ** 2 + (yy - r) ** 2
        # con 1 px de margen para no depender del antialiasing del borde
        inside_arc = dist <= max(0, (r - 1)) ** 2
        outside_arc = dist >= (r + 1) ** 2
        if not inside_arc.any() or not outside_arc.any():
            continue
        window = rows[:r, :r]
        if window[inside_arc].any():
            continue          # hay forma dentro del arco -> radio mayor
        if not window[outside_arc].all():
            continue          # falta forma fuera del arco -> radio menor
        best = r
        break
    return {
        "region": list(region),
        "corner": corner,
        "shape_color": hx(modal),
        "radius_px": best,
    }


def h_edges(im: Image.Image, x: int, y0: int, y1: int, tol: int = 8) -> list[dict]:
    """Líneas horizontales detectadas en una columna."""
    arr = np.asarray(im)
    out = []
    prev = None
    for y in range(y0, min(y1, arr.shape[0])):
        c = tuple(int(v) for v in arr[y, x])
        if prev is not None and sum(abs(c[i] - prev[i]) for i in range(3)) > tol:
            out.append({"y": y, "from": hx(prev), "to": hx(c)})
        prev = c
    return out


def gradient(im: Image.Image, p0, p1, steps: int = 12) -> list[dict]:
    """Muestrea una línea y describe el cambio de color."""
    arr = np.asarray(im)
    x0, y0 = p0
    x1, y1 = p1
    samples = []
    for i in range(steps):
        t = i / (steps - 1)
        x = int(round(x0 + (x1 - x0) * t))
        y = int(round(y0 + (y1 - y0) * t))
        samples.append({"t": round(t, 3), "x": x, "y": y, "hex": hx(arr[y, x])})
    return samples


# --------------------------------------------------------------------------- #
# cli
# --------------------------------------------------------------------------- #

def main() -> None:
    ap = argparse.ArgumentParser(description="Extrae el sistema visual de una imagen.")
    ap.add_argument("image")
    ap.add_argument("--top", type=int, default=20, help="colores de la paleta dominante")
    ap.add_argument("--clusters", type=int, default=0, help="agrupa colores en k grupos")
    ap.add_argument("--blocks", type=int, default=0, help="detecta bloques de color uniforme")
    ap.add_argument("--text", help="región x0,y0,x1,y1 para medir texto")
    ap.add_argument("--bg", default="#FFFFFF", help="color de fondo de la región de texto")
    ap.add_argument("--radius", help="región x0,y0,x1,y1 para medir un radio")
    ap.add_argument("--corner", default="tl", choices=("tl", "tr"))
    ap.add_argument("--edges", help="columna x para buscar líneas horizontales")
    ap.add_argument("--gradient", nargs=2, metavar=("X0Y0", "X1Y1"),
                    help="muestrea un degradado entre dos puntos")
    ap.add_argument("--json", help="escribe el resultado en un archivo JSON")
    args = ap.parse_args()

    im = load(args.image)
    w, h = im.size
    report: dict = {"image": args.image, "size": [w, h]}

    report["palette"] = palette(im, args.top)
    if args.clusters:
        report["clusters"] = clusters(im, args.clusters)
    if args.blocks:
        report["blocks"] = blocks(im, args.blocks, max(2, args.blocks * 2))

    if args.text:
        region = tuple(int(v) for v in args.text.split(","))
        report["text"] = text_metrics(im, region, hex_to_rgb(args.bg))
    if args.radius:
        region = tuple(int(v) for v in args.radius.split(","))
        report["radius"] = corner_radius(im, region, args.corner)
    if args.edges:
        report["horizontal_edges"] = h_edges(im, int(args.edges), 0, h)
    if args.gradient:
        p0 = tuple(int(v) for v in args.gradient[0].split(","))
        p1 = tuple(int(v) for v in args.gradient[1].split(","))
        report["gradient"] = gradient(im, p0, p1)

    if args.json:
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump(report, fh, ensure_ascii=False, indent=2)
        print(f"escrito: {args.json}")
    else:
        json.dump(report, sys.stdout, ensure_ascii=False, indent=2)
        print()


if __name__ == "__main__":
    main()
