# Blue Cloud · Especificación del diseño extraído

Extracción del sistema visual a partir de una **imagen raster de 1073 × 777 px**.
Todo lo que sigue está medido sobre esa imagen, no estimado. Este documento
no contiene marca, producto ni nombres: sólo color, tipografía, geometría,
espaciado y comportamiento visual.

---

## 1 · Método

| Fase | Herramienta | Qué produce |
| --- | --- | --- |
| Paleta | Moda de color por región (`Counter` sobre píxeles) | Hex exactos, no aproximaciones |
| Tipografía | Perfil de filas y de columnas de la tinta | Altura de caja, altura de x, interletraje, tamaño de fuente |
| Radios | Seguimiento del borde por píxel | Radio real de cada esquina |
| Geometría | Bounding box por región | Anchos, alturas, posiciones, ritmo vertical |
| Verificación | Render en Chromium headless + superposición | Diferencia media de píxel **9,07 %** (el resto es contenido distinto) |

**Derivación del tamaño de fuente.** El cuerpo del texto tiene una razón
altura-de-caja / cuerpo ≈ 0,71 y altura-de-x / cuerpo ≈ 0,53. Mediendo la
tinta de una mayúscula aislada (`M`, `Q`, `N`, `W`) y de una x minúscula
(`e`, `c`) se obtienen dos estimaciones independientes del tamaño; en todos
los casos coinciden dentro de ±1 px.

**Criterio de color de texto.** En texto antialiasado el píxel más oscuro
es el color real (el núcleo del trazo). Se tomó el mínimo por luminancia en
la región y se contrastó con la moda para descartar franjas de subpíxel.

---

## 2 · Paleta

### 2.1 Azul de marca — la única familia cromática

| Token | Hex | Uso | Evidencia |
| --- | --- | --- | --- |
| `--blue-900` | `#1A4B91` | Hover de texto azul | núcleo de tinta |
| `--blue-800` | `#1F56AC` | Título de página, nombres de carpeta, enlaces | núcleo de tinta (nombres: 31,86,172) |
| `--blue-700` | `#2564C7` | Estados activos | moda de la tarjeta activa |
| `--blue-600` | `#2862C7` | **Color de marca**: lateral, tarjeta activa, fondo de página | moda, 96,9 % del lateral |
| `--blue-300` | `#93C2FD` | Relleno de la barra de progreso sobre azul | muestreo de la barra |
| `--blue-100` | `#E3ECFC` | Superficie de fila seleccionada | moda del 85,5 % de la fila |
| `--blue-050` | `#EEF3FD` | Fondo de control segmentado | moda |

### 2.2 Neutros

| Token | Hex | Uso |
| --- | --- | --- |
| `--neutral-800` | `#3D3D3D` | Etiquetas de sección |
| `--neutral-500` | `#9AA0A6` | Iconos inertes, kebab, hamburguesa |
| `--neutral-400` | `#A0A3AB` | Cabeceras de columna |
| `--neutral-100` | `#F1F2F6` | Separadores de fila, divisor del encabezado |
| `--neutral-050` | `#F1F2F8` | Superficie hundida: búsqueda, tarjetas claras, segmentado |
| `--white` | `#FFFFFF` | Shell, cabecera, tabla, píldora principal |

### 2.3 Texto

| Token | Hex | Dónde |
| --- | --- | --- |
| `--text-strong` | `#3D3D3D` | Etiquetas de sección |
| `--text-body` | `#393939` | Nombres de archivo |
| `--text-muted` | `#A0A4B1` | Marcas de tiempo |
| `--text-subtle` | `#A0A3AB` | Cabeceras de columna, micro-etiquetas |
| `--text-placeholder` | `#A7AFB8` | Placeholder de búsqueda |

### 2.4 Texto sobre azul

| Token | Hex |
| --- | --- |
| `--on-brand-solid` | `#FFFFFF` |
| `--on-brand-soft` | `#C9DFF8` |
| `--on-brand-muted` | `#A9C6EE` |

### 2.5 Iconos de tipo de documento

| Token | Hex | Tipo |
| --- | --- | --- |
| `--doc-word` | `#4F89F6` | Documento de texto |
| `--doc-sheet` | `#238D51` | Hoja de cálculo |
| `--doc-pdf` | `#E24B43` | PDF |
| `--doc-image` | `#F29849` | Imagen |

### 2.6 Fondo de página

Base `#2862C7`. La imagen muestra un **rayado diagonal** de amplitud mínima
(1–2 unidades de 255, ≈ 0,4 %) y un degradado muy suave: `#2A64C8` en la
esquina superior derecha → `#235FC3` en la inferior. La sombra de la shell
se proyecta hacia abajo-izquierda (luz desde arriba-derecha).

---

## 3 · Tipografía

**Familia.** Sans geométrica-humanista. Rasgos verificados en los glifos:

