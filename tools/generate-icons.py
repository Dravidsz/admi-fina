#!/usr/bin/env python3
"""
Genera los iconos del sitio a partir de la marca de QBITEC.

La marca es la misma que usa la barra superior: una lupa con las barras
ascendentes de un gráfico dentro. Es un trazo monocromo, así que en el
favicon toma el azul de marca `#2862C7`.

Aquí se rasteriza en los tamaños que exigen los navegadores y las pantallas
de inicio:

    favicon.ico        16, 32 y 48 px  (favicon clásico de escritorio)
    icon-192.png       192 px           (manifiesto web / PWA)
    icon-512.png       512 px           (manifiesto web / PWA)
    apple-touch-icon.png  180 px       (iOS, no admite transparencia)

Uso:  python3 tools/generate-icons.py
"""

import math
import os
from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, "assets")

AZUL = (40, 98, 199, 255)  # #2862C7 — el azul de marca de :root

# El mismo trazado que el SVG de la barra superior, en coordenadas de 32×32.
LENTE = (14.5, 14.5)      # centro de la lente
RADIO = 9.75              # radio del trazo central
GROSOR_LENTE = 3.5        # grosor del aro
MANIJO = ((20.51, 20.51), (25.46, 25.46))   #asa de la lupa
GROSOR_MANIJO = 4.4
BARRAS = (               # (x, y superior, ancho, alto)
    (8.4, 15.2, 2.4, 3.3),
    (12.2, 13.0, 2.4, 5.5),
    (16.0, 10.8, 2.4, 7.7),
)
OPACIDAD_BARRAS = 0.62


def icono(lado):
    """Dibuja la marca en un lienzo cuadrado del tamaño pedido."""
    escala = lado / 32.0
    imagen = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    dibujo = ImageDraw.Draw(imagen)

    def px(x, y):
        return (round(x * escala), round(y * escala))

    def grosor(g):
        return max(1, round(g * escala))

    # El aro: el trazo del SVG se dibuja centrado en la circunferencia, así
    # que lo que se ve es un anillo de `GROSOR_LENTE` de grosor.
    exterior = RADIO + GROSOR_LENTE / 2
    interior = RADIO - GROSOR_LENTE / 2
    cx, cy = px(*LENTE)
    dibujo.ellipse(
        [cx - round(exterior * escala), cy - round(exterior * escala),
         cx + round(exterior * escala), cy + round(exterior * escala)],
        fill=AZUL,
    )
    if interior > 0:
        hueco = round(interior * escala)
        dibujo.ellipse([cx - hueco, cy - hueco, cx + hueco, cy + hueco], fill=(0, 0, 0, 0))

    # El asa, con los extremos redondeados.
    dibujo.line([px(*MANIJO[0]), px(*MANIJO[1])], fill=AZUL, width=grosor(GROSOR_MANIJO))
    r = grosor(GROSOR_MANIJO) / 2
    for punto in MANIJO:
        x, y = px(*punto)
        dibujo.ellipse([x - r, y - r, x + r, y + r], fill=AZUL)

    # Las barras del gráfico, con las esquinas superiores redondeadas.
    color_barra = (AZUL[0], AZUL[1], AZUL[2], int(255 * OPACIDAD_BARRAS))
    for x, y, ancho, alto in BARRAS:
        x0, y0 = px(x, y)
        x1, y1 = px(x + ancho, y + alto)
        radio = max(1, round(0.7 * escala))
        dibujo.rounded_rectangle([x0, y0, x1, y1], radius=radio, fill=color_barra,
                                 corners=(True, True, False, False))

    return imagen


def principal():
    os.makedirs(DESTINO, exist_ok=True)

    icono(512).save(os.path.join(DESTINO, "icon-512.png"), "PNG", optimize=True)
    icono(192).save(os.path.join(DESTINO, "icon-192.png"), "PNG", optimize=True)
    icono(180).save(os.path.join(DESTINO, "apple-touch-icon.png"), "PNG", optimize=True)

    # El .ico guarda las tres medidas en un solo archivo: el navegador elige
    # la que corresponde al tamaño de la pestaña o del icono del escritorio.
    icono(48).save(
        os.path.join(DESTINO, "favicon.ico"),
        "ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )

    print("Iconos generados en assets/:")
    for nombre in ("favicon.ico", "icon-192.png", "icon-512.png", "apple-touch-icon.png"):
        ruta = os.path.join(DESTINO, nombre)
        print(f"  {nombre:24s} {os.path.getsize(ruta):>7,d} bytes")


if __name__ == "__main__":
    principal()
