# **Guía de Contexto y Especificación del Proyecto: NutriScan**

Documento del agente (`AGENTS.md`) para el asistente de desarrollo OpenCode. Este archivo define la visión, el stack técnico, las reglas de negocio, las fórmulas matemáticas exactas y las directrices de código para la aplicación NutriScan.

---

# **1\. Visión General del Proyecto**

## **1.1 Descripción**

NutriScan es una aplicación web progresiva (PWA) móvil de uso personal diseñada para el registro e historial rápido de calorías y macronutrientes. La captura de datos se apoya en modelos de inteligencia artificial multimodal que analizan fotografías de las comidas tomadas directamente con la cámara del dispositivo móvil.

## **1.2 Filosofía de Diseño**

* **Enfoque Minimalista:** Interfaz directa, orientada a completar la acción de registro en menos de 10 segundos.  
* **Mobile-First & PWA:** Instalable directamente en la pantalla de inicio del smartphone para acceso instantáneo sin pasar por tiendas de aplicaciones.  
* **Almacenamiento Local (Zero Backend Server):** Todos los datos de usuario, registros históricos y credenciales se almacenan localmente en el navegador del cliente.  
* **Sin Gastos Recurrentes de Servidor:** La arquitectura no requiere infraestructura backend dedicada. Las peticiones de visión IA se realizan directamente desde el cliente mediante una clave personal de API.

---

# **2\. Stack Tecnológico y Entorno de Desarrollo**

## **2.1 Herramientas y Frameworks**

* **Editor y Flujo de Trabajo:** Visual Studio Code (entorno Windows) integrado con la extensión de desarrollo asistido OpenCode.  
* **Frontend Core:** React 18+ empaquetado con Vite.  
* **Estilos:** Tailwind CSS con configuración de temas limpios y adaptados a visualización móvil.  
* **Iconografía:** Lucide React.  
* **Formato Móvil PWA:** Web App Manifest (`manifest.json`) y Service Worker básico para caché de assets estáticos e instalación offline de la cáscara de la app.

## **2.2 Persistencia de Datos**

* **Nivel Primario:** `localStorage` o `IndexedDB` para el almacenamiento del perfil biométrico, registros diarios y configuraciones.  
* **Respaldo de Datos:** Mecanismo integrado de exportación e importación de copias de seguridad en formato `.json` para evitar la pérdida de información en limpiezas de almacenamiento web.

## **2.3 Servicios de IA Multimodal**

* **APIs Compatibles:** API de OpenAI (ej. `gpt-4o-mini`) o Google Gemini API (`gemini-1.5-flash`).  
* **Gestión de Claves:** Clave de API personal introducida por el usuario desde la pantalla de configuración, guardada de forma segura en el almacenamiento local del dispositivo.  
* **Formato de Respuesta:** Requisito estricto de salida en formato JSON estructurado sin envoltorios adicionales.

---

# **3\. Requisitos Funcionales (MVP)**

## **3.1 Perfil Biométrico y Configuración de Objetivos**

El usuario debe poder ingresar y actualizar libremente en la pestaña de perfil los siguientes parámetros:

* **Datos Biométricos Base:** Sexo biológico (Hombre / Mujer), Edad (años), Peso (kg), Peso objetivo (kg) y Altura (cm).  
* **Objetivo Nutricional y Ritmo Semanal:**  
  * Déficit calórico (peso\_objetivo \< peso\_actual)  
  * Mantenimiento (0 kcal / peso\_objetivo \=== peso\_actual)  
  * Superávit calórico (peso\_objetivo \> peso\_actual)  
* **Control Deslizante de Ritmo Semanal:** Cuando el objetivo sea Déficit o Superávit, aparecerá un slider interactivo para elegir el ritmo semanal deseado de pérdida o ganancia de peso (en kg/semana). La interfaz indicará visualmente la zona recomendada y calculará en tiempo real las calorías objetivo y la fecha estimada de consecución. Si el objetivo es Mantenimiento (o peso\_objetivo \=== peso\_actual), el slider se oculta o desactiva y el ajuste calórico diario es 0 kcal.  
* **Entrenamiento de Fuerza:** Días a la semana dedicados a ejercicios de pesas/resistencia (rango 0 a 7 días).  
* **Cardio y NEAT Diario:** Selector dinámico de entrada que permite al usuario ingresar **Pasos diarios** O **Kilómetros diarios**. El sistema debe realizar la conversión en tiempo real y sumar el gasto adicional.

## **3.2 Fórmulas Matemáticas Exactas (Implementación Obligatoria)**

Todas las funciones de cálculo deben ser puras e implementarse exactamente como se especifica a continuación:

### **Tasa Metabólica Basal (Mifflin-St Jeor)**

```js
// Hombre
TMB = (10 * peso_kg) + (6.25 * altura_cm) - (5 * edad) + 5;

// Mujer
TMB = (10 * peso_kg) + (6.25 * altura_cm) - (5 * edad) - 161;
```

