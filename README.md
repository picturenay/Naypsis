# NayPsis

Herramientas docentes para NAPSIS. Uso autorizado por la institución.

## Instalación

Instala Tampermonkey y abre el enlace del módulo que necesites. Si ya está instalado, actualiza el existente; no mantengas dos copias activas.

| Módulo | Versión | Instalación |
|---|---|---|
| Notas | 1.3.1 | [Instalar](https://raw.githubusercontent.com/picturenay/Naypsis/main/notas.user.js) |
| Anotaciones | 1.1.1 | [Instalar](https://raw.githubusercontent.com/picturenay/Naypsis/main/anotaciones.user.js) |
| Overlay | 1.6.1 | [Instalar](https://raw.githubusercontent.com/picturenay/Naypsis/main/overlay.user.js) |

## Actualizaciones

La rama de publicación es `main`. Tampermonkey comprueba `@updateURL` y descarga desde `@downloadURL`. Mantener `@name` y `@namespace` y aumentar `@version` en los dos archivos del módulo (.user.js y .meta.js). Publicarlos juntos en un commit. Las versiones de la interfaz pueden mostrar solo la versión mayor y menor.

## Seguridad

Core se administra fuera de este repositorio. No publicar Apps Script, planillas, datos institucionales, correos, claves ni tokens. La URL de Core visible en los clientes no es una credencial y su acceso debe permanecer restringido a usuarios autorizados. No publicar el código sin permiso institucional. Protege la cuenta de GitHub con autenticación en dos pasos.
