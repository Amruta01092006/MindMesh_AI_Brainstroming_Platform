/* ==========================================================================
   MindMesh Creative Studio — Optional Local Ollama AI Provider
   Communicates strictly with local Ollama on localhost / 127.0.0.1:11434.
   No API keys, no cloud providers, no external transmission.
   ========================================================================== */

(function (global) {
  const { uid } = global.MindMeshUtils;

  function normalizeLocalEndpoint(endpoint) {
    const raw = (endpoint || 'http://localhost:11434').trim().replace(/\/+$/, '');
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error('Invalid Ollama URL. Use http://localhost:11434.');
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]') {
      throw new Error('For privacy, MindMesh only connects to a local Ollama instance (localhost or 127.0.0.1).');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Ollama URL must use http:// or https://.');
    }
    return `${parsed.protocol}//${parsed.host}`;
  }

  function buildRequestUrl(endpoint, apiPath) {
    const cleanBase = normalizeLocalEndpoint(endpoint);
    // When served from MindMesh's local Node server, route via /api/ollama/* to avoid browser CORS blocks.
    const isLocalServed =
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
      window.location.port !== '';
    if (isLocalServed) {
      return `/api/ollama/${apiPath}?target=${encodeURIComponent(cleanBase)}`;
    }
    return `${cleanBase}/api/${apiPath}`;
  }

  function parseJsonResponse(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      const err = new Error('Ollama returned an empty response. Try running the action again or switching models.');
      err.code = 'OLLAMA_EMPTY_RESPONSE';
      throw err;
    }
    try {
      return JSON.parse(trimmed);
    } catch {
      const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fenceMatch) {
        return JSON.parse(fenceMatch[1].trim());
      }
      const firstBrace = trimmed.indexOf('{');
      const lastBrace = trimmed.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      }
      const err = new Error('The local Ollama model did not return valid JSON. Try a stronger model (e.g. llama3.2 or qwen2.5) or retry.');
      err.code = 'OLLAMA_BAD_JSON';
      throw err;
    }
  }

  async function testConnection(endpoint) {
    try {
      const url = buildRequestUrl(endpoint, 'tags');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { cache: 'no-store', signal: controller.signal }).finally(() => clearTimeout(timer));
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        return {
          ok: false,
          models: [],
          error: data.error || `Ollama responded with HTTP ${res.status}.`
        };
      }

      const models = Array.isArray(data.models) ? data.models.map((m) => m.name).filter(Boolean) : [];
      return {
        ok: true,
        models,
        error: models.length ? '' : 'Ollama is running, but no models are installed yet. Run "ollama pull llama3.2".'
      };
    } catch (err) {
      return {
        ok: false,
        models: [],
        error:
          err.name === 'AbortError'
            ? 'Connection to localhost:11434 timed out.'
            : err.message || 'Could not reach Ollama at localhost:11434. Make sure Ollama is installed and running.'
      };
    }
  }

  async function callOllamaChat({ endpoint, model, systemPrompt, userPrompt, expectJson = true }) {
    if (!model) {
      const err = new Error('No Ollama model selected. Open Settings to test your connection and choose a local model.');
      err.code = 'OLLAMA_MODEL_MISSING';
      throw err;
    }

    const url = buildRequestUrl(endpoint, 'chat');
    const body = {
      model,
      stream: false,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    };
    if (expectJson) {
      body.format = 'json';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120000);
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });
    } catch (err) {
      const wrapped = new Error(
        err.name === 'AbortError'
          ? 'Local Ollama took too long to respond (>120s). Try a smaller/faster local model or switch to Demo Mode.'
          : 'Unable to reach local Ollama on localhost:11434. Start Ollama or switch back to Demo Mode.'
      );
      wrapped.code = 'OLLAMA_UNREACHABLE';
      throw wrapped;
    } finally {
      clearTimeout(timer);
    }

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = payload?.error || `Ollama returned HTTP ${res.status}`;
      const err = new Error(msg);
      err.code = /not found/i.test(msg) ? 'OLLAMA_MODEL_MISSING' : 'OLLAMA_ERROR';
      throw err;
    }

    const text = payload?.message?.content || payload?.response || '';
    if (!String(text).trim()) {
      const err = new Error('Ollama returned an empty response.');
      err.code = 'OLLAMA_EMPTY_RESPONSE';
      throw err;
    }

    return expectJson ? parseJsonResponse(text) : String(text).trim();
  }

  function formatThoughtsForPrompt(session) {
    return (session.thoughts || [])
      .map((t, idx) => `- [${t.id}] (Card ${idx + 1}, color=${t.color}): ${t.text}${t.image ? ' [has attached image]' : ''}`)
      .join('\n');
  }

  async function connectThoughts(session, config) {
    const systemPrompt = `You are MindMesh, an analytical creative-strategy AI running locally via Ollama.
Transform unstructured human observations into patterns, unexpected connections, contradictions, and clear underlying problems.
CRITICAL RULES:
- Never invent facts, statistics, or market validation claims.
- Explicitly separate grounded observations (from the user's thought cards) from AI-generated hypotheses and assumptions.
- Return valid JSON only matching the requested schema.`;

    const userPrompt = `Analyze ALL of the following thought cards from a "${session.mode}" brainstorming session titled "${session.title}":

${formatThoughtsForPrompt(session)}

Return a JSON object with this exact shape:
{
  "summary": "2-3 sentence synthesis of the collective thoughts",
  "themes": [{"title": "...", "description": "...", "thoughtIds": ["..."]}],
  "unexpectedConnections": [{"title": "...", "description": "creative connection between seemingly unrelated thoughts", "thoughtIds": ["..."]}],
  "contradictions": [{"title": "...", "description": "contradiction or recurring tension", "thoughtIds": ["..."]}],
  "rootCauses": ["..."],
  "affectedPeople": ["..."],
  "opportunities": ["..."],
  "graph": {
    "nodes": [{"id": "n1", "label": "short <=24 char label", "kind": "thought|theme|problem"}],
    "edges": [{"from": "n1", "to": "n2", "label": "short relation"}]
  },
  "problems": [
    {
      "statement": "clear problem statement",
      "rootCauses": "...",
      "peopleAffected": "...",
      "whyItMatters": "...",
      "existingLimitations": "...",
      "potentialOpportunities": "...",
      "groundedObservations": ["direct reference to user card(s)"],
      "aiAssumptions": ["explicitly labelled unvalidated AI assumption"]
    }
  ]
}`;

    const d = await callOllamaChat({
      endpoint: config.ollamaEndpoint,
      model: config.ollamaModel,
      systemPrompt,
      userPrompt,
      expectJson: true
    });

    const analysis = {
      generatedAt: Date.now(),
      isDemo: false,
      providerLabel: `Local AI (Ollama · ${config.ollamaModel})`,
      summary: d.summary || '',
      themes: Array.isArray(d.themes) ? d.themes : [],
      unexpectedConnections: Array.isArray(d.unexpectedConnections) ? d.unexpectedConnections : [],
      contradictions: Array.isArray(d.contradictions) ? d.contradictions : [],
      rootCauses: Array.isArray(d.rootCauses) ? d.rootCauses : [],
      affectedPeople: Array.isArray(d.affectedPeople) ? d.affectedPeople : [],
      opportunities: Array.isArray(d.opportunities) ? d.opportunities : [],
      graph: d.graph && Array.isArray(d.graph.nodes) ? d.graph : { nodes: [], edges: [] }
    };

    const problems = (Array.isArray(d.problems) ? d.problems : []).map((p, idx) => ({
      id: uid('prob'),
      selected: idx === 0,
      statement: p.statement || '',
      rootCauses: p.rootCauses || '',
      peopleAffected: p.peopleAffected || '',
      whyItMatters: p.whyItMatters || '',
      existingLimitations: p.existingLimitations || '',
      potentialOpportunities: p.potentialOpportunities || '',
      groundedObservations: Array.isArray(p.groundedObservations) ? p.groundedObservations : [],
      aiAssumptions: Array.isArray(p.aiAssumptions) ? p.aiAssumptions : [],
      alternatives: []
    }));

    return { analysis, problems };
  }

  async function findUnexpectedConnections(session, config) {
    const systemPrompt = `You are MindMesh's Unexpected Connections engine. Pair seemingly unrelated observations to uncover non-obvious opportunities without inventing facts. Return JSON only.`;
    const userPrompt = `Given these thought cards:
${formatThoughtsForPrompt(session)}

Return JSON:
{
  "connections": [
    {"title": "...", "description": "...", "thoughtIds": ["..."]}
  ]
}`;
    const d = await callOllamaChat({
      endpoint: config.ollamaEndpoint,
      model: config.ollamaModel,
      systemPrompt,
      userPrompt,
      expectJson: true
    });
    return {
      isDemo: false,
      connections: Array.isArray(d?.connections) ? d.connections : []
    };
  }

  async function exploreAlternativeProblems(problem, session, config) {
    const systemPrompt = `You are MindMesh's Problem Reframing engine. Offer 3 genuinely distinct lenses (Behavioral, Systemic/Incentive, Constraint Inversion) on a discovered problem. Clearly frame them as exploratory hypotheses, not validated facts. Return JSON only.`;
    const userPrompt = `Session thoughts:
${formatThoughtsForPrompt(session)}

Current problem statement:
"${problem.statement}"

Return JSON:
{
  "alternatives": [
    {"angle": "...", "statement": "..."}
  ]
}`;
    const d = await callOllamaChat({
      endpoint: config.ollamaEndpoint,
      model: config.ollamaModel,
      systemPrompt,
      userPrompt,
      expectJson: true
    });
    return {
      isDemo: false,
      alternatives: Array.isArray(d?.alternatives) ? d.alternatives : []
    };
  }

  async function innovateSolutions(session, focusProblem, config) {
    const systemPrompt = `You are MindMesh's Innovation Studio AI. Generate 4 genuinely DIFFERENT solutions spanning Practical, Technological, Unconventional, and Community-based approaches. Avoid generic clichés. Be specific about mechanisms, feasibility, and real limitations. Return JSON only.`;
    const userPrompt = `Session: "${session.title}" (Mode: ${session.mode})
Original thoughts:
${formatThoughtsForPrompt(session)}

Target Problem:
${focusProblem ? `${focusProblem.statement}\nRoot causes: ${focusProblem.rootCauses}\nLimitations: ${focusProblem.existingLimitations}` : 'Synthesize across all discovered problems.'}

Return JSON:
{
  "solutions": [
    {
      "name": "...",
      "approach": "Practical | Technological | Unconventional | Community-based",
      "overview": "...",
      "problemAddressed": "...",
      "proposedSolution": "...",
      "workingMechanism": "...",
      "keyFeatures": ["...", "...", "..."],
      "targetUsers": "...",
      "feasibility": "...",
      "challenges": "...",
      "uniqueness": "..."
    }
  ]
}`;

    const d = await callOllamaChat({
      endpoint: config.ollamaEndpoint,
      model: config.ollamaModel,
      systemPrompt,
      userPrompt,
      expectJson: true
    });

    const solutions = (Array.isArray(d?.solutions) ? d.solutions : []).map((s) => ({
      id: uid('sol'),
      name: s.name || 'Untitled Solution',
      approach: s.approach || 'Practical',
      isDemo: false,
      favorite: false,
      overview: s.overview || '',
      problemAddressed: s.problemAddressed || '',
      proposedSolution: s.proposedSolution || '',
      workingMechanism: s.workingMechanism || '',
      keyFeatures: Array.isArray(s.keyFeatures) ? s.keyFeatures : [],
      targetUsers: s.targetUsers || '',
      feasibility: s.feasibility || '',
      challenges: s.challenges || '',
      uniqueness: s.uniqueness || '',
      refinements: []
    }));

    return {
      isDemo: false,
      providerLabel: `Local AI (Ollama · ${config.ollamaModel})`,
      solutions
    };
  }

  async function refineIdea({ session, solution, actionId, actionLabel, userMessage, partnerSolution }, config) {
    const historyText = (solution.refinements || [])
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'MindMesh AI'}: ${m.content}`)
      .join('\n\n');

    const systemPrompt = `You are MindMesh's Idea Development partner. Help the user stress-test, sharpen, and evolve an idea. Be direct, specific, and honest about weaknesses and trade-offs. Do not invent fake market proof.`;

    let directive = userMessage || `Apply "${actionLabel}" to this idea.`;
    if (actionId === 'combine' && partnerSolution) {
      directive = `Combine "${solution.name}" with "${partnerSolution.name}" (${partnerSolution.overview} / mechanism: ${partnerSolution.workingMechanism}) into a stronger hybrid concept. Explain what stays, what merges, and new risks.`;
    }

    const userPrompt = `Session context: "${session.title}"
Selected Idea: ${solution.name} (${solution.approach})
Overview: ${solution.overview}
Problem Addressed: ${solution.problemAddressed}
Proposed Solution: ${solution.proposedSolution}
Working Mechanism: ${solution.workingMechanism}
Challenges: ${solution.challenges}

Recent Refinement History:
${historyText || 'None yet.'}

Action: ${actionLabel}
Request: ${directive}`;

    const reply = await callOllamaChat({
      endpoint: config.ollamaEndpoint,
      model: config.ollamaModel,
      systemPrompt,
      userPrompt,
      expectJson: false
    });

    return {
      isDemo: false,
      providerLabel: `Local AI (Ollama · ${config.ollamaModel})`,
      reply
    };
  }

  async function generateExploreChallenge(topicHint, config) {
    const systemPrompt = `You create crisp, thought-provoking real-world creative brainstorming challenges for MindMesh. Avoid clichés. Return JSON only.`;
    const userPrompt = `Generate 1 original real-world creative challenge${topicHint ? ` around "${topicHint}"` : ''}.
Return JSON: {"category":"...","title":"...","prompt":"...","mode":"free|problem|observations|challenge"}`;
    return callOllamaChat({
      endpoint: config.ollamaEndpoint,
      model: config.ollamaModel,
      systemPrompt,
      userPrompt,
      expectJson: true
    });
  }

  global.MindMeshOllamaAI = {
    testConnection,
    connectThoughts,
    findUnexpectedConnections,
    exploreAlternativeProblems,
    innovateSolutions,
    refineIdea,
    generateExploreChallenge
  };
})(window);