### **Multiplicador por Entrenamiento de Fuerza Semanal (`factor_fuerza`)**

| Días de Entrenamiento | Factor Multiplicador |
| :---- | :---- |
| 0 días | 1.20 |
| 1 \- 2 días | 1.30 |
| 3 \- 4 días | 1.40 |
| 5 \- 6 días | 1.50 |
| 7 días | 1.55 |

### **Calorías Extra por Actividad Cardiovascular / NEAT**

Equivalencia de conversión estándar: `1 km = 1300 pasos`.

```js
// Cálculo si la entrada es en Kilómetros:
kcal_cardio = km * peso_kg * 0.75;

// Cálculo si la entrada es en Pasos:
kcal_cardio = (pasos / 1300) * peso_kg * 0.75;
```

*La interfaz debe mostrar la conversión equivalente bidireccional (Pasos \<-\> Km) y las kcal totales añadidas.*

### **Gasto Calórico Total Diario (TDEE)**

```js
TDEE = (TMB * factor_fuerza) + kcal_cardio;
```

### **Calorías Objetivo Ajustadas (Cálculo Dinámico)**

Parámetros y rangos de la barra deslizante (step \= 0.05 kg/semana):

* **Pérdida de peso (Déficit):** Rango permitido de 0.15 kg/sem a 1.00 kg/sem. Zona recomendada marcada visualmente: 0.30 kg/sem a 0.60 kg/sem (aprox. 0.4% \- 0.8% del peso corporal/semana, óptimo para preservar masa muscular).  
* **Ganancia de peso (Superávit):** Rango permitido de 0.10 kg/sem a 0.60 kg/sem. Zona recomendada marcada visualmente: 0.15 kg/sem a 0.35 kg/sem (superávit limpio para maximizar hipertrofia y minimizar ganancia grasa).

```js
// Ajuste calórico diario basado en la equivalencia estándar de 7.700 kcal / kg
const ajuste_calorico_diario = Math.round((ritmo_semanal_kg * 7700) / 7); // equivalente a ritmo_semanal_kg * 1100

// Déficit Calórico (con límite inferior de seguridad a 1200 kcal)
calorias_objetivo = Math.max(1200, Math.round(TDEE - ajuste_calorico_diario));

// Mantenimiento
calorias_objetivo = Math.round(TDEE);

// Superávit Calórico
calorias_objetivo = Math.round(TDEE + ajuste_calorico_diario);
```

### **Cálculo de Tiempo Estimado y Fecha Objetivo**

```js
const diferencia_kg = Math.abs(peso_actual_kg - peso_objetivo_kg);
const semanas_estimadas = diferencia_kg / ritmo_semanal_kg;
const dias_estimados = Math.ceil(semanas_estimadas * 7);
const fecha_objetivo = fecha_actual + dias_estimados;
```

Formato de tiempo legible en interfaz:

* Si semanas\_estimadas \< 8: mostrar semanas redondeadas (ej. "6 semanas").  
* Si semanas\_estimadas \>= 8: mostrar meses y semanas o meses con 1 decimal (ej. "3 meses y 2 semanas" o "3,5 meses").

**Mensaje dinámico obligatorio en pantalla bajo el slider:**  
*"Cumplir tu objetivo te llevará {tiempo\_formateado} y lo habrás logrado para el día {dia} de {mes\_en\_espanol}"* (añadir el año si cae en el año siguiente).  
**Etiqueta visual de estado junto al slider:**

* **"Ritmo recomendado (sostenible)":** cuando esté dentro del rango óptimo.  
* **"Ritmo conservador":** si está por debajo del rango óptimo.  
* **"Ritmo agresivo (mayor fatiga / riesgo de pérdida muscular o exceso graso)":** si supera el máximo recomendado.

### **Reparto Diario de Macronutrientes**

```js
// Proteínas (2.0g por kg de peso corporal)
proteinas_g = Math.round(peso_kg * 2.0);

// Grasas (0.8g por kg de peso corporal)
grasas_g = Math.round(peso_kg * 0.8);

// Carbohidratos (Calorías restantes divididas entre 4 kcal/g)
calorias_restantes = calorias_objetivo - ((proteinas_g * 4) + (grasas_g * 9));
carbohidratos_g = Math.max(0, Math.round(calorias_restantes / 4));
```

## **3.3 Escáner de Comidas mediante IA**

* **Captura de Imagen:** Activación de la cámara trasera mediante `<input type="file" accept="image/*" capture="environment">` o carga desde la galería de fotos.  
* **Compresión en Cliente (Canvas API):**  
  * La imagen original debe redimensionarse a una resolución máxima de 1024px en su lado más largo.  
  * Formato de salida JPEG con calidad `0.8`.  
  * La conversión a Base64 resultante se envía al servicio de IA para optimizar la velocidad y reducir el tráfico de datos.  
