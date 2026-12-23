/* ==========================================================================
   MindMesh Creative Studio — Main Application Controller
   ========================================================================== */

(function (global) {
  const { escapeHtml, formatDate, refreshIcons, showToast, openModal, closeModal, confirmDialog, downloadJson, exportDiscoveryPdf } =
    global.MindMeshUtils;

  let state = global.MindMeshStorage.loadState();
  let currentView = 'dashboard'; // dashboard | studio | discoveries | favorites | explore | settings
  let studioStage = 'canvas'; // canvas | connect | problems | innovate | refine
  let busyMessage = '';

  function persist() {
    global.MindMeshStorage.saveState(state);
    updateNavBadges();
  }

  function getActiveSession() {
    return state.sessions.find((s) => s.id === state.activeSessionId) || null;
  }

  function setBusy(isBusy, message = 'Thinking...') {
    busyMessage = isBusy ? message : '';
    let overlay = document.getElementById('busyOverlay');
    if (isBusy) {
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'busyOverlay';
        overlay.className = 'modal-backdrop open';
        overlay.style.zIndex = '150';
        overlay.innerHTML = `
          <div class="surface-card" style="padding:24px 28px;display:flex;align-items:center;gap:14px;max-width:420px;">
            <div class="spinner"></div>
            <div>
              <div style="font-weight:700;font-size:15px;">MindMesh AI Studio</div>
              <div id="busyOverlayText" style="font-size:13.5px;color:var(--text-secondary);margin-top:2px;"></div>
            </div>
          </div>
        `;
        document.body.appendChild(overlay);
      }
      overlay.querySelector('#busyOverlayText').textContent = busyMessage;
      overlay.classList.add('open');
    } else if (overlay) {
      overlay.classList.remove('open');
    }
  }

  function updateNavBadges() {
    const discBadge = document.getElementById('badgeDiscoveries');
    const favBadge = document.getElementById('badgeFavorites');
    if (discBadge) discBadge.textContent = String(state.sessions.length);
    if (favBadge) favBadge.textContent = String(state.sessions.filter((s) => s.favorite).length);
  }

  function updateAiStatusUi() {
    const st = global.MindMeshAI.getStatus();
    const isOllama = st.isOllama;

    const topPill = document.getElementById('topbarAiPill');
    const topDot = document.getElementById('topbarStatusDot');
    const topText = document.getElementById('topbarStatusText');
    const sideDot = document.getElementById('sidebarStatusDot');
    const sideTitle = document.getElementById('sidebarStatusTitle');
    const sideSub = document.getElementById('sidebarStatusSub');

    if (topPill && topDot && topText) {
      topPill.className = `mode-pill ${isOllama && st.ollamaConnected ? 'live' : 'demo'}`;
      topDot.className = `status-dot ${isOllama && st.ollamaConnected ? 'live' : 'demo'}`;
      topText.textContent = isOllama
        ? st.ollamaModel
          ? `Ollama · ${st.ollamaModel}`
          : 'Local AI (Ollama)'
        : 'Demo Mode';
    }
    if (sideDot && sideTitle && sideSub) {
      sideDot.className = `status-dot ${isOllama && st.ollamaConnected ? 'live' : 'demo'}`;
      sideTitle.textContent = isOllama ? 'Local AI (Ollama)' : 'Demo Mode (Default)';
      sideSub.textContent = isOllama
        ? st.ollamaConnected
          ? `Connected · ${st.ollamaModel || 'Select model'}`
          : 'Localhost:11434 — Test in Settings'
        : 'Instant simulated AI · Private & local';
    }
  }

  function showOllamaFallbackModal(contextLabel, errorMessage) {
    openModal({
      title: `Local AI (Ollama) Unavailable — ${contextLabel}`,
      bodyHtml: `
        <p style="color:var(--text-secondary);line-height:1.55;margin-bottom:12px;">
          ${escapeHtml(errorMessage || 'Could not reach Ollama at localhost:11434.')}
        </p>
        <p style="font-size:13px;color:var(--text-muted);">
          Your sessions, thought cards, and discoveries are safely saved. You can switch back to <strong>Demo Mode</strong> instantly or check your Ollama setup in Settings.
        </p>
      `,
      footerHtml: `
        <button class="btn btn-secondary" id="errGoSettingsBtn">Open Settings</button>
        <button class="btn btn-primary" id="errSwitchDemoBtn">Switch to Demo Mode</button>
      `,
      onMount: ({ footerEl, close }) => {
        footerEl.querySelector('#errGoSettingsBtn').onclick = () => {
          close();
          navigate('settings');
        };
        footerEl.querySelector('#errSwitchDemoBtn').onclick = () => {
          state.settings.aiMode = 'demo';
          persist();
          close();
          updateAiStatusUi();
          render();
          showToast('Switched to Demo Mode. Your data is intact.', 'success');
        };
      }
    });
  }

  function navigate(view, options = {}) {
    currentView = view;
    if (options.stage) studioStage = options.stage;
    document.querySelectorAll('.nav-btn[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    closeMobileSidebar();
    render();
  }

  function startNewSession({ title = 'Untitled Discovery Session', mode = 'free', initialThought = '' } = {}) {
    const sess = global.MindMeshStorage.createBlankSession({ title, mode, initialThought });
    state.sessions.unshift(sess);
    state.activeSessionId = sess.id;
    persist();
    studioStage = 'canvas';
    navigate('studio');
    showToast('New brainstorming session started.', 'success');
  }

  function openSession(sessionId, stage = 'canvas') {
    const sess = state.sessions.find((s) => s.id === sessionId);
    if (!sess) return;
    state.activeSessionId = sess.id;
    persist();
    studioStage = stage;
    navigate('studio');
  }

  function render() {
    const root = document.getElementById('viewRoot');
    const topTitle = document.getElementById('topbarTitle');
    updateNavBadges();
    updateAiStatusUi();

    if (currentView === 'dashboard') {
      topTitle.textContent = 'Creative Studio Dashboard';
      renderDashboard(root);
    } else if (currentView === 'studio') {
      const sess = getActiveSession();
      topTitle.textContent = sess ? sess.title : 'Brainstorming Studio';
      renderStudio(root, sess);
    } else if (currentView === 'discoveries') {
      topTitle.textContent = 'My Discoveries & Journal';
      global.MindMeshDiscoveries.renderDiscoveriesView(root, state, {
        favoritesOnly: false,
        handlers: discoveryHandlers()
      });
    } else if (currentView === 'favorites') {
      topTitle.textContent = 'Favorite Discoveries';
      global.MindMeshDiscoveries.renderDiscoveriesView(root, state, {
        favoritesOnly: true,
        handlers: discoveryHandlers()
      });
    } else if (currentView === 'explore') {
      topTitle.textContent = 'Explore Creative Challenges';
      global.MindMeshExplore.renderExploreView(root, {
        onStartChallenge: (ch) =>
          startNewSession({
            title: ch.title,
            mode: ch.mode || 'challenge',
            initialThought: ch.prompt
          }),
        onSetBusy: setBusy
      });
    } else if (currentView === 'settings') {
      topTitle.textContent = 'AI & Studio Settings';
      renderSettings(root);
    }

    refreshIcons(root);
  }

  function discoveryHandlers() {
    return {
      onNewSession: () => startNewSession(),
      onOpenSession: (id) => openSession(id, 'canvas'),
      onPersist: () => persist()
    };
  }

  /* ---- Main Dashboard ---- */
  function renderDashboard(root) {
    const totalSessions = state.sessions.length;
    const totalProblems = state.sessions.reduce((sum, s) => sum + (s.problems?.length || 0), 0);
    const totalIdeas = state.sessions.reduce((sum, s) => sum + (s.solutions?.length || 0), 0);
    const recentSessions = [...state.sessions].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
    const journalSessions = state.sessions.filter((s) => s.savedToJournal || s.problems.length || s.solutions.length).slice(0, 3);
    const challenge = global.MindMeshExplore.getFeaturedChallenge();
    const isOllama = global.MindMeshAI.isOllamaMode();

    root.innerHTML = `
      <div class="animate-in">
        ${
          !isOllama
            ? `<div class="demo-banner">
                <div><strong>Demo Mode (Default):</strong> Full MindMesh workflow ready out of the box with clearly labelled simulated insights. Optional local AI via Ollama is available anytime.</div>
                <button class="btn btn-secondary btn-sm" id="dashConfigureAiBtn">AI Settings</button>
              </div>`
            : ''
        }

        <section class="hero-banner">
          <div>
            <div class="hero-eyebrow">
              <i data-lucide="sparkles" style="width:14px;height:14px;"></i>
              <span>MindMesh · Observe. Question. Connect. Innovate.</span>
            </div>
            <h1>Your next big idea starts with a thought.</h1>
            <p class="hero-subtitle">Observe the world. Question the ordinary. Discover extraordinary possibilities.</p>
            <div class="hero-actions">
              <button class="btn btn-primary btn-lg" id="dashStartSessionBtn">
                <i data-lucide="plus-circle"></i>
                <span>Start New Session</span>
              </button>
              <button class="btn btn-secondary btn-lg" id="dashExploreBtn">
                <i data-lucide="compass"></i>
                <span>Explore Challenges</span>
              </button>
            </div>
          </div>

          <div class="hero-visual" aria-hidden="true">
            <div class="mini-pastel-tile pastel-butter">Observe subtle daily friction</div>
            <div class="mini-pastel-tile pastel-lavender">Connect unrelated sparks</div>
            <div class="mini-pastel-tile pastel-mint">Uncover real root problems</div>
            <div class="mini-pastel-tile pastel-rose">Challenge &amp; refine ideas</div>
          </div>
        </section>

        <section class="metrics-grid" aria-label="Studio Metrics">
          <div class="metric-card">
            <div class="metric-icon" style="background:var(--accent-soft);color:var(--accent);">
              <i data-lucide="layers"></i>
            </div>
            <div>
              <div class="metric-value">${totalSessions}</div>
              <div class="metric-label">Total Sessions</div>
            </div>
          </div>
          <div class="metric-card">
            <div class="metric-icon" style="background:var(--pastel-rose-bg);color:#be123c;">
              <i data-lucide="search-check"></i>
            </div>
            <div>
              <div class="metric-value">${totalProblems}</div>
              <div class="metric-label">Problems Discovered</div>
            </div>
          </div>
          <div class="metric-card">
            <div class="metric-icon" style="background:var(--pastel-mint-bg);color:#047857;">
              <i data-lucide="lightbulb"></i>
            </div>
            <div>
              <div class="metric-value">${totalIdeas}</div>
              <div class="metric-label">Ideas Generated</div>
            </div>
          </div>
        </section>

        <div class="dashboard-columns">
          <section>
            <div class="section-header">
              <h2>Recent Brainstorming Sessions</h2>
              <button class="btn btn-ghost btn-sm" id="viewAllSessionsBtn">View all</button>
            </div>
            ${
              recentSessions.length === 0
                ? `<div class="empty-state">
                    <h3>No sessions yet</h3>
                    <p>Start a blank canvas and let raw thoughts flow without organizing them first.</p>
                    <button class="btn btn-primary" id="emptyStartBtn">Start New Session</button>
                  </div>`
                : `<div class="sessions-grid">
                    ${recentSessions
                      .map(
                        (s) => `
                      <article class="session-card">
                        <div class="session-card-top">
                          <div class="session-card-title">${escapeHtml(s.title)}</div>
                          <button class="icon-btn ${s.favorite ? 'active' : ''}" data-dash-fav="${s.id}" title="Favorite">
                            <i data-lucide="heart"></i>
                          </button>
                        </div>
                        <div class="session-meta">
                          <span class="badge badge-neutral" style="padding:2px 8px;font-size:11px;">${escapeHtml(s.mode)}</span>
                          <span>${s.thoughts.length} thought${s.thoughts.length === 1 ? '' : 's'}</span>
                          <span>·</span>
                          <span>${s.problems.length} problem${s.problems.length === 1 ? '' : 's'}</span>
                          <span>·</span>
                          <span>${s.solutions.length} idea${s.solutions.length === 1 ? '' : 's'}</span>
                        </div>
                        <div class="session-preview-pills">
                          ${(s.thoughts || [])
                            .slice(0, 2)
                            .map((t) => `<span class="thought-chip">${escapeHtml(t.text)}</span>`)
                            .join('')}
                        </div>
                        <div class="session-card-actions">
                          <span style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(formatDate(s.updatedAt))}</span>
                          <button class="btn btn-soft btn-sm" data-dash-open="${s.id}">Open Studio</button>
                        </div>
                      </article>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </section>

          <aside>
            <div class="section-header">
              <h2>Discovery Journal</h2>
              <button class="btn btn-ghost btn-sm" id="openJournalViewBtn">Full Journal</button>
            </div>
            <div class="journal-stack">
              ${
                journalSessions.length === 0
                  ? `<div class="journal-entry"><p style="color:var(--text-muted);font-size:13.5px;">Completed analyses and saved discoveries will appear here.</p></div>`
                  : journalSessions
                      .map(
                        (s) => `
                    <div class="journal-entry">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                        <strong style="font-size:14.5px;">${escapeHtml(s.title)}</strong>
                        <button class="btn btn-ghost btn-sm" data-dash-journal="${s.id}">Read</button>
                      </div>
                      <p style="font-size:13px;color:var(--text-secondary);">
                        ${escapeHtml(s.problems?.[0]?.statement || s.analysis?.summary || `${s.thoughts.length} thoughts captured`)}
                      </p>
                    </div>
                  `
                      )
                      .join('')
              }
            </div>

            <div class="challenge-spotlight">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="badge badge-purple">Explore · ${escapeHtml(challenge.category)}</span>
                <button class="icon-btn" id="dashShuffleChallengeBtn" title="Next creative challenge">
                  <i data-lucide="shuffle"></i>
                </button>
              </div>
              <h3>${escapeHtml(challenge.title)}</h3>
              <p>${escapeHtml(challenge.prompt)}</p>
              <button class="btn btn-primary btn-sm" id="dashUseChallengeBtn">
                <i data-lucide="play"></i>
                <span>Start with This Challenge</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    `;

    root.querySelector('#dashConfigureAiBtn')?.addEventListener('click', () => navigate('settings'));
    root.querySelector('#dashStartSessionBtn').onclick = () => startNewSession();
    root.querySelector('#emptyStartBtn')?.addEventListener('click', () => startNewSession());
    root.querySelector('#dashExploreBtn').onclick = () => navigate('explore');
    root.querySelector('#viewAllSessionsBtn').onclick = () => navigate('discoveries');
    root.querySelector('#openJournalViewBtn').onclick = () => navigate('discoveries');

    root.querySelectorAll('[data-dash-open]').forEach((b) => {
      b.onclick = () => openSession(b.dataset.dashOpen, 'canvas');
    });
    root.querySelectorAll('[data-dash-fav]').forEach((b) => {
      b.onclick = () => {
        const s = state.sessions.find((x) => x.id === b.dataset.dashFav);
        if (!s) return;
        s.favorite = !s.favorite;
        persist();
        renderDashboard(root);
        refreshIcons(root);
      };
    });
    root.querySelectorAll('[data-dash-journal]').forEach((b) => {
      b.onclick = () => {
        const s = state.sessions.find((x) => x.id === b.dataset.dashJournal);
        if (s) global.MindMeshDiscoveries.openJournalModal(s, discoveryHandlers());
      };
    });
    root.querySelector('#dashShuffleChallengeBtn').onclick = () => {
      global.MindMeshExplore.shuffleFeaturedChallenge();
      renderDashboard(root);
      refreshIcons(root);
    };
    root.querySelector('#dashUseChallengeBtn').onclick = () => {
      startNewSession({
        title: challenge.title,
        mode: challenge.mode || 'challenge',
        initialThought: challenge.prompt
      });
    };
  }

  /* ---- Session Studio ---- */
  function renderStudio(root, session) {
    if (!session) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>No active session selected</h3>
          <p>Start a new brainstorming session or reopen one from My Discoveries.</p>
          <button class="btn btn-primary" id="studioCreateBtn">Start New Session</button>
        </div>
      `;
      root.querySelector('#studioCreateBtn').onclick = () => startNewSession();
      return;
    }

    root.innerHTML = `
      <div class="studio-header">
        <div class="studio-title-group">
          <button class="icon-btn" id="studioBackBtn" title="Back to Dashboard">
            <i data-lucide="arrow-left"></i>
          </button>
          <input type="text" class="studio-title-input" id="studioTitleInput" value="${escapeHtml(session.title)}" aria-label="Session title" />
          <span class="autosave-pill" id="autosavePill">
            <i data-lucide="check-circle-2" style="width:14px;height:14px;color:var(--success);"></i>
            <span>Draft saved</span>
          </span>
        </div>

        <div class="studio-actions">
          <button class="icon-btn ${session.favorite ? 'active' : ''}" id="studioFavBtn" title="Favorite discovery">
            <i data-lucide="heart"></i>
          </button>
          <button class="btn btn-secondary btn-sm" id="studioSaveJournalBtn">
            <i data-lucide="bookmark-check"></i>
            <span>${session.savedToJournal ? 'In Journal' : 'Save to Journal'}</span>
          </button>
          <button class="btn btn-secondary btn-sm" id="studioExportPdfBtn">
            <i data-lucide="file-down"></i>
            <span>PDF</span>
          </button>
          <button class="btn btn-secondary btn-sm" id="studioExportJsonBtn">
            <i data-lucide="file-json"></i>
            <span>JSON</span>
          </button>
          <button class="icon-btn" id="studioDeleteBtn" title="Delete session">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>

      <div class="stage-tabs" role="tablist" aria-label="Discovery Pipeline">
        <button class="stage-tab ${studioStage === 'canvas' ? 'active' : ''}" data-stage="canvas">
          <i data-lucide="sticky-note" style="width:16px;height:16px;"></i>
          <span>1. Brainstorm</span>
          <span class="stage-count">${session.thoughts.length}</span>
        </button>
        <button class="stage-tab ${studioStage === 'connect' ? 'active' : ''}" data-stage="connect">
          <i data-lucide="network" style="width:16px;height:16px;"></i>
          <span>2. Connect</span>
          <span class="stage-count">${session.analysis ? 'Ready' : '—'}</span>
        </button>
        <button class="stage-tab ${studioStage === 'problems' ? 'active' : ''}" data-stage="problems">
          <i data-lucide="search-check" style="width:16px;height:16px;"></i>
          <span>3. Problems</span>
          <span class="stage-count">${session.problems.length}</span>
        </button>
        <button class="stage-tab ${studioStage === 'innovate' ? 'active' : ''}" data-stage="innovate">
          <i data-lucide="lightbulb" style="width:16px;height:16px;"></i>
          <span>4. Innovate</span>
          <span class="stage-count">${session.solutions.length}</span>
        </button>
        <button class="stage-tab ${studioStage === 'refine' ? 'active' : ''}" data-stage="refine">
          <i data-lucide="message-square-sparkles" style="width:16px;height:16px;"></i>
          <span>5. Refine</span>
        </button>
      </div>

      <div id="studioStageRoot"></div>
    `;

    root.querySelector('#studioBackBtn').onclick = () => navigate('dashboard');
    const titleInp = root.querySelector('#studioTitleInput');
    titleInp.oninput = () => {
      session.title = titleInp.value.trim() || 'Untitled Discovery Session';
      session.updatedAt = Date.now();
      document.getElementById('topbarTitle').textContent = session.title;
      persist();
    };

    root.querySelector('#studioFavBtn').onclick = () => {
      session.favorite = !session.favorite;
      persist();
      renderStudio(root, session);
      refreshIcons(root);
    };

    root.querySelector('#studioSaveJournalBtn').onclick = () => {
      session.savedToJournal = true;
      session.updatedAt = Date.now();
      persist();
      renderStudio(root, session);
      refreshIcons(root);
      showToast('Session saved to your Discovery Journal.', 'success');
    };

    root.querySelector('#studioExportPdfBtn').onclick = () => exportDiscoveryPdf([session]);
    root.querySelector('#studioExportJsonBtn').onclick = () => {
      downloadJson(`${session.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`, session);
    };

    root.querySelector('#studioDeleteBtn').onclick = async () => {
      const ok = await confirmDialog({
        title: 'Delete Session?',
        message: `Delete "${session.title}" and all its thoughts, analysis, and refinements?`
      });
      if (!ok) return;
      state.sessions = state.sessions.filter((s) => s.id !== session.id);
      state.activeSessionId = state.sessions[0]?.id || null;
      persist();
      showToast('Session deleted.', 'success');
      navigate('dashboard');
    };

    root.querySelectorAll('[data-stage]').forEach((tab) => {
      tab.onclick = () => {
        studioStage = tab.dataset.stage;
        renderStudio(root, session);
        refreshIcons(root);
      };
    });

    const stageRoot = root.querySelector('#studioStageRoot');
    const studioHandlers = {
      onSessionChange: () => {
        session.updatedAt = Date.now();
        persist();
        const pill = root.querySelector('#autosavePill span');
        if (pill) pill.textContent = 'Saved just now';
        const counts = root.querySelectorAll('.stage-count');
        if (counts[0]) counts[0].textContent = String(session.thoughts.length);
      },
      onSwitchStage: (nextStage) => {
        studioStage = nextStage;
        renderStudio(root, session);
        refreshIcons(root);
      },
      onNavigate: (view) => navigate(view),
      onCompareSolutions: (s) => global.MindMeshDiscoveries.openCompareModal(s),
      onConnect: () => runConnect(session),
      onUnexpectedConnections: () => runUnexpectedConnections(session),
      onExploreAlternativeProblem: (probId) => runAlternativeProblems(session, probId),
      onInnovate: (focusProblem, append = false) => runInnovate(session, focusProblem, append),
      onRefineSolution: (opts) => runRefine(session, opts)
    };

    if (studioStage === 'canvas') {
      global.MindMeshCanvas.renderCanvasView(stageRoot, session, studioHandlers);
    } else if (studioStage === 'connect') {
      global.MindMeshAnalysis.renderConnectView(stageRoot, session, studioHandlers);
    } else if (studioStage === 'problems') {
      global.MindMeshAnalysis.renderProblemsView(stageRoot, session, studioHandlers);
    } else if (studioStage === 'innovate') {
      global.MindMeshAnalysis.renderInnovateView(stageRoot, session, studioHandlers);
    } else if (studioStage === 'refine') {
      global.MindMeshAnalysis.renderRefineView(stageRoot, session, studioHandlers);
    }
  }

  /* ---- Async AI Orchestrations ---- */
  async function runConnect(session) {
    if ((session.thoughts || []).length < 2) {
      showToast('Add at least 2 thought cards before running Connect My Thoughts.', 'warning');
      return;
    }
    try {
      setBusy(true, 'Analyzing patterns, contradictions & hidden connections...');
      const { analysis, problems } = await global.MindMeshAI.connectThoughts(session);
      if (session.analysis) {
        session.analysisHistory = session.analysisHistory || [];
        session.analysisHistory.push(session.analysis);
      }
      session.analysis = analysis;
      if (problems.length) {
        const customOnes = (session.problems || []).filter((p) => p.isCustom);
        session.problems = [...problems, ...customOnes];
      }
      session.updatedAt = Date.now();
      persist();
      studioStage = 'connect';
      render();
      showToast(
        analysis.isDemo ? 'Demo Mode: Context-aware analysis ready.' : 'Thoughts connected via Local AI (Ollama)!',
        analysis.isDemo ? 'info' : 'success'
      );
    } catch (err) {
      if (global.MindMeshAI.isOllamaMode()) {
        showOllamaFallbackModal('Connect', err.message);
      } else {
        showToast(`Connect failed: ${err.message}`, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function runUnexpectedConnections(session) {
    if ((session.thoughts || []).length < 2) {
      showToast('Add at least 2 thought cards to discover unexpected connections.', 'warning');
      return;
    }
    try {
      setBusy(true, 'Colliding unrelated thoughts for unexpected connections...');
      const res = await global.MindMeshAI.findUnexpectedConnections(session);
      const list = res.connections || [];
      if (session.analysis && list.length) {
        session.analysis.unexpectedConnections = [...list, ...(session.analysis.unexpectedConnections || [])].slice(0, 6);
        persist();
      }
      openModal({
        title: `Unexpected Connections ${res.isDemo ? '(Demo Mode)' : ''}`,
        bodyHtml: `
          ${res.isDemo ? '<div class="demo-banner"><strong>Demo Mode:</strong> Simulated creative collisions generated from your cards. Enable Ollama in Settings for local LLM reasoning.</div>' : ''}
          ${
            list
              .map(
                (c) => `
              <div class="connected-item" style="background:var(--accent-soft);border-color:rgba(124,58,237,0.2);">
                <h4>${escapeHtml(c.title)}</h4>
                <p>${escapeHtml(c.description)}</p>
              </div>
            `
              )
              .join('') || '<p>No unexpected connections returned.</p>'
          }
        `,
        footerHtml: `<button class="btn btn-primary" id="ucDoneBtn">Got It</button>`,
        onMount: ({ footerEl, close }) => {
          footerEl.querySelector('#ucDoneBtn').onclick = () => {
            close();
            if (studioStage === 'connect') render();
          };
        }
      });
    } catch (err) {
      if (global.MindMeshAI.isOllamaMode()) {
        showOllamaFallbackModal('Unexpected Connections', err.message);
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function runAlternativeProblems(session, probId) {
    const prob = session.problems.find((p) => p.id === probId);
    if (!prob) return;
    try {
      setBusy(true, 'Exploring alternative problem interpretations...');
      const res = await global.MindMeshAI.exploreAlternativeProblems(prob, session);
      prob.alternatives = res.alternatives || [];
      session.updatedAt = Date.now();
      persist();
      render();
      showToast('Alternative interpretations added below the problem.', 'success');
    } catch (err) {
      if (global.MindMeshAI.isOllamaMode()) {
        showOllamaFallbackModal('Problem Reframing', err.message);
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function runInnovate(session, focusProblem, append = false) {
    if ((session.thoughts || []).length === 0 && (session.problems || []).length === 0) {
      showToast('Add some thoughts or discover a problem first.', 'warning');
      return;
    }
    try {
      setBusy(true, 'Generating diverse Practical, Tech, Unconventional & Community solutions...');
      const res = await global.MindMeshAI.innovateSolutions(session, focusProblem);
      if (append) {
        session.solutions = [...(session.solutions || []), ...(res.solutions || [])];
      } else {
        session.solutions = res.solutions || [];
      }
      session.updatedAt = Date.now();
      persist();
      studioStage = 'innovate';
      render();
      showToast(
        res.isDemo ? 'Demo Mode: Generated tailored sample solutions.' : `Generated ${res.solutions.length} solutions via Ollama!`,
        res.isDemo ? 'info' : 'success'
      );
    } catch (err) {
      if (global.MindMeshAI.isOllamaMode()) {
        showOllamaFallbackModal('Innovate', err.message);
      } else {
        showToast(`Innovate failed: ${err.message}`, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function runRefine(session, { solution, actionId, actionLabel, userMessage, partnerSolution }) {
    try {
      solution.refinements = solution.refinements || [];
      solution.refinements.push({
        id: global.MindMeshUtils.uid('msg'),
        role: 'user',
        actionLabel,
        content: userMessage,
        at: Date.now()
      });
      persist();
      render();

      setBusy(true, `${actionLabel} — refining "${solution.name}"...`);
      const res = await global.MindMeshAI.refineIdea({
        session,
        solution,
        actionId,
        actionLabel,
        userMessage,
        partnerSolution
      });
      solution.refinements.push({
        id: global.MindMeshUtils.uid('msg'),
        role: 'ai',
        isDemo: Boolean(res.isDemo),
        content: res.reply,
        at: Date.now()
      });
      session.updatedAt = Date.now();
      persist();
      render();
    } catch (err) {
      if (global.MindMeshAI.isOllamaMode()) {
        showOllamaFallbackModal('Idea Refinement', err.message);
      } else {
        showToast(`Refinement failed: ${err.message}`, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  /* ---- Settings View ---- */
  function renderSettings(root) {
    const st = global.MindMeshAI.getStatus();
    const s = state.settings;
    const isOllama = st.isOllama;

    root.innerHTML = `
      <div class="animate-in">
        <div style="margin-bottom:20px;">
          <h1 style="font-size:26px;">Settings &amp; AI Mode</h1>
          <p style="color:var(--text-secondary);font-size:14px;margin-top:4px;">
            MindMesh runs privately on your device with no cloud AI services and no API keys. Switch modes anytime without losing your sessions or discoveries.
          </p>
        </div>

        <div class="settings-grid">
          <section class="settings-card">
            <h2 style="font-size:18px;">AI Provider Mode</h2>
            <div class="connected-item">
              <div style="display:flex;align-items:center;gap:8px;font-weight:700;">
                <span class="status-dot ${isOllama && st.ollamaConnected ? 'live' : 'demo'}"></span>
                <span>Active Mode: ${isOllama ? 'Local AI (Ollama)' : 'Demo Mode (Default)'}</span>
              </div>
              <p style="margin-top:6px;font-size:13px;">
                ${
                  isOllama
                    ? st.ollamaConnected
                      ? `Connected to Ollama · Model: <strong>${escapeHtml(st.ollamaModel || 'none selected')}</strong>`
                      : escapeHtml(st.ollamaError || 'Click "Test Connection" below to check your local Ollama instance.')
                    : 'Zero setup required. Uses context-aware simulated responses clearly labelled "Demo Mode".'
                }
              </p>
            </div>

            <div>
              <label class="field-label" for="aiModeSelect">Select AI Mode</label>
              <select class="select" id="aiModeSelect">
                <option value="demo" ${s.aiMode !== 'ollama' ? 'selected' : ''}>Demo Mode (Default — Instant, no installation)</option>
                <option value="ollama" ${s.aiMode === 'ollama' ? 'selected' : ''}>Local AI (Ollama — Optional local installation)</option>
              </select>
            </div>

            <div>
              <label class="field-label" for="ollamaEndpointInput">Local Ollama API URL</label>
              <input type="text" class="input" id="ollamaEndpointInput" value="${escapeHtml(s.ollamaEndpoint || 'http://localhost:11434')}" placeholder="http://localhost:11434" />
              <p style="font-size:12px;color:var(--text-muted);margin-top:5px;">Restricted strictly to localhost / 127.0.0.1 for privacy. No API key required.</p>
            </div>

            <div>
              <label class="field-label" for="ollamaModelSelect">Local Ollama Model</label>
              ${
                st.ollamaModels.length
                  ? `<select class="select" id="ollamaModelSelect">
                      ${st.ollamaModels
                        .map(
                          (m) => `<option value="${escapeHtml(m)}" ${s.ollamaModel === m ? 'selected' : ''}>${escapeHtml(m)}</option>`
                        )
                        .join('')}
                    </select>`
                  : `<input type="text" class="input" id="ollamaModelInput" value="${escapeHtml(s.ollamaModel || '')}" placeholder="e.g. llama3.2 (click Test Connection to list installed models)" />`
              }
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button class="btn btn-secondary" id="testOllamaBtn">
                <i data-lucide="plug-zap"></i>
                <span>Test Connection</span>
              </button>
              <button class="btn btn-primary" id="saveSettingsBtn">Save Mode &amp; Settings</button>
              ${
                isOllama
                  ? `<button class="btn btn-ghost btn-sm" id="quickReturnDemoBtn">Return to Demo Mode</button>`
                  : ''
              }
            </div>
          </section>

          <section class="settings-card">
            <h2 style="font-size:18px;">Optional Local AI Setup Guide (Ollama)</h2>
            <p style="font-size:13.5px;color:var(--text-secondary);">
              Ollama is completely <strong>optional</strong>. Only install it if you want genuine on-device LLM reasoning in addition to Demo Mode.
            </p>
            <div class="code-block">
1. Install Ollama from https://ollama.com
2. Pull a local model:
   ollama pull llama3.2
   (other good options: qwen2.5, mistral, gemma2)
3. Start Ollama (runs on http://localhost:11434)
4. In MindMesh, run "npm start" for zero-CORS local bridging
5. Select "Local AI (Ollama)" → click "Test Connection" → pick your model
            </div>
            <p style="font-size:12.5px;color:var(--text-muted);">
              Everything stays on your computer. No account, no API key, and no thoughts are ever sent to external services.
            </p>
          </section>

          <section class="settings-card">
            <h2 style="font-size:18px;">Local Storage Data &amp; Backup</h2>
            <p style="font-size:13.5px;color:var(--text-secondary);">
              Export all sessions, original thought cards, analyses, and refinement logs to JSON or restore from a previous backup.
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              <button class="btn btn-secondary" id="exportAllBackupBtn">
                <i data-lucide="download"></i>
                <span>Export All Data (JSON)</span>
              </button>
              <label class="btn btn-secondary" style="cursor:pointer;">
                <i data-lucide="upload"></i>
                <span>Import JSON Backup</span>
                <input type="file" id="importBackupInput" accept="application/json" hidden />
              </label>
              <button class="btn btn-danger btn-sm" id="resetSampleBtn">Reset Studio Data</button>
            </div>
          </section>
        </div>
      </div>
    `;

    const captureFormSettings = () => {
      state.settings.aiMode = root.querySelector('#aiModeSelect').value === 'ollama' ? 'ollama' : 'demo';
      state.settings.ollamaEndpoint = root.querySelector('#ollamaEndpointInput').value.trim() || 'http://localhost:11434';
      const modelSel = root.querySelector('#ollamaModelSelect');
      const modelInp = root.querySelector('#ollamaModelInput');
      if (modelSel) state.settings.ollamaModel = modelSel.value;
      else if (modelInp) state.settings.ollamaModel = modelInp.value.trim();
      persist();
    };

    root.querySelector('#aiModeSelect').onchange = () => {
      captureFormSettings();
      updateAiStatusUi();
      render();
      showToast(
        state.settings.aiMode === 'ollama'
          ? 'Switched to Local AI (Ollama). Click Test Connection to verify.'
          : 'Switched to Demo Mode (Default).',
        'info'
      );
    };

    root.querySelector('#testOllamaBtn').onclick = async () => {
      captureFormSettings();
      try {
        setBusy(true, 'Testing local Ollama connection on localhost:11434...');
        const res = await global.MindMeshAI.testOllamaConnection(state.settings.ollamaEndpoint);
        persist();
        render();
        if (res.connected) {
          showToast(
            res.models.length
              ? `Connected to Ollama! Found ${res.models.length} local model(s).`
              : 'Ollama reachable, but no models installed yet. Run "ollama pull llama3.2".',
            res.models.length ? 'success' : 'warning'
          );
        } else {
          showToast(res.error || 'Could not reach local Ollama.', 'warning');
        }
      } finally {
        setBusy(false);
      }
    };

    root.querySelector('#saveSettingsBtn').onclick = () => {
      captureFormSettings();
      updateAiStatusUi();
      render();
      showToast(`Saved! Active mode: ${state.settings.aiMode === 'ollama' ? 'Local AI (Ollama)' : 'Demo Mode'}.`, 'success');
    };

    root.querySelector('#quickReturnDemoBtn')?.addEventListener('click', () => {
      state.settings.aiMode = 'demo';
      persist();
      render();
      showToast('Returned to Demo Mode.', 'success');
    });

    root.querySelector('#exportAllBackupBtn').onclick = () => {
      downloadJson(`mindmesh-backup-${new Date().toISOString().slice(0, 10)}.json`, state.sessions);
      showToast('Full studio backup downloaded.', 'success');
    };

    root.querySelector('#importBackupInput').onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const list = Array.isArray(parsed) ? parsed : [parsed];
          const valid = list.filter((x) => x && x.id && Array.isArray(x.thoughts));
          if (!valid.length) throw new Error('No valid MindMesh sessions found in file.');
          const existingIds = new Set(state.sessions.map((x) => x.id));
          valid.forEach((v) => {
            if (existingIds.has(v.id)) v.id = global.MindMeshUtils.uid('sess');
            state.sessions.unshift(v);
          });
          persist();
          showToast(`Imported ${valid.length} discovery session(s).`, 'success');
          navigate('discoveries');
        } catch (err) {
          showToast(`Import failed: ${err.message}`, 'error');
        }
      };
      reader.readAsText(file);
    };

    root.querySelector('#resetSampleBtn').onclick = async () => {
      const ok = await confirmDialog({
        title: 'Reset All Studio Data?',
        message: 'This clears all saved sessions in Local Storage and restores the single sample discovery session.'
      });
      if (!ok) return;
      localStorage.removeItem('mindmesh_creative_studio_v2');
      state = global.MindMeshStorage.loadState();
      persist();
      render();
      showToast('Studio reset to sample state.', 'success');
    };
  }

  /* ---- Mobile Drawer & Boot ---- */
  function closeMobileSidebar() {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('open');
  }

  function bindGlobalEvents() {
    document.querySelectorAll('.nav-btn[data-view]').forEach((btn) => {
      btn.onclick = () => navigate(btn.dataset.view);
    });

    document.getElementById('sidebarNewSessionBtn').onclick = () => startNewSession();
    document.getElementById('topbarNewSessionBtn').onclick = () => startNewSession();
    document.getElementById('topbarAiPill').onclick = () => navigate('settings');

    document.getElementById('mobileMenuBtn').onclick = () => {
      document.getElementById('sidebar')?.classList.add('open');
      document.getElementById('sidebarBackdrop')?.classList.add('open');
    };
    document.getElementById('sidebarBackdrop').onclick = closeMobileSidebar;

    document.getElementById('modalCloseBtn').onclick = closeModal;
    document.getElementById('appModal').onclick = (e) => {
      if (e.target.id === 'appModal') closeModal();
    };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  }

  async function init() {
    bindGlobalEvents();
    render();
    if (global.MindMeshAI.isOllamaMode()) {
      await global.MindMeshAI.testOllamaConnection();
      updateAiStatusUi();
    }
  }

  global.MindMeshApp = {
    getState: () => state,
    navigate,
    startNewSession,
    openSession
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);
