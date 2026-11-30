# NutriScan

PWA personal, mobile-first, para registrar calorías y macronutrientes a partir de fotos de comidas analizadas con IA.

## Estado actual

**Paso 1 y Paso 2 completados:** configuración base, PWA, cálculos nutricionales puros, compresión de imágenes en cliente, servicio de visión IA, persistencia local con copias de seguridad y todos los componentes de interfaz conectados en `src/App.jsx`.

## Puesta en marcha

```bash
cd nutri-scan
npm install
copy .env.example .env
npm run dev
```

Para probar la PWA desde el móvil, Vite expone el servidor en la red local. Para comprobar el service worker, genera la versión de producción y usa `npm run preview`.

## Estructura

```text
nutri-scan/
├── public/
│   ├── favicon.ico
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── manifest.json
│   └── sw.js
├── src/
│   ├── components/
│   │   ├── Dashboard.jsx
│   │   ├── MealEditorModal.jsx
│   │   ├── MealScanner.jsx
│   │   ├── Navbar.jsx
│   │   └── ProfileSettings.jsx
│   ├── hooks/
│   │   └── useLocalStorage.js
│   ├── services/
│   │   └── aiVisionService.js
│   ├── utils/
│   │   ├── dateUtils.js
│   │   ├── imageCompressor.js
│   │   ├── mealUtils.js
│   │   ├── nutritionCalc.js
│   │   └── profileUtils.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .env.example
├── AGENTS.md
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.js
```

## Seguridad

- La clave de API se lee primero de `VITE_API_KEY` y después de `localStorage`.
- Las variables `VITE_*` quedan incluidas en el bundle del navegador. Para un uso personal es aceptable; si compartes la aplicación, configura la clave desde Ajustes.
- La clave de API se excluye de las copias de seguridad `.json`.
- Los datos de comidas, perfil y configuración permanecen en el dispositivo.

## Fórmulas implementadas

Todas las fórmulas puras viven en `src/utils/nutritionCalc.js`: Mifflin-St Jeor, factor de fuerza semanal, conversión 1 km = 1300 pasos, cardio `km * peso * 0.75`, TDEE, ajuste calórico por ritmo semanal (7700 kcal/kg), límite de seguridad de 1200 kcal, reparto de macros y estimación de fecha objetivo en español.
