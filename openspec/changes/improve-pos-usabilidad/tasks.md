# Tasks: improve-pos-usabilidad

## 1. Cálculo de precio compartido

- [x] 1.1 Crear `lib/pos/precios.ts` con `calcularPrecioPorVolumen(precios, cantidad, unidadesMedida)` usando la regla actual de `page.tsx` (verificar: mismos resultados que `calcularPrecioSegunCantidad` para 1, factor-1, factor y factor+1 unidades de un producto con precio por docena)
- [x] 1.2 Reemplazar `calcularPrecioSegunCantidad` (`page.tsx`) y `calcularPrecioYSubtotal` (`EtapaProductos.tsx`) por el helper (verificar: `npx tsc --noEmit` sin errores y el subtotal del panel coincide con el de la línea agregada al carrito)

## 2. Selección, cantidad inicial y foco

- [x] 2.1 Crear `seleccionarProducto(producto, origen: 'click' | 'scan')` en `EtapaProductos` y enrutar por ahí el clic de la tarjeta y `procesarCodigoBarra` (verificar: al cambiar de producto la cantidad ya no se hereda)
- [x] 2.2 Cantidad inicial 1 para unitarios y vacía para `PESO_SUELTO`; foco en `+` o en el input de peso mediante refs + `focoToken` (verificar en local: clic en producto → foco en `+`; 3 Enter → cantidad 4)
- [x] 2.3 Re-escaneo del producto seleccionado suma 1 con tope de stock y aviso "stock máximo" (verificar: escanear 3 veces → 3; con stock 2, el tercer escaneo no suma y avisa)
- [ ] 2.4 En el listener del escáner: registrarlo en fase de captura, `preventDefault()` en Enter con buffer no vacío y largo mínimo de 3 para considerar escaneo (verificar con la pistola real, foco en `+`: un escaneo no suma una unidad extra)

## 3. Aviso de producto pendiente

- [x] 3.1 Crear el componente `components/pos/AvisoProductoPendiente.tsx` (modal: nombre y cantidad; Agregar con autofocus/Enter, Descartar, Esc = cancelar)
- [x] 3.2 Hacer que `agregarAlCarrito` devuelva `Promise<boolean>` y abrir el aviso desde `seleccionarProducto` cuando hay un pendiente distinto; guardar `productoDestino` y seleccionarlo al resolver (verificar los escenarios Agregar / Descartar / Cancelar / mismo producto de la spec)
- [x] 3.3 Suspender el buffer del escáner mientras el modal está abierto (verificar: escanear con el modal abierto no cambia nada)
- [x] 3.4 Interceptar "Siguiente / Ver carrito" con un pendiente para mostrar el aviso; con Agregar, agregar y avanzar (verificar: el pendiente aparece en el carrito)

## 4. Visibilidad del producto seleccionado

- [x] 4.1 Panel derecho `lg:sticky lg:top-4 lg:self-start` con scroll interno si excede la altura (verificar en escritorio: seleccionar el último producto de una lista larga → panel visible sin desplazarse)
- [x] 4.2 En `< lg`, `scrollIntoView` del panel tras seleccionar; en el escaneo, llevar la tarjeta a la vista solo si está fuera (verificar con DevTools en ancho de tablet)
- [x] 4.3 Agregar a `e2e/` una prueba Playwright que seleccione el último producto y verifique que el panel de cantidad es visible en 1366 px y 820 px de ancho (verificar: `npm run test:ancho` pasa)

## 5. Modificar cantidad en el carrito

- [x] 5.1 Agregar `precios` y `stock_disponible` a `ItemCarrito` y guardarlos en `agregarAlCarrito`, también al sumar sobre un ítem existente (verificar: el ítem en el estado tiene los dos campos)
- [x] 5.2 Crear `actualizarCantidadItem(itemId, cantidad)` en `page.tsx`, que recalcula el precio con el helper de 1.1 sin llamar a la API, y pasarla a `EtapaCarrito`
- [x] 5.3 Implementar en `EtapaCarrito` la edición inline (−, input, +, Guardar, Cancelar; Enter/Esc; una línea a la vez; tope de stock; > 0; entero para unitarios, paso 0,1 para peso) y quitar el `TODO` (verificar los escenarios de la spec: volumen, stock, cancelar, cero)
- [x] 5.4 Verificar la edición sin red: DevTools → Offline → modificar una línea → el total se actualiza y no hay llamadas fallidas

## 6. Verificación integral

- [ ] 6.1 `npm run build` sin errores
- [ ] 6.2 Prueba en local con la pistola real de la venta completa: escanear A ×2, escanear B, Enter en el aviso, editar B en el carrito y cobrar (verificar que el pedido creado tiene cantidades y precios correctos)

## Workflow follow-up

- El usuario prueba en local y da el OK antes de hacer push a `main` (= producción).
- Archivar el change solo con el OK del usuario.
