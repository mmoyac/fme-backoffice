# Proposal

## Why

El backoffice solo tiene tema oscuro, y es una petición recurrente de los usuarios poder trabajar con un tema claro (oficinas con mucha luz, preferencia personal, lectura prolongada de tablas). Hoy el oscuro está fijo en el código: 144 archivos usan clases de color `slate`/`gray`/`white` directas y casi no hay variantes `dark:`, por lo que reescribir pantalla por pantalla es inviable.

## What Changes

- Nuevo selector de tema 🌙/☀️ en la barra superior del admin que alterna entre oscuro y claro.
- La preferencia se guarda por dispositivo/navegador (almacenamiento local); **oscuro sigue siendo el valor por defecto** cuando no hay preferencia guardada. No depende del tema del sistema operativo ni se guarda en el backend.
- El tema elegido se aplica desde la primera pintura de la página (sin parpadeo de oscuro a claro al recargar).
- En tema claro, los grises neutros (fondos, tarjetas, bordes, textos) se invierten de forma global; los textos blancos sobre fondos neutros pasan a oscuro y los textos blancos sobre botones/insignias de color se mantienen blancos.
- Las zonas claras por diseño (etiquetas, boleta térmica, hojas de impresión, vistas previas de PDF) y la página pública de seguimiento se ven igual en ambos temas; la impresión no cambia.
- Sin cambios de backend ni de API.

## Capabilities

### New Capabilities
- `apariencia`: tema visual del backoffice (oscuro/claro), cómo se elige, se persiste y se aplica, y qué zonas quedan excluidas.

### Modified Capabilities
<!-- Ninguna: no existen specs principales que cubran el tema visual. -->

## Impact

- Código (fme-backoffice): `tailwind.config.ts` (paletas `slate`/`gray` vía variables CSS), `app/globals.css` (valores por tema y reglas de texto blanco/acentos), `app/layout.tsx` (script de arranque del tema), `components/layout/TopBar.tsx` (botón), nuevo helper de tema en `lib/`, y marca de "tema fijo" en componentes claros por diseño (`components/etiquetas/*`, `components/pos/BoletaTermica.tsx`, `components/EtiquetaPreview.tsx`, `components/NutritionalLabel.tsx`, `app/admin/produccion/[id]/imprimir/page.tsx`, `app/seguimiento/*`).
- Afecta visualmente a todas las pantallas del admin y del despachador en tema claro; se requiere revisión visual pantalla por pantalla y ajustes puntuales de contraste.
- Sin migraciones, sin cambios en fme-backend (salvo capacitación).
- Capacitación: lecciones afectadas `general/primeros-pasos` (sección "La barra superior" debe mencionar el botón de tema).
