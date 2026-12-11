# Spec Delta

## Purpose

Define el tema visual del backoffice (oscuro o claro): cómo el usuario lo elige, dónde se recuerda la elección, cómo se aplica al cargar y qué zonas mantienen siempre su apariencia original.

## ADDED Requirements

### Requirement: Tema oscuro por defecto
El backoffice SHALL mostrarse en tema oscuro cuando el navegador no tiene una preferencia de tema guardada, independientemente del tema del sistema operativo.

#### Scenario: Primer ingreso sin preferencia
- **WHEN** un usuario abre el backoffice en un navegador que nunca eligió tema
- **THEN** todas las pantallas se muestran en tema oscuro

#### Scenario: Sistema operativo en modo claro
- **GIVEN** el sistema operativo del usuario está configurado en modo claro y no hay preferencia guardada
- **WHEN** el usuario abre el backoffice
- **THEN** el backoffice se muestra en tema oscuro

### Requirement: Cambiar el tema desde la barra superior
La barra superior del admin SHALL ofrecer un botón que alterna entre tema oscuro y claro, aplicando el cambio de inmediato sin recargar la página. El botón SHALL indicar a qué tema cambia (🌙 en claro, ☀️ en oscuro) con un texto accesible.

#### Scenario: Pasar a tema claro
- **WHEN** el usuario en tema oscuro presiona el botón ☀️
- **THEN** la pantalla actual cambia a tema claro sin recargar y el botón pasa a mostrar 🌙

#### Scenario: Volver a tema oscuro
- **WHEN** el usuario en tema claro presiona el botón 🌙
- **THEN** la pantalla vuelve a tema oscuro sin recargar

### Requirement: Preferencia guardada por navegador
La elección de tema SHALL guardarse en el almacenamiento local del navegador y aplicarse a todas las pantallas del backoffice en ese navegador, incluso tras cerrar sesión o recargar. La preferencia NO SHALL guardarse en el servidor ni seguir al usuario a otros dispositivos.

#### Scenario: Recargar conserva el tema
- **GIVEN** el usuario eligió tema claro
- **WHEN** recarga la página o vuelve a entrar otro día en el mismo navegador
- **THEN** el backoffice se muestra en tema claro

#### Scenario: Otro dispositivo
- **GIVEN** el usuario eligió tema claro en su computador
- **WHEN** ingresa con la misma cuenta desde su teléfono sin preferencia guardada
- **THEN** el teléfono muestra el backoffice en tema oscuro

#### Scenario: Almacenamiento no disponible
- **WHEN** el navegador bloquea el almacenamiento local
- **THEN** el backoffice se muestra en tema oscuro y el botón sigue alternando el tema durante la visita sin mostrar errores

### Requirement: Sin parpadeo al cargar
Con tema claro guardado, el backoffice SHALL pintarse en tema claro desde la primera pintura, sin mostrar momentáneamente el tema oscuro.

#### Scenario: Recarga en tema claro
- **GIVEN** el tema claro está guardado
- **WHEN** el usuario recarga cualquier pantalla del admin
- **THEN** no se observa un destello del tema oscuro antes de mostrarse el tema claro

### Requirement: Legibilidad en tema claro
En tema claro, los fondos, tarjetas, bordes y textos neutros SHALL mostrarse con fondo claro y texto oscuro. El texto blanco sobre fondos neutros SHALL mostrarse oscuro y el texto blanco sobre botones o insignias de color SHALL mantenerse blanco. Los textos de acento (estados, alertas, montos) SHALL mantener un contraste legible sobre fondo claro.

#### Scenario: Tabla en tema claro
- **WHEN** el usuario ve un listado (por ejemplo, pedidos) en tema claro
- **THEN** la página y las tarjetas son claras y los títulos, celdas y etiquetas se leen en texto oscuro

#### Scenario: Botón de color
- **WHEN** el usuario ve un botón primario o de acción con fondo de color en tema claro
- **THEN** su texto sigue siendo blanco

#### Scenario: Insignia de estado
- **WHEN** el usuario ve un texto de estado de color (por ejemplo, verde "Entregado" o ámbar "Pendiente") en tema claro
- **THEN** el texto se ve en un tono suficientemente oscuro para leerse sobre fondo claro

### Requirement: Zonas con apariencia fija
Las zonas que ya son claras por diseño (etiquetas, boleta térmica, hojas de impresión, vistas previas de documentos) y la página pública de seguimiento de pedidos SHALL verse igual en ambos temas. Lo que se imprime o exporta a PDF SHALL ser idéntico con cualquiera de los dos temas.

#### Scenario: Vista previa de etiqueta en tema claro
- **WHEN** el usuario abre la vista previa de una etiqueta con tema claro activo
- **THEN** la etiqueta se ve igual que en tema oscuro

#### Scenario: Imprimir hoja de producción
- **WHEN** el usuario imprime la hoja de una orden de producción con tema claro activo
- **THEN** el impreso es idéntico al obtenido con tema oscuro

#### Scenario: Seguimiento público
- **WHEN** un cliente abre el enlace de seguimiento en un navegador con tema claro guardado
- **THEN** la página de seguimiento se ve con su apariencia habitual