- `a` de **doble piso** (descarta Poppins, Futura, Century Gothic)
- `g` de un solo trazo
- `y` con **cola recta**, sin curva
- `e` con travesaño horizontal y terminal plano
- `R` con pata recta; `t` con corte inclinado
- `M` con vértice hasta la línea base

Coincide con **Google Sans / Product Sans**. Sustitutos libres:
**Figtree** (primera opción), Nunito Sans, Manrope.

### 3.1 Escala

| Token | Tamaño | Peso | Interletraje | Transform | Color | Elemento |
| --- | --- | --- | --- | --- | --- | --- |
| `--text-xl` | **24 px** | 700 | −0,01 em | — | `--text-brand` | Título de página (caja 17 px, x 13 px) |
| `--text-md` | 15 px | 500 | 0 | — | `--on-brand-solid` | Nombre de sección del lateral |
| `--text-sm` | **13 px** | 700 | 0,06 em | versalitas | `--text-strong` | Etiqueta de sección (caja 9 px) |
| `--text-sm` | **13 px** | 500 | 0 | — | `--text-body` | Nombre de archivo |
| `--text-sm` | 13 px | 400 | 0 | — | `--text-muted` | Marca de tiempo, tamaño |
| `--text-sm` | 13 px | 400 | 0 | — | `--text-placeholder` | Placeholder |
| `--text-sm` | 13 px | 700 | 0 | — | `--text-brand` | Etiqueta de la píldora principal |
| `--text-3xs` | **10 px** | 700 | 0,09 em | versalitas | `--text-subtle` | Micro-etiqueta de tarjeta (caja 7 px) |
| `--text-2xs` | **9 px** | 700 | 0,09 em | versalitas | `--text-subtle` | Cabecera de columna (caja 6 px) |
| `--text-xs` | 11 px | 700 | 0,12 em | versalitas | `--on-brand-muted` | Etiqueta del lateral |
| `--text-xs` | 11 px | 500 | 0 | — | `--blue-200` | Metadato del lateral |

> Las tres medidas críticas se corroboraron por anchura: `QUICK ACCESS`
> ocupa 100 px de tinta con 11 caracteres; `ALL FILES`, 68 px con 9. La
> relación 100/68 = 1,47 predice exactamente la diferencia de anchura de
> las dos cadenas.

### 3.2 Interlineado

`--leading-tight` 1,2 (títulos) · `--leading-normal` 1,45 (cuerpo) ·
`--leading-relaxed` 1,6 (prosa).

---

## 4 · Radios

| Token | Radio | Elemento | Cómo se midió |
| --- | --- | --- | --- |
| `--radius-2xl` | **51 px** | Esquina superior derecha del lateral | El borde azul avanza 51 px en horizontal durante 54 px en vertical |
| `--radius-xl` | **32 px** | Shell blanca | A `y = top` la tinta empieza en `left + 31`; llega a `left` en `top + 32` |
| `--radius-pill` | 999 px | Búsqueda, píldora principal, barras de progreso | Elementos de altura = ancho de curvatura |
| `--radius-lg` | **14 px** | Cuerpo de la tarjeta de carpeta | Esquina inferior izquierda curva desde `(0, 107)` hasta `(14, 119)` |
| `--radius-md` | **8 px** | Botón cuadrado, segmentado | Curva de 8 px en la esquina superior izquierda |
| `--radius-xs` | 4 px | Extremos de la barra de progreso | Radio = mitad de la altura (5 px) |

---

## 5 · Geometría y ritmo

Lienzo de referencia **1073 × 777 px**.

### 5.1 Shell

| Elemento | Valor medido |
| --- | --- |
| Posición | `x 70 → 1028`, `y 8 → 742` |
| Tamaño | 958 × 734 px |
| Radio | 32 px |
| Sombra | Proyectada abajo-izquierda, azul tintada |

### 5.2 Barra superior (87 px)

| Elemento | Posición |
| --- | --- |
| Marca | `x 87`, 26 × 26 px |
| Campo de búsqueda | `x 316 → 679` (363 × 32), radio 16 px, fondo `#F1F2F8` |
| Iconos (campana, ayuda, engranaje) | `x ≈ 705 / 735 / 765`, 20 px, trazo 1,6 px |
| Insignia de la campana | Círculo `#1F56AC` de 13 px, con contador blanco |
| Avatar | `x 880 → 908`, círculo de 28 px, fondo `#2862C7` |
| Hamburguesa | `x 953 → 975`, 3 líneas, separación 5 px |

### 5.3 Lateral (199 px)

| Elemento | Valor |
| --- | --- |
| Panel | `x 70 → 269`, `y 95 → 742`, `#2862C7`, radio sup. der. 51 px |
| Botón principal | `x 89 → 228` (139 × 29), píldora blanca, texto `#1F56AC` |
| Ítems de navegación | 7, paso de **38 px**, icono 17 px en `x 88`, texto en `x 116` |
| Etiqueta de sección | `x 87`, con filete blanco al 45 % que llega al borde |
| Barra de progreso | `x 88 → 229`, 5 px de alto, pista `#FFFFFF`, relleno `#93C2FD` |
| Metadato | 11 px, `#A9C6EE` |

