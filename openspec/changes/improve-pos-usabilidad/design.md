# Design: improve-pos-usabilidad

## Context

- El estado del POS vive en `app/admin/pedidos/pos/page.tsx` (`productoSeleccionado`,
  `cantidadInput`, `carrito`) y se pasa por props a `components/pos/EtapaProductos.tsx`
  y `components/pos/EtapaCarrito.tsx`.
- El escáner ya existe en `EtapaProductos.tsx` como un listener global de `keydown` que
  acumula caracteres en un buffer y procesa al recibir Enter. Ignora eventos cuyo
  destino es `INPUT`/`TEXTAREA`/`SELECT`, pero **no** los que tienen destino `BUTTON`.
- Al seleccionar un producto, hoy no se toca `cantidadInput`, así que la cantidad se
  hereda del producto anterior.
- El layout es `grid lg:grid-cols-3`: la lista ocupa 2 columnas y el panel derecho (no
  fijo) 1; en pantallas `< lg` el panel queda debajo de la lista.
- El cálculo de precio por volumen está duplicado: `calcularPrecioSegunCantidad` en
  `page.tsx` y `calcularPrecioYSubtotal` en `EtapaProductos.tsx`. `agregarAlCarrito`
  pide los precios a la API (`getPrecioProductoLocal`) en cada agregado; `EtapaProductos`
  también los pide al seleccionar el producto.
- `ItemCarrito` no guarda los precios ni el stock del producto. El lápiz de
  `EtapaCarrito.tsx` es un `TODO`.

## Goals / Non-Goals

**Goals:**
- Flujo de venta repetitiva rápido con mouse o pistola, sin errores por cantidad
  heredada ni por un Enter de la pistola que se cuela.
- Edición de cantidad en el carrito sin red, como preparación para
  `add-ventas-offline-backoffice`.

**Non-Goals:**
- Atajos de teclado nuevos (por ejemplo, una tecla para "agregar al carrito").
- Cambiar producto, unidad o precio manualmente desde el carrito (solo cantidad).
- Caché offline del catálogo y de los precios (lo cubre `add-ventas-offline-backoffice`).
- Rediseño visual de la pantalla.

## Decisions

### D1. Selección centralizada en una función `seleccionarProducto(producto, origen)`
Tanto el clic como el escáner pasan por una única función en `EtapaProductos` que:
1. Si `producto.id === productoSeleccionado?.id` y es unitario, suma 1, tanto por
   re-escaneo como por clic en la card, con tope de stock y aviso si lo alcanza. Luego
   devuelve el foco a `+` o al campo de peso.
2. Si hay un pendiente distinto (cantidad > 0), guarda el producto destino y abre el
   aviso (D3).
3. Si no, selecciona: `setProductoSeleccionado(p)`, `setCantidadInput('1')`, o `''` si
   es `PESO_SUELTO`, y pide el foco (D2).

*Alternativa descartada:* resetear la cantidad con un `useEffect` sobre
`productoSeleccionado.id`. Es más frágil: no distingue el re-escaneo y corre después del
render, lo que complica el foco.

### D2. Foco con `ref` + `useEffect` tras el render
`refBotonMas` y `refInputPeso`, más un contador `focoToken` que se incrementa en cada
selección o re-escaneo. Un `useEffect([focoToken])` hace `.focus()` sobre el control
correspondiente. Se usa token y no solo el id para que el re-escaneo también recupere
el foco.

### D3. Aviso de pendiente como modal propio, no `window.confirm`
`confirm()` solo ofrece dos botones y, mientras está abierto, las teclas de la pistola se
pierden o confirman sin querer. Se usa un modal propio (`AvisoProductoPendiente`) con:
**Agregar al carrito** (autofocus, Enter), **Descartar** y Esc para cancelar. Mientras
el modal está abierto, el listener del escáner no procesa nada (se descarta el buffer).
El producto que provocó el aviso queda guardado en `productoDestino` y se selecciona al
resolver con Agregar o Descartar.

"Agregar" reutiliza `agregarAlCarrito` del `page.tsx`, que pasa a ser
`agregarAlCarrito(): Promise<boolean>` para encadenar la selección del destino solo si
el agregado tuvo éxito.

