# Allkuba Manager

Aplicación privada para la carpintería de aluminio y cristal de Allkuba Ruiz. Un proyecto Next.js, una instancia SQLite en disco local y almacenamiento de archivos fuera de la carpeta pública. No se conecta a la tienda ni incluye clientes ficticios.

## Abrir el taller

Con Node 24 y pnpm 12, desde esta carpeta:

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

Abre **http://localhost:3000**. La primera preparación crea `.env` con secreto y contraseña aleatorios, aplica las migraciones y crea el administrador. Consulta **ADMIN_USERNAME** y **ADMIN_PASSWORD** en ese archivo privado. Ejecutar de nuevo la preparación no cambia las credenciales existentes. Para elegir la contraseña antes del primer arranque, parte de `.env.example`, configura un secreto aleatorio de al menos 32 caracteres y una contraseña de al menos 12. No publiques `.env`.

Para otro puerto, ejecuta por ejemplo `BETTER_AUTH_URL=http://localhost:3057 pnpm dev -p 3057`. Para entrar desde un teléfono, configura la URL real del taller y HTTPS en el proxy. No hay registro público. En **Usuarios**, el administrador puede dar acceso a un trabajador.

Para usar localhost y ngrok a la vez, conserva la URL HTTPS de ngrok en `BETTER_AUTH_URL` y añade `ALLKUBA_LOCAL_AUTH_PORTS="3057"` a `.env` (lista de puertos permitidos, separados por coma). Reinicia Next.js. Cada dirección tiene su propia sesión; la cookie pública sigue usando HTTPS.

## Primer pedido

1. **Nuevo pedido** → escribe el nombre de un cliente o selecciona uno existente.
2. Añade trabajos a mano o desde **Productos**. El catálogo copia los datos al pedido; cambiarlo no altera los pedidos anteriores.
3. Deja el precio vacío si aún no se conoce. Cero significa gratuito. La fecha, el teléfono, la instalación y las notas son opcionales.
4. Si recibiste un anticipo en la moneda del pedido, regístralo en el mismo formulario. Pedido, cliente, líneas, actividad y cobro se guardan en una transacción.
5. En el detalle puedes editar el trabajo, subir fotos o planos, emitir el presupuesto y abrir WhatsApp con el estado. En **Calendario** ves entregas e instalaciones por mes; cambia el estado desde la ficha del pedido.

## Caja, documentos y herramientas

- **Movimientos:** cobros parciales, otros ingresos, compras, gastos generales o del pedido y devoluciones. Una anulación conserva el movimiento y crea su contrapartida. Cancelar un pedido no devuelve dinero automáticamente.
- **Monedas:** USD, CUP, EUR y MLC. Las tasas manuales expresan unidades originales por una unidad de destino. Se conserva la tasa histórica. No se consolidan importes sin equivalencia. La moneda de referencia en esta entrega es USD.
- **Por cobrar:** deudas y saldos a favor en la moneda del pedido. El detalle separa beneficio directo estimado, costes y caja.
- **Estadísticas:** ingresos y gastos por mes en la moneda y rango elegidos, retrasos, entregados sin cobrar, pérdidas y pedidos entregados sin coste neto registrado.
- **Presupuestos y recibos:** PDF privado, número independiente por tipo y copia fija de los datos. Emite el presupuesto en el pedido o como documento independiente. El recibo se emite desde el cobro; pedirlo de nuevo no duplica la numeración. **Documentos** permite descargar o compartir. WhatsApp prepara un mensaje, no envía automáticamente archivos.
- **Excel:** descarga los pedidos desde el listado y los movimientos desde su historial (administrador).
- **Calculadoras:** conversión con fracciones, comparación de diagonales, estimación de cristal y distribución de cortes de marcos por barra. Calcula precios por margen o recargo neto con comisión. Las plantillas de despiece parten vacías: el administrador introduce dimensiones de referencia, divisores, ajustes y cantidades. Solo las comprobadas por el carpintero permiten guardar listas de piezas. El plan rápido usa piezas largas primero y no garantiza el mínimo ni sustituye las cotas verificadas.
- **Trabajadores:** acceso operativo; finanzas, documentos financieros, exportaciones, usuarios y copias requieren administrador en el servidor.

## Servidor doméstico

```sh
docker compose up -d --build
```

Define antes `.env` como se explica arriba, con `BETTER_AUTH_URL` igual al origen HTTPS real. El servicio escucha en `127.0.0.1:3000` del host para un proxy inverso. Usa volúmenes nombrados para `/app/data` y `/app/storage`; **no uses `docker compose down -v`** con datos reales. El despliegue remoto, el dominio y el proxy no se configuran automáticamente.

## Copias y recuperación

**Copias → Crear copia completa** genera un directorio privado en `storage/backups`. El proceso usa la API de backup de SQLite e incluye los adjuntos y PDF que referencia la instantánea. No copia el archivo SQLite en caliente. Para una copia externa, copia el directorio terminado a otro disco o servidor. Conserva por separado la configuración privada del entorno.

