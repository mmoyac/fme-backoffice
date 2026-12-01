# Proposal: improve-pos-usabilidad

## Why

Las vendedoras usan el POS (`/admin/pedidos/pos`) a alta velocidad y con pistola de
código de barras, y hoy la pantalla les estorba: al elegir un producto el foco no queda
en ningún control útil, la cantidad del producto anterior se arrastra al nuevo, si el
producto está al final de la lista el panel de cantidad queda fuera de la vista, y el
botón **Modificar** del carrito no hace nada (es un `TODO`). Son fricciones diarias que
generan errores de cantidad y ventas más lentas.

## What Changes

- **Selección de producto con foco en `+`**: al seleccionar un producto (clic o pistola)
  la cantidad parte en **1** y el foco queda en el botón `+`; cada clic/Enter en `+`
  suma 1. Para productos `PESO_SUELTO` el foco queda en el campo de peso (vacío).
- **Re-escaneo suma**: escanear de nuevo el producto que está seleccionado suma 1 a su
  cantidad (respetando el stock del local).
- **Advertencia de producto pendiente**: si hay un producto seleccionado con cantidad
  > 0 sin agregar al carrito y se selecciona/escanea otro producto (o se avanza al
  carrito), se muestra un aviso con **Agregar** (opción por defecto, Enter) o
  **Descartar**; Esc cancela y deja el producto pendiente como estaba.
- **Corrección**: al seleccionar un producto nuevo la cantidad ya no se hereda del
  producto anterior.
- **Producto seleccionado siempre visible**: al seleccionar un producto al final de la
  lista, el producto seleccionado y el panel de cantidad quedan visibles (panel fijo en
  pantallas anchas, desplazamiento automático en pantallas angostas).
- **Modificar en el carrito**: el botón de lápiz abre la edición de cantidad de esa
  línea (−, campo, +, Guardar/Cancelar), limitada al stock del local y recalculando el
  precio por volumen, sin depender de una llamada nueva a la API.

## Capabilities

### New Capabilities
- `punto-de-venta`: comportamiento de la pantalla de venta del backoffice (selección de
  productos, captura de cantidad, escáner de código de barras y edición del carrito).

### Modified Capabilities
<!-- No hay specs existentes del POS en fme-backoffice/openspec/specs/. -->

## Impact

- **Código (solo fme-backoffice)**:
  - `components/pos/EtapaProductos.tsx`: foco, cantidad inicial, re-escaneo,
    advertencia, visibilidad del panel.
  - `components/pos/EtapaCarrito.tsx`: edición de cantidad por línea.
  - `app/admin/pedidos/pos/page.tsx`: estado de selección/carrito, función de
    actualización de cantidad de una línea, precios por línea.
  - Nuevo helper compartido para el cálculo de precio por volumen (hoy duplicado entre
    `page.tsx` y `EtapaProductos.tsx`).
- **API / backend**: sin cambios.
- **Relación con `add-ventas-offline-backoffice`** (fme-backend): la edición del carrito
  y el cálculo de precio quedan basados en datos ya cargados en el cliente, lo que es
  compatible con el futuro catálogo offline.
- **Capacitación**: el módulo POS aún no tiene lecciones en
  `fme-backend/capacitacion/`; no hay lecciones que actualizar.
