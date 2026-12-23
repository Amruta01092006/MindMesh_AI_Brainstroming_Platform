/* =====================================================
   MindMesh — Search, Filtering, Sorting & Smart Discovery
   ===================================================== */

(function (global) {
  const STOP_WORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'for', 'with', 'to', 'of', 'in', 'on',
    'at', 'by', 'is', 'it', 'that', 'this', 'into', 'from', 'as', 'are', 'be',
    'your', 'my', 'our', 'build', 'create', 'make', 'app', 'application', 'project',
    'idea', 'ideas', 'system', 'using', 'based', 'more', 'how', 'can', 'will'
  ]);

  function normalizeText(value) {
    return (value || '').toString().toLowerCase().trim();
  }

  function tokenizeKeywords(idea) {
    const text = (idea.title + ' ' + idea.description).toLowerCase();
    const words = text.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
    const set = new Set();
    words.forEach((w) => {
      if (w.length >= 3 && !STOP_WORDS.has(w)) {
        set.add(w);
      }
    });
    return set;
  }

  function filterAndSortIdeas(state, options) {
    const {
      view = 'workspace',
      query = '',
      filterPill = 'all',
      category = 'all',
      sortBy = 'newest'
    } = options;

    const q = normalizeText(query);

    // Build lookup of collection names per idea so searching a collection name also matches its ideas
    const ideaCollectionsMap = {};
    (state.collections || []).forEach((col) => {
      const colNameLower = normalizeText(col.name);
      (col.ideaIds || []).forEach((id) => {
        if (!ideaCollectionsMap[id]) ideaCollectionsMap[id] = [];
        ideaCollectionsMap[id].push(colNameLower);
      });
    });

    let list = (state.ideas || []).filter((idea) => {
      if (view === 'trash') return idea.status === 'trash';
      if (view === 'archive') return idea.status === 'archived';
      if (idea.status !== 'active') return false;
      if (view === 'favorites') return !!idea.favorite;
      return true;
    });

    // Quick filter pills
    if (view !== 'trash' && view !== 'archive') {
      if (filterPill === 'favorites') {
        list = list.filter((i) => !!i.favorite);
      }
    }

    // Category filter
    if (category && category !== 'all') {
      list = list.filter((i) => i.category === category);
    }

    // Text search (title, description, tags, category, collection name)
    if (q) {
      list = list.filter((i) => {
        const inTitle = normalizeText(i.title).includes(q);
        const inDesc = normalizeText(i.description).includes(q);
        const inCat = normalizeText(i.category).includes(q);
        const inTags = (i.tags || []).some((t) => normalizeText(t).includes(q));
        const inCols = (ideaCollectionsMap[i.id] || []).some((c) => c.includes(q));
        return inTitle || inDesc || inCat || inTags || inCols;
      });
    }

    // Determine effective sort when filter pill implies an order
    let effectiveSort = sortBy;
    if (filterPill === 'recent') effectiveSort = 'newest';
    if (filterPill === 'updated') effectiveSort = 'updated';
    if (filterPill === 'oldest') effectiveSort = 'oldest';

    const priorityRank = { high: 3, medium: 2, low: 1 };

    list = list.slice().sort((a, b) => {
      switch (effectiveSort) {
        case 'oldest':
          return (a.createdAt || 0) - (b.createdAt || 0);
        case 'updated':
          return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
        case 'title-az':
          return (a.title || '').localeCompare(b.title || '');
        case 'priority':
          return (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
        case 'newest':
        default:
          return (b.createdAt || 0) - (a.createdAt || 0);
      }
    });

    return list;
  }

  function pairKey(idA, idB) {
    return idA < idB ? idA + '::' + idB : idB + '::' + idA;
  }

  function findSuggestedConnections(state) {
    const active = (state.ideas || []).filter((i) => i.status === 'active');
    const existingPairs = new Set();
    (state.connections || []).forEach((c) => {
      existingPairs.add(pairKey(c.sourceId, c.targetId));
    });
    const ignored = new Set(state.ignoredSuggestions || []);
    const suggestions = [];

    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        const key = pairKey(a.id, b.id);
        if (existingPairs.has(key) || ignored.has(key)) continue;

        let score = 0;
        const reasons = [];

        // Shared tags
        const tagsA = new Set((a.tags || []).map((t) => normalizeText(t)));
        const sharedTags = (b.tags || []).filter((t) => tagsA.has(normalizeText(t)));
        if (sharedTags.length > 0) {
          score += sharedTags.length * 4;
          reasons.push('Both share tag #' + sharedTags.join(', #'));
        }

        // Shared keywords in title/description
        const kwA = tokenizeKeywords(a);
        const kwB = tokenizeKeywords(b);
        const sharedKw = [];
        kwA.forEach((w) => {
          if (kwB.has(w)) sharedKw.push(w);
        });
        if (sharedKw.length > 0) {
          score += sharedKw.length * 2;
          reasons.push('Shared keywords: ' + sharedKw.slice(0, 3).join(', '));
        }

        // Same category bonus (only surfaces if there's another signal or strong theme)
        if (a.category && a.category === b.category) {
          score += 2;
          reasons.push('Same category (' + a.category + ')');
        }

        if (score >= 4) {
          suggestions.push({
            key,
            ideaA: a,
            ideaB: b,
            score,
            reason: reasons[0] + (reasons.length > 1 ? ' • ' + reasons[1] : '')
          });
        }
      }
    }

    suggestions.sort((x, y) => y.score - x.score);
    return suggestions;
  }

  global.MindMesh = global.MindMesh || {};
  global.MindMesh.Search = {
    filterAndSortIdeas,
    findSuggestedConnections,
    pairKey
  };
})(window);
