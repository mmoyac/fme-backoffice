# Spec Delta: punto-de-venta

## Purpose

Define cómo la vendedora selecciona productos, captura cantidades (con clic o pistola de
código de barras) y ajusta el carrito en la pantalla de venta del backoffice
(`/admin/pedidos/pos`).

## ADDED Requirements

### Requirement: Cantidad inicial y foco al seleccionar un producto
Al seleccionar un producto, por clic en la lista o por lectura de su código de barras o
SKU, el sistema SHALL reiniciar la cantidad para ese producto, sin heredar la cantidad
del producto seleccionado anteriormente. Para productos de venta unitaria la cantidad
SHALL partir en 1 y el foco SHALL quedar en el botón de incrementar (`+`). Para productos
de venta por peso (`PESO_SUELTO`) el campo de peso SHALL quedar vacío y con el foco.

#### Scenario: Selección por clic de un producto unitario
- **WHEN** la vendedora hace clic en un producto unitario con stock en el local
- **THEN** el panel muestra ese producto con cantidad 1 y el foco está en el botón `+`

#### Scenario: Cada pulsación de + suma una unidad
- **WHEN** el foco está en `+` y la vendedora hace clic o presiona Enter tres veces
- **THEN** la cantidad pasa de 1 a 4

#### Scenario: Selección por pistola de un producto unitario
- **WHEN** se lee con la pistola el código de barras de un producto unitario y no hay producto pendiente
- **THEN** el producto queda seleccionado con cantidad 1 y el foco en `+`
- **AND** el Enter que envía la pistola al final de la lectura no suma una unidad extra

#### Scenario: Selección de un producto por peso
- **WHEN** se selecciona un producto `PESO_SUELTO`
- **THEN** el campo de peso queda vacío y con el foco, listo para escribir los kilos

#### Scenario: No se hereda la cantidad anterior
- **WHEN** se descarta el producto pendiente con cantidad 5 y se selecciona otro producto unitario
- **THEN** el nuevo producto parte con cantidad 1

### Requirement: Volver a seleccionar el producto suma una unidad
Si se lee con la pistola el código del producto que ya está seleccionado, o se hace clic
de nuevo en su tarjeta, el sistema SHALL sumar 1 a su cantidad, sin superar el stock del
local, y SHALL mantener el foco en `+`. Para productos `PESO_SUELTO` SHALL dejar el foco
en el campo de peso sin modificar el peso.

#### Scenario: Escanear tres veces el mismo producto
- **WHEN** se lee tres veces seguidas el código de un producto unitario con stock suficiente
- **THEN** el producto queda seleccionado con cantidad 3

#### Scenario: Clic repetido en la tarjeta
- **WHEN** la vendedora hace clic tres veces en la tarjeta (imagen) de un producto unitario con stock suficiente
- **THEN** el producto queda seleccionado con cantidad 3

#### Scenario: Re-escaneo con stock agotado
- **WHEN** la cantidad seleccionada ya es igual al stock del local y se vuelve a leer el mismo código
- **THEN** la cantidad no cambia y se muestra un aviso de stock máximo alcanzado

### Requirement: Advertencia al abandonar un producto pendiente
Un producto está *pendiente* cuando está seleccionado, tiene cantidad mayor que 0 y no
se ha agregado al carrito. Si hay un producto pendiente y la vendedora selecciona o
escanea un producto distinto, o avanza a la etapa de carrito, el sistema SHALL mostrar
un aviso con el nombre y la cantidad del producto pendiente y las opciones **Agregar al
carrito** (opción por defecto, activable con Enter), **Descartar** y cancelar (Esc).

#### Scenario: Agregar el pendiente y seguir
- **WHEN** hay un producto A pendiente con cantidad 2 y se escanea el producto B, y en el aviso se presiona Enter
- **THEN** A se agrega al carrito con cantidad 2 y B queda seleccionado con cantidad 1 y el foco en `+`

#### Scenario: Descartar el pendiente
- **WHEN** hay un producto A pendiente y se hace clic en B, y en el aviso se elige Descartar
- **THEN** A no se agrega al carrito y B queda seleccionado con cantidad 1

#### Scenario: Cancelar el cambio
- **WHEN** hay un producto A pendiente, se hace clic en B y en el aviso se presiona Esc
- **THEN** A sigue seleccionado con su cantidad y B no se selecciona

#### Scenario: Avanzar al carrito con un pendiente
- **WHEN** hay un producto A pendiente y la vendedora avanza a la etapa de carrito
- **THEN** se muestra el aviso; con Agregar, A se suma al carrito antes de mostrar la etapa de carrito

#### Scenario: Seleccionar el mismo producto no advierte
- **WHEN** hay un producto A pendiente y la vendedora vuelve a hacer clic en A
- **THEN** no se muestra el aviso y la cantidad de A sube en 1

### Requirement: Producto seleccionado y panel de cantidad visibles
Al seleccionar un producto, cualquiera sea su posición en la lista, el sistema SHALL
dejar visibles en pantalla la tarjeta del producto seleccionado (resaltada) y el panel de
cantidad con su botón de agregar, sin que la vendedora tenga que desplazarse.

#### Scenario: Producto al final de la lista en pantalla ancha
- **WHEN** en una pantalla de escritorio la vendedora se desplaza al final de la lista y selecciona un producto
- **THEN** el panel de cantidad se ve junto a la lista, a la altura visible, y la tarjeta seleccionada sigue visible y resaltada

#### Scenario: Producto al final de la lista en pantalla angosta
- **WHEN** en una tablet o pantalla angosta, donde el panel está debajo de la lista, se selecciona un producto
- **THEN** la pantalla se desplaza para mostrar el panel de cantidad

#### Scenario: Producto escaneado fuera de la vista
- **WHEN** se escanea un producto cuya tarjeta está fuera de la vista
- **THEN** la tarjeta se desplaza a la vista y queda resaltada

### Requirement: Modificar la cantidad de una línea del carrito
En la etapa de carrito, el botón **Modificar** de cada línea SHALL permitir editar y
confirmar o cancelar su cantidad, limitada al stock del local y mayor que 0. Al
confirmar, el precio SHALL recalcularse según los precios por volumen, sin llamar a la
API.

#### Scenario: Aumentar cantidad con precio por volumen
- **WHEN** una línea tiene 5 unidades a precio unitario y se modifica a 12, donde existe precio por docena
- **THEN** la línea queda con 12 unidades al precio de docena y el total del carrito se actualiza

#### Scenario: Cantidad mayor al stock
- **WHEN** se intenta llevar la cantidad por encima del stock del local
- **THEN** la cantidad queda limitada al stock y el `+` se deshabilita

#### Scenario: Cancelar la edición
- **WHEN** se cambia la cantidad y se elige Cancelar
- **THEN** la línea conserva la cantidad, el precio y el subtotal originales

#### Scenario: Cantidad cero
- **WHEN** se intenta confirmar una cantidad 0 o vacía
- **THEN** no se permite confirmar; para quitar el producto se usa el botón eliminar

#### Scenario: Modificar sin conexión
- **WHEN** no hay conexión con la API y se modifica la cantidad de una línea
- **THEN** la cantidad, el precio y el total se actualizan correctamente
