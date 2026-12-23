/* ==========================================================================
   MindMesh Creative Studio — Connect Analysis, Problem Discovery,
   AI Idea Generation & Idea Development Studio
   ========================================================================== */

(function (global) {
  const { uid, escapeHtml, formatDate, refreshIcons, showToast, openModal } = global.MindMeshUtils;

  const REFINE_ACTIONS = [
    { id: 'think_differently', label: 'Think Differently', icon: 'repeat' },
    { id: 'challenge', label: 'Challenge My Idea', icon: 'shield-alert' },
    { id: 'more_innovative', label: 'Make It More Innovative', icon: 'sparkles' },
    { id: 'reduce_cost', label: 'Reduce Implementation Cost', icon: 'piggy-bank' },
    { id: 'combine', label: 'Combine Ideas', icon: 'git-merge' },
    { id: 'identify_risks', label: 'Identify Risks', icon: 'alert-triangle' },
    { id: 'suggest_tech', label: 'Suggest Technologies', icon: 'cpu' },
    { id: 'prototype_roadmap', label: 'Create a Prototype Roadmap', icon: 'map' }
  ];

  let editingProblemId = null;
  let activeRefineSolutionId = null;

  function demoNoticeHtml(isDemo, label) {
    if (isDemo) {
      return `
        <div class="demo-banner">
          <div>
            <strong>Demo Mode:</strong> Simulated insights tailored to your session (${escapeHtml(label || 'Demo Mode')}). Explore the full workflow freely, or switch to optional Local AI (Ollama) anytime.
          </div>
          <button class="btn btn-secondary btn-sm" data-go-settings>AI Mode Settings</button>
        </div>
      `;
    }
    return `
      <div class="epistemic-banner" style="background:var(--success-soft);border-color:rgba(15,157,110,0.25);color:#096949;">
        <i data-lucide="cpu" style="width:18px;height:18px;flex-shrink:0;margin-top:2px;"></i>
        <div><strong>Local AI Analysis</strong> (${escapeHtml(label || 'Ollama')}) — Treat synthesized opportunities and assumptions as hypotheses to test, not validated facts.</div>
      </div>
    `;
  }

  function thoughtTextById(session, id) {
    const t = (session.thoughts || []).find((x) => x.id === id);
    return t ? t.text : '';
  }

  function renderRelationshipSvg(graph) {
    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    if (!nodes.length) {
      return `<div style="padding:36px;text-align:center;color:var(--text-muted);">Run "Connect My Thoughts" to generate a visual relationship map.</div>`;
    }

    const thoughts = nodes.filter((n) => n.kind === 'thought');
    const themes = nodes.filter((n) => n.kind === 'theme');
    const problems = nodes.filter((n) => n.kind !== 'thought' && n.kind !== 'theme');

    const width = 920;
    const height = 340;
    const positions = new Map();

    const placeCol = (arr, x) => {
      const gap = height / (arr.length + 1);
      arr.forEach((n, idx) => {
        positions.set(n.id, { x, y: gap * (idx + 1), node: n });
      });
    };

    placeCol(thoughts.length ? thoughts : nodes.slice(0, 2), 140);
    placeCol(themes.length ? themes : [], 460);
    placeCol(problems.length ? problems : [], 770);

    // Fallback if all nodes shared one kind
    nodes.forEach((n, idx) => {
      if (!positions.has(n.id)) {
        positions.set(n.id, { x: 160 + (idx % 3) * 290, y: 70 + Math.floor(idx / 3) * 110, node: n });
      }
    });

    const colors = {
      thought: { fill: '#fef9c3', stroke: '#eab308', text: '#713f12' },
      theme: { fill: '#ede9fe', stroke: '#7c3aed', text: '#4c1d95' },
      problem: { fill: '#ffe4e6', stroke: '#e11d48', text: '#881337' }
    };

    const edgeLines = edges
      .map((e) => {
        const a = positions.get(e.from);
        const b = positions.get(e.to);
        if (!a || !b) return '';
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 - 8;
        return `
          <g>
            <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#b8afd9" stroke-width="2" marker-end="url(#mmArrow)" />
            ${
              e.label
                ? `<rect x="${mx - 42}" y="${my - 10}" width="84" height="18" rx="6" fill="#ffffff" stroke="#e7e4f2" />
                   <text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="10" fill="#534f68" font-weight="600">${escapeHtml(e.label.slice(0, 18))}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    const nodeBoxes = nodes
      .map((n) => {
        const pos = positions.get(n.id);
        const pal = colors[n.kind] || colors.theme;
        const w = 186;
        const h = 44;
        return `
          <g transform="translate(${pos.x - w / 2}, ${pos.y - h / 2})">
            <rect width="${w}" height="${h}" rx="12" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="1.6" />
            <text x="${w / 2}" y="17" text-anchor="middle" font-size="9.5" font-weight="700" fill="${pal.text}" style="text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(n.kind || 'node')}</text>
            <text x="${w / 2}" y="32" text-anchor="middle" font-size="11.5" font-weight="600" fill="#181625">${escapeHtml((n.label || '').slice(0, 25))}</text>
          </g>
        `;
      })
      .join('');

    return `
      <svg class="relationship-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Thought relationship diagram">
        <defs>
          <marker id="mmArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
          </marker>
        </defs>
        ${edgeLines}
        ${nodeBoxes}
      </svg>
    `;
  }

  /* ---- Stage 2: Connect & Analysis ---- */
  function renderConnectView(container, session, handlers) {
    const a = session.analysis;
    if (!a) {
      container.innerHTML = `
        <div class="empty-state animate-in">
          <div class="empty-icon"><i data-lucide="network"></i></div>
          <h3>Ready to connect your thoughts</h3>
          <p>MindMesh will analyze all ${session.thoughts.length} card(s) together to uncover themes, contradictions, unexpected connections, and underlying problems.</p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-secondary" data-switch-stage="canvas">Back to Canvas</button>
            <button class="btn btn-primary" id="runConnectNowBtn">
              <i data-lucide="sparkles"></i>
              <span>Connect My Thoughts</span>
            </button>
          </div>
        </div>
      `;
      container.querySelector('[data-switch-stage]')?.addEventListener('click', () => handlers.onSwitchStage('canvas'));
      container.querySelector('#runConnectNowBtn')?.addEventListener('click', () => handlers.onConnect());
      refreshIcons(container);
      return;
    }

    container.innerHTML = `
      <div class="animate-in">
        ${demoNoticeHtml(a.isDemo, a.providerLabel)}

        <div class="analysis-header-bar">
          <div>
            <h2 style="font-size:20px;">AI Analysis — Connect</h2>
            <p style="font-size:13.5px;color:var(--text-secondary);margin-top:4px;">
              Generated ${escapeHtml(formatDate(a.generatedAt))} · Preserves ${session.analysisHistory?.length || 0} previous snapshot(s)
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-secondary btn-sm" id="editInputsBtn">
              <i data-lucide="pencil"></i>
              <span>Edit Thought Inputs</span>
            </button>
            <button class="btn btn-soft btn-sm" id="unexpectedSpotlightBtn">
              <i data-lucide="shuffle"></i>
              <span>Unexpected Connections</span>
            </button>
            <button class="btn btn-secondary btn-sm" id="regenConnectBtn">
              <i data-lucide="refresh-cw"></i>
              <span>Regenerate Analysis</span>
            </button>
            <button class="btn btn-primary btn-sm" id="goProblemsBtn">
              <span>Explore Discovered Problems (${session.problems.length})</span>
              <i data-lucide="arrow-right"></i>
            </button>
          </div>
        </div>

        <div class="surface-card" style="padding:18px 20px;margin-bottom:18px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--accent-text);letter-spacing:0.04em;margin-bottom:6px;">
            Collective Synthesis
          </div>
          <p style="font-size:15px;color:var(--text-primary);line-height:1.6;">${escapeHtml(a.summary)}</p>
        </div>

        <div class="graph-card">
          <div class="section-header" style="margin-bottom:10px;">
            <h3 style="font-size:16px;display:flex;align-items:center;gap:8px;">
              <i data-lucide="git-fork" style="width:18px;height:18px;color:var(--accent);"></i>
              Relationship Diagram
            </h3>
            <div style="display:flex;gap:8px;font-size:12px;">
              <span class="badge" style="background:#fef9c3;color:#713f12;">Observation</span>
              <span class="badge badge-purple">Theme</span>
              <span class="badge badge-rose">Problem</span>
            </div>
          </div>
          ${renderRelationshipSvg(a.graph)}
        </div>

        <div class="analysis-grid">
          <section class="analysis-panel">
            <h3><i data-lucide="layers" style="width:18px;height:18px;color:var(--accent);"></i> Common Themes &amp; Patterns</h3>
            ${(a.themes || [])
              .map(
                (th) => `
              <div class="connected-item">
                <h4>${escapeHtml(th.title)}</h4>
                <p>${escapeHtml(th.description)}</p>
                <div class="source-thought-chips">
                  ${(th.thoughtIds || [])
                    .map((id) => thoughtTextById(session, id))
                    .filter(Boolean)
                    .map((txt) => `<span class="thought-chip" title="${escapeHtml(txt)}">${escapeHtml(txt)}</span>`)
                    .join('')}
                </div>
              </div>
            `
              )
              .join('') || '<p style="color:var(--text-muted);">No themes identified.</p>'}
          </section>

          <section class="analysis-panel">
            <h3><i data-lucide="shuffle" style="width:18px;height:18px;color:var(--accent);"></i> Unexpected Connections</h3>
            ${(a.unexpectedConnections || [])
              .map(
                (uc) => `
              <div class="connected-item" style="background:var(--accent-soft);border-color:rgba(124,58,237,0.2);">
                <h4>${escapeHtml(uc.title)}</h4>
                <p>${escapeHtml(uc.description)}</p>
                <div class="source-thought-chips">
                  ${(uc.thoughtIds || [])
                    .map((id) => thoughtTextById(session, id))
                    .filter(Boolean)
                    .map((txt) => `<span class="thought-chip" style="background:#fff;">${escapeHtml(txt)}</span>`)
                    .join('')}
                </div>
              </div>
            `
              )
              .join('') || '<p style="color:var(--text-muted);">Click Unexpected Connections to pair distant thoughts.</p>'}
          </section>

          <section class="analysis-panel">
            <h3><i data-lucide="split" style="width:18px;height:18px;color:var(--warning);"></i> Contradictions &amp; Recurring Issues</h3>
            ${(a.contradictions || [])
              .map(
                (c) => `
              <div class="connected-item">
                <h4>${escapeHtml(c.title)}</h4>
                <p>${escapeHtml(c.description)}</p>
              </div>
            `
              )
              .join('') || '<p style="color:var(--text-muted);">No contradictions flagged.</p>'}
          </section>

          <section class="analysis-panel">
            <h3><i data-lucide="target" style="width:18px;height:18px;color:var(--danger);"></i> Root Causes, People &amp; Opportunities</h3>
            <div class="connected-item">
              <h4>Underlying Root Causes</h4>
              <ul style="margin:6px 0 0 18px;color:var(--text-secondary);font-size:13.5px;">
                ${(a.rootCauses || []).map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
              </ul>
            </div>
            <div class="connected-item">
              <h4>People Affected</h4>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
                ${(a.affectedPeople || []).map((p) => `<span class="badge badge-neutral">${escapeHtml(p)}</span>`).join('')}
              </div>
            </div>
            <div class="connected-item">
              <h4>Possible Opportunities (Unvalidated Hypotheses)</h4>
              <ul style="margin:6px 0 0 18px;color:var(--text-secondary);font-size:13.5px;">
                ${(a.opportunities || []).map((o) => `<li>${escapeHtml(o)}</li>`).join('')}
              </ul>
            </div>
          </section>
        </div>
      </div>
    `;

    container.querySelector('#editInputsBtn').onclick = () => handlers.onSwitchStage('canvas');
    container.querySelector('#regenConnectBtn').onclick = () => handlers.onConnect();
    container.querySelector('#unexpectedSpotlightBtn').onclick = () => handlers.onUnexpectedConnections();
    container.querySelector('#goProblemsBtn').onclick = () => handlers.onSwitchStage('problems');
    container.querySelectorAll('[data-go-settings]').forEach((b) => (b.onclick = () => handlers.onNavigate('settings')));
    refreshIcons(container);
  }

  /* ---- Stage 3: Problem Discovery ---- */
  function renderProblemsView(container, session, handlers) {
    if (!session.problems.length) {
      container.innerHTML = `
        <div class="empty-state animate-in">
          <div class="empty-icon"><i data-lucide="search-check"></i></div>
          <h3>No problems discovered yet</h3>
          <p>Run "Connect My Thoughts" first so MindMesh can extract underlying root problems from your canvas, or define a problem manually.</p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="connectFromProbBtn">Connect My Thoughts</button>
            <button class="btn btn-secondary" id="addCustomProblemEmptyBtn">+ Add Problem Manually</button>
          </div>
        </div>
      `;
      container.querySelector('#connectFromProbBtn').onclick = () => handlers.onConnect();
      container.querySelector('#addCustomProblemEmptyBtn').onclick = () => addCustomProblem(container, session, handlers);
      refreshIcons(container);
      return;
    }

    container.innerHTML = `
      <div class="animate-in">
        <div class="epistemic-banner">
          <i data-lucide="info" style="width:18px;height:18px;flex-shrink:0;margin-top:2px;"></i>
          <div>
            <strong>Observation vs. AI Assumption Boundary:</strong> Direct observations come from your thought cards. Root causes, opportunities, and reframings are <em>AI-generated hypotheses</em> — not validated market facts. Edit or challenge them freely.
          </div>
        </div>

        <div class="analysis-header-bar">
          <div>
            <h2 style="font-size:20px;">Discovered Problems (${session.problems.length})</h2>
            <p style="font-size:13.5px;color:var(--text-secondary);margin-top:3px;">Select a focus problem, refine its framing, explore alternative interpretations, or click Innovate.</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-secondary btn-sm" id="addCustomProblemBtn">
              <i data-lucide="plus"></i>
              <span>Add Custom Problem</span>
            </button>
            <button class="btn btn-primary" id="innovatePrimaryBtn">
              <i data-lucide="lightbulb"></i>
              <span>Innovate</span>
            </button>
          </div>
        </div>

        <div class="problems-list">
          ${session.problems
            .map((p, idx) => {
              const isEdit = editingProblemId === p.id;
              return `
              <article class="problem-card ${p.selected ? 'selected' : ''}" data-prob-id="${p.id}">
                <div class="problem-top">
                  <div style="flex:1;min-width:240px;">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                      <span class="badge ${p.selected ? 'badge-purple' : 'badge-neutral'}">Problem #${idx + 1}${p.selected ? ' · Focus' : ''}</span>
                      ${p.isCustom ? '<span class="badge badge-info">User Authored</span>' : ''}
                    </div>
                    ${
                      isEdit
                        ? `<label class="field-label">Problem Statement</label>
                           <textarea class="textarea" data-prob-field="statement">${escapeHtml(p.statement)}</textarea>`
                        : `<h3 style="font-size:18px;line-height:1.35;">${escapeHtml(p.statement)}</h3>`
                    }
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;">
                    <button class="btn btn-sm ${p.selected ? 'btn-soft' : 'btn-secondary'}" data-select-prob="${p.id}">
                      <i data-lucide="check-circle-2"></i>
                      <span>${p.selected ? 'Selected Focus' : 'Select Focus'}</span>
                    </button>
                    <button class="btn btn-sm btn-secondary" data-edit-prob="${p.id}">
                      <i data-lucide="${isEdit ? 'save' : 'pencil'}"></i>
                      <span>${isEdit ? 'Save Edits' : 'Modify'}</span>
                    </button>
                    <button class="btn btn-sm btn-soft" data-alt-prob="${p.id}">
                      <i data-lucide="compass"></i>
                      <span>Alternative Interpretations</span>
                    </button>
                    <button class="btn btn-sm btn-primary" data-innovate-prob="${p.id}">
                      <i data-lucide="sparkles"></i>
                      <span>Innovate</span>
                    </button>
                  </div>
                </div>

                <div class="problem-grid">
                  ${renderProbField(p, 'rootCauses', 'Root Causes', isEdit)}
                  ${renderProbField(p, 'peopleAffected', 'People Affected', isEdit)}
                  ${renderProbField(p, 'whyItMatters', 'Why the Problem Matters', isEdit)}
                  ${renderProbField(p, 'existingLimitations', 'Existing Limitations', isEdit)}
                  <div class="problem-field" style="grid-column:1 / -1;">
                    <div class="problem-field-label">Potential Opportunities (Hypothesis)</div>
                    ${
                      isEdit
                        ? `<textarea class="textarea" data-prob-field="potentialOpportunities">${escapeHtml(p.potentialOpportunities)}</textarea>`
                        : `<div style="font-size:13.8px;color:var(--text-primary);">${escapeHtml(p.potentialOpportunities)}</div>`
                    }
                  </div>
                </div>

                <div class="epistemic-split">
                  <div class="obs-box">
                    <strong style="display:block;margin-bottom:5px;color:#166534;">Grounded Observations (Your Cards)</strong>
                    ${
                      (p.groundedObservations || []).length
                        ? `<ul style="margin:0 0 0 18px;">${p.groundedObservations.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>`
                        : '<span style="color:#166534;">User-defined problem — add supporting thoughts on canvas.</span>'
                    }
                  </div>
                  <div class="assump-box">
                    <strong style="display:block;margin-bottom:5px;color:#92400e;">AI-Generated Assumptions (Unvalidated)</strong>
                    ${
                      (p.aiAssumptions || []).length
                        ? `<ul style="margin:0 0 0 18px;">${p.aiAssumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`
                        : '<span>No explicit AI assumptions recorded.</span>'
                    }
                  </div>
                </div>

                ${
                  (p.alternatives || []).length
                    ? `<div class="alt-interpretations">
                        ${p.alternatives
                          .map(
                            (alt, aIdx) => `
                          <div class="alt-card">
                            <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--accent-text);margin-bottom:4px;">${escapeHtml(alt.angle)}</div>
                            <div style="margin-bottom:8px;">${escapeHtml(alt.statement)}</div>
                            <button class="btn btn-secondary btn-sm" data-adopt-alt="${p.id}" data-alt-idx="${aIdx}">Use This Framing</button>
                          </div>
                        `
                          )
                          .join('')}
                      </div>`
                    : ''
                }
              </article>
            `;
            })
            .join('')}
        </div>
      </div>
    `;

    container.querySelector('#addCustomProblemBtn').onclick = () => addCustomProblem(container, session, handlers);
    container.querySelector('#innovatePrimaryBtn').onclick = () => {
      const focus = session.problems.find((x) => x.selected) || session.problems[0];
      handlers.onInnovate(focus);
    };

    container.querySelectorAll('[data-select-prob]').forEach((btn) => {
      btn.onclick = () => {
        session.problems.forEach((pr) => (pr.selected = pr.id === btn.dataset.selectProb));
        handlers.onSessionChange();
        renderProblemsView(container, session, handlers);
      };
    });

    container.querySelectorAll('[data-edit-prob]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.editProb;
        if (editingProblemId === id) {
          const card = container.querySelector(`[data-prob-id="${id}"]`);
          const prob = session.problems.find((pr) => pr.id === id);
          if (card && prob) {
            card.querySelectorAll('[data-prob-field]').forEach((el) => {
              prob[el.dataset.probField] = el.value.trim();
            });
          }
          editingProblemId = null;
          handlers.onSessionChange();
          showToast('Problem updated.', 'success');
        } else {
          editingProblemId = id;
        }
        renderProblemsView(container, session, handlers);
      };
    });

    container.querySelectorAll('[data-alt-prob]').forEach((btn) => {
      btn.onclick = () => handlers.onExploreAlternativeProblem(btn.dataset.altProb);
    });

    container.querySelectorAll('[data-innovate-prob]').forEach((btn) => {
      btn.onclick = () => {
        const prob = session.problems.find((pr) => pr.id === btn.dataset.innovateProb);
        if (prob) {
          session.problems.forEach((pr) => (pr.selected = pr.id === prob.id));
          handlers.onSessionChange();
        }
        handlers.onInnovate(prob);
      };
    });

    container.querySelectorAll('[data-adopt-alt]').forEach((btn) => {
      btn.onclick = () => {
        const prob = session.problems.find((pr) => pr.id === btn.dataset.adoptAlt);
        const alt = prob?.alternatives?.[Number(btn.dataset.altIdx)];
        if (!prob || !alt) return;
        prob.statement = alt.statement;
        handlers.onSessionChange();
        renderProblemsView(container, session, handlers);
        showToast(`Problem reframed using "${alt.angle}".`, 'success');
      };
    });

    refreshIcons(container);
  }

  function renderProbField(prob, key, label, isEdit) {
    return `
      <div class="problem-field">
        <div class="problem-field-label">${escapeHtml(label)}</div>
        ${
          isEdit
            ? `<textarea class="textarea" data-prob-field="${key}" style="min-height:68px;">${escapeHtml(prob[key])}</textarea>`
            : `<div style="font-size:13.8px;color:var(--text-primary);">${escapeHtml(prob[key])}</div>`
        }
      </div>
    `;
  }

  function addCustomProblem(container, session, handlers) {
    const p = {
      id: uid('prob'),
      selected: session.problems.length === 0,
      isCustom: true,
      statement: 'Describe the core problem you want to solve...',
      rootCauses: 'What triggers or sustains this problem?',
      peopleAffected: 'Who experiences this friction most acutely?',
      whyItMatters: 'Why does solving this create meaningful value?',
      existingLimitations: 'Why do current tools or habits fall short?',
      potentialOpportunities: 'Where could a new approach break through?',
      groundedObservations: session.thoughts.slice(0, 2).map((t) => t.text),
      aiAssumptions: ['User-authored problem — test assumptions with real people.'],
      alternatives: []
    };
    session.problems.unshift(p);
    editingProblemId = p.id;
    handlers.onSessionChange();
    renderProblemsView(container, session, handlers);
  }

  /* ---- Stage 4: AI Idea Generation (Innovate) ---- */
  function renderInnovateView(container, session, handlers) {
    const focusProblem = session.problems.find((p) => p.selected) || session.problems[0];

    if (!session.solutions.length) {
      container.innerHTML = `
        <div class="empty-state animate-in">
          <div class="empty-icon"><i data-lucide="lightbulb"></i></div>
          <h3>Ready to Innovate</h3>
          <p>${
            focusProblem
              ? `Generate genuinely diverse solutions (Practical, Technological, Unconventional, Community-based) for: "${escapeHtml(focusProblem.statement)}"`
              : 'Generate original solutions from your thought cards and discovered problems.'
          }</p>
          <button class="btn btn-primary btn-lg" id="generateIdeasEmptyBtn">
            <i data-lucide="sparkles"></i>
            <span>Innovate — Generate Solutions</span>
          </button>
        </div>
      `;
      container.querySelector('#generateIdeasEmptyBtn').onclick = () => handlers.onInnovate(focusProblem);
      refreshIcons(container);
      return;
    }

    const isDemoAny = session.solutions.some(
      (s) => Boolean(s.isDemo) || String(s.name).startsWith('[Demo Sample]') || String(s.overview).startsWith('Demo Mode')
    );

    container.innerHTML = `
      <div class="animate-in">
        ${isDemoAny ? demoNoticeHtml(true, 'Demo Mode') : ''}

        <div class="analysis-header-bar">
          <div>
            <h2 style="font-size:20px;">Generated Solutions (${session.solutions.length})</h2>
            <p style="font-size:13.5px;color:var(--text-secondary);margin-top:3px;">
              Exploring practical, technological, unconventional &amp; community-based directions.
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-secondary btn-sm" id="compareSolutionsBtn">
              <i data-lucide="columns-2"></i>
              <span>Compare Solutions</span>
            </button>
            <button class="btn btn-primary btn-sm" id="generateMoreIdeasBtn">
              <i data-lucide="sparkles"></i>
              <span>Innovate More</span>
            </button>
          </div>
        </div>

        <div class="solutions-grid">
          ${session.solutions
            .map(
              (sol) => `
            <article class="solution-card">
              <div class="solution-head">
                <div>
                  <span class="badge ${approachBadgeClass(sol.approach)}">${escapeHtml(sol.approach || 'Solution')}</span>
                  <h3 style="font-size:18px;margin-top:8px;">${escapeHtml(sol.name)}</h3>
                </div>
                <button class="icon-btn ${sol.favorite ? 'active' : ''}" data-fav-sol="${sol.id}" title="Favorite solution">
                  <i data-lucide="heart"></i>
                </button>
              </div>

              <p style="font-size:14px;color:var(--text-secondary);">${escapeHtml(sol.overview)}</p>

              <div class="solution-detail-grid">
                <div class="solution-block"><strong>Problem Addressed</strong>${escapeHtml(sol.problemAddressed)}</div>
                <div class="solution-block"><strong>Proposed Solution</strong>${escapeHtml(sol.proposedSolution)}</div>
                <div class="solution-block"><strong>Working Mechanism</strong>${escapeHtml(sol.workingMechanism)}</div>
                <div class="solution-block">
                  <strong>Key Features</strong>
                  <ul style="margin:4px 0 0 18px;">
                    ${(sol.keyFeatures || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
                  </ul>
                </div>
                <div class="solution-block"><strong>Target Users</strong>${escapeHtml(sol.targetUsers)}</div>
                <div class="solution-block"><strong>Feasibility</strong>${escapeHtml(sol.feasibility)}</div>
                <div class="solution-block"><strong>Challenges &amp; Limitations</strong>${escapeHtml(sol.challenges)}</div>
                <div class="solution-block" style="background:var(--accent-soft);border-color:rgba(124,58,237,0.18);">
                  <strong style="color:var(--accent-text);">What Makes It Interesting or Different</strong>
                  ${escapeHtml(sol.uniqueness)}
                </div>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border-subtle);margin-top:auto;">
                <span style="font-size:12px;color:var(--text-muted);">${sol.refinements?.length || 0} refinement turns</span>
                <button class="btn btn-primary btn-sm" data-develop-sol="${sol.id}">
                  <i data-lucide="message-square-sparkles"></i>
                  <span>Develop &amp; Refine</span>
                </button>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </div>
    `;

    container.querySelector('#generateMoreIdeasBtn').onclick = () => handlers.onInnovate(focusProblem, true);
    container.querySelector('#compareSolutionsBtn').onclick = () => handlers.onCompareSolutions(session);
    container.querySelectorAll('[data-go-settings]').forEach((b) => (b.onclick = () => handlers.onNavigate('settings')));

    container.querySelectorAll('[data-fav-sol]').forEach((btn) => {
      btn.onclick = () => {
        const sol = session.solutions.find((s) => s.id === btn.dataset.favSol);
        if (!sol) return;
        sol.favorite = !sol.favorite;
        handlers.onSessionChange();
        renderInnovateView(container, session, handlers);
      };
    });

    container.querySelectorAll('[data-develop-sol]').forEach((btn) => {
      btn.onclick = () => {
        activeRefineSolutionId = btn.dataset.developSol;
        handlers.onSwitchStage('refine');
      };
    });

    refreshIcons(container);
  }

  function approachBadgeClass(approach) {
    const a = String(approach || '').toLowerCase();
    if (a.includes('tech')) return 'badge-info';
    if (a.includes('unconventional')) return 'badge-purple';
    if (a.includes('community')) return 'badge-rose';
    return 'badge-success';
  }

  /* ---- Stage 5: Idea Development (Refinement Studio) ---- */
  function renderRefineView(container, session, handlers) {
    if (!session.solutions.length) {
      container.innerHTML = `
        <div class="empty-state animate-in">
          <div class="empty-icon"><i data-lucide="wrench"></i></div>
          <h3>No generated ideas to refine yet</h3>
          <p>Run "Innovate" first to generate solutions, then select any idea to challenge, remix, and build a prototype roadmap.</p>
          <button class="btn btn-primary" id="goInnovateFromRefineBtn">Go to Innovate</button>
        </div>
      `;
      container.querySelector('#goInnovateFromRefineBtn').onclick = () => handlers.onSwitchStage('innovate');
      refreshIcons(container);
      return;
    }

    if (!activeRefineSolutionId || !session.solutions.some((s) => s.id === activeRefineSolutionId)) {
      activeRefineSolutionId = session.solutions[0].id;
    }
    const sol = session.solutions.find((s) => s.id === activeRefineSolutionId);

    container.innerHTML = `
      <div class="refine-layout animate-in">
        <aside class="refine-sidebar">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);padding:4px 6px;">
            Select Solution to Develop
          </div>
          ${session.solutions
            .map(
              (s) => `
            <button class="refine-idea-btn ${s.id === sol.id ? 'active' : ''}" data-pick-refine-sol="${s.id}">
              <div style="font-size:11px;font-weight:700;color:var(--accent-text);margin-bottom:3px;">${escapeHtml(s.approach)}</div>
              <div style="font-weight:700;font-size:13.5px;">${escapeHtml(s.name)}</div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${s.refinements?.length || 0} log entries</div>
            </button>
          `
            )
            .join('')}
        </aside>

        <section class="refine-workspace">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;border-bottom:1px solid var(--border-subtle);padding-bottom:14px;">
            <div>
              <span class="badge ${approachBadgeClass(sol.approach)}">${escapeHtml(sol.approach)}</span>
              <h2 style="font-size:20px;margin-top:6px;">${escapeHtml(sol.name)}</h2>
              <p style="font-size:13.5px;color:var(--text-secondary);margin-top:4px;">${escapeHtml(sol.overview)}</p>
            </div>
            <button class="btn btn-secondary btn-sm" id="viewFullSpecBtn">
              <i data-lucide="file-text"></i>
              <span>View Idea Spec</span>
            </button>
          </div>

          <div>
            <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">
              Refinement &amp; Challenge Actions
            </div>
            <div class="refine-actions-grid">
              ${REFINE_ACTIONS.map(
                (act) => `
                <button
                  class="refine-action-chip"
                  data-refine-action="${act.id}"
                  data-refine-label="${escapeHtml(act.label)}"
                  style="${act.id === 'challenge' ? 'border-color:#fca5a5;background:#fff5f5;color:#991b1b;' : ''}"
                >
                  <i data-lucide="${act.icon}" style="width:14px;height:14px;"></i>
                  <span>${escapeHtml(act.label)}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div class="chat-history" id="refineChatHistory">
            ${
              (sol.refinements || []).length === 0
                ? `<div style="text-align:center;color:var(--text-muted);padding:34px 16px;">
                    Click any refinement action above (such as <strong>Challenge My Idea</strong> or <strong>Create a Prototype Roadmap</strong>) or ask a custom question below. All turns are saved to this idea's history.
                  </div>`
                : sol.refinements
                    .map(
                      (m) => `
                  <div class="chat-msg ${m.role === 'user' ? 'user' : 'ai'}">
                    <div class="chat-msg-meta">
                      ${m.role === 'user' ? escapeHtml(m.actionLabel || 'You') : `MindMesh AI${m.isDemo ? ' (Demo Sample)' : ''}`} · ${escapeHtml(formatDate(m.at))}
                    </div>
                    <div>${escapeHtml(m.content)}</div>
                  </div>
                `
                    )
                    .join('')
            }
          </div>

          <div class="chat-composer">
            <input
              type="text"
              class="input"
              id="refinePromptInput"
              placeholder="Ask MindMesh to stress-test an assumption, narrow the MVP, or explore an edge case..."
            />
            <button class="btn btn-primary" id="sendRefineBtn">
              <i data-lucide="send"></i>
              <span>Refine</span>
            </button>
          </div>
        </section>
      </div>
    `;

    const chatEl = container.querySelector('#refineChatHistory');
    if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;

    container.querySelectorAll('[data-pick-refine-sol]').forEach((btn) => {
      btn.onclick = () => {
        activeRefineSolutionId = btn.dataset.pickRefineSol;
        renderRefineView(container, session, handlers);
      };
    });

    container.querySelector('#viewFullSpecBtn').onclick = () => {
      openModal({
        title: sol.name,
        bodyHtml: `
          <div class="solution-detail-grid">
            <div class="solution-block"><strong>Problem Addressed</strong>${escapeHtml(sol.problemAddressed)}</div>
            <div class="solution-block"><strong>Proposed Solution</strong>${escapeHtml(sol.proposedSolution)}</div>
            <div class="solution-block"><strong>Working Mechanism</strong>${escapeHtml(sol.workingMechanism)}</div>
            <div class="solution-block"><strong>Target Users</strong>${escapeHtml(sol.targetUsers)}</div>
            <div class="solution-block"><strong>Feasibility</strong>${escapeHtml(sol.feasibility)}</div>
            <div class="solution-block"><strong>Challenges</strong>${escapeHtml(sol.challenges)}</div>
            <div class="solution-block"><strong>Uniqueness</strong>${escapeHtml(sol.uniqueness)}</div>
          </div>
        `
      });
    };

    container.querySelectorAll('[data-refine-action]').forEach((btn) => {
      btn.onclick = () => {
        const actionId = btn.dataset.refineAction;
        const actionLabel = btn.dataset.refineLabel;

        if (actionId === 'combine') {
          const others = session.solutions.filter((s) => s.id !== sol.id);
          if (!others.length) {
            showToast('Generate at least 2 solutions first to combine ideas.', 'warning');
            return;
          }
          openModal({
            title: `Combine "${sol.name}" with...`,
            bodyHtml: `
              <p style="font-size:13.5px;color:var(--text-secondary);margin-bottom:12px;">Pick another solution from this session to synthesize a hybrid concept:</p>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${others
                  .map(
                    (o) => `
                  <button class="refine-idea-btn" data-combine-target="${o.id}">
                    <div style="font-weight:700;">${escapeHtml(o.name)}</div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${escapeHtml(o.overview)}</div>
                  </button>
                `
                  )
                  .join('')}
              </div>
            `,
            onMount: ({ bodyEl, close }) => {
              bodyEl.querySelectorAll('[data-combine-target]').forEach((pick) => {
                pick.onclick = () => {
                  const partner = session.solutions.find((x) => x.id === pick.dataset.combineTarget);
                  close();
                  handlers.onRefineSolution({
                    solution: sol,
                    actionId,
                    actionLabel,
                    userMessage: `Combine with "${partner.name}"`,
                    partnerSolution: partner
                  });
                };
              });
            }
          });
          return;
        }

        handlers.onRefineSolution({
          solution: sol,
          actionId,
          actionLabel,
          userMessage: `Run action: ${actionLabel}`
        });
      };
    });

    const inputEl = container.querySelector('#refinePromptInput');
    const sendCustom = () => {
      const msg = (inputEl.value || '').trim();
      if (!msg) {
        showToast('Enter a question or refinement instruction first.', 'warning');
        return;
      }
      inputEl.value = '';
      handlers.onRefineSolution({
        solution: sol,
        actionId: 'custom',
        actionLabel: 'Custom Refinement',
        userMessage: msg
      });
    };
    container.querySelector('#sendRefineBtn').onclick = sendCustom;
    inputEl.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendCustom();
      }
    };

    refreshIcons(container);
  }

  function setActiveRefineSolution(id) {
    activeRefineSolutionId = id;
  }

  global.MindMeshAnalysis = {
    renderConnectView,
    renderProblemsView,
    renderInnovateView,
    renderRefineView,
    setActiveRefineSolution
  };
})(window);