El aviso también se dispara al pulsar "Siguiente / Ver carrito" (`onSiguiente`) con un
pendiente; con Agregar, se agrega y luego se avanza.

### D4. El Enter de la pistola no debe "clickear" el `+`
Con el foco en un `<button>`, el Enter final de la pistola dispararía un clic nativo y
sumaría 1 de más. En el listener global, cuando llega Enter con el buffer de escaneo no
vacío, se llama `e.preventDefault()` antes de procesar el código. El listener se
registra en fase de captura (`addEventListener('keydown', h, true)`) para correr antes
del comportamiento por defecto del botón. Los Enter con buffer vacío (la vendedora
apretando Enter sobre `+`) siguen funcionando normal.

*Riesgo:* una vendedora que teclea un dígito y luego Enter sobre `+` sería tomada como
escaneo. Se mitiga con la ventana de tiempo que ya existe en el buffer (`scanTimerRef`)
y con un largo mínimo de código (≥ 3 caracteres) para tratar la secuencia como escaneo.

### D5. Visibilidad: panel `sticky` en `lg` + `scrollIntoView` en `< lg`
- En `lg+` el panel derecho pasa a `lg:sticky lg:top-4 lg:self-start` (con
  `max-h` y scroll interno si es más alto que la pantalla), así siempre está a la vista
  sin mover la lista.
- En `< lg`, tras seleccionar, `panelRef.current.scrollIntoView({ block: 'nearest',
  behavior: 'smooth' })`.
- Para escaneos, la tarjeta del producto (ref por id) se lleva a la vista con
  `scrollIntoView({ block: 'nearest' })`, solo si no está visible, para no mover la
  pantalla en cada clic.
- El `.focus()` del `+` usa `{ preventScroll: true }` en `lg+` para que el foco no
  provoque saltos.

### D6. Precio por volumen en un helper puro compartido
Nuevo `lib/pos/precios.ts` con
`calcularPrecioPorVolumen(precios, cantidad, unidadesMedida) → { precioUnitario, factor,
unidadMedidaId, subtotal }`, que reemplaza los dos cálculos duplicados. Se fija
como regla la de `page.tsx` (la que se usa al cobrar), y `EtapaProductos` pasa a
mostrar exactamente lo mismo que se cobrará.

### D7. El ítem del carrito guarda lo necesario para editarse offline
`ItemCarrito` agrega `precios` (la lista de precios por volumen usada al agregarlo) y
`stock_disponible` (stock del local al momento de agregar). `agregarAlCarrito` ya obtiene
`precios`, así que solo hay que guardarlos. La edición en `EtapaCarrito` usa estos datos
con el helper de D6, sin llamar a la API. `page.tsx` expone
`actualizarCantidadItem(itemId, cantidad)`.

*Alternativa descartada:* volver a pedir los precios a la API al editar. Falla sin
conexión y choca con el objetivo offline.

### D8. Edición inline en la línea del carrito
El lápiz convierte la línea en un editor (−, input, +, ✓ Guardar, ✕ Cancelar), con una
línea en edición a la vez. Guardar está deshabilitado si la cantidad es ≤ 0; Enter
guarda y Esc cancela. Para `PESO_SUELTO` el paso es 0,1 y se aceptan decimales; para
unitarios se redondea a entero.

## Risks / Trade-offs

- [El modal aparece casi siempre al cambiar de producto, porque la cantidad parte en 1]
  → Enter = Agregar, que es la acción habitual. El costo es una tecla por producto, a
  cambio de evitar perder ventas en silencio. Fue elegido por el usuario.
- [El Enter de la pistola suma una unidad extra] → D4 (`preventDefault` en captura);
  se prueba en local con la pistola real.
- [Stock guardado en el ítem desactualizado] → Es el mismo stock que hoy limita el
  agregado; la validación definitiva sigue en el backend al crear el pedido.
- [Unificar el cálculo de precio cambia lo que se muestra en el panel] → Se toma la
  regla de `page.tsx`, la que se cobra; cualquier diferencia que aparezca era un error
  de visualización.

## Migration Plan

Solo frontend, sin cambios de API ni de datos. Deploy normal del backoffice. Rollback:
revertir el commit.
