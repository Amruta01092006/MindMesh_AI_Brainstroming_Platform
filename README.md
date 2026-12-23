# MindMesh – Observe. Question. Connect. Innovate.

An AI-powered brainstorming and creative studio platform that transforms unstructured observations, thoughts, and everyday frictions into discovered problems, original solutions, and developable project concepts.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Local Storage persistence, Lucide icons, no frontend frameworks.
- **Optional Local Server:** Zero-dependency Node.js server (`server.js`) bound strictly to `127.0.0.1` (localhost) that serves static files and locally bridges requests to Ollama (`localhost:11434`) without CORS friction.

## Two Privacy-First AI Modes
1. **Demo Mode (Default):** Works immediately with zero installation or configuration. Uses context-aware simulated AI responses clearly labelled **Demo Mode** so you can explore the complete MindMesh workflow out of the box.
2. **Local AI (Ollama — Optional):** Connects strictly to a local [Ollama](https://ollama.com) instance on `http://localhost:11434`. No API keys, no cloud providers, and no external data transmission.

### Optional Setup for Local AI (Ollama)
1. Install Ollama locally from https://ollama.com
2. Pull a local model (for example):
   ```bash
   ollama pull llama3.2
   ```
3. Start MindMesh locally (or open `index.html`):
   ```bash
   npm start
   ```
4. Open `http://127.0.0.1:3000`, go to **Settings**, select **Local AI (Ollama)**, click **Test Connection**, and choose your installed model.
