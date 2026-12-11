"""Genera app/globals.css del backoffice (change add-tema-claro-backoffice). Uso (desde fme-backoffice): python scripts/generar_tema_css.py app/globals.css"""
import sys

ORIG = {
    "slate": ["248 250 252", "241 245 249", "226 232 240", "203 213 225", "148 163 184", "100 116 139",
              "71 85 105", "51 65 85", "30 41 59", "15 23 42", "2 6 23"],
    "gray": ["249 250 251", "243 244 246", "229 231 235", "209 213 219", "156 163 175", "107 114 128",
             "75 85 99", "55 65 81", "31 41 55", "17 24 39", "3 7 18"],
}
TONOS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]
# Escala clara: 900 = fondo de página, 800 = tarjetas, 700 = inputs/filas/bordes ... 50 = texto fuerte
CLARO = {
    "slate": ["2 6 23", "15 23 42", "30 41 59", "51 65 85", "71 85 105", "100 116 139",
              "203 213 225", "226 232 240", "255 255 255", "241 245 249", "248 250 252"],
    "gray": ["3 7 18", "17 24 39", "31 41 55", "55 65 81", "75 85 99", "107 114 128",
             "209 213 219", "229 231 235", "255 255 255", "243 244 246", "249 250 251"],
}
HUES = "red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose".split()
MARCA = ["primary", "secondary", "accent"]
OSCUROS = ["800", "900", "950"]


def variables(escala, texto, fondo, sangria="  "):
    out = []
    for nombre, valores in escala.items():
        out += [f"{sangria}--{nombre}-{t}: {v};" for t, v in zip(TONOS, valores)]
    out += [f"{sangria}--texto-fuerte: {texto};", f"{sangria}--fondo-pagina: {fondo};"]
    return "\n".join(out)


def token(clase):
    """Selector de una clase que empieza con `clase` como token propio (no como hover:clase); incluye su variante dark:."""
    return f'[class^="{clase}"], [class*=" {clase}"], [class*=" dark:{clase}"]'


oscuros_tokens = [f"bg-{h}-{t}" for h in HUES for t in OSCUROS]
color_sel = ",\n  ".join(
    [token(f"bg-{m}") for m in MARCA]
    + [token(f"bg-{h}") for h in HUES]
    + [f'[class*=" from-{x}"]' for x in MARCA + HUES]
    + ['[style*="background"]']
)
color_not = ", ".join(
    ['[class*="0/"]'] + [f'[class*="{m}/"]' for m in MARCA] + [token(t) for t in oscuros_tokens]
)

css = f"""@tailwind base;
@tailwind components;
@tailwind utilities;

/* ==========================================================================
   Tema visual (change add-tema-claro-backoffice). ARCHIVO GENERADO
   por scripts/generar_tema_css.py: editar el script y regenerar, no este archivo.
   - Las paletas slate y gray de Tailwind leen estas variables (canales RGB).
   - :root = valores originales de Tailwind (tema oscuro, sin cambios).
   - html.light = escala clara. <html> conserva siempre la clase `dark`.
   - "Islas" con la paleta original en ambos temas: .tema-fijo, bloques bg-white
     y fondos de color sólidos (botones, insignias): se ven igual que en oscuro.
   - La impresión usa siempre la paleta original.
   ========================================================================== */

:root {{
{variables(ORIG, "255 255 255", "15 23 42")}
}}

html {{
  color-scheme: dark;
}}

html.light {{
{variables(CLARO, "15 23 42", "241 245 249")}
  color-scheme: light;
}}

/* Islas: paleta original (tema oscuro) dentro de estos elementos */
.tema-fijo,
html.light :is({token("bg-white")}):not([class*="bg-white/"], [class*="dark:bg-"]),
html.light :is(
  {color_sel}
):not({color_not}) {{
{variables(ORIG, "255 255 255", "15 23 42")}
}}

body {{
  color: rgb(var(--texto-fuerte));
  background: rgb(var(--fondo-pagina));
  min-height: 100vh;
}}

@media print {{
  html.light {{
{variables(ORIG, "255 255 255", "15 23 42", "    ")}
  }}
}}

/* --- Tema claro: texto blanco. Sobre fondos neutros pasa a oscuro; en las islas
   --texto-fuerte vuelve a blanco. --- */
html.light .text-white,
html.light .hover\\:text-white:hover,
html.light .group:hover .group-hover\\:text-white,
html.light .dark\\:text-white,
html.light .dark\\:hover\\:text-white:hover {{
  color: rgb(var(--texto-fuerte));
}}

/* --- Tema claro: fondos de color muy oscuros (insignias bg-green-900 text-green-300,
   filas/avisos bg-red-900/10..50) pasan a tinte claro con texto oscuro:
   sólido => tono 100, translúcido => tono 50. --- */
"""
L = []
for h in HUES:
    solido = ", ".join(f"html.light :is({token(f'bg-{h}-{t}')}):not(.tema-fijo, .tema-fijo *)" for t in OSCUROS)
    tinte = ", ".join(f"html.light :is({token(f'bg-{h}-{t}/')}):not(.tema-fijo, .tema-fijo *)" for t in OSCUROS)
    L.append(f"{solido} {{ background-color: theme('colors.{h}.100'); --texto-fuerte: 15 23 42; }}")
    L.append(f"{tinte} {{ background-color: theme('colors.{h}.50'); }}")
css += "\n".join(L) + "\n"

css += """
/* --- Colores configurados por el tenant (p. ej. etapas de OT): en claro se oscurecen para leerse --- */
.color-etapa {
  color: var(--color-etapa);
}
html.light .color-etapa {
  color: color-mix(in srgb, var(--color-etapa) 55%, black);
}
"""
css += "\n/* --- Tema claro: textos de acento claros pasan a tonos legibles sobre fondo claro --- */\n"
MAPA = {"50": "800", "100": "800", "200": "800", "300": "700", "400": "700"}
L = []
for h in HUES:
    for t, n in MAPA.items():
        L.append(
            f"html.light .text-{h}-{t}:not(.tema-fijo *), "
            f"html.light .hover\\:text-{h}-{t}:hover:not(.tema-fijo *), "
            f"html.light .dark\\:text-{h}-{t}:not(.tema-fijo *) "
            f"{{ color: theme('colors.{h}.{n}'); }}"
        )
css += "\n".join(L) + "\n"

with open(sys.argv[1], "w", encoding="utf-8", newline="\n") as f:
    f.write(css)
print("ok", len(css.splitlines()), "líneas")
