# Plan por fases del sistema de gimnasios multitenant

Documento de ejecucion. Cada fase es un plan corto, entregable y verificable. El objetivo es construir primero la base multitenant y el panel de superadministracion, y despues los modulos operativos del gimnasio.

## Decisiones de arquitectura

| Tema | Decision inicial |
|---|---|
| Backend | Laravel 13 |
| Frontend | Inertia + React |
| Estilos | Tailwind CSS |
| Componentes | shadcn/ui |
| Iconos | lucide |
| Notificaciones | sonner |
| Multitenancy | Base de datos unica con esquema compartido y columna tenant_id |
| Aislamiento | Global scopes, middleware de tenant y tests de aislamiento |
| Resolucion de tenant | Subdominio por cliente |
| Panel central | Dominio central con guard propio de superadministrador |
| Roles | Superadministrador, administrador de tenant, recepcion, entrenador, socio |
| Identificadores | UUID de 36 caracteres en claves primarias y foraneas |
| Auditoria | Registro obligatorio de acciones del superadministrador y de accesos |

La base de datos unica con tenant_id es la opcion recomendada para el arranque por costo y velocidad. La arquitectura debe permitir migrar a una base por tenant sin reescribir los modulos.

## Reglas del superadministrador

- Solo el superadministrador crea tenants.
- Solo el superadministrador habilita o deshabilita modulos por tenant.
- Solo el superadministrador activa, suspende o cancela un tenant.
- Solo el superadministrador define planes y limites.
- El superadministrador puede impersonar a un administrador de tenant, siempre con motivo y registro de auditoria.
- El administrador de tenant no puede ver ni administrar otros tenants.
- Un tenant suspendido conserva sus datos pero bloquea el acceso de sus usuarios.
- La eliminacion de un tenant es logica y con periodo de retencion.

## Estados del tenant

| Estado | Acceso | Uso |
|---|---|---|
| pending | Sin acceso | Tenant creado, onboarding incompleto |
| active | Acceso completo | Operacion normal |
| suspended | Bloqueado | Impago o decision administrativa |
| cancelled | Bloqueado | Baja definitiva, datos retenidos |

## Fase 0: Decisiones y base tecnica

Estado: completada.

Duracion estimada: 3 a 5 dias.

Objetivo: dejar el repositorio listo para construir el producto.

Alcance:

- Confirmar stack: Laravel, Inertia, React, Tailwind, shadcn/ui, lucide y sonner.
- Configurar Tailwind y los tokens de diseno.
- Instalar y configurar shadcn/ui, lucide y sonner.
- Definir convenciones de nombres, rutas y estructura de carpetas.
- Definir el modelo de datos inicial de tenants, usuarios, roles y planes.
- Configurar entorno local, base de datos y pruebas.

Entregables:

- Proyecto base ejecutando frontend y backend.
- Componentes base de shadcn/ui disponibles.
- Sistema de notificaciones con sonner operativo.
- Documento de modelo de datos aprobado.

Criterio de aceptacion:

- La aplicacion arranca, compila y muestra una pantalla base con componentes shadcn/ui.
- No existen comentarios ni emojis en el codigo.
- Las pruebas base pasan.

No incluye:

- Logica de negocio.
- Autenticacion real.

## Fase 1: Nucleo multitenant y superadministrador

Estado: siguiente.

Duracion estimada: 1 a 2 semanas.

Objetivo: que el superadministrador pueda crear y habilitar el sistema de un cliente.

Alcance:

- Modelo Tenant con estado, dominio, plan y fechas.
- Modelo Plan con limites de usuarios, socios y modulos.
- Middleware de resolucion de tenant por subdominio.
- Contexto central separado del contexto de tenant.
- Guard y rutas del superadministrador.
- CRUD de tenants desde el panel central.
- Creacion de tenant con administrador inicial.
- Activacion, suspension y cancelacion de tenants.
- Habilitacion de modulos por tenant.
- Auditoria de acciones del superadministrador.
- Seed de datos iniciales por tenant.

Entregables:

- Panel central funcional.
- Alta de cliente con subdominio y administrador.
- Tenant activo capaz de iniciar sesion en su propio contexto.
- Tenant suspendido con acceso bloqueado.

Criterio de aceptacion:

- El superadministrador crea un tenant y recibe confirmacion.
- El administrador del tenant recibe credenciales y entra solo a su contexto.
- Un tenant no puede acceder a datos de otro.
- Toda accion del superadministrador queda auditada.

No incluye:

- Socios, pagos ni clases.

## Fase 2: Autenticacion, roles y aislamiento

Duracion estimada: 1 semana.

Objetivo: asegurar identidad y permisos en ambos contextos.

Alcance:

- Autenticacion de superadministrador.
- Autenticacion de usuarios de tenant.
- Roles y permisos por tenant.
- Politicas de acceso a recursos.
- Recuperacion de contrasena.
- Gestion de usuarios del tenant.
- Tests de aislamiento entre tenants.
- Registro de inicios de sesion y accesos denegados.

Entregables:

- Login central y login por tenant.
- Roles operativos: administrador, recepcion, entrenador, socio.
- Suite de pruebas de aislamiento.

Criterio de aceptacion:

- Cada rol ve solo lo que le corresponde.
- Las pruebas de aislamiento pasan con dos tenants simultaneos.
- Un usuario suspendido no puede iniciar sesion.

No incluye:

- Modulos de negocio.

## Fase 3: Socios y membresias

Duracion estimada: 2 semanas.

Objetivo: gestionar el ciclo de vida del socio.

Alcance:

- Ficha de socio con datos personales y de contacto.
- Estados: activo, inactivo, congelado, baja.
- Tipos de membresia y precios.
- Altas, renovaciones, congelaciones y bajas.
- Historial de cambios.
- Busqueda y filtros.
- Importacion y exportacion de socios.
- Onboarding del socio nuevo.

