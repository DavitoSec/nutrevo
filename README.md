<div align="center">

<img src="./nutri-scan/public/logo-nutrevo.svg" alt="Logo de Nutrevo" width="96" height="96" />

# Nutrevo

**PWA móvil minimalista, *Zero Backend* y centrada en la privacidad para registrar calorías, macros, recetas, hidratación y evolución corporal con IA.**

[Abrir Nutrevo gratis (Web / App móvil)](https://davitosec.github.io/nutrevo/) · [Guía de API keys](./docs/guia-api-keys.md)

<p>
  <a href="https://github.com/DavitoSec/nutrevo/actions/workflows/deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/DavitoSec/nutrevo/deploy.yml?branch=main&label=deploy&logo=github" alt="Estado del despliegue" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/licencia-PolyForm_Noncommercial_1.0.0-059669.svg" alt="Licencia PolyForm Noncommercial 1.0.0" />
  </a>
  <img src="https://img.shields.io/badge/React-18-0f172a?logo=react&logoColor=61dafb" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-5-0f172a?logo=vite&logoColor=646cff" alt="Vite 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-0f172a?logo=tailwindcss&logoColor=38bdf8" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PWA-Ready-10b981" alt="PWA Ready" />
  <img src="https://img.shields.io/badge/Zero_Backend-Local--First-047857" alt="Zero Backend Local-First" />
</p>

</div>

---

> ### ¿Quieres usar la app ya? (No hace falta descargar el código)
>
> **Nutrevo funciona directamente desde tu navegador o como app móvil instalada**, gratis y sin crear cuentas:
>
> - **Ábrela aquí:** [**https://davitosec.github.io/nutrevo/**](https://davitosec.github.io/nutrevo/) (`https://davitosec.github.io/nutrevo/`)
> - **Instalar en Android (Chrome):** abre el enlace en Chrome, pulsa el menú `⋮` arriba a la derecha → **Instalar aplicación** (o *Añadir a pantalla de inicio*).
> - **Instalar en iPhone / iPad (Safari):** abre el enlace en Safari, pulsa el botón **Compartir** → **Añadir a pantalla de inicio** → **Añadir**.
>
> **Importante:** **no hace falta pulsar el botón verde `Code` ni clonar o descargar el repositorio** para usar Nutrevo. Los pasos técnicos de más abajo son únicamente para desarrolladores que quieran modificar el código fuente.

---

## Vista previa

Espacio preparado para las capturas móviles de las 4 vistas principales (coloca las imágenes en [`docs/screenshots/`](./docs/screenshots/README.md)):

| Hoy (Dashboard) | Escáner IA y Recetas | Hidratación y Progreso | Perfil y Respaldos |
| :---: | :---: | :---: | :---: |
| *Captura pendiente*<br>`docs/screenshots/hoy-dashboard.png` | *Captura pendiente*<br>`docs/screenshots/escaner-recetas.png` | *Captura pendiente*<br>`docs/screenshots/hidratacion-progreso.png` | *Captura pendiente*<br>`docs/screenshots/perfil-respaldos.png` |
| Anillo calórico, macros, agua del día e historial por tomas | Foto con IA, código de barras, BD manual y Modo Receta | Hitos `1/4`–`4/4` según sueño y gráfica semanal de peso | Biometría, multi-IA con coste/1.000 fotos, IndexedDB y `.json` |

---

## Características principales

### Registro nutricional inteligente
- **Escáner con IA por ingredientes y gramos:** comprime la fotografía en cliente (máx. `1024 px`, JPEG `0.8`), pide a la IA únicamente los ingredientes visibles con su peso estimado y calcula las calorías y macros en local frente al catálogo nutricional **BEDCA / USDA** ([`bdNutricional100g.js`](./nutri-scan/src/data/bdNutricional100g.js)).
- **Lector de códigos de barras sin coste de IA:** lectura en cámara trasera (EAN-13, EAN-8, UPC-A, UPC-E) con `@zxing/browser` o entrada manual conectada directamente a **Open Food Facts** ([`openFoodFactsService.js`](./nutri-scan/src/services/openFoodFactsService.js)).
- **Base de datos de alimentos sueltos:** buscador integrado para añadir alimentos individuales por ración media con multiplicador o gramos exactos ([`foodDatabase.js`](./nutri-scan/src/data/foodDatabase.js)).
- **Modo Receta:** permite escanear varios códigos de barras seguidos (con edición instantánea de gramos y recálculo automático), fotos con IA o alimentos de la BD y consolidarlos en un único plato compuesto con desglose persistente.
- **Tomas del día, Favoritos y Duplicado:** clasificación automática o manual por toma (*Desayuno*, *Comida*, *Cena*, *Snack*), guardado en **Favoritos** al confirmar el plato y duplicado rápido de comidas entre fechas.

### Cálculo biométrico, cardio diario y macros inteligentes
- **Fórmulas puras aisladas** en [`nutritionCalc.js`](./nutri-scan/src/utils/nutritionCalc.js) y [`cardioUtils.js`](./nutri-scan/src/utils/cardioUtils.js): TMB (**Mifflin-St Jeor**), factor de fuerza (`0` a `7` días: `1.20`–`1.55`), **Cardio / NEAT diario desde la pestaña Hoy** (`1 km = 1300 pasos`, `km × peso × 0.75`, con reinicio automático a las `00:00`) y TDEE actualizado al instante.
- **Reparto automático o manual con seguridad:** proteínas automáticas según fuerza y objetivo (`1,0 g/kg` sedentario; `1,5` mantener, `1,8` superávit y `2,2 g/kg` déficit con fuerza), grasas base a `0,8 g/kg` acotadas al `20 %–30 %` calórico, carbohidratos con las calorías restantes y opción de **ajuste manual con 3 barras deslizantes** dentro de límites fisiológicos seguros tras aviso previo.
- **Objetivo dinámico y fecha estimada:** sincronización automática entre *Déficit*, *Mantenimiento* y *Superávit* según peso objetivo, control deslizante semanal (`7.700 kcal/kg`) con zona recomendada, límite de seguridad de `1.200 kcal` y mensaje de fecha estimada en español.
- **Peso corporal y adherencia semanal:** registro periódico de peso (`nutriscan_pesos`) con sincronización al perfil y gráfica SVG semanal en [`ProgressView.jsx`](./nutri-scan/src/components/ProgressView.jsx).

### Hidratación inteligente por horario de sueño
- **Recomendación personalizada** en [`hydrationCalc.js`](./nutri-scan/src/utils/hydrationCalc.js): base por peso corporal y sexo (`35 ml/kg` / `32 ml/kg`, suelo `2,0 L`) con moderación por `%` de grasa corporal o IMC elevado, más incrementos por días de fuerza y cardio/NEAT del día.
- **Ventana despierto e hitos `1/4`, `1/2`, `3/4` y `4/4`:** divide tu tiempo despierto (incluyendo horarios que cruzan la medianoche, ej. `09:00 → 00:00` o `08:00 → 01:00`) y muestra la meta acumulada por tramo.
- **Registro rápido y notificaciones PWA:** accesos táctiles de `250 ml`, `500 ml`, `1 L` y valor propio, deshacer/corregir total y avisos amigables adaptados al perfil sin repeticiones en el mismo día.

### Multi-modelo IA y transparencia de costes
- **3 modos en Perfil:** **Gemini** (`gemini-3.8-flash` por defecto, `gemini-3.5-flash-lite`, `gemini-3.8-pro`, `2.5` y `1.5`), **Gratis** (cascada automática de visión gratuita en OpenRouter con `openrouter/free` y modelos `:free` activos) y **Otra** (**GPT**, **Claude**, **Grok**, **Meta**, **GLM** y **Qwen**).
- **Claves aisladas por proveedor y compañía:** guardar o quitar la clave de un proveedor nunca sobrescribe las de los demás.
- **Estimador de coste por 1.000 fotos** ([`aiCostEstimator.js`](./nutri-scan/src/utils/aiCostEstimator.js)): cálculo en tiempo real en `€` y `$` al cambiar de proveedor/modelo, junto con guía integrada (`?`) paso a paso ([`docs/guia-api-keys.md`](./docs/guia-api-keys.md)).

### Privacidad y experiencia PWA
- **Almacenamiento híbrido en local:** **IndexedDB** (`nutrevo_db`) para fotos Base64 y colecciones pesadas + `localStorage` ligero con migración automática de imágenes antiguas, limpieza de huérfanas al borrar y control de `QuotaExceededError`.
- **Respaldos `.json` portables:** exportan perfil (incluyendo macros personalizados), comidas (rehidratando fotos desde IndexedDB), recetas, favoritos, pesos, hidratación y cardio diario, validan el tamaño de imagen al importar y **excluyen siempre** todas las API keys (`nutriscan_api_key*`).
- **Bienvenida en 2 fases:** guía visual de instalación adaptada a **Google Chrome** y **Safari** en navegador web, y tutorial interactivo de 5 pasos en modo `standalone`.

---

## Arquitectura y stack tecnológico

| Capa | Tecnología / Módulo |
| :--- | :--- |
| **Interfaz** | React 18, Tailwind CSS 3 (`max-w-[480px]`, controles `min-h-11`), Lucide React |
| **Empaquetado & PWA** | Vite 5, `manifest.json`, Service Worker (`public/sw.js`) con soporte offline y notificaciones |
| **Persistencia local** | IndexedDB (`nutrevo_db`: `imagenes`, `colecciones`) + `localStorage` (`nutriscan_*`) |
| **Visión e ingredientes** | Gemini API, OpenRouter (`openrouter/free` + modelos `:free` con visión), OpenAI/Anthropic/xAI/GLM/Qwen + catálogo BEDCA/USDA |
| **Códigos de barras** | `@zxing/browser` + API pública de Open Food Facts |

```text
CalorieTrackerAI/ (repositorio DavitoSec/nutrevo)
├── .github/workflows/deploy.yml   # Despliegue automático en GitHub Pages
├── docs/
│   ├── guia-api-keys.md           # Guía detallada de claves de API
│   └── screenshots/               # Capturas para vista previa
├── nutri-scan/                    # Aplicación Vite + React
│   ├── public/
│   │   ├── ayuda/                 # Esquemas SVG de claves e instalación PWA
│   │   ├── favicon.ico
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   ├── logo-nutrevo.svg
│   │   ├── manifest.json
│   │   └── sw.js
│   ├── src/
│   │   ├── components/            # Dashboard, MealScanner, BarcodeScanner, HydrationTracker, ProgressView, ProfileSettings, modales y logo
│   │   ├── data/                  # bdNutricional100g.js (BEDCA/USDA) y foodDatabase.js
│   │   ├── hooks/                 # useLocalStorage.js (respaldos JSON y migración a IndexedDB)
│   │   ├── services/              # aiVisionService.js, indexedDbService.js, openFoodFactsService.js, hydrationNotificationService.js
│   │   ├── utils/                 # nutritionCalc.js, cardioUtils.js, hydrationCalc.js, aiCostEstimator.js, mealUtils.js, imageCompressor.js, pwaEnv.js, etc.
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── LICENSE
└── README.md
```

---

## Instalación y uso local *(solo para desarrolladores)*

### 1. Clonar e iniciar en desarrollo
```bash
git clone https://github.com/DavitoSec/nutrevo.git
cd nutrevo/nutri-scan
npm install
npm run dev
```

*(Opcional)* Si quieres precargar una clave en tu entorno local personal:
```bash
cp .env.example .env
# En Windows PowerShell: copy .env.example .env
```
> **Nota:** las variables `VITE_*` se incrustan en el bundle de Vite al compilar. Para uso compartido o público, deja `VITE_API_KEY=` vacío y deja que cada usuario introduzca su clave desde **Perfil → Inteligencia artificial**.

### 2. Compilar y previsualizar producción
```bash
npm run build
npm run preview
```

### 3. Instalar como PWA en el móvil
- **Android (Google Chrome):** abre la URL en Chrome, pulsa el menú `⋮` → **Instalar aplicación** (o *Añadir a pantalla de inicio*) → **Instalar**.
- **iPhone / iPad (Safari):** abre la URL en Safari, pulsa **Compartir** → **Añadir a pantalla de inicio** → **Añadir** (necesario en iOS para habilitar notificaciones web de hidratación).

---

## Seguridad y privacidad

- **Zero Backend:** cada usuario parte completamente desde cero en su propio navegador. No existe servidor intermedio ni base de datos compartida entre usuarios.
- **Claves de API privadas:** las peticiones de visión salen directamente desde el dispositivo hacia el proveedor elegido por el usuario. Ninguna `nutriscan_api_key*` se incluye al exportar respaldos `.json` ni se restaura al importarlos.
- **Imágenes comprimidas y locales:** tras enviar la versión comprimida (`1024 px`) a la IA, la foto se guarda únicamente en la base **IndexedDB** del propio dispositivo y se borra si eliminas la comida.

---

## Despliegue y licencia

El repositorio incluye [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) para compilar `./nutri-scan` y publicarlo automáticamente en **GitHub Pages** (`https://davitosec.github.io/nutrevo/`) en cada push a `main`.

> En la configuración del repositorio en GitHub (**Settings → Pages → Source**), selecciona **GitHub Actions**.

Distribuido bajo la licencia **PolyForm Noncommercial 1.0.0** — uso personal, educativo y sin ánimo de lucro permitido; cualquier uso comercial requiere autorización expresa del autor. Consulta el texto completo en [`LICENSE`](./LICENSE).  
Hecho por **Diego Villa** ([@DavitoSec](https://github.com/DavitoSec)).
