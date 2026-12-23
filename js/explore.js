/* ==========================================================================
   MindMesh Creative Studio — Explore Creative Challenges & Provocations
   ========================================================================== */

(function (global) {
  const { escapeHtml, refreshIcons, showToast } = global.MindMeshUtils;

  const CURATED_CHALLENGES = [
    {
      category: 'Everyday Friction',
      mode: 'problem',
      title: 'The 15-Minute Errand Tax',
      prompt: 'Notice every tiny errand or micro-wait today that takes 3x longer than it should. Why does the friction keep existing?'
    },
    {
      category: 'Urban & Community',
      mode: 'observations',
      title: 'Third Places After 8 PM',
      prompt: 'Observe where people go when they want light company without spending money or scrolling alone at home.'
    },
    {
      category: 'Challenge Mode',
      mode: 'challenge',
      title: 'Invert the Subscription Model',
      prompt: 'Pick one digital tool or service people resent paying monthly for. What if it got cheaper or shared value the longer you stayed?'
    },
    {
      category: 'Sustainability',
      mode: 'observations',
      title: 'Almost-Good Waste',
      prompt: 'Look around your neighborhood or workplace for things discarded solely because of timing, packaging, or missing coordination.'
    },
    {
      category: 'Learning & Craft',
      mode: 'free',
      title: 'The Beginner Cliff',
      prompt: 'Think of a skill people quit in week two. What happens right before someone gives up, and what tiny feedback is missing?'
    },
    {
      category: 'Human Connection',
      mode: 'observations',
      title: 'Silent Waiting Rooms',
      prompt: 'Clinics, transit stops, repair shops: what unspoken anxieties or wasted potential sit quietly in shared waiting spaces?'
    }
  ];

  let activeSpotIndex = 0;
  let aiGeneratedChallenge = null;

  function getFeaturedChallenge() {
    return aiGeneratedChallenge || CURATED_CHALLENGES[activeSpotIndex % CURATED_CHALLENGES.length];
  }

  function shuffleFeaturedChallenge() {
    aiGeneratedChallenge = null;
    activeSpotIndex = (activeSpotIndex + 1) % CURATED_CHALLENGES.length;
    return getFeaturedChallenge();
  }

  function renderExploreView(container, { onStartChallenge, onSetBusy }) {
    const featured = getFeaturedChallenge();

    container.innerHTML = `
      <div class="animate-in">
        <div class="analysis-header-bar">
          <div>
            <h1 style="font-size:26px;">Explore Real-World Challenges</h1>
            <p style="color:var(--text-secondary);font-size:14px;margin-top:4px;">
              Spark fresh sessions with real-world observations, inversions, and creative provocations.
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-secondary" id="shuffleExploreBtn">
              <i data-lucide="shuffle"></i>
              <span>Random Challenge</span>
            </button>
            <button class="btn btn-primary" id="aiGenerateChallengeBtn">
              <i data-lucide="sparkles"></i>
              <span>Generate AI Challenge</span>
            </button>
          </div>
        </div>

        <div class="challenge-spotlight" style="margin-top:0;margin-bottom:22px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <span class="badge badge-purple">${escapeHtml(featured.category)} · ${aiGeneratedChallenge ? 'AI Generated' : 'Featured Prompt'}</span>
            <span class="badge badge-neutral">Suggested Mode: ${escapeHtml(featured.mode)}</span>
          </div>
          <h2 style="font-size:21px;margin:10px 0 6px;">${escapeHtml(featured.title)}</h2>
          <p style="font-size:14.5px;max-width:780px;">${escapeHtml(featured.prompt)}</p>
          <button class="btn btn-primary" id="startFeaturedChallengeBtn">
            <i data-lucide="play"></i>
            <span>Start Session with This Challenge</span>
          </button>
        </div>

        <div class="explore-grid">
          ${CURATED_CHALLENGES.map(
            (ch, idx) => `
            <article class="challenge-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span class="badge badge-purple">${escapeHtml(ch.category)}</span>
                <span style="font-size:12px;color:var(--text-muted);">${escapeHtml(ch.mode)}</span>
              </div>
              <h3 style="font-size:17px;">${escapeHtml(ch.title)}</h3>
              <p style="font-size:13.8px;color:var(--text-secondary);flex:1;">${escapeHtml(ch.prompt)}</p>
              <button class="btn btn-soft btn-sm" data-launch-challenge="${idx}" style="align-self:flex-start;">
                <i data-lucide="arrow-up-right"></i>
                <span>Brainstorm This</span>
              </button>
            </article>
          `
          ).join('')}
        </div>
      </div>
    `;

    container.querySelector('#shuffleExploreBtn').onclick = () => {
      shuffleFeaturedChallenge();
      renderExploreView(container, { onStartChallenge, onSetBusy });
    };

    container.querySelector('#startFeaturedChallengeBtn').onclick = () => onStartChallenge(featured);

    container.querySelectorAll('[data-launch-challenge]').forEach((btn) => {
      btn.onclick = () => {
        const ch = CURATED_CHALLENGES[Number(btn.dataset.launchChallenge)];
        if (ch) onStartChallenge(ch);
      };
    });

    container.querySelector('#aiGenerateChallengeBtn').onclick = async () => {
      if (!global.MindMeshAI.isOllamaMode()) {
        shuffleFeaturedChallenge();
        showToast('Demo Mode: Cycled to a curated challenge. Enable optional Local AI (Ollama) in Settings for generated prompts.', 'info');
        renderExploreView(container, { onStartChallenge, onSetBusy });
        return;
      }
      try {
        onSetBusy(true, 'Generating original creative challenge locally...');
        const gen = await global.MindMeshAI.generateExploreChallenge();
        if (gen && gen.title && gen.prompt) {
          aiGeneratedChallenge = gen;
          showToast('Generated a fresh local AI challenge!', 'success');
        }
      } catch (err) {
        showToast(`${err.message} Switch to Demo Mode in Settings to continue seamlessly.`, 'error');
      } finally {
        onSetBusy(false);
        renderExploreView(container, { onStartChallenge, onSetBusy });
      }
    };

    refreshIcons(container);
  }

  global.MindMeshExplore = {
    CURATED_CHALLENGES,
    getFeaturedChallenge,
    shuffleFeaturedChallenge,
    renderExploreView
  };
})(window);
