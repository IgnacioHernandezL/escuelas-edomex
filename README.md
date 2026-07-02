# Escuelas EdoMex

Aplicación web para visualizar el Estado de México por municipios, registrar escuelas como pines en el mapa y consultar métricas por municipio y por escuela.

Este documento está escrito para que cualquier persona pueda entender cómo usar y mantener el proyecto, incluso si no tiene experiencia previa con Angular o mapas web.

## 1) Qué hace esta aplicación

- Muestra el mapa del Estado de México y pinta cada municipio con un color distinto.
- Permite registrar escuelas como pines en el mapa.
- Permite editar y borrar esos pines.
- Muestra una ficha por escuela con métricas.
- Muestra una vista por municipio con agregados (escuelas, lectores, libros, horas).
- Permite cargar un GeoJSON personalizado de municipios desde la interfaz para ajustar límites sin tocar código.

## 2) Tecnologías y herramientas usadas

Estas son las piezas principales y para qué se usó cada una:

- Angular: framework principal para la aplicación web.
  - Documentación: https://angular.dev/
- TypeScript: lenguaje base del frontend (tipado y mantenimiento más seguro).
  - Documentación: https://www.typescriptlang.org/docs/
- Leaflet: motor del mapa interactivo.
  - Documentación: https://leafletjs.com/
- Leaflet.markercluster: agrupación de pines cuando hay muchos puntos cercanos.
  - Documentación: https://github.com/Leaflet/Leaflet.markercluster
- OpenStreetMap: teselas/capa base del mapa.
  - Documentación: https://www.openstreetmap.org/
- GeoJSON: formato de datos geoespaciales para dibujar municipios.
  - Especificación: https://datatracker.ietf.org/doc/html/rfc7946
- RxJS: manejo reactivo de datos y estado en servicios.
  - Documentación: https://rxjs.dev/

Fuente geográfica base usada para construir el archivo municipal:

- geoBoundaries (MEX ADM2/ADM1): https://www.geoboundaries.org/

## 3) Requisitos

- Node.js instalado.
- npm instalado.

Recomendación: usar una versión LTS reciente de Node.js.

## 4) Cómo iniciar la app (paso a paso)

Desde la terminal:

```bash
cd /Users/ignaciohernandez/Documents/github/escuelas-edomex
npm install
npm start
```

Luego abre la URL que te muestre la terminal (normalmente `http://localhost:4200`, aunque puede cambiar si ese puerto está ocupado).

## 5) Estructura del proyecto (explicada)

- src/app/core/models: modelos tipados (escuela, municipio, métricas).
- src/app/core/services: lógica central de datos (carga de GeoJSON, pines, persistencia local).
- src/app/features/map: pantalla principal (mapa, formulario, administración rápida).
- src/app/features/municipality: detalle de municipio.
- src/app/features/school: detalle de escuela.
- src/app/shared/components: componentes reutilizables de UI.
- src/assets/data/edomex-municipios.geojson: archivo base con límites municipales.

## 6) Cómo se pinta el Estado de México por municipios

Resumen simple:

1. Se carga un archivo GeoJSON de municipios.
2. Leaflet recorre cada polígono municipal.
3. A cada municipio se le asigna un color (paleta fija + cálculo por id).
4. Se dibuja el borde y el relleno en el mapa.

Esto permite ver cada municipio claramente delimitado y con color distinto.

## 7) Cómo agregar escuelas (pines)

Tienes tres formas sencillas:

1. Escribir latitud y longitud manualmente.
2. Pegar URL de Google Maps o coordenadas en texto y usar el botón para extraer coordenadas.
3. Hacer clic en el mapa para capturar lat/lng automáticamente.

Después completas nombre, municipio y métricas, y guardas.

## 8) Cómo corregir o reemplazar límites municipales

Hay dos caminos:

### Opción A: desde interfaz (sin tocar código)

En la pantalla principal, sección Configurar límites municipales:

1. Cargar un archivo `.geojson`.
2. El mapa se actualiza al momento.
3. Si quieres regresar al original, usar el botón Usar límites por defecto.

Nota: este reemplazo se guarda en localStorage del navegador (solo para ese navegador/equipo).

### Opción B: desde código (base del proyecto)

Reemplazar el archivo:

- src/assets/data/edomex-municipios.geojson

Con eso cambias el dataset por defecto para todos los arranques del proyecto.

## 9) Persistencia de datos (importante)

Actualmente la app guarda información en localStorage:

- Pines de escuelas: `edomex-school-pins-v1`
- Override de municipios: `edomex-municipalities-geojson-override-v1`

Esto es útil para pruebas rápidas, pero no es multiusuario.

## 10) Qué hacer si algo falla

### Error: "Cannot find module 'listr2'"

Solución recomendada:

```bash
cd /Users/ignaciohernandez/Documents/github/escuelas-edomex
npm install
npm start
```

### Error por puerto ocupado

Si 4200 ya está en uso, Angular propone otro puerto automáticamente. Acepta con `Y`.

### Arranca otro proyecto por equivocación

Usa este comando para forzar que inicie este repositorio:

```bash
npm --prefix /Users/ignaciohernandez/Documents/github/escuelas-edomex start
```

## 11) Build de producción

```bash
npm run build
```

Salida generada en `dist/escuelas-edomex`.

## 12) Siguientes mejoras recomendadas

- Migrar persistencia de localStorage a backend (API + base de datos).
- Agregar autenticación para separar perfiles de administrador.
- Versionar datasets geográficos (histórico de cambios por fecha).
- Agregar validaciones automáticas del GeoJSON cargado por admin.
