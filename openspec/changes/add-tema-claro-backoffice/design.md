# Design

## Context

- Tailwind 3 con `darkMode: 'class'` ya configurado, pero solo 5 archivos usan `dark:`. El tema oscuro está fijo en las clases: ~1.740 `text-white`, ~820 `bg-slate-700`, ~435 `bg-slate-800`, ~880 `text-gray-300`, ~830 `text-gray-400`, etc., repartidas en 144 archivos de `app/` y `components/`.
- Tonos en uso: `slate-100…900` y `gray-50…900` (más un `slate-750` que no existe en Tailwind y hoy no pinta nada).
- `app/globals.css` fija `body` en `rgb(15,23,42)` con texto blanco. `app/admin/layout.tsx` y `components/layout/TopBar.tsx` arman el shell del admin; `app/despachador` tiene su propio layout.
- Zonas claras por diseño que usan `gray-*`/`white` sobre fondo blanco: `components/pos/BoletaTermica.tsx`, `app/admin/produccion/[id]/imprimir/page.tsx`, `components/EtiquetaPreview.tsx`, `components/NutritionalLabel.tsx`, `components/etiquetas/*`; además hay PDF/imagenes generados con `html2canvas`/`jsPDF` (`components/solicitudes/generarPDFSolicitud*.ts`, `TabEtiquetas.tsx`, `despacho/rutas`, `dashboard/stock-alertas`).
- Requisitos: ver `specs/apariencia/spec.md`.

## Goals / Non-Goals

**Goals:**
- Tema claro usable en todo el admin y el despachador tocando pocos archivos base, más ajustes puntuales.
- Cero cambio visual en tema oscuro (es el default y lo que usan todos hoy).

**Non-Goals:**
- Rediseñar pantallas o crear un sistema de tokens semánticos (`bg-surface`, etc.).
- Que las lecciones de capacitación (iframe sandbox con CSS propio) sigan el tema.
- Cambiar `themeColor`/splash de la PWA según el tema.
- Seguir el tema del sistema operativo (`prefers-color-scheme`).

## Decisions

### 1. Paletas `slate` y `gray` como variables CSS
En `tailwind.config.ts` se redefinen `colors.slate` y `colors.gray` con cada tono como `rgb(var(--slate-700) / <alpha-value>)`. En `:root` las variables tienen los valores originales de Tailwind (tema oscuro idéntico, incluidas opacidades tipo `bg-slate-800/50`). Bajo `html.light` se reasignan a una escala invertida **ajustada**, no espejo exacto, para que la jerarquía fondo < tarjeta < input se mantenga:

| clase | uso típico | oscuro (actual) | claro |
|---|---|---|---|
| 900 | fondo de página | slate-900 | slate-100 |
| 800 | tarjetas, header, sidebar | slate-800 | white |
| 700 | inputs, filas, bordes | slate-700 | slate-100/200 |
| 600 | bordes, hover | slate-600 | slate-300 |
| 500 | texto tenue | slate-500 | slate-500 |
| 400 | texto secundario | slate-400 | slate-600 |
| 300 | texto normal | slate-300 | slate-700 |
| 200/100/50 | texto fuerte | 200/100/50 | 800/900/950 |

(Mismo criterio para `gray`.) Los valores finales se afinan en la revisión visual.

*Alternativas*: agregar `dark:`/`light:` a cada clase (miles de ediciones en 144 archivos, alto riesgo de regresión); tokens semánticos (refactor completo, fuera de alcance); `filter: invert()` global (invierte imágenes, colores de marca y logos).

### 2. `text-white` y `bg-white`
`white` no se toca en Tailwind (afectaría `bg-white` de las zonas claras). En `globals.css`:
- `html.light .text-white { color: var(--texto-fuerte) }` (oscuro).
- Excepción: elementos con fondo de color o descendientes de ellos mantienen blanco: `html.light :is([class*="bg-primary"],[class*="bg-secondary"],[class*="bg-accent"],[class*="bg-blue-"],[class*="bg-green-"],[class*="bg-red-"],[class*="bg-emerald-"],[class*="bg-amber-"],… ) .text-white` y la misma clase sobre el propio elemento. Se excluyen tintes translúcidos (`bg-blue-500/10`, `/20`) que en claro quedan pálidos: se detectan con `[class*="/10"]`, `[class*="/20"]` y ahí el texto vuelve a oscuro.
- `hover:text-white` se cubre con la variante `.hover\:text-white:hover`.