Para el diseño de directorios predeterminado, desde la raíz:

```sh
node scripts/backup.mjs create /ruta/nueva/copia-del-taller .
node scripts/backup.mjs restore /ruta/nueva/copia-del-taller /ruta/nueva/recuperado
```

El padre de cada destino debe existir y el destino final debe ser **nuevo**. La restauración no sobrescribe la aplicación: recupera `data/` y `storage/` en otro directorio. Para poner una recuperación en servicio, para la instancia y monta los directorios recuperados. No mezcles un archivo restaurado con el WAL de otra base. En Compose los directorios se encuentran dentro de los volúmenes; ejecuta el comando dentro del contenedor o monta los volúmenes explícitamente.

## Límites de esta entrega

La aplicación está preparada para uso local y revisión por el taller, no para exposición directa a Internet. Quedan la configuración de empresa y moneda de referencia desde la interfaz, los borradores recuperables, más filtros y comparaciones históricas, la programación y retención de copias externas y el despliegue en el servidor real. Las plantillas no incluyen descuentos de fabricación inventados.

El logotipo procede del sitio público [Allkuba Ruiz](https://allkubaruiz.com/); los acentos azules toman como referencia las variables del tema publicado, no un manual de identidad corporativa.

### Estadísticas y datos de demostración

En **Estadísticas**, elige un rango rápido (7, 30, 90 o 180 días) o fechas personalizadas y una moneda. Los indicadores y las tres gráficas consultan movimientos de SQLite; los avisos operativos muestran la situación actual, no el período histórico.

Para poblar la base **local de demostración**: `node scripts/seed-demo.mjs`. Añade una sola vez 36 clientes ficticios, 6 productos, 120 pedidos y 240 movimientos distribuidos en unos seis meses. No borra registros ni crea credenciales. No ejecutes este comando sobre datos de negocio: los movimientos de muestra participan en los saldos igual que cualquier otro movimiento.

## Del pedido a la factura

1. En **Almacén**, da de alta los accesorios y sus existencias reales. Las entradas y ajustes manuales requieren motivo. En **Vendedores**, registra nombre, contacto y porcentaje habitual de comisión.
2. En cada partida del pedido, introduce **ancho × alto en mm**, cantidad, precio de venta y coste por unidad (incluidos los accesorios si forman parte del coste). La comisión se calcula sobre la venta de la partida, se redondea al céntimo y se resta para estimar la ganancia. No se contabiliza como gasto pagado automáticamente.
3. Abre **Accesorios del almacén** en la partida. Para dos puertas y cuatro escuadras por puerta, el pedido necesita ocho escuadras. El faltante considera todas las partidas del pedido; guardar el pedido descuenta del almacén lo que necesita (y editarlo o cancelarlo ajusta la diferencia).
4. **Emitir factura** genera una factura comercial no fiscal por pedido. Factura, numeración y salidas quedan vinculadas en SQLite. Si faltan unidades no se factura; volver a descargar no duplica salidas. Una factura no registra un cobro. Un pedido facturado conserva sus líneas: no se ofrecen anulaciones de factura ni devoluciones automáticas al almacén.
5. **Ventas** separa partidas facturadas y pendientes y filtra por vendedor y moneda. La rentabilidad estimada con costes unitarios es distinta del resumen de caja con movimientos reales. Los costes desconocidos de pedidos históricos no se interpretan como cero.

### Movimientos del almacén

En **Almacén → Registrar**, selecciona el tipo de movimiento, escribe la cantidad en positivo e indica el motivo. Las entradas, devoluciones al almacén y ajustes positivos suman; las pérdidas, bajas y ajustes negativos restan. Una baja retira unidades, no elimina la referencia ni su historial. El sistema rechaza las salidas que dejarían stock negativo.

En **Movimientos**, filtra por período o accesorio. La gráfica compara unidades que entraron y salieron; las pérdidas y bajas ya forman parte de las salidas. El saldo posterior se guarda en los movimientos nuevos, no se inventa para el historial anterior. Las facturas siguen descontando automáticamente al emitirse.

Si SQLite está bloqueada al actualizar una instalación local, detén primero el proceso de Next.js en su terminal y ejecuta `pnpm exec prisma migrate deploy`. Luego vuelve a iniciar la aplicación.

### Alertas del sistema

En **Almacén → Alerta**, configura un mínimo por accesorio. La campana avisa cuando el stock es **igual o inferior** al mínimo (con mínimo 0, solo avisa si se agota). Leer el aviso no lo descarta: se resuelve al reponer por encima del mínimo o desactivar la alerta. Las referencias existentes empiezan sin mínimo configurado. Otros módulos pueden incorporar avisos activos a través de `src/lib/alert-providers.ts`.