* **Campo de Nota Opcional:** Permite contextualizar la imagen (ejemplos: *"Preparado con 15g de aceite de oliva"*, *"200g de pechuga de pollo y 150g de arroz en cocido"*).  
* **Modal de Ajuste y Pre-guardado:**  
  * Revisa los valores devueltos por la IA.  
  * Botones de ajuste rápido de ración: `0.5x`, `0.75x`, `1x`, `1.25x`, `1.5x` (escalan proporcionalmente calorías y macros).  
  * Posibilidad de editar manualmente cualquier valor (nombre, calorías, proteínas, carbohidratos, grasas) antes de guardar la comida definitivamente.

## **3.4 Dashboard Diario e Historial**

* **Anillo/Barra de Progreso Principal:** Visualización de calorías consumidas frente al objetivo calórico diario total (incluyendo el gasto extra por actividad física).  
* **Desglose de Macros:** Tres barras visuales diferenciadas para seguimiento de Proteínas, Carbohidratos y Grasas alcanzados vs. meta.  
* **Listado del Día:** Tarjetas con las comidas registradas (nombre, hora, foto miniatura, macros y calorías) con botones táctiles para editar o eliminar.  
* **Navegación Histórica:** Selector de fecha simplificado (*"Hoy"*, *"Ayer"*, o selector de calendario) para revisar el registro de días anteriores.

---

# **4\. Contrato de Datos y Esquema JSON de la IA**

## **4.1 System Prompt para el Modelo de Visión**

t  
Eres un nutricionista experto y preciso. Tu tarea es analizar la fotografía de un plato de comida junto con el texto contextual del usuario (si se proporciona) y estimar con la mayor exactitud posible los valores nutricionales.

Reglas de análisis:

1. Identifica todos los ingredientes visibles y sus proporciones aproximadas.  
2. Considera grasas de cocinado o aceites implícitos según el aspecto de los alimentos.  
3. Si el usuario incluye una nota indicando pesos o ingredientes específicos, dale prioridad absoluta a esos datos.  
4. Responde ÚNICAMENTE con un objeto JSON estricto, sin bloques de código markdown, sin prefijos ni texto explicativo adicional.

````

### 4.2 Estructura JSON de Respuesta Requerida
```json
{
  "dish_name": "Pechuga de pollo a la plancha con arroz integral y brócoli",
  "estimated_calories": 520,
  "protein_g": 48,
  "carbs_g": 55,
  "fat_g": 12,
  "confidence": "high",
  "notes": "Se asume una cucharadita de aceite vegetal para la cocción del pollo."
}
````

---

# **5\. Estructura del Proyecto (`nutri-scan/`)**

```
nutri-scan/
├── public/
│   ├── favicon.ico
│   ├── icon-192.png
│   ├── icon-512.png
│   └── manifest.json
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
│   │   ├── imageCompressor.js
│   │   └── nutritionCalc.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .env.example
├── AGENTS.md
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.js
```

---

# **6\. Reglas de Código e Instrucciones para OpenCode**

1. **Idioma de Desarrollo:** Toda la interfaz de usuario, textos del sistema, mensajes de validación y comentarios del código fuente deben estar escritos estrictamente en **español**.  
2. **Diseño Visual Mobile-First:**  
   * La maquetación debe diseñarse pensando primeramente en pantalla de smartphone.  
   * En pantallas de escritorio, el contenido principal debe estar centrado dentro de un contenedor con un ancho máximo de `480px` (`max-w-md mx-auto`).  
   * Los elementos interactivos y botones deben tener una altura mínima de `44px` con padding amplio para permitir la pulsación cómoda con una sola mano.  
3. **Manejo Seguro de API Keys:**  
   * Nunca deben insertarse claves de API directas en el código.  
   * La aplicación debe intentar leer la clave desde variables de entorno (`import.meta.env.VITE_API_KEY`) y, en su defecto, desde el valor guardado por el usuario en `localStorage`.  
4. **Aislamiento de Lógica de Negocio:**  
   * Las operaciones de cálculo deben residir en `src/utils/nutritionCalc.js`. Los componentes de React únicamente importan y consumen estas funciones puras.  
5. **Sanitización de Respuestas de IA:**  
   * El servicio `aiVisionService.js` debe limpiar la respuesta del LLM eliminando posibles bloques de código (como `json ...` ) antes de ejecutar `JSON.parse()`.  
   * En caso de error en el parseo o fallo de conexión, se debe capturar la excepción y presentar una alerta amigable al usuario con la opción de introducir los datos manualmente.  
6. **Sincronización Automática de Objetivos y Ritmo Semanal:**  
   * La barra deslizante de ritmo semanal debe sincronizarse automáticamente con el selector de objetivo: si el usuario establece un peso objetivo menor al actual, sugiere/activa Déficit; si es mayor, sugiere/activa Superávit; si es igual, Mantenimiento.  
   * Debe actualizar en tiempo real tanto las calorías y macronutrientes diarios como el mensaje de fecha estimada en español.

