/* =====================================================
   MindMesh — Main Application Controller
   ===================================================== */

(function (global) {
  const { Storage, Search, Ideas, Collections, MindMapController } = global.MindMesh;

  let state = Storage.loadState();
  let currentView = 'workspace';
  let activeCollectionId = null;
  let searchQuery = '';
  let filterPill = 'all';
  let categoryFilter = 'all';
  let sortBy = state.settings.defaultSort || 'newest';
  let viewMode = state.settings.defaultView || 'grid';
  let quoteIndex = 0;
  let promptIndex = 0;

  let pickerContext = null; // { mode: 'collection' | 'mindmap', targetId: string, mapObj?: object }
  let connectSourceIdeaId = null;
  let moveColIdeaId = null;
  let detailIdeaId = null;

  let mindMapCtrl = null;

  // -----------------------------------------------------
  // Toast Notifications & Persistence Helpers
  // -----------------------------------------------------
  function toast(message, type) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function persistSilent() {
    Storage.saveState(state);
    updateStatsAndBadges();
  }

  function persist(message, type) {
    Storage.saveState(state);
    updateStatsAndBadges();
    if (message) toast(message, type || 'success');
  }

  // -----------------------------------------------------
  // Theme, Density, Sidebar & Profile
  // -----------------------------------------------------
  function applyPreferences() {
    const s = state.settings;
    document.documentElement.setAttribute('data-theme', s.theme === 'dark' ? 'dark' : 'light');
    document.body.classList.toggle('density-compact', s.density === 'compact');
    document.body.classList.toggle('density-comfortable', s.density !== 'compact');

    const shell = document.getElementById('appShell');
    shell.classList.toggle('sidebar-collapsed', !!s.sidebarCollapsed);

    // Profile name & initials
    const displayName = (s.userName || 'Creative Mind').trim() || 'Creative Mind';
    const initials = displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'CM';
    document.getElementById('sidebarUserName').textContent = displayName;
    document.getElementById('sidebarAvatar').textContent = initials;
    document.getElementById('headerProfileBtn').textContent = initials;

    // Settings controls sync
    document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-theme-opt') === s.theme);
    });
    document.querySelectorAll('[data-density-opt]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-density-opt') === s.density);
    });
    document.getElementById('settingDefaultColor').value = s.defaultColor || 'purple';
    document.getElementById('settingDefaultSort').value = s.defaultSort || 'newest';
    document.getElementById('settingDefaultView').value = s.defaultView || 'grid';
    document.getElementById('settingUserName').value = displayName;

    // View mode toggle sync
    document.getElementById('viewGridBtn').classList.toggle('active', viewMode === 'grid');
    document.getElementById('viewListBtn').classList.toggle('active', viewMode === 'list');
    document.getElementById('ideasGrid').classList.toggle('list-view', viewMode === 'list');
  }

  // -----------------------------------------------------
  // Statistics & Badges
  // -----------------------------------------------------
  function updateStatsAndBadges() {
    const activeIdeas = state.ideas.filter((i) => i.status === 'active');
    const favCount = activeIdeas.filter((i) => i.favorite).length;
    const trashCount = state.ideas.filter((i) => i.status === 'trash').length;
    const colCount = state.collections.length;
    const connectedCount = Ideas.countConnectedUniqueIdeas(state);
    const discoverCount = Search.findSuggestedConnections(state).length;

    document.getElementById('statTotalIdeas').textContent = activeIdeas.length;
    document.getElementById('statFavorites').textContent = favCount;
    document.getElementById('statCollections').textContent = colCount;
    document.getElementById('statConnected').textContent = connectedCount;

    document.getElementById('badgeAllIdeas').textContent = activeIdeas.length;
    document.getElementById('badgeFavorites').textContent = favCount;
    document.getElementById('badgeCollections').textContent = colCount;
    document.getElementById('badgeTrash').textContent = trashCount;
    document.getElementById('badgeDiscover').textContent = discoverCount;
  }

  // -----------------------------------------------------
  // Category Dropdowns
  // -----------------------------------------------------
  function populateCategoryDropdowns() {
    const cats = Storage.getAllCategories(state);
    const filterSel = document.getElementById('categoryFilterSelect');
    const currentFilterVal = filterSel.value || 'all';

    filterSel.innerHTML = '<option value="all">All Categories</option>' +
      cats.map((c) => `<option value="${Ideas.escapeHtml(c)}">${Ideas.escapeHtml(c)}</option>`).join('');
    filterSel.value = cats.includes(currentFilterVal) ? currentFilterVal : 'all';

    const formSel = document.getElementById('ideaCategorySelect');
    const prevFormVal = formSel.value;
    formSel.innerHTML = cats
      .map((c) => `<option value="${Ideas.escapeHtml(c)}">${Ideas.escapeHtml(c)}</option>`)
      .join('');
    if (prevFormVal && cats.includes(prevFormVal)) {
      formSel.value = prevFormVal;
    }
  }

  // -----------------------------------------------------
  // Navigation & Section Rendering
  // -----------------------------------------------------
  const VIEW_HEADERS = {
    workspace: ['Your mind, your universe.', 'Capture thoughts. Connect ideas. Create something amazing.'],
    'all-ideas': ['All Ideas', 'Every saved thought in one searchable visual library.'],
    favorites: ['Favorites', 'Your starred and most inspiring ideas at a glance.'],
    collections: ['My Collections', 'Group related ideas around shared goals and projects.'],
    mindmaps: ['Mind Maps', 'Arrange ideas spatially and map how your thoughts connect.'],
    discover: ['Discover Connections', 'Uncover hidden links across tags, categories, and keywords.'],
    archive: ['Archive', 'Quietly stored ideas kept out of your active workspace.'],
    trash: ['Trash', 'Deleted ideas stay safe here until you restore or permanently remove them.'],
    settings: ['Settings & Personalization', 'Tailor your MindMesh theme, defaults, and backups.']
  };

  function navigateTo(view) {
    currentView = view;
    if (view !== 'collections') {
      activeCollectionId = null;
    }

    document.querySelectorAll('#sidebarNav .nav-item, .sidebar-bottom .nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === view);
    });

    const [h, sub] = VIEW_HEADERS[view] || VIEW_HEADERS.workspace;
    document.getElementById('viewHeading').textContent = h;
    document.getElementById('viewSubheading').textContent = sub;

    // Toggle motivation strip only on workspace
    document.getElementById('motivationStrip').hidden = view !== 'workspace';

    // Hide all sections first
    document.getElementById('ideasViewSection').hidden = true;
    document.getElementById('collectionsViewSection').hidden = true;
    document.getElementById('mindmapsViewSection').hidden = true;
    document.getElementById('discoverViewSection').hidden = true;
    document.getElementById('settingsViewSection').hidden = true;

    // Close mobile drawer
    document.getElementById('appShell').classList.remove('sidebar-mobile-open');

    if (['workspace', 'all-ideas', 'favorites', 'archive', 'trash'].includes(view)) {
      document.getElementById('ideasViewSection').hidden = false;
      document.getElementById('statsGrid').hidden = view !== 'workspace';
      document.getElementById('controlsBar').hidden = view === 'trash';
      document.getElementById('trashBanner').hidden = view !== 'trash';
      renderIdeasView();
    } else if (view === 'collections') {
      document.getElementById('collectionsViewSection').hidden = false;
      renderCollectionsView();
    } else if (view === 'mindmaps') {
      document.getElementById('mindmapsViewSection').hidden = false;
      mindMapCtrl.render();
    } else if (view === 'discover') {
      document.getElementById('discoverViewSection').hidden = false;
      renderDiscoverView();
    } else if (view === 'settings') {
      document.getElementById('settingsViewSection').hidden = false;
      applyPreferences();
    }
  }

  function renderIdeasView() {
    const grid = document.getElementById('ideasGrid');
    const empty = document.getElementById('ideasEmptyState');
    const items = Search.filterAndSortIdeas(state, {
      view: currentView,
      query: currentView === 'trash' ? '' : searchQuery,
      filterPill,
      category: categoryFilter,
      sortBy
    });

    if (items.length === 0) {
      grid.innerHTML = '';
      empty.hidden = false;
      const titleEl = document.getElementById('emptyStateTitle');
      const descEl = document.getElementById('emptyStateDesc');
      const actBtn = document.getElementById('emptyStateActionBtn');

      if (currentView === 'trash') {
        titleEl.textContent = 'Trash is empty';
        descEl.textContent = 'Ideas you delete will appear here before permanent removal.';
        actBtn.hidden = true;
      } else if (currentView === 'archive') {
        titleEl.textContent = 'No archived ideas';
        descEl.textContent = 'Archive ideas when you want to declutter without deleting them.';
        actBtn.hidden = true;
      } else if (currentView === 'favorites') {
        titleEl.textContent = 'No favorite ideas yet';
        descEl.textContent = 'Click the heart icon on any idea card to bookmark it here.';
        actBtn.hidden = true;
      } else {
        titleEl.textContent = searchQuery ? 'No matching ideas found' : 'Your workspace is ready';
        descEl.textContent = searchQuery
          ? 'Try another search keyword or clear your filters.'
          : 'Click + Add New Idea to capture your first colorful thought.';
        actBtn.hidden = false;
      }
      return;
    }

    empty.hidden = true;
    grid.innerHTML = items.map((idea) => Ideas.renderIdeaCard(idea, state)).join('');
  }

  function renderCollectionsView() {
    const overviewEl = document.getElementById('collectionsGrid');
    const detailEl = document.getElementById('collectionDetailView');
    const backBtn = document.getElementById('backToCollectionsBtn');
    const heading = document.getElementById('collectionsHeading');
    const sub = document.getElementById('collectionsSubdesc');

    if (activeCollectionId) {
      const ok = Collections.renderCollectionDetail(
        state,
        activeCollectionId,
        document.getElementById('collectionHero'),
        document.getElementById('collectionIdeasGrid')
      );
      if (ok) {
        overviewEl.hidden = true;
        detailEl.hidden = false;
        backBtn.hidden = false;
        heading.textContent = 'Collection Details';
        sub.textContent = 'Ideas grouped together in this collection.';
        return;
      }
      activeCollectionId = null;
    }

    overviewEl.hidden = false;
    detailEl.hidden = true;
    backBtn.hidden = true;
    heading.textContent = 'My Collections';
    sub.textContent = 'Group related ideas around projects, goals, or themes.';
    Collections.renderCollectionsOverview(state, overviewEl);
  }

  function renderDiscoverView() {
    document.getElementById('creativePromptText').textContent =
      Storage.CREATIVE_PROMPTS[promptIndex % Storage.CREATIVE_PROMPTS.length];

    const listEl = document.getElementById('discoverSuggestionsList');
    const suggestions = Search.findSuggestedConnections(state);

    if (suggestions.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-illustration">✨</div>
          <h3>No new connection suggestions right now</h3>
          <p>Add more ideas with descriptive tags and notes, and MindMesh will automatically spot links between them.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = suggestions.map((s) => `
      <article class="suggestion-card">
        <span class="cat-badge" style="align-self:flex-start;">Potential Connection Found!</span>
        <div class="suggestion-pair">
          <span>${Ideas.escapeHtml(s.ideaA.title)}</span>
          <span class="suggestion-arrow">&harr;</span>
          <span>${Ideas.escapeHtml(s.ideaB.title)}</span>
        </div>
        <p class="suggestion-reason">Reason: ${Ideas.escapeHtml(s.reason)}</p>
        <div class="suggestion-actions">
          <button class="btn btn-primary btn-sm" data-discover-action="accept" data-a="${s.ideaA.id}" data-b="${s.ideaB.id}" data-key="${s.key}">Accept Connection</button>
          <button class="btn btn-ghost btn-sm" data-discover-action="ignore" data-key="${s.key}">Ignore Suggestion</button>
        </div>
      </article>
    `).join('');
  }

  function refreshCurrentView() {
    if (['workspace', 'all-ideas', 'favorites', 'archive', 'trash'].includes(currentView)) {
      renderIdeasView();
    } else if (currentView === 'collections') {
      renderCollectionsView();
    } else if (currentView === 'mindmaps') {
      mindMapCtrl.render();
    } else if (currentView === 'discover') {
      renderDiscoverView();
    }
  }

  // -----------------------------------------------------
  // Modal Helpers
  // -----------------------------------------------------
  function openModal(id) {
    document.getElementById(id).hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  function selectSwatch(containerId, color) {
    document.querySelectorAll('#' + containerId + ' .swatch').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-color') === color);
    });
  }

  function getSelectedSwatch(containerId) {
    const active = document.querySelector('#' + containerId + ' .swatch.active');
    return active ? active.getAttribute('data-color') : 'purple';
  }

  // -----------------------------------------------------
  // Add / Edit Idea Modal
  // -----------------------------------------------------
  function openIdeaModal(ideaOrPrefill) {
    populateCategoryDropdowns();
    const isEdit = ideaOrPrefill && ideaOrPrefill.id;

    document.getElementById('ideaModalTitle').textContent = isEdit ? 'Edit Idea' : 'Add New Idea';
    document.getElementById('saveIdeaSubmitBtn').textContent = isEdit ? 'Save Changes' : 'Save Idea';
    document.getElementById('ideaIdInput').value = isEdit ? ideaOrPrefill.id : '';

    const titleInput = document.getElementById('ideaTitleInput');
    const descInput = document.getElementById('ideaDescInput');
    titleInput.value = ideaOrPrefill ? (ideaOrPrefill.title || '') : '';
    descInput.value = ideaOrPrefill ? (ideaOrPrefill.description || '') : '';
    document.getElementById('ideaCategorySelect').value =
      (ideaOrPrefill && ideaOrPrefill.category) || Storage.getAllCategories(state)[0];
    document.getElementById('ideaPrioritySelect').value = (ideaOrPrefill && ideaOrPrefill.priority) || 'medium';
    document.getElementById('ideaTagsInput').value =
      ideaOrPrefill && Array.isArray(ideaOrPrefill.tags)
        ? ideaOrPrefill.tags.map((t) => '#' + t).join(', ')
        : '';

    selectSwatch(
      'ideaColorSwatches',
      (ideaOrPrefill && ideaOrPrefill.color) || state.settings.defaultColor || 'purple'
    );

    document.getElementById('ideaTitleError').textContent = '';
    document.getElementById('ideaDescError').textContent = '';
    document.getElementById('customCatRow').hidden = true;
    updateIdeaCharCounts();
    openModal('ideaModal');
    setTimeout(() => titleInput.focus(), 40);
  }

  function updateIdeaCharCounts() {
    const tLen = document.getElementById('ideaTitleInput').value.length;
    const dLen = document.getElementById('ideaDescInput').value.length;
    document.getElementById('titleCharCount').textContent = tLen + ' / 80';
    document.getElementById('descCharCount').textContent = dLen + ' / 600';
  }

  // -----------------------------------------------------
  // View Details, Connect & Move Collection Modals
  // -----------------------------------------------------
  function openDetailModal(ideaId) {
    const idea = state.ideas.find((i) => i.id === ideaId);
    if (!idea) return;
    detailIdeaId = ideaId;

    document.getElementById('detailBadges').innerHTML = `
      <span class="cat-badge">${Ideas.escapeHtml(idea.category)}</span>
      <span class="priority-pill priority-${Ideas.escapeHtml(idea.priority || 'medium')}">${Ideas.escapeHtml(idea.priority || 'medium')}</span>
    `;
    document.getElementById('detailTitle').textContent = idea.title;
    document.getElementById('detailDesc').textContent = idea.description;
    document.getElementById('detailTags').innerHTML = (idea.tags || [])
      .map((t) => `<span class="tag-chip">#${Ideas.escapeHtml(t)}</span>`)
      .join('');
    document.getElementById('detailMetaGrid').innerHTML = `
      <div><span>Created</span><strong>${Ideas.formatDate(idea.createdAt)}</strong></div>
      <div><span>Last Updated</span><strong>${Ideas.formatDate(idea.updatedAt || idea.createdAt)}</strong></div>
      <div><span>Status</span><strong style="text-transform:capitalize;">${Ideas.escapeHtml(idea.status)}</strong></div>
    `;

    const connected = Ideas.getConnectedIdeas(state, idea.id);
    const connBox = document.getElementById('detailConnectedChips');
    if (connected.length === 0) {
      connBox.innerHTML = '<span class="muted-hint">No connected ideas yet.</span>';
    } else {
      connBox.innerHTML = connected.map(({ connection, idea: other }) => `
        <span class="link-chip">
          ${Ideas.escapeHtml(other.title)}
          ${connection.label ? `<em style="font-weight:400;">(${Ideas.escapeHtml(connection.label)})</em>` : ''}
          <button type="button" data-unlink-conn="${connection.id}" title="Remove connection">&times;</button>
        </span>
      `).join('');
    }

    const cols = Collections.getCollectionsForIdea(state, idea.id);
    const colBox = document.getElementById('detailCollectionChips');
    colBox.innerHTML = cols.length
      ? cols.map((c) => `<span class="cat-badge">${Ideas.escapeHtml(c.name)}</span>`).join('')
      : '<span class="muted-hint">Not in any collection.</span>';

    openModal('detailModal');
  }

  function openConnectModal(ideaId) {
    const idea = state.ideas.find((i) => i.id === ideaId);
    if (!idea) return;
    const candidates = state.ideas.filter((i) => i.status === 'active' && i.id !== ideaId);
    if (candidates.length === 0) {
      toast('Add at least one more active idea to connect.', 'info');
      return;
    }

    connectSourceIdeaId = ideaId;
    document.getElementById('connectSourceName').textContent = idea.title;
    document.getElementById('connectTargetSelect').innerHTML = candidates
      .map((c) => `<option value="${c.id}">${Ideas.escapeHtml(c.title)} (${Ideas.escapeHtml(c.category)})</option>`)
      .join('');
    document.getElementById('connectReasonInput').value = '';
    openModal('connectModal');
  }

  function openMoveCollectionModal(ideaId) {
    const idea = state.ideas.find((i) => i.id === ideaId);
    if (!idea) return;
    moveColIdeaId = ideaId;
    document.getElementById('moveColIdeaName').textContent = idea.title;

    const box = document.getElementById('moveColChecklist');
    if (state.collections.length === 0) {
      box.innerHTML = '<p class="muted-hint" style="padding:10px;">No collections created yet. Visit My Collections to create one!</p>';
    } else {
      box.innerHTML = state.collections.map((c) => {
        const checked = (c.ideaIds || []).includes(ideaId) ? 'checked' : '';
        return `
          <label class="check-row">
            <input type="checkbox" value="${c.id}" ${checked} />
            <span>${Ideas.escapeHtml(c.name)}</span>
          </label>
        `;
      }).join('');
    }
    openModal('moveCollectionModal');
  }

  // -----------------------------------------------------
  // Collection Modal & Idea Picker Modal
  // -----------------------------------------------------
  function openCollectionModal(colObj) {
    const isEdit = !!colObj;
    document.getElementById('collectionModalTitle').textContent = isEdit ? 'Edit Collection' : 'Create Collection';
    document.getElementById('collectionIdInput').value = isEdit ? colObj.id : '';
    document.getElementById('collectionNameInput').value = isEdit ? colObj.name : '';
    document.getElementById('collectionDescInput').value = isEdit ? (colObj.description || '') : '';
    selectSwatch('collectionColorSwatches', isEdit ? (colObj.color || 'purple') : 'purple');
    openModal('collectionModal');
  }

  function openIdeaPicker(context) {
    pickerContext = context;
    document.getElementById('ideaPickerTitle').textContent =
      context.mode === 'collection' ? 'Add Ideas to Collection' : 'Add Ideas to Mind Map';
    document.getElementById('pickerSearchInput').value = '';
    renderPickerList('');
    openModal('ideaPickerModal');
  }

  function renderPickerList(filterText) {
    const q = filterText.toLowerCase().trim();
    const listEl = document.getElementById('ideaPickerList');
    let excluded = new Set();

    if (pickerContext.mode === 'collection') {
      const col = state.collections.find((c) => c.id === pickerContext.targetId);
      if (col) excluded = new Set(col.ideaIds || []);
    } else if (pickerContext.mode === 'mindmap' && pickerContext.mapObj) {
      excluded = new Set((pickerContext.mapObj.nodes || []).map((n) => n.ideaId));
    }

    const available = state.ideas.filter((i) =>
      i.status === 'active' &&
      !excluded.has(i.id) &&
      (!q || i.title.toLowerCase().includes(q) || i.category.toLowerCase().includes(q))
    );

    if (available.length === 0) {
      listEl.innerHTML = '<p class="muted-hint" style="padding:12px;">No available active ideas to add.</p>';
      return;
    }

    listEl.innerHTML = available.map((i) => `
      <label class="check-row">
        <input type="checkbox" value="${i.id}" />
        <span><strong>${Ideas.escapeHtml(i.title)}</strong> <small class="muted-hint">(${Ideas.escapeHtml(i.category)})</small></span>
      </label>
    `).join('');
  }

  // -----------------------------------------------------
  // Card Action Handler (Shared across Grid & Collection Detail)
  // -----------------------------------------------------
  function closeAllDropdowns() {
    document.querySelectorAll('.card-dropdown').forEach((d) => {
      d.hidden = true;
    });
  }

  function handleIdeaAction(action, ideaId, extraEl) {
    const idea = state.ideas.find((i) => i.id === ideaId);
    if (!idea) return;

    switch (action) {
      case 'view':
        openDetailModal(ideaId);
        break;
      case 'edit':
        openIdeaModal(idea);
        break;
      case 'toggle-fav':
        idea.favorite = !idea.favorite;
        idea.updatedAt = Date.now();
        persist(idea.favorite ? 'Added to Favorites!' : 'Removed from Favorites.', 'info');
        refreshCurrentView();
        break;
      case 'connect':
        openConnectModal(ideaId);
        break;
      case 'move-collection':
        openMoveCollectionModal(ideaId);
        break;
      case 'remove-from-collection': {
        const colId = extraEl.getAttribute('data-collection-id');
        const col = state.collections.find((c) => c.id === colId);
        if (col) {
          col.ideaIds = (col.ideaIds || []).filter((id) => id !== ideaId);
          persist('Removed idea from collection.', 'info');
          renderCollectionsView();
        }
        break;
      }
      case 'archive':
        idea.status = 'archived';
        idea.updatedAt = Date.now();
        persist('Idea moved to Archive.', 'info');
        refreshCurrentView();
        break;
      case 'unarchive':
        idea.status = 'active';
        idea.updatedAt = Date.now();
        persist('Idea restored to workspace!', 'success');
        refreshCurrentView();
        break;
      case 'trash':
        idea.status = 'trash';
        idea.updatedAt = Date.now();
        persist('Idea moved to Trash.', 'info');
        refreshCurrentView();
        break;
      case 'restore':
        idea.status = 'active';
        idea.updatedAt = Date.now();
        persist('Idea restored!', 'success');
        refreshCurrentView();
        break;
      case 'delete-forever':
        if (!confirm('Permanently delete "' + idea.title + '"? This cannot be undone.')) return;
        state.ideas = state.ideas.filter((i) => i.id !== ideaId);
        state.connections = state.connections.filter((c) => c.sourceId !== ideaId && c.targetId !== ideaId);
        state.collections.forEach((col) => {
          col.ideaIds = (col.ideaIds || []).filter((id) => id !== ideaId);
        });
        persist('Idea permanently deleted.', 'info');
        refreshCurrentView();
        break;
    }
  }

  // -----------------------------------------------------
  // Event Binding
  // -----------------------------------------------------
  function bindGlobalEvents() {
    // Sidebar navigation
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', function () {
        navigateTo(this.getAttribute('data-view'));
      });
    });

    // Quick Stat cards navigation
    document.querySelectorAll('.stat-card[data-stat-nav]').forEach((card) => {
      card.addEventListener('click', function () {
        navigateTo(this.getAttribute('data-stat-nav'));
      });
    });

    // Sidebar collapse & mobile drawer
    document.getElementById('sidebarToggleBtn').addEventListener('click', () => {
      state.settings.sidebarCollapsed = !state.settings.sidebarCollapsed;
      persistSilent();
      applyPreferences();
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('appShell').classList.toggle('sidebar-mobile-open');
    });
    document.getElementById('sidebarBackdrop').addEventListener('click', () => {
      document.getElementById('appShell').classList.remove('sidebar-mobile-open');
    });

    // Header actions
    document.getElementById('openNewIdeaBtn').addEventListener('click', () => openIdeaModal(null));
    document.getElementById('emptyStateActionBtn').addEventListener('click', () => openIdeaModal(null));
    document.getElementById('helpBtn').addEventListener('click', () => openModal('helpModal'));
    document.getElementById('headerProfileBtn').addEventListener('click', () => navigateTo('settings'));
    document.getElementById('notificationBtn').addEventListener('click', () => {
      toast('Notifications are coming in a future MindMesh update!', 'info');
    });
    document.getElementById('themeQuickToggle').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      persist('Switched to ' + state.settings.theme + ' theme.', 'info');
      applyPreferences();
    });

    // Motivation quote refresh
    document.getElementById('nextMotivationBtn').addEventListener('click', () => {
      quoteIndex = (quoteIndex + 1) % Storage.MOTIVATIONAL_QUOTES.length;
      document.getElementById('motivationText').textContent = Storage.MOTIVATIONAL_QUOTES[quoteIndex];
    });

    // Search & Filters
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('searchClearBtn');
    searchInput.addEventListener('input', function () {
      searchQuery = this.value;
      clearBtn.hidden = !searchQuery;
      renderIdeasView();
    });
    clearBtn.addEventListener('click', () => {
      searchQuery = '';
      searchInput.value = '';
      clearBtn.hidden = true;
      renderIdeasView();
    });

    document.getElementById('filterPills').addEventListener('click', function (e) {
      const pill = e.target.closest('.filter-pill');
      if (!pill) return;
      filterPill = pill.getAttribute('data-filter');
      this.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      renderIdeasView();
    });

    document.getElementById('categoryFilterSelect').addEventListener('change', function () {
      categoryFilter = this.value;
      renderIdeasView();
    });

    document.getElementById('sortSelect').addEventListener('change', function () {
      sortBy = this.value;
      renderIdeasView();
    });

    document.getElementById('viewGridBtn').addEventListener('click', () => {
      viewMode = 'grid';
      applyPreferences();
    });
    document.getElementById('viewListBtn').addEventListener('click', () => {
      viewMode = 'list';
      applyPreferences();
    });

    // Empty Trash
    document.getElementById('emptyTrashBtn').addEventListener('click', () => {
      const trashIds = new Set(state.ideas.filter((i) => i.status === 'trash').map((i) => i.id));
      if (trashIds.size === 0) return;
      if (!confirm('Permanently delete all ' + trashIds.size + ' ideas in Trash?')) return;
      state.ideas = state.ideas.filter((i) => i.status !== 'trash');
      state.connections = state.connections.filter((c) => !trashIds.has(c.sourceId) && !trashIds.has(c.targetId));
      state.collections.forEach((col) => {
        col.ideaIds = (col.ideaIds || []).filter((id) => !trashIds.has(id));
      });
      persist('Trash emptied.', 'info');
      renderIdeasView();
    });

    // Delegated clicks inside Ideas grids (Main + Collection Detail)
    ['ideasGrid', 'collectionIdeasGrid'].forEach((gridId) => {
      document.getElementById(gridId).addEventListener('click', function (e) {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        e.stopPropagation();

        const action = actionEl.getAttribute('data-action');
        const id = actionEl.getAttribute('data-id');

        if (action === 'toggle-menu') {
          const wrap = actionEl.closest('.card-menu-wrap');
          const menu = wrap.querySelector('.card-dropdown');
          const wasHidden = menu.hidden;
          closeAllDropdowns();
          menu.hidden = !wasHidden;
          return;
        }

        closeAllDropdowns();
        handleIdeaAction(action, id, actionEl);
      });
    });

    // Close dropdowns when clicking outside
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.card-menu-wrap')) {
        closeAllDropdowns();
      }
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', function () {
        closeModal(this.getAttribute('data-close-modal'));
      });
    });
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', function (e) {
        if (e.target === this) closeModal(this.id);
      });
    });

    // Color swatch pickers
    ['ideaColorSwatches', 'collectionColorSwatches'].forEach((swatchId) => {
      document.getElementById(swatchId).addEventListener('click', (e) => {
        const btn = e.target.closest('.swatch');
        if (!btn) return;
        selectSwatch(swatchId, btn.getAttribute('data-color'));
      });
    });

    // Idea Form validation, char counts & custom category
    document.getElementById('ideaTitleInput').addEventListener('input', updateIdeaCharCounts);
    document.getElementById('ideaDescInput').addEventListener('input', updateIdeaCharCounts);

    document.getElementById('toggleCustomCatBtn').addEventListener('click', () => {
      const row = document.getElementById('customCatRow');
      row.hidden = !row.hidden;
      if (!row.hidden) document.getElementById('customCatInput').focus();
    });

    document.getElementById('addCustomCatBtn').addEventListener('click', () => {
      const input = document.getElementById('customCatInput');
      const val = input.value.trim();
      if (!val) return;
      if (!Storage.getAllCategories(state).includes(val)) {
        state.customCategories.push(val);
        persistSilent();
      }
      populateCategoryDropdowns();
      document.getElementById('ideaCategorySelect').value = val;
      input.value = '';
      document.getElementById('customCatRow').hidden = true;
      toast('Category "' + val + '" added!', 'success');
    });

    document.getElementById('ideaForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('ideaIdInput').value;
      const title = document.getElementById('ideaTitleInput').value.trim();
      const desc = document.getElementById('ideaDescInput').value.trim();
      const category = document.getElementById('ideaCategorySelect').value;
      const priority = document.getElementById('ideaPrioritySelect').value;
      const tags = Ideas.parseTags(document.getElementById('ideaTagsInput').value);
      const color = getSelectedSwatch('ideaColorSwatches');

      let valid = true;
      document.getElementById('ideaTitleError').textContent = '';
      document.getElementById('ideaDescError').textContent = '';

      if (title.length < 2) {
        document.getElementById('ideaTitleError').textContent = 'Please enter a title (at least 2 characters).';
        valid = false;
      }
      if (desc.length < 4) {
        document.getElementById('ideaDescError').textContent = 'Please enter a brief description.';
        valid = false;
      }
      if (!valid) return;

      const now = Date.now();
      if (id) {
        const existing = state.ideas.find((i) => i.id === id);
        if (existing) {
          existing.title = title;
          existing.description = desc;
          existing.category = category;
          existing.priority = priority;
          existing.tags = tags;
          existing.color = color;
          existing.updatedAt = now;
        }
        persist('Idea updated!', 'success');
      } else {
        state.ideas.unshift({
          id: Storage.uid('idea'),
          title,
          description: desc,
          category,
          tags,
          color,
          priority,
          favorite: false,
          status: 'active',
          createdAt: now,
          updatedAt: now
        });
        persist('Idea saved to your workspace!', 'success');
      }

      closeModal('ideaModal');
      refreshCurrentView();
    });

    // Detail Modal Actions
    document.getElementById('detailEditBtn').addEventListener('click', () => {
      const idea = state.ideas.find((i) => i.id === detailIdeaId);
      closeModal('detailModal');
      if (idea) openIdeaModal(idea);
    });
    document.getElementById('detailConnectBtn').addEventListener('click', () => {
      closeModal('detailModal');
      if (detailIdeaId) openConnectModal(detailIdeaId);
    });
    document.getElementById('detailConnectedChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-unlink-conn]');
      if (!btn) return;
      const connId = btn.getAttribute('data-unlink-conn');
      state.connections = state.connections.filter((c) => c.id !== connId);
      persist('Connection removed.', 'info');
      openDetailModal(detailIdeaId);
      refreshCurrentView();
    });

    // Confirm Connect Modal
    document.getElementById('confirmConnectBtn').addEventListener('click', () => {
      const targetId = document.getElementById('connectTargetSelect').value;
      const label = document.getElementById('connectReasonInput').value.trim();
      if (!connectSourceIdeaId || !targetId) return;

      const exists = state.connections.some(
        (c) =>
          (c.sourceId === connectSourceIdeaId && c.targetId === targetId) ||
          (c.sourceId === targetId && c.targetId === connectSourceIdeaId)
      );
      if (exists) {
        toast('These two ideas are already connected.', 'info');
        closeModal('connectModal');
        return;
      }

      state.connections.push({
        id: Storage.uid('conn'),
        sourceId: connectSourceIdeaId,
        targetId,
        label,
        style: 'solid',
        directed: false
      });
      persist('Ideas connected!', 'success');
      closeModal('connectModal');
      refreshCurrentView();
    });

    // Save Move to Collection
    document.getElementById('saveMoveCollectionBtn').addEventListener('click', () => {
      if (!moveColIdeaId) return;
      const checkedIds = new Set(
        Array.from(document.querySelectorAll('#moveColChecklist input:checked')).map((el) => el.value)
      );
      state.collections.forEach((col) => {
        const list = new Set(col.ideaIds || []);
        if (checkedIds.has(col.id)) list.add(moveColIdeaId);
        else list.delete(moveColIdeaId);
        col.ideaIds = Array.from(list);
      });
      persist('Collections updated!', 'success');
      closeModal('moveCollectionModal');
      refreshCurrentView();
    });

    // Collections View Events
    document.getElementById('newCollectionBtn').addEventListener('click', () => openCollectionModal(null));
    document.getElementById('backToCollectionsBtn').addEventListener('click', () => {
      activeCollectionId = null;
      renderCollectionsView();
    });
    document.getElementById('addIdeaToCollectionBtn').addEventListener('click', () => {
      if (!activeCollectionId) return;
      openIdeaPicker({ mode: 'collection', targetId: activeCollectionId });
    });

    document.getElementById('collectionsViewSection').addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-col-action]');
      const cardEl = e.target.closest('.collection-card');

      if (actionBtn) {
        e.stopPropagation();
        const act = actionBtn.getAttribute('data-col-action');
        const colId = actionBtn.getAttribute('data-col-id');
        const col = state.collections.find((c) => c.id === colId);
        if (!col) return;

        if (act === 'open') {
          activeCollectionId = colId;
          renderCollectionsView();
        } else if (act === 'edit') {
          openCollectionModal(col);
        } else if (act === 'delete') {
          if (!confirm('Delete collection "' + col.name + '"? Your ideas will remain safe.')) return;
          state.collections = state.collections.filter((c) => c.id !== colId);
          if (activeCollectionId === colId) activeCollectionId = null;
          persist('Collection deleted.', 'info');
          renderCollectionsView();
        }
        return;
      }

      if (cardEl && !e.target.closest('button')) {
        activeCollectionId = cardEl.getAttribute('data-col-id');
        renderCollectionsView();
      }
    });

    document.getElementById('collectionForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('collectionIdInput').value;
      const name = document.getElementById('collectionNameInput').value.trim();
      const desc = document.getElementById('collectionDescInput').value.trim();
      const color = getSelectedSwatch('collectionColorSwatches');
      if (!name) return;

      if (id) {
        const col = state.collections.find((c) => c.id === id);
        if (col) {
          col.name = name;
          col.description = desc;
          col.color = color;
        }
        persist('Collection updated!', 'success');
      } else {
        state.collections.push({
          id: Storage.uid('col'),
          name,
          description: desc,
          color,
          ideaIds: [],
          createdAt: Date.now()
        });
        persist('Collection created!', 'success');
      }
      closeModal('collectionModal');
      renderCollectionsView();
    });

    // Idea Picker Modal
    document.getElementById('pickerSearchInput').addEventListener('input', function () {
      renderPickerList(this.value);
    });
    document.getElementById('confirmIdeaPickerBtn').addEventListener('click', () => {
      if (!pickerContext) return;
      const selectedIds = Array.from(document.querySelectorAll('#ideaPickerList input:checked')).map((el) => el.value);
      if (selectedIds.length === 0) {
        closeModal('ideaPickerModal');
        return;
      }

      if (pickerContext.mode === 'collection') {
        const col = state.collections.find((c) => c.id === pickerContext.targetId);
        if (col) {
          col.ideaIds = Array.from(new Set((col.ideaIds || []).concat(selectedIds)));
          persist('Added ' + selectedIds.length + ' idea(s) to collection.', 'success');
          renderCollectionsView();
        }
      } else if (pickerContext.mode === 'mindmap') {
        mindMapCtrl.addIdeasToMap(selectedIds);
      }
      closeModal('ideaPickerModal');
    });

    // Discover Connections View
    document.getElementById('refreshDiscoverBtn').addEventListener('click', () => {
      renderDiscoverView();
      toast('Re-scanned ideas for potential links.', 'info');
    });
    document.getElementById('newCreativePromptBtn').addEventListener('click', () => {
      promptIndex = (promptIndex + 1) % Storage.CREATIVE_PROMPTS.length;
      document.getElementById('creativePromptText').textContent = Storage.CREATIVE_PROMPTS[promptIndex];
    });
    document.getElementById('turnPromptIntoIdeaBtn').addEventListener('click', () => {
      const promptText = document.getElementById('creativePromptText').textContent;
      openIdeaModal({
        title: '',
        description: 'Prompt inspiration: ' + promptText,
        category: 'Creativity',
        tags: ['Brainstorm'],
        color: state.settings.defaultColor || 'purple',
        priority: 'medium'
      });
    });

    document.getElementById('discoverSuggestionsList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-discover-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-discover-action');
      const key = btn.getAttribute('data-key');

      if (act === 'accept') {
        const aId = btn.getAttribute('data-a');
        const bId = btn.getAttribute('data-b');
        state.connections.push({
          id: Storage.uid('conn'),
          sourceId: aId,
          targetId: bId,
          label: 'Smart match',
          style: 'solid',
          directed: false
        });
        persist('Connection accepted!', 'success');
        renderDiscoverView();
      } else if (act === 'ignore') {
        if (!state.ignoredSuggestions.includes(key)) {
          state.ignoredSuggestions.push(key);
        }
        persist('Suggestion dismissed.', 'info');
        renderDiscoverView();
      }
    });

    // Quick Capture Floating Widget
    const qcPopover = document.getElementById('quickCapturePopover');
    const qcInput = document.getElementById('quickCaptureInput');
    document.getElementById('quickCaptureFab').addEventListener('click', () => {
      qcPopover.hidden = !qcPopover.hidden;
      if (!qcPopover.hidden) qcInput.focus();
    });
    document.getElementById('closeQuickCaptureBtn').addEventListener('click', () => {
      qcPopover.hidden = true;
    });
    document.getElementById('saveQuickCaptureBtn').addEventListener('click', () => {
      const raw = qcInput.value.trim();
      if (!raw) {
        toast('Write a quick thought first!', 'error');
        return;
      }
      const title = raw.length > 48 ? raw.slice(0, 45).trim() + '...' : raw;
      const now = Date.now();
      state.ideas.unshift({
        id: Storage.uid('idea'),
        title,
        description: raw,
        category: 'Random Thoughts',
        tags: ['QuickCapture'],
        color: state.settings.defaultColor || 'yellow',
        priority: 'medium',
        favorite: false,
        status: 'active',
        createdAt: now,
        updatedAt: now
      });
      qcInput.value = '';
      qcPopover.hidden = true;
      persist('Quick thought captured!', 'success');
      refreshCurrentView();
    });

    // Settings Controls
    document.getElementById('themeSegmented').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme-opt]');
      if (!btn) return;
      state.settings.theme = btn.getAttribute('data-theme-opt');
      persist('Theme updated.', 'info');
      applyPreferences();
    });

    document.getElementById('densitySegmented').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-density-opt]');
      if (!btn) return;
      state.settings.density = btn.getAttribute('data-density-opt');
      persist('Card density updated.', 'info');
      applyPreferences();
    });

    document.getElementById('settingDefaultColor').addEventListener('change', function () {
      state.settings.defaultColor = this.value;
      persist('Default card colour saved.', 'info');
    });

    document.getElementById('settingDefaultSort').addEventListener('change', function () {
      state.settings.defaultSort = this.value;
      sortBy = this.value;
      document.getElementById('sortSelect').value = this.value;
      persist('Default sorting saved.', 'info');
    });

    document.getElementById('settingDefaultView').addEventListener('change', function () {
      state.settings.defaultView = this.value;
      viewMode = this.value;
      persist('Default layout saved.', 'info');
      applyPreferences();
    });

    document.getElementById('settingUserName').addEventListener('change', function () {
      state.settings.userName = this.value.trim() || 'Creative Mind';
      persist('Profile name updated.', 'info');
      applyPreferences();
    });

    // Export / Import / Reset Data
    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mindmesh-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
      toast('Exported MindMesh backup JSON!', 'success');
    });

    document.getElementById('importJsonInput').addEventListener('change', function () {
      const file = this.files && this.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          state = Storage.normalizeState(parsed);
          persist('Backup imported successfully!', 'success');
          populateCategoryDropdowns();
          applyPreferences();
          refreshCurrentView();
        } catch (err) {
          toast('Invalid JSON file.', 'error');
        }
      };
      reader.readAsText(file);
      this.value = '';
    });

    document.getElementById('restoreSampleDataBtn').addEventListener('click', () => {
      if (!confirm('Load starter sample ideas and collections? Current workspace data will be replaced.')) return;
      state = Storage.createSeedState();
      sortBy = state.settings.defaultSort;
      viewMode = state.settings.defaultView;
      persist('Sample workspace loaded!', 'success');
      populateCategoryDropdowns();
      applyPreferences();
      navigateTo('workspace');
    });

    document.getElementById('clearAllDataBtn').addEventListener('click', () => {
      if (!confirm('Clear ALL ideas, collections, and mind maps? Make sure you exported a backup first.')) return;
      state = Storage.createEmptyState();
      persist('All workspace data cleared.', 'info');
      populateCategoryDropdowns();
      applyPreferences();
      navigateTo('workspace');
    });
  }

  // -----------------------------------------------------
  // Initialize App
  // -----------------------------------------------------
  function init() {
    mindMapCtrl = new MindMapController({
      getState: () => state,
      persist,
      persistSilent,
      toast,
      openAddNodesPicker: (mapObj) => {
        openIdeaPicker({ mode: 'mindmap', targetId: mapObj.id, mapObj });
      }
    });

    populateCategoryDropdowns();
    document.getElementById('sortSelect').value = sortBy;
    applyPreferences();
    updateStatsAndBadges();
    bindGlobalEvents();
    navigateTo('workspace');
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
