# Spec Delta: cotizaciones

## Purpose

Define la información que el backoffice muestra al armar una cotización, para que quien
cotiza conozca el stock y los precios de cada producto en los locales del tenant.

## ADDED Requirements

### Requirement: Stock por local en cada ítem de la cotización
Al elegir un producto en un ítem de una cotización nueva, el sistema SHALL mostrar bajo
el ítem el stock de ese producto en cada local físico activo del tenant, incluidos los
locales sin stock, y el total de esos locales. El local virtual de la tienda online
(código `WEB`) SHALL excluirse, porque no maneja stock propio. Los locales de fabricación SHALL aparecer primero e
identificados como fábrica. Los locales con stock 0 o negativo SHALL destacarse como
sin stock.

#### Scenario: Producto con stock repartido
- **WHEN** se elige un producto con 40 unidades en Fábrica, 12 en Centro y 0 en Sur
- **THEN** bajo el ítem se ve "Fábrica 40 · Centro 12 · Sur 0 · Total 52", con Fábrica primero y marcada y Sur destacado como sin stock

#### Scenario: Local sin registro de inventario
- **WHEN** un local activo no tiene registro de inventario para el producto
- **THEN** el local aparece igual, con stock 0

#### Scenario: Tienda Online no aparece
- **WHEN** el tenant tiene el local virtual "Tienda Online" (código `WEB`)
- **THEN** no aparece en la fila de stock ni suma al total

#### Scenario: Local inactivo
- **WHEN** un local está inactivo
- **THEN** no aparece en la fila de stock

#### Scenario: Cambio de producto en el ítem
- **WHEN** se reemplaza el producto de un ítem por otro
- **THEN** la fila de stock muestra el stock del producto nuevo

### Requirement: Aviso de stock insuficiente al cotizar
Cuando la cantidad de un ítem supera el stock de los locales de fabricación, el sistema
SHALL mostrar junto a la fila de stock un aviso con las unidades que faltan en
fabricación. Si la cantidad también supera el stock total, el aviso SHALL indicarlo. El
aviso SHALL ser informativo y no SHALL impedir guardar la cotización.

#### Scenario: Falta en fábrica pero alcanza en total
- **WHEN** se cotizan 50 unidades con 40 en fábrica y 52 en total
- **THEN** se muestra "faltan 10 en fábrica"

#### Scenario: No alcanza ni en total
- **WHEN** se cotizan 60 unidades con 40 en fábrica y 52 en total
- **THEN** se muestra que faltan 20 en fábrica y que tampoco alcanza el total de locales (faltan 8)

#### Scenario: Stock suficiente
- **WHEN** la cantidad cotizada es menor o igual al stock de fábrica
- **THEN** no se muestra aviso

#### Scenario: El aviso no bloquea
- **WHEN** hay un ítem con aviso de stock insuficiente y se guarda la cotización
- **THEN** la cotización se guarda normalmente

### Requirement: Precios por local en el mismo orden que el stock
La fila de precios por local de cada ítem SHALL listar los locales en el mismo orden que
la fila de stock. Al hacer clic en un precio, SHALL usarse como precio unitario del ítem.

#### Scenario: Elegir precio de un local
- **WHEN** se hace clic en el precio "Centro $500" de un ítem
- **THEN** el precio unitario del ítem pasa a $500 y el subtotal se recalcula
