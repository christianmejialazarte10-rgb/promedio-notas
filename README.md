# \# notasU — Control de Promedio Universitario (UTEPSA)

# 

# Aplicación web para registrar materias, organizarlas por semestre, calcular la sumatoria entera y obtener el promedio general a dos decimales, con interfaz responsive para celular y laptop.

# 

# Enlace en vivo: https://nota-promedio.web.app/

# 

# \## Función del proyecto

# 

# \- \*\*Gestión de materias:\*\* Agregar, editar y eliminar asignaturas con ordenamiento automático alfabético (A-Z) sin perder el foco al escribir.

# \- \*\*Organización por semestres:\*\* Asignar semestre al crear o editar materias y filtrar rápidamente desde una barra táctil en móvil o distribuida en escritorio.

# \- \*\*Métricas en tiempo real:\*\* Cálculo de cantidad de materias, sumatoria total entera y promedio general a 2 decimales según el filtro activo.

# \- \*\*Privacidad de datos personales:\*\* El repositorio público contiene únicamente el código de la aplicación; los registros académicos personales no se incluyen en el código fuente.

# 

# \## Arquitectura y tecnologías

# 

# \- \*\*Interfaz y estilos:\*\* React, Vite, Tailwind CSS v4 (diseño responsive, gradientes institucionales y formularios adaptados a móvil) y Lucide React (iconografía).

# \- \*\*Backend / Base de datos (BaaS):\*\* Cloud Firestore para sincronización en tiempo real entre dispositivos (con indicadores de estado como \*Conectando\* / \*Sincronizado\*) y `localStorage` como caché/respaldo local.

# \- \*\*Hosting y subdominio:\*\* Firebase Hosting en el subdominio `nota-promedio.web.app` (configurado mediante `firebase.json` apuntando a `dist` y `.firebaserc`).

# 

# \## Estructura del proyecto

# 

# \- `src/App.jsx` — Componente principal, lógica de filtros, cálculos y sincronización.

# \- `src/firebase.js` — Inicialización del SDK web de Firebase / Firestore.

# \- `public/` — Recursos estáticos públicos (como `logo.jpg` y `sistemas.jpg`).

# \- `firebase.json` / `.firebaserc` — Configuración de despliegue y proyecto en Firebase.

# 

# \## Desarrollo y despliegue

# 

# 1\. Instalar dependencias:

# &#x20;  ```bash

# &#x20;  npm install

