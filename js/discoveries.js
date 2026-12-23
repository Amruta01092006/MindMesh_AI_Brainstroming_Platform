/* ==========================================================================
   MindMesh Creative Studio — Saved Discoveries, Favorites, Journal & Compare
   ========================================================================== */

(function (global) {
  const { escapeHtml, formatDate, refreshIcons, showToast, openModal, confirmDialog, downloadJson, exportDiscoveryPdf } =
    global.MindMeshUtils;

  const selectedForExport = new Set();
  let searchQuery = '';

  function renderDiscoveriesView(container, state, { favoritesOnly = false, handlers }) {
    const allSessions = state.sessions || [];
    const baseList = favoritesOnly ? allSessions.filter((s) => s.favorite) : allSessions;
    const filtered = baseList.filter((s) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        (s.thoughts || []).some((t) => t.text.toLowerCase().includes(q)) ||
        (s.problems || []).some((p) => p.statement.toLowerCase().includes(q)) ||
        (s.solutions || []).some((sol) => sol.name.toLowerCase().includes(q))
      );
    });

    const totalCompareCandidates = allSessions.reduce((acc, s) => acc + (s.solutions?.length || 0), 0);

    container.innerHTML = `
      <div class="animate-in">
        <div class="analysis-header-bar">
          <div>
            <h1 style="font-size:26px;">${favoritesOnly ? 'Favorite Discoveries' : 'My Discoveries & Discovery Journal'}</h1>
            <p style="color:var(--text-secondary);font-size:14px;margin-top:4px;">
              ${
                favoritesOnly
                  ? 'Starred brainstorming sessions and breakthroughs you want close at hand.'
                  : 'Complete brainstorming sessions, preserved original thoughts, problem discoveries, solutions, and refinement logs.'
              }
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-secondary btn-sm" id="compareAllSolutionsBtn" ${totalCompareCandidates < 2 ? 'disabled' : ''}>
              <i data-lucide="columns-2"></i>
              <span>Compare Solutions</span>
            </button>
            <button class="btn btn-secondary btn-sm" id="exportSelectedJsonBtn">
              <i data-lucide="file-json"></i>
              <span>Export JSON${selectedForExport.size ? ` (${selectedForExport.size})` : ''}</span>
            </button>
            <button class="btn btn-primary btn-sm" id="exportSelectedPdfBtn">
              <i data-lucide="file-down"></i>
              <span>Export PDF${selectedForExport.size ? ` (${selectedForExport.size})` : ''}</span>
            </button>
          </div>
        </div>

        <div class="surface-card" style="padding:12px 16px;margin-bottom:18px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">
          <div style="position:relative;flex:1;min-width:220px;max-width:460px;">
            <input type="text" class="input" id="discoverySearchInput" value="${escapeHtml(searchQuery)}" placeholder="Search sessions, thoughts, problems, or ideas..." />
          </div>
          <div style="display:flex;gap:8px;align-items:center;font-size:13px;color:var(--text-muted);">
            <span>${filtered.length} session(s)</span>
            ${
              selectedForExport.size
                ? `<button class="btn btn-ghost btn-sm" id="clearSelectionBtn">Clear selection (${selectedForExport.size})</button>`
                : '<span>Select checkboxes to export specific discoveries</span>'
            }
          </div>
        </div>

        ${
          filtered.length === 0
            ? `<div class="empty-state">
                <div class="empty-icon"><i data-lucide="${favoritesOnly ? 'heart' : 'book-open'}"></i></div>
                <h3>${favoritesOnly ? 'No favorite discoveries yet' : 'No matching discoveries found'}</h3>
                <p>${favoritesOnly ? 'Click the heart icon on any brainstorming session to bookmark it here.' : 'Start a new brainstorming session or adjust your search query.'}</p>
                <button class="btn btn-primary" id="newFromDiscoveriesBtn">Start New Session</button>
              </div>`
            : `<div class="sessions-grid" style="grid-template-columns:repeat(auto-fill, minmax(330px, 1fr));">
                ${filtered.map((s) => renderDiscoveryCard(s)).join('')}
              </div>`
        }
      </div>
    `;

    bindDiscoveriesEvents(container, state, { favoritesOnly, filtered, handlers });
    refreshIcons(container);
  }

  function renderDiscoveryCard(s) {
    const isChecked = selectedForExport.has(s.id);
    const totalRefinements = (s.solutions || []).reduce((n, sol) => n + (sol.refinements?.length || 0), 0);

    return `
      <article class="session-card">
        <div class="session-card-top">
          <label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;flex:1;">
            <input type="checkbox" class="export-select-cb" data-sess-id="${s.id}" ${isChecked ? 'checked' : ''} style="margin-top:4px;width:16px;height:16px;accent-color:var(--accent);" />
            <div>
              <div class="session-card-title">${escapeHtml(s.title)}</div>
              <div class="session-meta" style="margin-top:4px;">
                <span class="badge badge-neutral" style="padding:2px 8px;font-size:11px;">${escapeHtml(s.mode)}</span>
                ${s.savedToJournal ? '<span class="badge badge-purple" style="padding:2px 8px;font-size:11px;">Journal</span>' : ''}
                ${s.isSample ? '<span class="badge badge-warning" style="padding:2px 8px;font-size:11px;">Sample</span>' : ''}
              </div>
            </div>
          </label>
          <div style="display:flex;gap:2px;">
            <button class="icon-btn ${s.favorite ? 'active' : ''}" data-fav-sess="${s.id}" title="Favorite discovery">
              <i data-lucide="heart"></i>
            </button>
            <button class="icon-btn" data-rename-sess="${s.id}" title="Rename discovery">
              <i data-lucide="pencil"></i>
            </button>
            <button class="icon-btn" data-delete-sess="${s.id}" title="Delete discovery">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </div>

        <div class="session-meta">
          <span>${s.thoughts.length} thought${s.thoughts.length === 1 ? '' : 's'}</span>
          <span>·</span>
          <span>${s.problems.length} problem${s.problems.length === 1 ? '' : 's'}</span>
          <span>·</span>
          <span>${s.solutions.length} solution${s.solutions.length === 1 ? '' : 's'}</span>
          <span>·</span>
          <span>${totalRefinements} refinement${totalRefinements === 1 ? '' : 's'}</span>
        </div>

        <div class="session-preview-pills">
          ${(s.thoughts || [])
            .slice(0, 3)
            .map((t) => `<span class="thought-chip">${escapeHtml(t.text)}</span>`)
            .join('')}
        </div>

        ${
          s.problems?.[0]
            ? `<div style="font-size:12.8px;color:var(--text-secondary);background:var(--bg-canvas);padding:10px 12px;border-radius:10px;border:1px solid var(--border-subtle);">
                <strong style="color:var(--text-primary);">Core Problem:</strong> ${escapeHtml(s.problems[0].statement)}
              </div>`
            : ''
        }

        <div class="session-card-actions">
          <span style="font-size:11.5px;color:var(--text-muted);">Updated ${escapeHtml(formatDate(s.updatedAt))}</span>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-secondary btn-sm" data-journal-sess="${s.id}">Journal</button>
            <button class="btn btn-primary btn-sm" data-open-sess="${s.id}">Reopen</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindDiscoveriesEvents(container, state, { favoritesOnly, filtered, handlers }) {
    container.querySelector('#discoverySearchInput')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderDiscoveriesView(container, state, { favoritesOnly, handlers });
      const inp = container.querySelector('#discoverySearchInput');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });

    container.querySelector('#newFromDiscoveriesBtn')?.addEventListener('click', () => handlers.onNewSession());
    container.querySelector('#clearSelectionBtn')?.addEventListener('click', () => {
      selectedForExport.clear();
      renderDiscoveriesView(container, state, { favoritesOnly, handlers });
    });

    container.querySelectorAll('.export-select-cb').forEach((cb) => {
      cb.onchange = () => {
        if (cb.checked) selectedForExport.add(cb.dataset.sessId);
        else selectedForExport.delete(cb.dataset.sessId);
        renderDiscoveriesView(container, state, { favoritesOnly, handlers });
      };
    });

    const getExportTargets = () => {
      if (selectedForExport.size > 0) {
        return state.sessions.filter((s) => selectedForExport.has(s.id));
      }
      return filtered;
    };

    container.querySelector('#exportSelectedJsonBtn')?.addEventListener('click', () => {
      const targets = getExportTargets();
      if (!targets.length) {
        showToast('No sessions selected to export.', 'warning');
        return;
      }
      downloadJson(`mindmesh-discoveries-${new Date().toISOString().slice(0, 10)}.json`, targets);
      showToast(`Exported ${targets.length} discovery session(s) as JSON.`, 'success');
    });

    container.querySelector('#exportSelectedPdfBtn')?.addEventListener('click', () => {
      const targets = getExportTargets();
      if (!targets.length) {
        showToast('No sessions selected to export.', 'warning');
        return;
      }
      exportDiscoveryPdf(targets);
    });

    container.querySelector('#compareAllSolutionsBtn')?.addEventListener('click', () => {
      openCompareModal(state);
    });

    container.querySelectorAll('[data-open-sess]').forEach((btn) => {
      btn.onclick = () => handlers.onOpenSession(btn.dataset.openSess);
    });

    container.querySelectorAll('[data-journal-sess]').forEach((btn) => {
      btn.onclick = () => {
        const s = state.sessions.find((x) => x.id === btn.dataset.journalSess);
        if (s) openJournalModal(s, handlers);
      };
    });

    container.querySelectorAll('[data-fav-sess]').forEach((btn) => {
      btn.onclick = () => {
        const s = state.sessions.find((x) => x.id === btn.dataset.favSess);
        if (!s) return;
        s.favorite = !s.favorite;
        handlers.onPersist();
        renderDiscoveriesView(container, state, { favoritesOnly, handlers });
      };
    });

    container.querySelectorAll('[data-rename-sess]').forEach((btn) => {
      btn.onclick = () => {
        const s = state.sessions.find((x) => x.id === btn.dataset.renameSess);
        if (!s) return;
        openRenameModal(s, () => {
          handlers.onPersist();
          renderDiscoveriesView(container, state, { favoritesOnly, handlers });
        });
      };
    });

    container.querySelectorAll('[data-delete-sess]').forEach((btn) => {
      btn.onclick = async () => {
        const s = state.sessions.find((x) => x.id === btn.dataset.deleteSess);
        if (!s) return;
        const ok = await confirmDialog({
          title: 'Delete Discovery Session?',
          message: `Permanently delete "${s.title}" along with its ${s.thoughts.length} thought cards, analysis, problems, and solutions?`
        });
        if (!ok) return;
        state.sessions = state.sessions.filter((x) => x.id !== s.id);
        selectedForExport.delete(s.id);
        if (state.activeSessionId === s.id) {
          state.activeSessionId = state.sessions[0]?.id || null;
        }
        handlers.onPersist();
        showToast('Session deleted.', 'success');
        renderDiscoveriesView(container, state, { favoritesOnly, handlers });
      };
    });
  }

  function openRenameModal(session, onDone) {
    openModal({
      title: 'Rename Discovery Session',
      bodyHtml: `
        <label class="field-label" for="renameSessInput">Session Title</label>
        <input type="text" class="input" id="renameSessInput" value="${escapeHtml(session.title)}" />
      `,
      footerHtml: `
        <button class="btn btn-secondary" id="renameCancelBtn">Cancel</button>
        <button class="btn btn-primary" id="renameSaveBtn">Save Name</button>
      `,
      onMount: ({ bodyEl, footerEl, close }) => {
        const inp = bodyEl.querySelector('#renameSessInput');
        inp.focus();
        inp.select();
        footerEl.querySelector('#renameCancelBtn').onclick = close;
        footerEl.querySelector('#renameSaveBtn').onclick = () => {
          const next = inp.value.trim();
          if (!next) {
            showToast('Session title cannot be empty.', 'warning');
            return;
          }
          session.title = next;
          session.updatedAt = Date.now();
          close();
          onDone();
          showToast('Session renamed.', 'success');
        };
      }
    });
  }

  function openJournalModal(session, handlers) {
    openModal({
      title: `Discovery Journal — ${session.title}`,
      wide: true,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <span class="badge badge-purple">Mode: ${escapeHtml(session.mode)}</span>
            <span class="badge badge-neutral">${session.thoughts.length} Original Thoughts</span>
            <span class="badge badge-neutral">${session.problems.length} Problems</span>
            <span class="badge badge-neutral">${session.solutions.length} Solutions</span>
          </div>

          <div>
            <h4 style="margin-bottom:8px;">Original Thought Cards</h4>
            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:10px;">
              ${session.thoughts
                .map(
                  (t) => `<div class="thought-card pastel-${escapeHtml(t.color || 'lavender')}" style="position:relative;width:100%;">
                    <div class="thought-card-body">${escapeHtml(t.text)}</div>
                  </div>`
                )
                .join('') || '<p style="color:var(--text-muted);">No thoughts recorded.</p>'}
            </div>
          </div>

          ${
            session.analysis
              ? `<div>
                  <h4 style="margin-bottom:6px;">Connect Summary ${session.analysis.isDemo ? '<span class="badge badge-warning">Demo Sample</span>' : ''}</h4>
                  <p style="color:var(--text-secondary);">${escapeHtml(session.analysis.summary)}</p>
                </div>`
              : ''
          }

          ${
            session.problems.length
              ? `<div>
                  <h4 style="margin-bottom:8px;">Discovered Problems</h4>
                  ${session.problems
                    .map(
                      (p) => `<div class="connected-item">
                        <h4>${escapeHtml(p.statement)}</h4>
                        <p><strong>Root Causes:</strong> ${escapeHtml(p.rootCauses)}</p>
                        <p style="margin-top:4px;"><strong>Opportunities:</strong> ${escapeHtml(p.potentialOpportunities)}</p>
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }

          ${
            session.solutions.length
              ? `<div>
                  <h4 style="margin-bottom:8px;">Solutions &amp; Refinement History</h4>
                  ${session.solutions
                    .map(
                      (sol) => `<div class="connected-item">
                        <h4>${escapeHtml(sol.name)} <span class="badge badge-neutral">${escapeHtml(sol.approach)}</span></h4>
                        <p>${escapeHtml(sol.overview)}</p>
                        ${
                          sol.refinements?.length
                            ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-subtle);font-size:12.5px;">
                                <strong>Refinement Turns (${sol.refinements.length}):</strong>
                                <ul style="margin:4px 0 0 18px;">
                                  ${sol.refinements
                                    .slice(-4)
                                    .map((r) => `<li><strong>${escapeHtml(r.role === 'user' ? r.actionLabel || 'User' : 'AI')}:</strong> ${escapeHtml(r.content.slice(0, 220))}${r.content.length > 220 ? '…' : ''}</li>`)
                                    .join('')}
                                </ul>
                              </div>`
                            : ''
                        }
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" id="journalPdfBtn">Export PDF</button>
        <button class="btn btn-secondary" id="journalJsonBtn">Export JSON</button>
        <button class="btn btn-primary" id="journalReopenBtn">Continue in Studio</button>
      `,
      onMount: ({ footerEl, close }) => {
        footerEl.querySelector('#journalPdfBtn').onclick = () => exportDiscoveryPdf([session]);
        footerEl.querySelector('#journalJsonBtn').onclick = () => downloadJson(`${session.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`, session);
        footerEl.querySelector('#journalReopenBtn').onclick = () => {
          close();
          handlers.onOpenSession(session.id);
        };
      }
    });
  }

  function openCompareModal(stateOrSession) {
    const sessions = stateOrSession.sessions ? stateOrSession.sessions : [stateOrSession];
    const items = [];
    sessions.forEach((s) => {
      (s.solutions || []).forEach((sol) => {
        items.push({ sessionTitle: s.title, sol });
      });
    });

    if (items.length < 2) {
      showToast('Need at least 2 generated solutions to compare side-by-side.', 'warning');
      return;
    }

    const picked = items.slice(0, 4);
    openModal({
      title: 'Compare Generated Solutions',
      wide: true,
      bodyHtml: `
        <p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">Comparing ${picked.length} solution(s) across core evaluation criteria.</p>
        <div class="compare-table-wrap">
          <table class="compare-table">
            <thead>
              <tr>
                <th style="min-width:140px;">Criterion</th>
                ${picked
                  .map(
                    ({ sessionTitle, sol }) => `
                  <th>
                    <div style="font-size:11px;color:var(--accent-text);margin-bottom:3px;">${escapeHtml(sol.approach)}</div>
                    <div>${escapeHtml(sol.name)}</div>
                    <div style="font-size:11px;color:var(--text-muted);font-weight:500;margin-top:3px;">${escapeHtml(sessionTitle)}</div>
                  </th>
                `
                  )
                  .join('')}
              </tr>
            </thead>
            <tbody>
              ${renderCompareRow('Overview', picked, (sol) => sol.overview)}
              ${renderCompareRow('Problem Addressed', picked, (sol) => sol.problemAddressed)}
              ${renderCompareRow('Working Mechanism', picked, (sol) => sol.workingMechanism)}
              ${renderCompareRow('Target Users', picked, (sol) => sol.targetUsers)}
              ${renderCompareRow('Feasibility', picked, (sol) => sol.feasibility)}
              ${renderCompareRow('Challenges & Limits', picked, (sol) => sol.challenges)}
              ${renderCompareRow('What Makes It Different', picked, (sol) => sol.uniqueness)}
            </tbody>
          </table>
        </div>
      `
    });
  }

  function renderCompareRow(label, picked, getter) {
    return `
      <tr>
        <td><strong>${escapeHtml(label)}</strong></td>
        ${picked.map(({ sol }) => `<td>${escapeHtml(getter(sol) || '—')}</td>`).join('')}
      </tr>
    `;
  }

  global.MindMeshDiscoveries = {
    renderDiscoveriesView,
    openJournalModal,
    openCompareModal,
    openRenameModal
  };
})(window);
