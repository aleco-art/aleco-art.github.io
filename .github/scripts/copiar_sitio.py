#!/usr/bin/env python3
"""Copia la página publicada en Vercel a este repositorio para servirla en GitHub Pages.

Recorre el sitio desde la portada y el sitemap, descarga todo lo que enlaza
(páginas, estilos, scripts, imágenes, demos) y cambia el dominio de Vercel por
el de GitHub Pages en los metadatos, para que al compartir salga el nuevo enlace.
"""
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from urllib.parse import unquote, urljoin, urlsplit

ORIGEN = os.environ.get("ORIGEN", "https://aleko-eonlabs.vercel.app").rstrip("/")
DESTINO = os.environ.get("DESTINO", "https://aleco-art.github.io").rstrip("/")
SALIDA = sys.argv[1] if len(sys.argv) > 1 else "."
CONSERVAR = {".git", ".github", "README.md"}

SEMILLAS = ["/", "/sitemap.xml", "/robots.txt", "/favicon.ico", "/favicon.svg", "/404"]
# Licencias de fuentes y librerías: no se enlazan, pero deben acompañar a los archivos.
LICENCIAS = ["/assets/fonts/Eon-Bitcrushed-NOTICE.txt", "/assets/fonts/Iceberg-OFL.txt",
             "/assets/demos/optimizacion-rutas/fonts/OFL.txt",
             "/assets/motion/portfolio-motion.js.LEGAL.txt", "/assets/motion/shared-QUOJP5UD.js.LEGAL.txt"]
TEXTO = (".html", ".css", ".js", ".mjs", ".json", ".svg", ".xml", ".txt", ".md")
EXT = (r"html|css|js|mjs|json|svg|png|jpe?g|webp|gif|ico|mp4|webm|woff2?|pdf|zip|csv|"
       r"xlsx|sqlite|md|txt|ipynb")

ATRIBUTO = re.compile(r"""\b(?:href|src|poster|data-src|data-video|data-poster)\s*=\s*["']([^"']+)["']""", re.I)
SRCSET = re.compile(r"""\bsrcset\s*=\s*["']([^"']+)["']""", re.I)
CSS_URL = re.compile(r"""\burl\(\s*["']?([^"')]+)["']?\s*\)""")
RUTA_TEXTO = re.compile(r"""["'`(]((?:\.{0,2}/)?[\w@.\-/]+\.(?:%s))(?:\?[^"'`)]*)?["'`)]""" % EXT, re.I)
ABSOLUTA = re.compile(re.escape(ORIGEN) + r"""(/[^\s"'<>)\\]*)?""")
BASE = re.compile(r"""<base\s+href=["']([^"']+)["']""", re.I)


def descargar(ruta):
    """Devuelve (estado, tipo, contenido, url final); reintenta los fallos pasajeros."""
    for intento in range(4):
        try:
            pedido = urllib.request.Request(ORIGEN + ruta, headers={"User-Agent": "copia-github-pages"})
            with urllib.request.urlopen(pedido, timeout=60) as r:
                return r.status, r.headers.get_content_type(), r.read(), r.geturl()
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429:
                return e.code, e.headers.get_content_type(), e.read(), e.geturl()
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(2 ** intento)
    return 0, "", b"", ""


