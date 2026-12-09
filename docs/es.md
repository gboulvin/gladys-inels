# iNELS

Controle en local luces y enchufes ELKO EP iNELS vía MQTT.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **iNELS** y haga clic en **Instalar**.
3. Espere a que se inicie el contenedor.

## Configuración

Las centrales iNELS (eLAN, BUS) necesitan un firmware compatible con MQTT (`mqtt_1.0` o superior) y estar conectadas a un broker MQTT. En la pestaña **Configuración**, introduzca la dirección del broker, el puerto (1883 por defecto) y, si hace falta, usuario y contraseña. Todo permanece en su red local: no se necesita cuenta en la nube.

## Uso

La integración se suscribe al broker y encuentra los dispositivos por sí sola. Abra **Descubrimiento**, inicie la búsqueda y añada los enchufes y luces regulables encontrados. Los comandos y estados funcionan en ambos sentidos. Solo se listan los tipos de dispositivo compatibles; los demás se ignoran.

## Escenas y paneles

- Disparador **Conexión de un dispositivo modificada**: se activa cuando un dispositivo se desconecta o vuelve a conectarse (filtro por dispositivo o conexión).
- Acción **Conmutar un dispositivo iNELS**: enciende o apaga un enchufe o una luz.
- Acción **Actualizar dispositivos iNELS**: publica los dispositivos encontrados en el broker.
- Widget **Estado iNELS**: enlace con el broker, dispositivos encontrados y sin conexión, con botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-inels/issues). Nota: los códigos de tipo de dispositivo iNELS aún no se han validado con hardware real.
