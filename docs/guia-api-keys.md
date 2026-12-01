# Guía para conseguir una API key válida en Nutrevo

**Nutrevo** funciona con arquitectura **Zero Backend**: las fotografías se analizan directamente desde tu dispositivo usando tu propia clave de API guardada en `localStorage` (cada proveedor conserva su propia ranura aislada, nunca se sube a servidores propios ni se incluye en los respaldos `.json`).

---

## 1. Opción recomendada: Google Gemini (`gemini-3.8-flash`)

Google AI Studio ofrece acceso rápido y multimodal para analizar fotografías de platos e identificar ingredientes.

### Pasos para conseguir la clave
1. Entra en [Google AI Studio — API Keys](https://aistudio.google.com/apikey) e inicia sesión con tu cuenta de Google.
2. Pulsa en **Get API key** en el menú lateral y luego en **Create API key**.
3. Selecciona un proyecto de Google Cloud (o crea uno nuevo desde el mismo diálogo).
4. **Facturación / crédito:** para usar la API de Gemini sin restricciones de cuota necesitas añadir crédito en Google AI Studio / Google Cloud Billing (**importe mínimo: 5 €**).
5. Copia la clave generada (empieza por `AIza...`).
6. Abre **Nutrevo → Perfil → Inteligencia artificial**, selecciona **Gemini**, elige **`gemini-3.8-flash`**, pega la clave y pulsa **Guardar IA**.

![Esquema visual de Google AI Studio](../nutri-scan/public/ayuda/guia-gemini-aistudio.svg)

---

## 2. Opción Gratis: OpenRouter Free (`openrouter/free`)

Para la opción **Gratis**, Nutrevo utiliza el enrutador oficial **`openrouter/free`** de OpenRouter, que selecciona automáticamente un modelo gratuito disponible compatible con análisis de imágenes.

### Pasos para conseguir la clave gratuita
1. Crea una cuenta gratuita en [OpenRouter](https://openrouter.ai/) (no requiere tarjeta de crédito para modelos `:free` ni `openrouter/free`).
2. Accede a [OpenRouter → Keys](https://openrouter.ai/settings/keys) y pulsa **Create Key**.
3. Escribe un nombre identificativo (por ejemplo `Nutrevo`) y copia la clave generada (empieza por `sk-or-v1-...`).
4. Abre **Nutrevo → Perfil → Inteligencia artificial**, selecciona **Gratis**, pega la clave `sk-or-v1-...` y pulsa **Guardar IA**.

![Esquema visual de OpenRouter para clave gratuita](../nutri-scan/public/ayuda/guia-gratis-deepseek.svg)

> **Nota sobre modelos gratuitos y visión:** Los modelos gratuitos pueden tener límites por minuto o disponibilidad variable de visión según el proveedor en ese momento. Si un análisis falla temporalmente, Nutrevo te permitirá cambiar a **Gemini** o introducir los datos manualmente sin perder la foto.

---

## 3. Opción Otra (GPT, Claude, Grok, Meta, GLM, Qwen)

Si ya dispones de una clave de otra compañía, selecciona **Otra** en **Perfil → Inteligencia artificial**, elige la compañía y el modelo en los desplegables y pega tu clave personal (cada compañía conserva su propia clave de forma independiente):

- **GPT (OpenAI):** [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
- **Claude (Anthropic):** [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys)
- **Grok (xAI):** [console.x.ai](https://console.x.ai/)
- **Meta (Llama vía OpenRouter):** [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys)
- **GLM (Zhipu AI):** [open.bigmodel.cn](https://open.bigmodel.cn/)
- **Qwen (Alibaba Cloud DashScope):** [dashscope.console.aliyun.com](https://dashscope.console.aliyun.com/)

---

## Buenas prácticas de seguridad
- Nunca compartas capturas donde se vea tu clave completa ni subas un archivo `.env` con claves privadas a GitHub.
- Todas las claves guardadas desde la app permanecen únicamente en tu navegador (`nutriscan_api_key_*`) y **nunca** se exportan ni restauran en respaldos `.json`.
