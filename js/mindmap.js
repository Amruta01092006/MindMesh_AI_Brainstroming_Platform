/* =====================================================
   MindMesh — Interactive Mind Map Canvas & SVG Engine
   ===================================================== */

(function (global) {
  const NODE_W = 196;
  const NODE_H = 104;

  function MindMapController(callbacks) {
    this.callbacks = callbacks;
    this.currentMapId = null;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.connectMode = false;
    this.pendingFromNodeId = null;
    this.selectedEdgeId = null;
    this.dragState = null;

    this.els = {
      select: document.getElementById('mindMapSelect'),
      canvasWrap: document.getElementById('mindmapCanvasWrap'),
      stage: document.getElementById('mindmapStage'),
      edgesGroup: document.getElementById('mindmapEdgesGroup'),
      nodesLayer: document.getElementById('mindmapNodesLayer'),
      zoomLabel: document.getElementById('mmZoomLabel'),
      connectBtn: document.getElementById('mmConnectModeBtn'),
      hintBar: document.getElementById('mindmapHintBar'),
      inspector: document.getElementById('edgeInspector'),
      edgeLabel: document.getElementById('edgeLabelInput'),
      edgeStyle: document.getElementById('edgeStyleSelect'),
      edgeDirected: document.getElementById('edgeDirectedCheck')
    };

    this.bindEvents();
  }

  MindMapController.prototype.getState = function () {
    return this.callbacks.getState();
  };

  MindMapController.prototype.getActiveMap = function () {
    const state = this.getState();
    if (!state.mindMaps || state.mindMaps.length === 0) return null;
    let map = state.mindMaps.find((m) => m.id === this.currentMapId);
    if (!map) {
      map = state.mindMaps[0];
      this.currentMapId = map.id;
    }
    return map;
  };

  MindMapController.prototype.bindEvents = function () {
    const self = this;

    this.els.select.addEventListener('change', function () {
      self.currentMapId = this.value;
      self.pendingFromNodeId = null;
      self.closeEdgeInspector();
      self.render();
    });

    document.getElementById('createMindMapBtn').addEventListener('click', function () {
      const title = prompt('Enter a title for the new Mind Map:', 'Web Development');
      if (!title || !title.trim()) return;
      const state = self.getState();
      const newMap = {
        id: global.MindMesh.Storage.uid('mm'),
        title: title.trim(),
        nodes: [],
        edges: []
      };
      state.mindMaps.push(newMap);
      self.currentMapId = newMap.id;
      self.callbacks.persist('Mind map created!', 'success');
      self.render();
      self.resetView();
    });

    document.getElementById('renameMindMapBtn').addEventListener('click', function () {
      const map = self.getActiveMap();
      if (!map) return;
      const next = prompt('Rename Mind Map:', map.title);
      if (!next || !next.trim()) return;
      map.title = next.trim();
      self.callbacks.persist('Mind map renamed.', 'info');
      self.renderSelector();
    });

    document.getElementById('deleteMindMapBtn').addEventListener('click', function () {
      const state = self.getState();
      const map = self.getActiveMap();
      if (!map) return;
      if (state.mindMaps.length <= 1) {
        self.callbacks.toast('At least one mind map must remain.', 'info');
        return;
      }
      if (!confirm('Delete mind map "' + map.title + '"? Your underlying ideas will remain saved.')) return;
      state.mindMaps = state.mindMaps.filter((m) => m.id !== map.id);
      self.currentMapId = state.mindMaps[0].id;
      self.callbacks.persist('Mind map deleted.', 'info');
      self.render();
    });

    document.getElementById('mmAddNodeBtn').addEventListener('click', function () {
      const map = self.getActiveMap();
      if (!map) return;
      self.callbacks.openAddNodesPicker(map);
    });

    this.els.connectBtn.addEventListener('click', function () {
      self.connectMode = !self.connectMode;
      self.pendingFromNodeId = null;
      self.updateConnectModeUI();
      self.renderNodes();
    });

    document.getElementById('mmAutoArrangeBtn').addEventListener('click', function () {
      self.autoArrange();
    });

    document.getElementById('mmZoomInBtn').addEventListener('click', function () {
      self.setZoom(self.zoom + 0.12);
    });

    document.getElementById('mmZoomOutBtn').addEventListener('click', function () {
      self.setZoom(self.zoom - 0.12);
    });

    document.getElementById('mmResetViewBtn').addEventListener('click', function () {
      self.resetView();
    });

    document.getElementById('mmFitScreenBtn').addEventListener('click', function () {
      self.fitToScreen();
    });

    document.getElementById('mmSaveBtn').addEventListener('click', function () {
      self.callbacks.persist('Mind map saved!', 'success');
    });

    // Edge inspector controls
    document.getElementById('closeEdgeInspector').addEventListener('click', function () {
      self.closeEdgeInspector();
    });

    document.getElementById('saveEdgeBtn').addEventListener('click', function () {
      const map = self.getActiveMap();
      if (!map || !self.selectedEdgeId) return;
      const edge = map.edges.find((e) => e.id === self.selectedEdgeId);
      if (!edge) return;
      edge.label = self.els.edgeLabel.value.trim();
      edge.style = self.els.edgeStyle.value;
      edge.directed = self.els.edgeDirected.checked;
      self.callbacks.persist('Connection updated.', 'success');
      self.closeEdgeInspector();
      self.renderEdges();
    });

    document.getElementById('deleteEdgeBtn').addEventListener('click', function () {
      const map = self.getActiveMap();
      if (!map || !self.selectedEdgeId) return;
      map.edges = map.edges.filter((e) => e.id !== self.selectedEdgeId);
      self.callbacks.persist('Connection removed.', 'info');
      self.closeEdgeInspector();
      self.renderEdges();
    });

    // Canvas panning & wheel zoom
    this.els.canvasWrap.addEventListener('mousedown', function (e) {
      if (e.target.closest('.mm-node') || e.target.closest('.edge-inspector') || e.target.closest('.mindmap-edge-group')) {
        return;
      }
      self.closeEdgeInspector();
      self.dragState = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: self.panX,
        origPanY: self.panY
      };
    });

    this.els.canvasWrap.addEventListener('wheel', function (e) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      self.setZoom(self.zoom + delta);
    }, { passive: false });

    window.addEventListener('mousemove', function (e) {
      if (!self.dragState) return;
      if (self.dragState.type === 'pan') {
        self.panX = self.dragState.origPanX + (e.clientX - self.dragState.startX);
        self.panY = self.dragState.origPanY + (e.clientY - self.dragState.startY);
        self.applyStageTransform();
      } else if (self.dragState.type === 'node') {
        const dx = (e.clientX - self.dragState.startX) / self.zoom;
        const dy = (e.clientY - self.dragState.startY) / self.zoom;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          self.dragState.moved = true;
        }
        const node = self.dragState.node;
        node.x = Math.max(20, Math.min(2760, Math.round(self.dragState.origX + dx)));
        node.y = Math.max(20, Math.min(1850, Math.round(self.dragState.origY + dy)));
        const nodeEl = self.els.nodesLayer.querySelector('[data-node-id="' + node.id + '"]');
        if (nodeEl) {
          nodeEl.style.left = node.x + 'px';
          nodeEl.style.top = node.y + 'px';
        }
        self.renderEdges();
      }
    });

    window.addEventListener('mouseup', function () {
      if (!self.dragState) return;
      if (self.dragState.type === 'node' && self.dragState.moved) {
        self.callbacks.persistSilent();
      }
      self.dragState = null;
    });
  };

  MindMapController.prototype.updateConnectModeUI = function () {
    this.els.connectBtn.dataset.active = this.connectMode ? 'true' : 'false';
    this.els.connectBtn.textContent = this.connectMode ? 'Connecting... (Cancel)' : 'Connect Ideas';
    this.els.hintBar.innerHTML = this.connectMode
      ? '<strong>Connect Mode Active:</strong> Click the first idea node, then click a second idea node to link them.'
      : 'Drag cards to arrange. Click <strong>Connect Ideas</strong> then select two nodes to draw a connection. Click any line to label, restyle, or remove it.';
  };

  MindMapController.prototype.setZoom = function (val) {
    this.zoom = Math.max(0.45, Math.min(1.8, Number(val.toFixed(2))));
    this.els.zoomLabel.textContent = Math.round(this.zoom * 100) + '%';
    this.applyStageTransform();
  };

  MindMapController.prototype.resetView = function () {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.els.zoomLabel.textContent = '100%';
    this.applyStageTransform();
  };

  MindMapController.prototype.fitToScreen = function () {
    const map = this.getActiveMap();
    if (!map || !map.nodes.length) {
      this.resetView();
      return;
    }
    const wrapRect = this.els.canvasWrap.getBoundingClientRect();
    if (!wrapRect.width || !wrapRect.height) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    map.nodes.forEach((n) => {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + NODE_W);
      maxY = Math.max(maxY, n.y + NODE_H);
    });

    const pad = 60;
    const contentW = Math.max(200, maxX - minX + pad * 2);
    const contentH = Math.max(200, maxY - minY + pad * 2);
    const scale = Math.max(0.45, Math.min(1.15, Math.min(wrapRect.width / contentW, wrapRect.height / contentH)));

    this.zoom = Number(scale.toFixed(2));
    this.panX = Math.round((wrapRect.width - (maxX - minX) * this.zoom) / 2 - minX * this.zoom);
    this.panY = Math.round((wrapRect.height - (maxY - minY) * this.zoom) / 2 - minY * this.zoom);
    this.els.zoomLabel.textContent = Math.round(this.zoom * 100) + '%';
    this.applyStageTransform();
  };

  MindMapController.prototype.applyStageTransform = function () {
    this.els.stage.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
  };

  MindMapController.prototype.autoArrange = function () {
    const map = this.getActiveMap();
    if (!map || map.nodes.length === 0) return;

    const count = map.nodes.length;
    if (count === 1) {
      map.nodes[0].x = 340;
      map.nodes[0].y = 200;
    } else {
      // Place most-connected node in center, others around a clean ring
      const deg = {};
      map.nodes.forEach((n) => { deg[n.id] = 0; });
      map.edges.forEach((e) => {
        deg[e.fromNodeId] = (deg[e.fromNodeId] || 0) + 1;
        deg[e.toNodeId] = (deg[e.toNodeId] || 0) + 1;
      });
      const sorted = map.nodes.slice().sort((a, b) => (deg[b.id] || 0) - (deg[a.id] || 0));
      const cx = 440;
      const cy = 280;
      sorted[0].x = cx;
      sorted[0].y = cy;

      const ringNodes = sorted.slice(1);
      const radiusX = Math.max(250, ringNodes.length * 42);
      const radiusY = Math.max(185, ringNodes.length * 30);
      ringNodes.forEach((n, idx) => {
        const angle = (2 * Math.PI * idx) / ringNodes.length - Math.PI / 2;
        n.x = Math.max(40, Math.round(cx + radiusX * Math.cos(angle)));
        n.y = Math.max(40, Math.round(cy + radiusY * Math.sin(angle)));
      });
    }

    this.callbacks.persist('Nodes arranged.', 'info');
    this.render();
    this.fitToScreen();
  };

  MindMapController.prototype.addIdeasToMap = function (ideaIds) {
    const map = this.getActiveMap();
    if (!map || !ideaIds.length) return;
    const existing = new Set(map.nodes.map((n) => n.ideaId));
    let added = 0;

    ideaIds.forEach((id, i) => {
      if (existing.has(id)) return;
      const offset = map.nodes.length + i;
      map.nodes.push({
        id: global.MindMesh.Storage.uid('node'),
        ideaId: id,
        x: 120 + (offset % 4) * 230,
        y: 100 + Math.floor(offset / 4) * 155
      });
      added++;
    });

    if (added > 0) {
      this.callbacks.persist(added + (added === 1 ? ' idea' : ' ideas') + ' added to map.', 'success');
      this.render();
    }
  };

  MindMapController.prototype.handleNodeClickInConnectMode = function (node) {
    const state = this.getState();
    const map = this.getActiveMap();
    if (!map) return;

    if (!this.pendingFromNodeId) {
      this.pendingFromNodeId = node.id;
      this.renderNodes();
      return;
    }

    if (this.pendingFromNodeId === node.id) {
      this.pendingFromNodeId = null;
      this.renderNodes();
      return;
    }

    const fromId = this.pendingFromNodeId;
    const toId = node.id;
    const duplicate = map.edges.some(
      (e) =>
        (e.fromNodeId === fromId && e.toNodeId === toId) ||
        (e.fromNodeId === toId && e.toNodeId === fromId)
    );

    if (!duplicate) {
      map.edges.push({
        id: global.MindMesh.Storage.uid('mme'),
        fromNodeId: fromId,
        toNodeId: toId,
        label: '',
        style: 'solid',
        directed: false
      });

      // Also sync to global idea connections so Dashboard stats update
      const fromNode = map.nodes.find((n) => n.id === fromId);
      const toNode = map.nodes.find((n) => n.id === toId);
      if (fromNode && toNode) {
        const pairExists = (state.connections || []).some(
          (c) =>
            (c.sourceId === fromNode.ideaId && c.targetId === toNode.ideaId) ||
            (c.sourceId === toNode.ideaId && c.targetId === fromNode.ideaId)
        );
        if (!pairExists) {
          state.connections.push({
            id: global.MindMesh.Storage.uid('conn'),
            sourceId: fromNode.ideaId,
            targetId: toNode.ideaId,
            label: 'Mind map link',
            style: 'solid',
            directed: false
          });
        }
      }

      this.callbacks.persist('Ideas connected on map!', 'success');
    } else {
      this.callbacks.toast('Those nodes are already connected.', 'info');
    }

    this.pendingFromNodeId = null;
    this.renderNodes();
    this.renderEdges();
  };

  MindMapController.prototype.openEdgeInspector = function (edge) {
    this.selectedEdgeId = edge.id;
    this.els.edgeLabel.value = edge.label || '';
    this.els.edgeStyle.value = edge.style || 'solid';
    this.els.edgeDirected.checked = !!edge.directed;
    this.els.inspector.hidden = false;
    this.renderEdges();
  };

  MindMapController.prototype.closeEdgeInspector = function () {
    this.selectedEdgeId = null;
    this.els.inspector.hidden = true;
    this.renderEdges();
  };

  MindMapController.prototype.renderSelector = function () {
    const state = this.getState();
    const active = this.getActiveMap();
    this.els.select.innerHTML = (state.mindMaps || []).map((m) => {
      const sel = active && m.id === active.id ? 'selected' : '';
      return `<option value="${m.id}" ${sel}>${global.MindMesh.Ideas.escapeHtml(m.title)}</option>`;
    }).join('');
  };

  MindMapController.prototype.renderNodes = function () {
    const state = this.getState();
    const map = this.getActiveMap();
    const { escapeHtml } = global.MindMesh.Ideas;
    const self = this;

    if (!map) {
      this.els.nodesLayer.innerHTML = '';
      return;
    }

    // Filter out nodes whose idea was permanently deleted
    map.nodes = map.nodes.filter((n) => state.ideas.some((i) => i.id === n.ideaId && i.status !== 'trash'));

    if (map.nodes.length === 0) {
      this.els.nodesLayer.innerHTML = `
        <div style="position:absolute; left:180px; top:140px; padding:24px 28px; border-radius:16px; background:var(--bg-surface); border:1px dashed var(--border-color); pointer-events:auto;">
          <h3 style="margin-bottom:6px;">Start building "${escapeHtml(map.title)}"</h3>
          <p style="margin:0; color:var(--text-secondary); font-size:0.9rem;">Click <strong>+ Add Idea</strong> above to place your ideas onto this visual canvas.</p>
        </div>
      `;
      return;
    }

    this.els.nodesLayer.innerHTML = map.nodes.map((node) => {
      const idea = state.ideas.find((i) => i.id === node.ideaId);
      if (!idea) return '';
      const isSelected = self.pendingFromNodeId === node.id;
      return `
        <div class="mm-node color-${escapeHtml(idea.color || 'purple')} ${isSelected ? 'connect-selected' : ''}"
             data-node-id="${node.id}"
             style="left:${node.x}px; top:${node.y}px;">
          <div class="mm-node-head">
            <span class="mm-node-cat">${escapeHtml(idea.category || 'Idea')}</span>
            <button class="mm-node-remove" data-remove-node="${node.id}" title="Remove from map">&times;</button>
          </div>
          <div class="mm-node-title">${escapeHtml(idea.title)}</div>
          <div class="mm-node-desc">${escapeHtml(idea.description)}</div>
        </div>
      `;
    }).join('');

    this.els.nodesLayer.querySelectorAll('.mm-node').forEach((el) => {
      const nodeId = el.getAttribute('data-node-id');
      const nodeObj = map.nodes.find((n) => n.id === nodeId);
      if (!nodeObj) return;

      el.addEventListener('mousedown', function (e) {
        if (e.target.closest('[data-remove-node]')) return;
        e.stopPropagation();
        if (self.connectMode) {
          self.handleNodeClickInConnectMode(nodeObj);
          return;
        }
        self.dragState = {
          type: 'node',
          node: nodeObj,
          startX: e.clientX,
          startY: e.clientY,
          origX: nodeObj.x,
          origY: nodeObj.y,
          moved: false
        };
      });

      const removeBtn = el.querySelector('[data-remove-node]');
      if (removeBtn) {
        removeBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          map.nodes = map.nodes.filter((n) => n.id !== nodeId);
          map.edges = map.edges.filter((ed) => ed.fromNodeId !== nodeId && ed.toNodeId !== nodeId);
          self.callbacks.persist('Removed node from map.', 'info');
          self.render();
        });
      }
    });
  };

  MindMapController.prototype.renderEdges = function () {
    const map = this.getActiveMap();
    const self = this;
    const svgNS = 'http://www.w3.org/2000/svg';
    this.els.edgesGroup.innerHTML = '';

    if (!map) return;
    const nodeById = {};
    map.nodes.forEach((n) => { nodeById[n.id] = n; });

    // Prune orphaned edges
    map.edges = map.edges.filter((e) => nodeById[e.fromNodeId] && nodeById[e.toNodeId]);

    map.edges.forEach((edge) => {
      const a = nodeById[edge.fromNodeId];
      const b = nodeById[edge.toNodeId];
      const x1 = a.x + NODE_W / 2;
      const y1 = a.y + NODE_H / 2;
      const x2 = b.x + NODE_W / 2;
      const y2 = b.y + NODE_H / 2;

      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2 - 20;
      const d = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;

      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', 'mindmap-edge-group' + (self.selectedEdgeId === edge.id ? ' selected' : ''));

      const hit = document.createElementNS(svgNS, 'path');
      hit.setAttribute('d', d);
      hit.setAttribute('class', 'mindmap-edge-hit');
      hit.addEventListener('click', function (ev) {
        ev.stopPropagation();
        self.openEdgeInspector(edge);
      });

      const line = document.createElementNS(svgNS, 'path');
      line.setAttribute('d', d);
      line.setAttribute('class', 'mindmap-edge-line style-' + (edge.style || 'solid'));
      if (edge.directed) {
        line.setAttribute('marker-end', 'url(#mmArrow)');
      }

      g.appendChild(hit);
      g.appendChild(line);

      if (edge.label) {
        const labelX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
        const labelY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
        const w = Math.max(48, edge.label.length * 7 + 16);

        const rect = document.createElementNS(svgNS, 'rect');
        rect.setAttribute('x', labelX - w / 2);
        rect.setAttribute('y', labelY - 11);
        rect.setAttribute('width', w);
        rect.setAttribute('height', 22);
        rect.setAttribute('class', 'mindmap-edge-label-bg');

        const text = document.createElementNS(svgNS, 'text');
        text.setAttribute('x', labelX);
        text.setAttribute('y', labelY);
        text.setAttribute('class', 'mindmap-edge-label-text');
        text.textContent = edge.label;

        g.appendChild(rect);
        g.appendChild(text);
      }

      self.els.edgesGroup.appendChild(g);
    });
  };

  MindMapController.prototype.render = function () {
    this.renderSelector();
    this.updateConnectModeUI();
    this.renderNodes();
    this.renderEdges();
    this.applyStageTransform();
  };

  global.MindMesh = global.MindMesh || {};
  global.MindMesh.MindMapController = MindMapController;
})(window);
