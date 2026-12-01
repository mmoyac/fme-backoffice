# Proposal: improve-cotizacion-stock-por-local

## Why

Al armar una cotización (`/admin/cotizaciones/nueva`) quien cotiza necesita saber dónde
hay stock de cada producto para comprometer cantidades y plazos. Hoy solo ve el total de
los locales de fabricación y el total general ("Fab: X · Total: Y"), aunque la pantalla
ya recibe el inventario desglosado por local y lo suma antes de mostrarlo.

## What Changes

- Bajo cada ítem de la cotización se agrega una fila **Stock** con el stock del producto
  en **cada local activo** del tenant, incluidos los que tienen 0. Los locales de
  fabricación van primero y marcados, el local virtual "Tienda Online" (código `WEB`,
  sin stock propio) no aparece, los locales sin stock se ven en rojo, y al final
  va el total.
- Si la cantidad cotizada supera el stock de fabricación, se muestra un aviso con lo que
  falta ("faltan N en fábrica"). Si además supera el total de todos los locales, el
  aviso lo indica. Es solo informativo: no bloquea guardar la cotización.
- La fila **Precios** existente se ordena por local, igual que la fila de stock.
- El componente `ProductoAutocomplete`, compartido con Compras, entrega además el
  desglose de stock por local sin cambiar su contrato actual, así que Compras sigue
  funcionando igual.

## Capabilities

### New Capabilities
- `cotizaciones`: armado de cotizaciones en el backoffice. Este change cubre la
  información de stock y precios por local que se muestra al cotizar cada ítem.

### Modified Capabilities
<!-- No hay specs existentes de cotizaciones. -->

## Impact

- **Código (solo fme-backoffice)**: `app/admin/cotizaciones/nueva/page.tsx` y
  `app/admin/cotizaciones/components/ProductoAutocomplete.tsx`, este último con un
  parámetro nuevo opcional en `onSelect`.
- **API / backend**: sin cambios. Se usa `GET /api/inventario/?producto_id=` y
  `GET /api/locales/`, que la pantalla ya consulta.
- **Compras** (`compras/nuevo`, `compras/[id]`): usan el mismo autocomplete. No hay
  cambios de comportamiento.
- **Capacitación**: no hay lecciones de cotizaciones en `fme-backend/capacitacion/`;
  no aplica.