def enlaces(ruta, tipo, texto):
    """Devuelve (seguros, posibles): los posibles salen de texto suelto y pueden no existir."""
    seguros, posibles = set(), set()
    es_html = tipo == "text/html"
    base = ruta
    if es_html and (b := BASE.search(texto)):
        base = urljoin(ruta, b.group(1))

    def agregar(destino, valor, bases):
        valor = unescape(valor).strip()
        if not valor or valor.startswith(("#", "data:", "mailto:", "tel:", "javascript:", "blob:")):
            return
        for b in bases:
            u = urlsplit(urljoin(ORIGEN + b, valor))
            if f"{u.scheme}://{u.netloc}" == ORIGEN and u.path:
                destino.add(u.path)

    if es_html:
        for v in ATRIBUTO.findall(texto):
            # Sin <base>, una ruta relativa puede colgar de la carpeta de la propia página.
            relativa = not re.match(r"/|[a-z]+:", v)
            if relativa and base == ruta and not ruta.endswith("/"):
                agregar(posibles, v, [ruta, ruta + "/"])
            else:
                agregar(seguros, v, [base])
        for grupo in SRCSET.findall(texto):
            for parte in grupo.split(","):
                if parte.split():
                    agregar(seguros, parte.split()[0], [base])
    if es_html or tipo == "text/css":
        for v in CSS_URL.findall(texto):
            agregar(posibles if es_html else seguros, v, [base])
    for m in ABSOLUTA.finditer(texto):
        seguros.add(urlsplit(m.group(1) or "/").path)
    for v in RUTA_TEXTO.findall(texto):
        # Las rutas dentro de un script se resuelven desde el script o desde la página que lo carga.
        agregar(posibles, v, [base, base.rstrip("/") + "/"] if es_html else [base])
    return seguros, posibles


def main():
    pendientes = {r: r in SEMILLAS for r in SEMILLAS + LICENCIAS}
    vistos, paginas, rotos = set(), {}, []
    with ThreadPoolExecutor(8) as grupo:
        while pendientes:
            lote, pendientes = pendientes, {}
            vistos |= set(lote)
            for (ruta, seguro), (estado, tipo, datos, final) in zip(lote.items(), grupo.map(descargar, lote)):
                if ruta == "/404":
                    if tipo == "text/html" and datos:
                        paginas[ruta] = (tipo, datos)
                elif estado != 200:
                    if seguro or estado == 0:
                        rotos.append(f"{ruta} ({estado or 'sin respuesta'})")
                    continue
                elif final and (urlsplit(final).path or "/") != ruta:
                    # Vercel redirige /x/ y /x.html a /x: se guarda solo la dirección definitiva.
                    if final.startswith(ORIGEN + "/") and urlsplit(final).path not in vistos:
                        pendientes[urlsplit(final).path] = True
                    continue
                else:
                    paginas[ruta] = (tipo, datos)
                nombre = ruta.lower()
                if tipo in ("text/html", "text/css") or nombre.endswith(TEXTO):
                    if "/downloads/" in nombre:
                        continue
                    seguros, posibles = enlaces(ruta, tipo, datos.decode("utf-8", "replace"))
                    for r in seguros:
                        if r not in vistos:
                            pendientes[r] = True
                    for r in posibles:
                        if r not in vistos:
                            pendientes.setdefault(r, False)

    html = [r for r, (t, _) in paginas.items() if t == "text/html"]
    print(f"{len(paginas)} archivos, {len(html)} páginas")
    for r in rotos:
        print("  enlace roto en el sitio original:", r)
    if "/" not in paginas or len(html) < 10 or any("sin respuesta" in r for r in rotos):
        sys.exit("Copia incompleta: no se cambia nada de lo ya publicado.")

    for nombre in os.listdir(SALIDA):
        if nombre not in CONSERVAR:
            p = os.path.join(SALIDA, nombre)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)

    rutas = set(paginas)
    for ruta, (tipo, datos) in sorted(paginas.items()):
        limpia = unquote(ruta).strip("/")
        if tipo == "text/html" and not limpia.endswith(".html"):
            # /casos/x -> casos/x.html ; /en -> en/index.html (tiene páginas dentro)
            if not limpia:
                limpia = "index.html"
            elif any(r.startswith(ruta.rstrip("/") + "/") for r in rutas):
                limpia += "/index.html"
            else:
                limpia += ".html"
        if tipo == "text/html" or limpia.lower().endswith(TEXTO):
            datos = datos.replace(ORIGEN.encode(), DESTINO.encode())
        archivo = os.path.normpath(os.path.join(SALIDA, limpia))
        if not os.path.abspath(archivo).startswith(os.path.abspath(SALIDA) + os.sep):
            continue
        os.makedirs(os.path.dirname(archivo) or ".", exist_ok=True)
        with open(archivo, "wb") as f:
            f.write(datos)
    open(os.path.join(SALIDA, ".nojekyll"), "w").close()


if __name__ == "__main__":
    main()
