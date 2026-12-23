/* ==========================================================================
   MindMesh Creative Studio — Modular AI Provider Router
   Cleanly separates Demo Mode (default) and Optional Local AI (Ollama).
   No cloud APIs, no API keys, no external data transmission.
   ========================================================================== */

(function (global) {
  let ollamaStatus = {
    checked: false,
    connected: false,
    models: [],
    error: ''
  };

  function getSettings() {
    return global.MindMeshApp?.getState()?.settings || {
      aiMode: 'demo',
      ollamaEndpoint: 'http://localhost:11434',
      ollamaModel: ''
    };
  }

  function getActiveMode() {
    return getSettings().aiMode === 'ollama' ? 'ollama' : 'demo';
  }

  function isOllamaMode() {
    return getActiveMode() === 'ollama';
  }

  async function testOllamaConnection(endpointOverride) {
    const settings = getSettings();
    const endpoint = endpointOverride || settings.ollamaEndpoint || 'http://localhost:11434';
    const result = await global.MindMeshOllamaAI.testConnection(endpoint);

    ollamaStatus = {
      checked: true,
      connected: result.ok,
      models: result.models || [],
      error: result.error || ''
    };

    // Auto-select first available local model if none selected yet
    if (result.ok && result.models.length && !settings.ollamaModel) {
      settings.ollamaModel = result.models[0];
      global.MindMeshStorage?.saveState(global.MindMeshApp.getState());
    }

    return { ...ollamaStatus };
  }

  function getStatus() {
    const settings = getSettings();
    const mode = getActiveMode();
    return {
      mode,
      isOllama: mode === 'ollama',
      ollamaEndpoint: settings.ollamaEndpoint || 'http://localhost:11434',
      ollamaModel: settings.ollamaModel || '',
      ollamaConnected: ollamaStatus.connected,
      ollamaChecked: ollamaStatus.checked,
      ollamaModels: ollamaStatus.models,
      ollamaError: ollamaStatus.error
    };
  }

  async function ensureOllamaReady() {
    const settings = getSettings();
    if (!ollamaStatus.checked || !ollamaStatus.connected || !settings.ollamaModel) {
      const check = await testOllamaConnection(settings.ollamaEndpoint);
      if (!check.connected) {
        const err = new Error(
          check.error || 'Local Ollama is not reachable on localhost:11434. Start Ollama or switch back to Demo Mode.'
        );
        err.code = 'OLLAMA_UNREACHABLE';
        throw err;
      }
      if (!settings.ollamaModel) {
        const err = new Error('No Ollama model found locally. Run "ollama pull llama3.2" or switch to Demo Mode.');
        err.code = 'OLLAMA_MODEL_MISSING';
        throw err;
      }
    }
    return settings;
  }

  async function connectThoughts(session) {
    if (!isOllamaMode()) {
      return global.MindMeshDemoAI.demoConnect(session);
    }
    const cfg = await ensureOllamaReady();
    return global.MindMeshOllamaAI.connectThoughts(session, cfg);
  }

  async function findUnexpectedConnections(session) {
    if (!isOllamaMode()) {
      return global.MindMeshDemoAI.demoUnexpectedConnections(session);
    }
    const cfg = await ensureOllamaReady();
    return global.MindMeshOllamaAI.findUnexpectedConnections(session, cfg);
  }

  async function exploreAlternativeProblems(problem, session) {
    if (!isOllamaMode()) {
      return global.MindMeshDemoAI.demoAlternativeProblems(problem);
    }
    const cfg = await ensureOllamaReady();
    return global.MindMeshOllamaAI.exploreAlternativeProblems(problem, session, cfg);
  }

  async function innovateSolutions(session, focusProblem) {
    if (!isOllamaMode()) {
      return global.MindMeshDemoAI.demoInnovate(session, focusProblem);
    }
    const cfg = await ensureOllamaReady();
    return global.MindMeshOllamaAI.innovateSolutions(session, focusProblem, cfg);
  }

  async function refineIdea(params) {
    if (!isOllamaMode()) {
      return global.MindMeshDemoAI.demoRefine(params);
    }
    const cfg = await ensureOllamaReady();
    return global.MindMeshOllamaAI.refineIdea(params, cfg);
  }

  async function generateExploreChallenge(topicHint = '') {
    if (!isOllamaMode()) {
      return null;
    }
    const cfg = await ensureOllamaReady();
    return global.MindMeshOllamaAI.generateExploreChallenge(topicHint, cfg);
  }

  global.MindMeshAI = {
    getActiveMode,
    isOllamaMode,
    testOllamaConnection,
    getStatus,
    connectThoughts,
    findUnexpectedConnections,
    exploreAlternativeProblems,
    innovateSolutions,
    refineIdea,
    generateExploreChallenge
  };
})(window);