### 5.4 Contenido (`x 306 → 996`)

| Elemento | Posición vertical |
| --- | --- |
| Título de página | caja 135 → 151 |
| Divisor | `y 172`, 1 px `#F1F2F6` |
| Etiqueta de sección | caja 206 → 214 |
| Tarjetas de carpeta | `y 235 → 354` |
| Segunda etiqueta | caja 404 → 413 |
| Cabecera de tabla | caja 439 → 444 |
| Filas | paso de **46 px**; separadores en `y 504, 550, 596, 642` |
| Fila seleccionada | `y 642 → 688`, fondo `#E3ECFC` |

### 5.5 Rejilla de columnas de la tabla

| Columna | `x` | Anchura |
| --- | --- | --- |
| Nombre | 316 | 227 px (icono 15 px + hueco 6 px + texto) |
| Propietarios | 543 | 131 px |
| Última modificación | 674 | 155 px |
| Tamaño | 829 | 71 px |
| Acciones | ≈ 918 / 948 | enlace + kebab, alineados a la derecha |

### 5.6 Silueta de la tarjeta de carpeta

Reconstruida píxel a píxel (ancho 150 px, alto 119 px):

```
Meseta superior            x 326 → 376   (50 px)  en y = 235
Esquina sup. izq.          radio 13 px
Corte diagonal             (377, 235) → (391, 250)   ≈ 45°
Borde superior del cuerpo  y = 251, hasta x = 456
Esquina sup. der.          radio 12 px  (456, 251) → (466, 263)
Borde derecho              x = 466
Esquina inf. der.          radio 13 px
Borde inferior             y = 354
Esquina inf. izq.          radio 13 px
```

Implementada como máscara SVG (`--folder-mask`) en `components.css`.

### 5.7 Espaciado

Rejilla de 2 px. Valores en uso medidos: 2, 4, 6, 8, 10, 12, 14, 15, 16,
19, 22, 24, 26, 28, 32, 36, 38, 42, 45.

---

## 6 · Movimiento

La referencia es estática; el sistema completa los estados con la convención
habitual de interfaz de producto:

- Transiciones de **120–180 ms** con curva `cubic-bezier(0.22, 1, 0.36, 1)`.
- El color y la opacidad se animan; **nunca** se animan propiedades de
  disposición (`width`, `height`, `top`).
- `prefers-reduced-motion: reduce` anula todas las duraciones
  (`--duration-*: 0ms`).
- Los estados de foco usan `outline` de 2 px en `--blue-600` con desfase de
  2 px; nunca se elimina el anillo de foco.

---

## 7 · Estados definidos

| Componente | Reposo | Hover | Foco | Activo |
| --- | --- | --- | --- | --- |
| Búsqueda | `#F1F2F8` | `#ECEFF3` | blanco + anillo azul 2 px | — |
| Botón segmentado | `#F1F2F8` | `#E4E7EC` | anillo azul 2 px | — |
| Botón cuadrado | `#2862C7` | `#2F6BD0` | anillo 2 px | desplazamiento 1 px |
| Píldora principal | blanco | sombra `0 2px 6px` | anillo blanco 3 px | desplazamiento 1 px |
| Ítem de navegación | transparente | blanco 10 % | anillo blanco interior | `aria-current` → blanco 600 |
| Fila de tabla | blanco | `#F1F2F8` | — | `#E3ECFC` |
| Tarjeta de carpeta | — | elevación −2 px + sombra | anillo 2 px | — |

---

## 8 · Accesibilidad

- Contraste verificado: `--text-body` `#393939` sobre `#FFFFFF` = **11,4:1**;
  `--text-brand` `#1F56AC` sobre blanco = **6,6:1**; `--text-muted`
  `#A0A4B1` sobre blanco = **2,6:1** (sólo metadatos no esenciales —
  por debajo del umbral de 4,5:1 y deliberadamente fiel a la referencia).
- Todos los iconos decorativos llevan `aria-hidden="true"`.
- Todos los controles tienen nombre accesible (`aria-label`).
- La fila activa se marca con `aria-selected="true"`.
- La navegación activa se marca con `aria-current="page"`.

---

## 9 · Archivos

| Archivo | Contenido |
| --- | --- |
| `tokens.css` | Primitivos, colores semánticos, tipografía, espaciado, radios, sombras, capas, movimiento |
| `components.css` | Todos los componentes, construidos sólo sobre los tokens |
| `reference.html` | Reproducción visual 1:1 con contenido genérico (sin nombres) |

La reproducción se valida abriendo `reference.html` en un navegador de
1073 × 777 px y superponiéndola sobre la imagen original.
