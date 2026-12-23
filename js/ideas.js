/* =====================================================
   MindMesh — Idea Cards, Modals & Management Actions
   ===================================================== */

(function (global) {
  function escapeHtml(str) {
    return (str || '').toString()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function parseTags(raw) {
    if (!raw) return [];
    const tokens = raw.split(/[,\s]+/)
      .map((t) => t.replace(/^#+/, '').trim())
      .filter(Boolean);
    return Array.from(new Set(tokens)).slice(0, 8);
  }

  function getConnectedIdeas(state, ideaId) {
    const out = [];
    (state.connections || []).forEach((conn) => {
      if (conn.sourceId === ideaId) {
        const target = state.ideas.find((i) => i.id === conn.targetId && i.status !== 'trash');
        if (target) out.push({ connection: conn, idea: target });
      } else if (conn.targetId === ideaId) {
        const source = state.ideas.find((i) => i.id === conn.sourceId && i.status !== 'trash');
        if (source) out.push({ connection: conn, idea: source });
      }
    });
    return out;
  }

  function countConnectedUniqueIdeas(state) {
    const activeIds = new Set(
      (state.ideas || []).filter((i) => i.status === 'active').map((i) => i.id)
    );
    const linked = new Set();
    (state.connections || []).forEach((c) => {
      if (activeIds.has(c.sourceId) && activeIds.has(c.targetId)) {
        linked.add(c.sourceId);
        linked.add(c.targetId);
      }
    });
    return linked.size;
  }

  function renderIdeaCard(idea, state, options) {
    const opts = options || {};
    const isTrash = idea.status === 'trash';
    const isArchived = idea.status === 'archived';
    const linksCount = getConnectedIdeas(state, idea.id).length;
    const priorityLabel = idea.priority || 'medium';

    const tagsHtml = (idea.tags || []).length
      ? `<div class="idea-tags">${idea.tags.map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}</div>`
      : '';

    const actionsHtml = isTrash
      ? `<div class="trash-card-actions">
           <button class="btn btn-secondary btn-sm" data-action="restore" data-id="${idea.id}">Restore</button>
           <button class="btn btn-danger-outline btn-sm" data-action="delete-forever" data-id="${idea.id}">Delete Permanently</button>
         </div>`
      : `<div class="card-actions">
           <button class="card-icon-btn ${idea.favorite ? 'fav-active' : ''}" data-action="toggle-fav" data-id="${idea.id}" title="${idea.favorite ? 'Remove from Favorites' : 'Add to Favorites'}" aria-label="Toggle favorite">
             <svg viewBox="0 0 24 24" width="17" height="17" fill="${idea.favorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
           </button>
           <div class="card-menu-wrap">
             <button class="card-icon-btn" data-action="toggle-menu" data-id="${idea.id}" title="More actions" aria-label="More actions">
               <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
             </button>
             <div class="card-dropdown" hidden>
               <button class="dropdown-item" data-action="view" data-id="${idea.id}">View Details</button>
               <button class="dropdown-item" data-action="edit" data-id="${idea.id}">Edit Idea</button>
               <button class="dropdown-item" data-action="toggle-fav" data-id="${idea.id}">${idea.favorite ? 'Remove Favorite' : 'Add to Favorites'}</button>
               <button class="dropdown-item" data-action="connect" data-id="${idea.id}">Connect to Another Idea</button>
               <button class="dropdown-item" data-action="move-collection" data-id="${idea.id}">Move to Collection</button>
               ${opts.collectionId ? `<button class="dropdown-item" data-action="remove-from-collection" data-id="${idea.id}" data-collection-id="${opts.collectionId}">Remove from Collection</button>` : ''}
               <button class="dropdown-item" data-action="${isArchived ? 'unarchive' : 'archive'}" data-id="${idea.id}">${isArchived ? 'Restore to Workspace' : 'Archive'}</button>
               <button class="dropdown-item danger" data-action="trash" data-id="${idea.id}">Delete</button>
             </div>
           </div>
         </div>`;

    return `
      <article class="idea-card color-${escapeHtml(idea.color || 'purple')}" data-idea-id="${idea.id}">
        <div class="idea-card-top">
          <div class="idea-badges">
            <span class="cat-badge">${escapeHtml(idea.category || 'Random Thoughts')}</span>
            <span class="priority-pill priority-${escapeHtml(priorityLabel)}">${escapeHtml(priorityLabel)}</span>
          </div>
          ${!isTrash ? actionsHtml : ''}
        </div>
        <h3 class="idea-title" data-action="view" data-id="${idea.id}">${escapeHtml(idea.title)}</h3>
        <p class="idea-desc" data-action="view" data-id="${idea.id}">${escapeHtml(idea.description)}</p>
        ${tagsHtml}
        ${isTrash ? actionsHtml : ''}
        <div class="idea-footer">
          <span>${formatDate(idea.createdAt)}</span>
          ${linksCount > 0 ? `<span class="idea-links-count" title="Connected ideas">🔗 ${linksCount} linked</span>` : '<span></span>'}
        </div>
      </article>
    `;
  }

  global.MindMesh = global.MindMesh || {};
  global.MindMesh.Ideas = {
    escapeHtml,
    formatDate,
    parseTags,
    getConnectedIdeas,
    countConnectedUniqueIdeas,
    renderIdeaCard
  };
})(window);
