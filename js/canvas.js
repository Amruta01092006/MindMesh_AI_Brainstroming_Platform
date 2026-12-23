/* ==========================================================================
   MindMesh Creative Studio — Interactive Brainstorming Canvas
   ========================================================================== */

(function (global) {
  const { PASTELS, THINKING_MODES, uid, escapeHtml, refreshIcons, showToast, compressImageFile, openModal } =
    global.MindMeshUtils;

  let selectedColor = 'butter';
  let gridMode = false;
  let editingCardId = null;
  let highestZ = 20;

  function renderCanvasView(container, session, handlers) {
    const currentModeObj = THINKING_MODES.find((m) => m.id === session.mode) || THINKING_MODES[0];

    container.innerHTML = `
      <div class="canvas-toolbar animate-in">
        <div class="prompt-banner">
          <div>
            <div class="prompt-quote">“What's on your mind? Don't organize your thoughts. Just let them flow.”</div>
            <div style="font-size:13px;color:var(--text-secondary);margin-top:3px;">${escapeHtml(currentModeObj.hint)}</div>
          </div>
          <div class="mode-selector" role="group" aria-label="Thinking Mode">
            ${THINKING_MODES.map(
              (m) => `
              <button class="mode-chip ${session.mode === m.id ? 'active' : ''}" data-mode="${m.id}">
                ${escapeHtml(m.label)}
              </button>
            `
            ).join('')}
          </div>
        </div>

        <div class="composer-row">
          <div class="composer-input-wrap">
            <input
              type="text"
              class="composer-input"
              id="thoughtComposerInput"
              placeholder="Drop a random observation, annoyance, question, or weird spark... (Enter to add)"
              aria-label="New thought"
            />
            <div class="color-dots" title="Card colour">
              ${PASTELS.map(
                (c) => `
                <button
                  type="button"
                  class="color-dot ${selectedColor === c.id ? 'selected' : ''}"
                  data-pick-color="${c.id}"
                  style="background:${c.hex}"
                  aria-label="Choose ${c.label}"
                ></button>
              `
              ).join('')}
            </div>
            <label class="icon-btn" title="Attach image to new card" style="cursor:pointer;">
              <i data-lucide="image-plus"></i>
              <input type="file" id="newThoughtImageInput" accept="image/*" hidden />
            </label>
          </div>
          <button class="btn btn-secondary" id="addThoughtBtn">
            <i data-lucide="plus"></i>
            <span>Add Card</span>
          </button>
          <button class="btn btn-primary" id="connectThoughtsBtn" ${session.thoughts.length < 2 ? 'title="Add at least 2 thoughts to connect"' : ''}>
            <i data-lucide="sparkles"></i>
            <span>Connect My Thoughts</span>
          </button>
        </div>

        <div class="canvas-controls-bar">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <span class="badge badge-neutral">${session.thoughts.length} thought card${session.thoughts.length === 1 ? '' : 's'}</span>
            <span style="font-size:12.5px;color:var(--text-muted);">Drag cards anywhere on the board — no categories needed.</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <button class="btn btn-soft btn-sm" id="unexpectedConnBtn">
              <i data-lucide="shuffle"></i>
              <span>Unexpected Connections</span>
            </button>
            <button class="btn btn-secondary btn-sm" id="tidyCanvasBtn">
              <i data-lucide="layout-grid"></i>
              <span>Tidy Layout</span>
            </button>
            <button class="btn btn-secondary btn-sm" id="toggleGridBtn">
              <i data-lucide="${gridMode ? 'move' : 'columns-3'}"></i>
              <span>${gridMode ? 'Free Canvas' : 'Grid View'}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="whiteboard-wrap ${gridMode ? 'grid-mode' : ''}" id="whiteboardWrap">
        <div class="whiteboard-stage" id="whiteboardStage">
          ${renderThoughtCards(session)}
        </div>
        ${
          session.thoughts.length === 0
            ? `<div class="canvas-empty-overlay">
                <div class="canvas-empty-box">
                  <div class="empty-icon"><i data-lucide="sticky-note"></i></div>
                  <h3>Your blank creative whiteboard</h3>
                  <p>Type anything you noticed today, a strange question, or a small annoyance above. You can drag, colour, and attach images to cards freely.</p>
                </div>
              </div>`
            : ''
        }
      </div>
    `;

    bindCanvasEvents(container, session, handlers);
    refreshIcons(container);
  }

  function renderThoughtCards(session) {
    return (session.thoughts || [])
      .map((card, index) => {
        const isEditing = editingCardId === card.id;
        return `
          <article
            class="thought-card pastel-${escapeHtml(card.color || 'lavender')}"
            data-card-id="${card.id}"
            style="left:${Math.round(card.x ?? 40 + (index % 3) * 270)}px;top:${Math.round(card.y ?? 40 + Math.floor(index / 3) * 200)}px;z-index:${card.z || 2};"
          >
            <div class="thought-card-head">
              <span class="thought-card-handle">
                <i data-lucide="grip-horizontal" style="width:14px;height:14px;"></i>
                <span>#${index + 1}</span>
              </span>
              <div class="thought-card-actions">
                <label class="icon-btn" title="Add or replace image" style="width:28px;height:28px;cursor:pointer;">
                  <i data-lucide="image" style="width:14px;height:14px;"></i>
                  <input type="file" class="card-img-upload" data-card-id="${card.id}" accept="image/*" hidden />
                </label>
                <button class="icon-btn card-edit-btn" data-card-id="${card.id}" title="Edit thought" style="width:28px;height:28px;">
                  <i data-lucide="${isEditing ? 'check' : 'pencil'}" style="width:14px;height:14px;"></i>
                </button>
                <button class="icon-btn card-delete-btn" data-card-id="${card.id}" title="Delete card" style="width:28px;height:28px;">
                  <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                </button>
              </div>
            </div>

            ${
              card.image
                ? `<div style="position:relative;">
                    <img src="${card.image}" alt="Thought attachment" class="thought-card-img" data-preview-img="${card.id}" />
                    <button class="icon-btn card-remove-img-btn" data-card-id="${card.id}" title="Remove image" style="position:absolute;top:6px;right:6px;width:24px;height:24px;background:rgba(255,255,255,0.88);">
                      <i data-lucide="x" style="width:12px;height:12px;"></i>
                    </button>
                  </div>`
                : ''
            }

            ${
              isEditing
                ? `<textarea class="thought-card-textarea" data-edit-area="${card.id}">${escapeHtml(card.text)}</textarea>`
                : `<div class="thought-card-body" data-dbl-edit="${card.id}">${escapeHtml(card.text)}</div>`
            }

            <div class="thought-card-palette">
              ${PASTELS.map(
                (p) => `
                <button
                  type="button"
                  class="color-dot ${card.color === p.id ? 'selected' : ''}"
                  data-card-color="${p.id}"
                  data-card-id="${card.id}"
                  style="width:14px;height:14px;background:${p.hex};border-width:1.5px;"
                  aria-label="Set card to ${p.label}"
                ></button>
              `
              ).join('')}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function bindCanvasEvents(container, session, handlers) {
    let pendingNewImage = '';

    // Thinking mode chips
    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.onclick = () => {
        session.mode = btn.dataset.mode;
        handlers.onSessionChange();
        renderCanvasView(container, session, handlers);
      };
    });

    // Color picker for new card
    container.querySelectorAll('[data-pick-color]').forEach((btn) => {
      btn.onclick = () => {
        selectedColor = btn.dataset.pickColor;
        container.querySelectorAll('[data-pick-color]').forEach((d) => d.classList.toggle('selected', d === btn));
      };
    });

    const newImgInput = container.querySelector('#newThoughtImageInput');
    if (newImgInput) {
      newImgInput.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          pendingNewImage = await compressImageFile(file);
          showToast('Image ready — add your thought card to place it on the board.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    }

    const inputEl = container.querySelector('#thoughtComposerInput');
    const addThought = () => {
      const text = (inputEl.value || '').trim();
      if (!text && !pendingNewImage) {
        showToast('Write a thought or attach an image first.', 'warning');
        inputEl.focus();
        return;
      }
      const count = session.thoughts.length;
      const col = count % 4;
      const row = Math.floor(count / 4);
      session.thoughts.push({
        id: uid('thought'),
        text: text || '(Visual observation)',
        color: selectedColor,
        x: 40 + col * 268 + (row % 2) * 20,
        y: 38 + row * 195,
        z: ++highestZ,
        image: pendingNewImage
      });
      pendingNewImage = '';
      inputEl.value = '';
      handlers.onSessionChange();
      renderCanvasView(container, session, handlers);
      container.querySelector('#thoughtComposerInput')?.focus();
    };

    container.querySelector('#addThoughtBtn').onclick = addThought;
    inputEl.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        addThought();
      }
    };

    container.querySelector('#connectThoughtsBtn').onclick = () => handlers.onConnect();
    container.querySelector('#unexpectedConnBtn').onclick = () => handlers.onUnexpectedConnections();

    container.querySelector('#toggleGridBtn').onclick = () => {
      gridMode = !gridMode;
      renderCanvasView(container, session, handlers);
    };

    container.querySelector('#tidyCanvasBtn').onclick = () => {
      session.thoughts.forEach((t, idx) => {
        t.x = 38 + (idx % 4) * 268;
        t.y = 38 + Math.floor(idx / 4) * 210;
      });
      handlers.onSessionChange();
      renderCanvasView(container, session, handlers);
      showToast('Canvas cards tidied.', 'success');
    };

    // Card edit / delete / color / image
    container.querySelectorAll('.card-edit-btn').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.cardId;
        if (editingCardId === id) {
          saveCardEdit(container, session, id, handlers);
        } else {
          editingCardId = id;
          renderCanvasView(container, session, handlers);
          const area = container.querySelector(`[data-edit-area="${id}"]`);
          area?.focus();
        }
      };
    });

    container.querySelectorAll('[data-dbl-edit]').forEach((el) => {
      el.ondblclick = () => {
        editingCardId = el.dataset.dblEdit;
        renderCanvasView(container, session, handlers);
        container.querySelector(`[data-edit-area="${editingCardId}"]`)?.focus();
      };
    });

    container.querySelectorAll('[data-edit-area]').forEach((area) => {
      area.onkeydown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          saveCardEdit(container, session, area.dataset.editArea, handlers);
        } else if (e.key === 'Escape') {
          editingCardId = null;
          renderCanvasView(container, session, handlers);
        }
      };
    });

    container.querySelectorAll('.card-delete-btn').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.cardId;
        session.thoughts = session.thoughts.filter((t) => t.id !== id);
        if (editingCardId === id) editingCardId = null;
        handlers.onSessionChange();
        renderCanvasView(container, session, handlers);
      };
    });

    container.querySelectorAll('[data-card-color]').forEach((btn) => {
      btn.onclick = () => {
        const card = session.thoughts.find((t) => t.id === btn.dataset.cardId);
        if (!card) return;
        card.color = btn.dataset.cardColor;
        handlers.onSessionChange();
        renderCanvasView(container, session, handlers);
      };
    });

    container.querySelectorAll('.card-img-upload').forEach((inp) => {
      inp.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const card = session.thoughts.find((t) => t.id === inp.dataset.cardId);
        if (!card) return;
        try {
          card.image = await compressImageFile(file);
          handlers.onSessionChange();
          renderCanvasView(container, session, handlers);
          showToast('Image attached to card.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    });

    container.querySelectorAll('.card-remove-img-btn').forEach((btn) => {
      btn.onclick = () => {
        const card = session.thoughts.find((t) => t.id === btn.dataset.cardId);
        if (!card) return;
        card.image = '';
        handlers.onSessionChange();
        renderCanvasView(container, session, handlers);
      };
    });

    container.querySelectorAll('[data-preview-img]').forEach((img) => {
      img.onclick = () => {
        const card = session.thoughts.find((t) => t.id === img.dataset.previewImg);
        if (!card?.image) return;
        openModal({
          title: 'Thought Attachment',
          bodyHtml: `<img src="${card.image}" alt="Attached visual" style="width:100%;border-radius:12px;" /><p style="margin-top:12px;color:var(--text-secondary);">${escapeHtml(card.text)}</p>`
        });
      };
    });

    // Pointer drag & rearrange on free canvas
    if (!gridMode) {
      const stage = container.querySelector('#whiteboardStage');
      container.querySelectorAll('.thought-card').forEach((el) => {
        el.onpointerdown = (e) => {
          if (e.target.closest('button, input, textarea, label, img')) return;
          const cardId = el.dataset.cardId;
          const card = session.thoughts.find((t) => t.id === cardId);
          if (!card) return;

          el.setPointerCapture(e.pointerId);
          el.classList.add('dragging');
          card.z = ++highestZ;
          el.style.zIndex = card.z;

          const startX = e.clientX;
          const startY = e.clientY;
          const origX = card.x || 0;
          const origY = card.y || 0;

          const onMove = (ev) => {
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            card.x = Math.max(12, origX + dx);
            card.y = Math.max(12, origY + dy);
            el.style.left = `${Math.round(card.x)}px`;
            el.style.top = `${Math.round(card.y)}px`;
            if (stage) {
              stage.style.minWidth = `${Math.max(1120, card.x + 300)}px`;
              stage.style.minHeight = `${Math.max(760, card.y + 260)}px`;
            }
          };

          const onUp = () => {
            el.classList.remove('dragging');
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onUp);
            handlers.onSessionChange();
          };

          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onUp);
        };
      });
    }
  }

  function saveCardEdit(container, session, id, handlers) {
    const area = container.querySelector(`[data-edit-area="${id}"]`);
    const card = session.thoughts.find((t) => t.id === id);
    if (card && area) {
      const next = area.value.trim();
      if (!next && !card.image) {
        showToast('Card text cannot be empty.', 'warning');
        return;
      }
      card.text = next || '(Visual observation)';
    }
    editingCardId = null;
    handlers.onSessionChange();
    renderCanvasView(container, session, handlers);
  }

  global.MindMeshCanvas = {
    renderCanvasView
  };
})(window);
