# Tasks

## 1. Base del tema (paletas como variables)

- [x] 1.1 En `app/globals.css` declarar en `:root` las variables `--slate-50…950` y `--gray-50…950` con los canales RGB originales de Tailwind, y bajo `html.light` la escala clara del design (tabla de la decisión 1); verificar con `npm run build` que compila
- [ ] 1.2 En `tailwind.config.ts` redefinir `colors.slate` y `colors.gray` como `rgb(var(--…) / <alpha-value>)`; verificar en local que el tema oscuro se ve idéntico al actual (comparar captura antes/después de dashboard, pedidos e inventario, incluyendo clases con opacidad como `bg-slate-800/50`)
- [x] 1.3 Cambiar el `body` de `globals.css` para usar las variables en vez de colores fijos; verificar que en oscuro no cambia el fondo

## 2. Persistencia, arranque y botón

- [x] 2.1 Crear `lib/tema.ts` (`leerTema`, `aplicarTema`, `alternarTema`, clave `fme-tema`, `try/catch` si no hay `localStorage`); verificar en consola del navegador que alterna la clase `light` en `<html>` y guarda el valor
- [x] 2.2 Agregar en `app/layout.tsx` el script inline de arranque en `<head>` y `suppressHydrationWarning` en `<html>`; verificar que con `fme-tema=claro` guardado, al recargar no hay destello oscuro ni advertencia de hidratación en consola
- [ ] 2.3 Agregar el botón 🌙/☀️ con `aria-label` en `components/layout/TopBar.tsx` antes de 🎓; verificar que cambia el tema sin recargar, en desktop y mobile, y que el tema se mantiene tras recargar y tras cerrar sesión e ingresar de nuevo
- [ ] 2.4 Verificar que sin preferencia guardada el backoffice abre en oscuro aunque el sistema operativo esté en modo claro, y que con `localStorage` bloqueado (modo privado estricto) abre en oscuro sin errores

## 3. Texto blanco y acentos en claro

- [x] 3.1 En `globals.css` agregar las reglas de `text-white` / `hover:text-white` en claro con la excepción para fondos de color (decisión 2); verificar en claro que los botones primarios, de guardar y de eliminar mantienen texto blanco y que títulos de tarjetas se ven oscuros
- [x] 3.2 Listar con grep los `text-{color}-300|400` en uso y agregar sus sobreescrituras a tono 600/700 bajo `html.light`; verificar en claro las insignias de estado de pedidos, cobranza y producción

## 4. Zonas de apariencia fija

- [x] 4.1 Definir la clase `tema-fijo` (reset de variables y de reglas de texto) y `@media print` con los valores originales en `globals.css`
- [x] 4.2 Aplicar `tema-fijo` en `components/pos/BoletaTermica.tsx`, `components/EtiquetaPreview.tsx`, `components/NutritionalLabel.tsx`, `components/etiquetas/*`, `app/admin/produccion/[id]/imprimir/page.tsx` y el layout/página de `app/seguimiento`; verificar en claro que cada una se ve igual que en oscuro
- [ ] 4.3 Revisar las capturas `html2canvas`/`jsPDF` (`components/solicitudes/generarPDFSolicitud*.ts`, `TabEtiquetas.tsx`, `despacho/rutas`, `dashboard/stock-alertas`) y asegurar que se generan con apariencia fija; verificar generando un PDF de solicitud y una etiqueta en ambos temas e imprimiendo la hoja de una OP en tema claro

## 5. Revisión visual en tema claro

- [ ] 5.1 Recorrer en tema claro login, dashboard (incluidos gráficos recharts), pedidos, POS, cotizaciones, inventario (todas las pestañas), producción, compras, cobranza, despacho, despachador, configuración, superadmin y capacitación (shell); anotar y corregir pantallas con contraste deficiente (ajuste de clase o `tema-fijo`)
- [ ] 5.2 Repetir el recorrido rápido en tema oscuro para confirmar que no hubo regresiones
- [x] 5.3 Verificar que `npm run build` y `npm run lint` pasan (build OK; el proyecto no tiene ESLint configurado, `next lint` pide crearlo)

## 6. Actualizar capacitación

- [ ] 6.1 En `fme-backend/capacitacion/general/primeros-pasos.html`, sección "La barra superior", agregar el botón 🌙/☀️ (cambia entre tema oscuro y claro, se recuerda en ese navegador) y actualizar "Última revisión"; verificar la lección en el visor del backoffice

## Workflow follow-up

- El usuario prueba en local y da OK antes de push a main (deploy a prod).
- Archivar el change solo con OK del usuario.