*Alternativa*: reemplazar `text-white` en masa por un token; descartado por volumen.

### 3. Acentos 300/400 en tema claro
Los textos de estado (`text-green-400`, `text-amber-400`, `text-red-400`, `text-blue-300`…) son ilegibles sobre blanco. Bajo `html.light` se sobreescriben `text-{color}-300|400` a su tono 600/700 para los colores en uso (lista sacada con grep en implementación). Los fondos translúcidos de insignias (`bg-green-500/20`) se dejan, se ven bien sobre claro.

### 4. Zonas de apariencia fija: clase `tema-fijo`
Se agrega la clase `tema-fijo` en la raíz de cada zona clara por diseño y del layout de seguimiento. En CSS, `.tema-fijo` vuelve a declarar las variables con los valores originales y anula las reglas de `text-white`/acentos (selectores `html.light :not(.tema-fijo *)` o reset dentro de `.tema-fijo`). Además `@media print` restaura los valores originales en todo el documento, y las rutinas `html2canvas` que capturan nodos de pantalla los capturan dentro de `tema-fijo` o quitan temporalmente `light` durante la captura.

### 5. Persistencia y arranque sin parpadeo
- Helper `lib/tema.ts`: `leerTema()`, `aplicarTema(t)`, `alternarTema()`; clave `localStorage` `fme-tema` con valores `'claro' | 'oscuro'`; todo envuelto en `try/catch` (si falla, oscuro y solo en memoria).
- Script inline en `<head>` de `app/layout.tsx` (`dangerouslySetInnerHTML`) que agrega `class="light"` a `<html>` antes de la hidratación; `<html suppressHydrationWarning>`.
- `body` en `globals.css` usa `rgb(var(--slate-900))` y `rgb(var(--texto-fuerte-rgb))` en vez de valores fijos.
- Botón en `TopBar.tsx` antes de 🎓, con `aria-label` "Cambiar a tema claro/oscuro"; el estado se inicializa leyendo la clase de `<html>` en un `useEffect` para evitar diferencias de hidratación.

### 6. Ajustes durante la implementación
- `<html>` conserva siempre la clase `dark`: las pantallas de despacho están escritas como base clara + `dark:`; si se quitara `dark`, la inversión las dejaría al revés. El tema claro solo agrega `light`.
- Los elementos con `bg-white` (no tintes `bg-white/NN`) se tratan como `tema-fijo` automáticamente: son bloques claros por diseño (botón de Google, modales, vistas previas).
- Además de clases `bg-<color>` y degradados `from-<color>`, los elementos con `background` inline (colores del tenant, p. ej. botón "Iniciar Sesión") mantienen el texto blanco.
- Las etiquetas (`Etiqueta75x62`, `EtiquetaNutricional`, `NutritionalLabel`) y las capturas para PDF usan estilos inline o módulos CSS, sin clases neutras de Tailwind: no requieren `tema-fijo`.

## Risks / Trade-offs

- [Pantallas con combinaciones no previstas (ej. `bg-white` con `text-gray-900` dentro de una tarjeta oscura) quedan raras en claro] → Revisión visual de cada módulo en tema claro con lista de pantallas en tasks; corrección puntual con `tema-fijo` o ajuste de clase.
- [Selectores por atributo `[class*=…]` son frágiles y algo costosos] → Limitados a `html.light`; el número de nodos de una pantalla del backoffice es bajo.
- [Componentes que usan colores en estilos inline o librerías (recharts, html5-qrcode)] → Revisar dashboards; recharts toma colores por props, ajustar ejes/grilla con variables si quedan ilegibles.
- [Cambio global de `slate`/`gray` también afecta login y despachador] → Es deseado (el tema aplica a todo el backoffice en ese navegador); se incluyen en la revisión visual.
- [Tema oscuro alterado por error] → Las variables por defecto son exactamente los valores de Tailwind; verificación visual de comparación antes/después en oscuro.

## Migration Plan

Solo frontend. Deploy normal del backoffice; rollback = revertir el commit. Usuarios existentes no tienen `fme-tema` guardado → siguen en oscuro.
