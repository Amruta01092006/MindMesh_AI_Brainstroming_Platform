/* =====================================================
   MindMesh — Collections Management & Rendering
   ===================================================== */

(function (global) {
  function getActiveIdeaIdsSet(state) {
    return new Set(
      (state.ideas || []).filter((i) => i.status === 'active').map((i) => i.id)
    );
  }

  function renderCollectionsOverview(state, containerEl) {
    const activeSet = getActiveIdeaIdsSet(state);
    const { escapeHtml } = global.MindMesh.Ideas;

    if (!state.collections || state.collections.length === 0) {
      containerEl.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-illustration">📁</div>
          <h3>No collections yet</h3>
          <p>Group ideas around a project or goal — like Placement Preparation or Startup Ideas.</p>
        </div>
      `;
      return;
    }

    containerEl.innerHTML = state.collections.map((col) => {
      const validCount = (col.ideaIds || []).filter((id) => activeSet.has(id)).length;
      return `
        <article class="collection-card color-${escapeHtml(col.color || 'purple')}" data-col-id="${col.id}">
          <div class="collection-card-header">
            <h3>${escapeHtml(col.name)}</h3>
            <span class="collection-count">${validCount} ${validCount === 1 ? 'idea' : 'ideas'}</span>
          </div>
          <p class="idea-desc">${escapeHtml(col.description || 'No description added.')}</p>
          <div class="collection-card-footer">
            <button class="btn btn-secondary btn-sm" data-col-action="open" data-col-id="${col.id}">Open</button>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-ghost btn-sm" data-col-action="edit" data-col-id="${col.id}">Edit</button>
              <button class="btn btn-danger-outline btn-sm" data-col-action="delete" data-col-id="${col.id}">Delete</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderCollectionDetail(state, collectionId, heroEl, gridEl) {
    const { escapeHtml, renderIdeaCard } = global.MindMesh.Ideas;
    const col = (state.collections || []).find((c) => c.id === collectionId);
    if (!col) return false;

    const ideasInCol = (col.ideaIds || [])
      .map((id) => state.ideas.find((i) => i.id === id && i.status === 'active'))
      .filter(Boolean);

    heroEl.className = 'collection-hero color-' + (col.color || 'purple');
    heroEl.innerHTML = `
      <div>
        <span class="cat-badge">${ideasInCol.length} ${ideasInCol.length === 1 ? 'Idea' : 'Ideas'}</span>
        <h2 style="margin-top:8px;">${escapeHtml(col.name)}</h2>
        <p class="section-desc">${escapeHtml(col.description || 'Organize related ideas together.')}</p>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="btn btn-secondary btn-sm" data-col-action="edit" data-col-id="${col.id}">Rename / Edit</button>
        <button class="btn btn-danger-outline btn-sm" data-col-action="delete" data-col-id="${col.id}">Delete Collection</button>
      </div>
    `;

    if (ideasInCol.length === 0) {
      gridEl.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-illustration">✦</div>
          <h3>This collection is empty</h3>
          <p>Add existing ideas to group them under ${escapeHtml(col.name)}.</p>
        </div>
      `;
    } else {
      gridEl.innerHTML = ideasInCol
        .map((idea) => renderIdeaCard(idea, state, { collectionId: col.id }))
        .join('');
    }
    return true;
  }

  function getCollectionsForIdea(state, ideaId) {
    return (state.collections || []).filter((c) => (c.ideaIds || []).includes(ideaId));
  }

  global.MindMesh = global.MindMesh || {};
  global.MindMesh.Collections = {
    renderCollectionsOverview,
    renderCollectionDetail,
    getCollectionsForIdea
  };
})(window);
