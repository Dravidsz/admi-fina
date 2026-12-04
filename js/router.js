/**
 * Enrutado por módulo.
 *
 * El aplicativo tiene ocho módulos y cada uno merece su propia dirección
 * pública: `/modulo/3/` para el balance, `/modulo/5/` para las razones.
 * No es un capricho de navegación — es lo que permite que un buscador
 * indexe ocho páginas con contenido y no una sola pantalla sin texto.
 *
 * Al cambiar de módulo el enrutador:
 *
 *   1. escribe la dirección nueva en la barra del navegador (`pushState`),
 *      para que el módulo se pueda compartir y marcar como favorito;
 *   2. actualiza el título, la descripción, el canonical y las etiquetas
 *      sociales, que es lo que el buscador lee de cada página;
 *   3. atiende el botón «atrás» del navegador.
 *
 * La raíz del sitio —y la ruta base de un despliegue en subcarpeta, como
 * un proyecto de GitHub Pages— se deduce de la dirección del propio
 * archivo de este script, de modo que el mismo código funciona en la raíz
 * de un dominio, en una subcarpeta y en un archivo abierto en el disco.
 */
(function () {
    'use strict';

    /**
     * Dirección base del sitio, deducida de dónde se cargó este archivo:
     * `…/js/router.js` → `…/`. Es la única forma fiable de conocer la
     * base cuando el sitio vive en una subcarpeta.
     */
    const URL_BASE = (function () {
        const script = document.currentScript;
        const ruta = (script && script.src) ? script.src : window.location.href;
        const corte = ruta.replace(/\/js\/[^/]*(\?.*)?$/, '/');
        return corte;
    })();

    const RUTA_BASE = URL_BASE.replace(/^https?:\/\/[^/]+/, '').replace(/\/+$/, '/') || '/';

    /**
     * Módulo que corresponde a la dirección actual.
     * Acepta las dos formas que conviven: la ruta (`/modulo/5/`) y el
     * fragmento (`#/modulo/5`), que es lo que se usa al abrir el archivo
     * directamente en el disco, donde no hay servidor que resuelva rutas.
     */
    function moduloDesdeUrl() {
        const hash = window.location.hash.replace(/^#\/?/, '');
        const delHash = hash.match(/^modulo\/(\d+)/);
        if (delHash) return claveDeModulo(parseInt(delHash[1], 10));

        const partes = window.location.pathname.split('/').filter(Boolean);
        const i = partes.lastIndexOf('modulo');
        if (i >= 0 && partes[i + 1]) return claveDeModulo(parseInt(partes[i + 1], 10));

        return 'capture';
    }

    /** Clave interna del módulo a partir de su número de la lista. */
    function claveDeModulo(numero) {
        const claves = Object.keys(SITE_CONFIG.modulos);
        for (let i = 0; i < claves.length; i++) {
            if (SITE_CONFIG.modulos[claves[i]].numero === numero) return claves[i];
        }
        return 'capture';
    }

    /** Ruta pública del módulo, relativa a la base del sitio. */
    function rutaDeModulo(clave) {
        const meta = SITE_CONFIG.modulos[clave];
        if (!meta || !meta.ruta) return RUTA_BASE;
        return RUTA_BASE + meta.ruta;
    }

    /**
     * Dirección canónica del módulo.
     *
     * El primer módulo se publica en la raíz del sitio: `/modulo/1/` es
     * una dirección alternativa que apunta a la misma página, y el
     * canonical declara cuál de las dos es la buena. Así el buscador no
     * ve dos páginas con el mismo contenido.
     */
    function canonicalDeModulo(clave) {
        const meta = SITE_CONFIG.modulos[clave];
        if (!meta || meta.numero === 1) return URL_BASE;
        return URL_BASE + meta.ruta;
    }

    /** Escribe la dirección del módulo en la barra del navegador. */
    function aplicarRuta(clave, reemplazar) {
        const meta = SITE_CONFIG.modulos[clave];
        if (!meta) return;

        // Con el archivo abierto en el disco no hay servidor que resuelva
        // rutas: se usa el fragmento, que sí funciona en el disco.
        if (window.location.protocol === 'file:') {
            const destinoHash = '#/' + (meta.ruta || '');
            if (window.location.hash === destinoHash) return;
            window.location.hash = destinoHash;
            return;
        }

        const destino = rutaDeModulo(clave);
        if (window.location.pathname === destino) return;

        if (window.history && window.history.pushState) {
            const estado = { modulo: clave };
            if (reemplazar) window.history.replaceState(estado, '', destino);
            else window.history.pushState(estado, '', destino);
        } else {
            window.location.hash = '#/' + (meta.ruta || '');
        }
    }

    /** Escribe o reemplaza una etiqueta `<meta>`. */
    function escribirMeta(atributo, valor, contenido) {
        let etiqueta = document.querySelector(`meta[${atributo}="${valor}"]`);
        if (!etiqueta) {
            etiqueta = document.createElement('meta');
            etiqueta.setAttribute(atributo, valor);
            document.head.appendChild(etiqueta);
        }
        etiqueta.setAttribute('content', contenido);
    }

    /** Escribe o reemplaza el `<link rel="canonical">`. */
    function escribirCanonical(url) {
        let enlace = document.querySelector('link[rel="canonical"]');
        if (!enlace) {
            enlace = document.createElement('link');
            enlace.setAttribute('rel', 'canonical');
            document.head.appendChild(enlace);
        }
        enlace.setAttribute('href', url);
    }

    /** Actualiza el bloque de datos estructurados con la dirección real. */
    function escribirJsonLd(url, titulo, descripcion) {
        const bloque = document.querySelector('script[type="application/ld+json"]');
        if (!bloque) return;
        let datos;
        try {
            datos = JSON.parse(bloque.textContent);
        } catch (e) {
            return;
        }
        datos.url = url;
        datos.name = titulo;
        datos.description = descripcion;
        bloque.textContent = JSON.stringify(datos, null, 4);
    }

    /**
     * Refleja el módulo activo en los metadatos de la página.
     * Es lo que el buscador ve en los resultados de cada módulo.
     */
    function actualizarMeta(clave) {
        const meta = SITE_CONFIG.modulos[clave];
        if (!meta) return;

        // El primer módulo se publica en la portada: su título es el del
        // aplicativo entero, no el de una sección más.
        const esPortada = meta.numero === 1;
        const titulo = esPortada
            ? (SITE_CONFIG.tituloPortada || SITE_CONFIG.nombre)
            : meta.titulo + ' · ' + SITE_CONFIG.nombre;
        const descripcion = esPortada
            ? (SITE_CONFIG.descripcion || meta.descripcion)
            : meta.descripcion;
        const url = canonicalDeModulo(clave);

        document.title = titulo;
        escribirMeta('name', 'description', descripcion);
        escribirCanonical(url);
        escribirMeta('property', 'og:title', titulo);
        escribirMeta('property', 'og:description', descripcion);
        escribirMeta('property', 'og:url', url);
        escribirMeta('property', 'og:type', 'website');
        escribirMeta('name', 'twitter:title', titulo);
        escribirMeta('name', 'twitter:description', descripcion);
        escribirMeta('name', 'twitter:url', url);
        escribirJsonLd(url, titulo, descripcion);
    }

    window.AltamiraRouter = {
        urlBase: URL_BASE,
        rutaBase: RUTA_BASE,
        moduloDesdeUrl: moduloDesdeUrl,
        rutaDeModulo: rutaDeModulo,
        canonicalDeModulo: canonicalDeModulo,
        aplicarRuta: aplicarRuta,
        actualizarMeta: actualizarMeta
    };
})();
