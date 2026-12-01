# Tasks: improve-cotizacion-stock-por-local

## 1. Datos de stock por local

- [x] 1.1 En `ProductoAutocomplete.tsx`, agregar a `onSelect` un 7.º parámetro opcional `stockPorLocal: Record<number, number>` (suma por `local_id` de `/api/inventario/?producto_id=`) sin cambiar los parámetros existentes (verificar: `tsc --noEmit` sin errores, y en Compras la selección de productos sigue funcionando)
- [x] 1.2 En `cotizaciones/nueva/page.tsx`, guardar `stock_por_local` en el ítem al seleccionar un producto y reiniciarlo al cambiar de producto

## 2. Fila de stock y aviso

- [x] 2.1 Calcular los locales a mostrar: activos y sin el local virtual `WEB` (total = suma de esos locales), con los de fabricación primero y luego por nombre (orden compartido con la fila de precios)
- [x] 2.2 Mostrar la fila "Stock": fábrica marcada (🏭), locales en 0 en rojo, locales sin registro con 0, y el total (verificar en local con un producto con stock en varios locales y uno sin stock)
- [x] 2.3 Mostrar el aviso de faltante (fábrica y total) según la cantidad del ítem, sin bloquear el guardado (verificar los escenarios de la spec cambiando la cantidad)
- [x] 2.4 Ordenar la fila "Precios" con el mismo orden de locales; el clic sigue fijando el precio unitario

## 3. Verificación

- [x] 3.1 `npx tsc --noEmit` sin errores y verificación en el navegador de `/admin/cotizaciones/nueva` en escritorio y en un ancho angosto, sin scroll horizontal (`e2e/ancho.spec.ts` ya cubre "Cotizaciones · Nueva")

## Workflow follow-up

- El usuario prueba en local y da el OK antes de hacer push a `main` (= producción).
- Archivar el change solo con el OK del usuario.
