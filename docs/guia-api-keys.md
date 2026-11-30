# Guía para conseguir una API key válida en NutriScan

NutriScan funciona con arquitectura **Zero Backend**: las fotografías se analizan directamente desde tu dispositivo usando tu propia clave de API guardada en `localStorage` (nunca se sube a servidores propios ni se incluye en las copias de seguridad `.json`).

---

## 1. Opción recomendada: Google Gemini (`gemini-3.8-flash`)

Google ofrece un nivel gratuito generoso para uso personal en **Google AI Studio**, con soporte nativo para análisis de imágenes (visión multimodal).

### Pasos para conseguir la clave
1. Entra en [Google AI Studio — API Keys](https://aistudio.google.com/apikey) e inicia sesión con tu cuenta de Google.
2. Pulsa en **Get API key** en el menú lateral y luego en **Create API key**.
3. Selecciona un proyecto de Google Cloud (o crea uno nuevo desde el mismo diálogo).
4. Copia la clave generada (empieza por `AIza...`).
5. Abre **NutriScan → Perfil → Inteligencia artificial**, selecciona **Gemini (recomendada)**, elige **`gemini-3.8-flash`**, pega la clave y pulsa **Guardar IA**.

![Esquema visual de Google AI Studio](../nutri-scan/public/ayuda/guia-gemini-aistudio.svg)

> **[ESPACIO PARA CAPTURA REAL DEL PORTAL]**  
> Si quieres sustituir el esquema anterior por una captura real de tu navegador en `aistudio.google.com/apikey`, guarda la imagen en `nutri-scan/public/ayuda/captura-gemini-real.png` (asegurándote de ocultar/tapar tu clave antes de subirla a un repositorio público).

---

## 2. Opción Gratis: DeepSeek V4.1 Flash Free

Para la opción **Gratis**, NutriScan utiliza **DeepSeek V4.1 Flash Free** (`deepseek/deepseek-v4.1-flash:free`) a través de OpenRouter en su capa gratuita.

### Pasos para conseguir la clave gratuita
1. Crea una cuenta gratuita en [OpenRouter](https://openrouter.ai/) (no requiere tarjeta de crédito para modelos `:free`).
2. Accede a [OpenRouter → Keys](https://openrouter.ai/settings/keys) y pulsa **Create Key**.
3. Escribe un nombre identificativo (por ejemplo `NutriScan`) y copia la clave generada (empieza por `sk-or-v1-...`).
4. Abre **NutriScan → Perfil → Inteligencia artificial**, selecciona **Gratis** (verás seleccionado **DeepSeek V4.1 Flash Free**), pega la clave y pulsa **Guardar IA**.

![Esquema visual de OpenRouter para clave gratuita](../nutri-scan/public/ayuda/guia-gratis-deepseek.svg)

> **[ESPACIO PARA CAPTURA REAL DEL PORTAL]**  
> Para añadir una captura real de `openrouter.ai/settings/keys`, guárdala como `nutri-scan/public/ayuda/captura-gratis-real.png` tapando siempre el código completo de tu clave.

> **Nota sobre modelos gratuitos y visión:** Los modelos marcados como `:free` pueden tener límites por minuto o restricciones temporales en entradas de imagen según disponibilidad del proveedor. Si el modelo gratuito devolviera que no admite visión en ese momento, NutriScan te avisará y podrás cambiar a **Gemini (recomendada)** o introducir los datos manualmente sin perder la foto.

---

## 3. Opción Otra (GPT, Claude, Grok, Meta, GLM, Qwen)

Si ya dispones de una clave de pago o saldo de otra compañía, selecciona **Otra** en **Perfil → Inteligencia artificial**, elige la compañía y el modelo en los desplegables y pega tu clave personal:

- **GPT (OpenAI):** [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
- **Claude (Anthropic):** [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys)
- **Grok (xAI):** [console.x.ai](https://console.x.ai/)
- **Meta (Llama vía OpenRouter):** [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys)
- **GLM (Zhipu AI):** [open.bigmodel.cn](https://open.bigmodel.cn/)
- **Qwen (Alibaba Cloud DashScope):** [dashscope.console.aliyun.com](https://dashscope.console.aliyun.com/)

---

## Buenas prácticas de seguridad
- Nunca compartas capturas donde se vea la clave completa ni subas un archivo `.env` con tu clave a GitHub.
- La clave guardada desde la app permanece únicamente en tu navegador (`nutriscan_api_key`) y **nunca** se incluye al exportar respaldos `.json`.