Entregables:

- CRUD de socios.
- CRUD de membresias.
- Asignacion de membresia a socio.
- Historial por socio.

Criterio de aceptacion:

- Un tenant gestiona sus socios sin ver los de otro.
- Una membresia vencida cambia de estado automaticamente.
- El historial registra cada cambio.

No incluye:

- Cobros automaticos.

## Fase 4: Cobros y facturacion

Duracion estimada: 2 semanas.

Objetivo: cobrar membresias y controlar la morosidad.

Alcance:

- Cuotas, recibos y estados de pago.
- Cobro manual y recurrente.
- Pasarela de pago.
- Recordatorios de vencimiento y morosidad.
- Notas de credito y devoluciones.
- Cierre de caja diario.
- Reporte de ingresos por tenant.

Entregables:

- Generacion de recibos.
- Cobro y conciliacion.
- Reporte de morosidad.

Criterio de aceptacion:

- Un recibo pagado actualiza la membresia.
- Un recibo vencido genera recordatorio.
- El cierre de caja cuadra con los movimientos.

No incluye:

- Facturacion fiscal avanzada.

## Fase 5: Clases, reservas y accesos

Duracion estimada: 2 semanas.

Objetivo: operar la agenda diaria del gimnasio.

Alcance:

- Horarios y tipos de clase.
- Entrenadores y asignacion de clases.
- Reservas con aforo y lista de espera.
- Cancelaciones y sustituciones.
- Control de acceso por tarjeta, QR o app.
- Registro de entradas y aforo.
- Bloqueo de acceso por membresia vencida o tenant suspendido.

Entregables:

- Calendario de clases.
- Reservas por socio.
- Registro de accesos.

Criterio de aceptacion:

- Una clase respeta su aforo.
- Una membresia vencida no permite acceso.
- Un tenant suspendido bloquea todos sus accesos.

No incluye:

- Integracion con hardware propietario.

## Fase 6: Dashboard e informes

Duracion estimada: 1 a 2 semanas.

Objetivo: dar visibilidad de la operacion al administrador del tenant y al superadministrador.

Alcance:

- KPIs del tenant: socios activos, altas, bajas, churn, MRR, morosidad y ocupacion.
- Dashboard del superadministrador: tenants activos, altas, bajas e ingresos globales.
- Informe diario, semanal y mensual.
- Exportacion de reportes.
- Alertas configurables.

Entregables:

- Dashboard de tenant.
- Dashboard central.
- Reportes exportables.

Criterio de aceptacion:

- Los KPIs coinciden con los datos operativos.
- El superadministrador ve solo metricas agregadas de sus tenants.
- El administrador de tenant ve solo su operacion.

No incluye:

- Business intelligence avanzado.

## Fase 7: Operacion diaria

Duracion estimada: 2 semanas.

Objetivo: cubrir las tareas diarias del gimnasio.

Alcance:

- Incidencias y mantenimiento con tickets y responsables.
- Inventario y stock minimo.
- Compras y proveedores.
- Comunicacion con socios: avisos, renovaciones y encuestas.
- Checklists de apertura y cierre.
- Gestion de personal y turnos.

Entregables:

- Modulo de incidencias.
- Modulo de inventario.
- Centro de comunicaciones.
- Checklist diario digital.

Criterio de aceptacion:

- Una incidencia tiene responsable, estado y fecha.
- El stock bajo genera alerta.
- El checklist diario queda registrado por tenant.

No incluye:

- Nomina completa.

## Fase 8: SaaS, auditoria y lanzamiento

Duracion estimada: 2 semanas.

Objetivo: dejar el producto listo para clientes reales.

Alcance:

- Planes, limites y facturacion del SaaS.
- Periodo de prueba y conversion.
- Auditoria completa.
- Copias de seguridad y recuperacion.
- Monitoreo, logs y alertas.
- Documentacion de operacion y soporte.
- Pruebas de carga y seguridad.
- Migracion de datos iniciales.

Entregables:

- Producto desplegado.
- Manual de operacion.
- Plan de soporte.
- Checklist de lanzamiento.

Criterio de aceptacion:

- Un cliente nuevo puede contratar, activarse y operar sin intervencion manual.
- Las pruebas de aislamiento, carga y seguridad pasan.
- Existe plan de recuperacion probado.

No incluye:

- Expansión a nuevos verticales.

## Orden de ejecucion

| Fase | Duracion | Depende de |
|---|---|---|
| 0 | 3 a 5 dias | Ninguna |
| 1 | 1 a 2 semanas | Fase 0 |
| 2 | 1 semana | Fase 1 |
| 3 | 2 semanas | Fase 2 |
| 4 | 2 semanas | Fase 3 |
| 5 | 2 semanas | Fase 3 |
| 6 | 1 a 2 semanas | Fases 3, 4 y 5 |
| 7 | 2 semanas | Fases 3 y 5 |
| 8 | 2 semanas | Fases 6 y 7 |

Duracion total estimada del MVP: 12 a 16 semanas.

## Primer entregable recomendado

Construir solo las fases 0, 1 y 2. Ese bloque entrega la base multitenant, el panel del superadministrador y la seguridad de acceso. Sin ese bloque, cualquier modulo posterior obliga a rehacer el aislamiento de datos.

## Definicion de terminado por fase

- Funcionalidad implementada y revisada.
- Pruebas automatizadas pasando.
- Aislamiento por tenant verificado.
- Sin comentarios en el codigo.
- Sin emojis.
- Interfaz con Tailwind, shadcn/ui, lucide y sonner.
- Documentacion de la fase actualizada.
