/* ==========================================================================
   MindMesh Creative Studio — Shared Utilities, Modals, Toasts & Exports
   ========================================================================== */

(function (global) {
  const PASTELS = [
    { id: 'lavender', label: 'Lavender', hex: '#e9ddff' },
    { id: 'butter', label: 'Cream', hex: '#fef0a7' },
    { id: 'mint', label: 'Mint', hex: '#c5f2da' },
    { id: 'sky', label: 'Sky', hex: '#c7e3ff' },
    { id: 'rose', label: 'Blush', hex: '#ffd4e3' },
    { id: 'peach', label: 'Peach', hex: '#ffdcc5' }
  ];

  const THINKING_MODES = [
    {
      id: 'free',
      label: 'Free Thinking',
      hint: 'Let random words, impressions, and half-formed sparks land without judgment.'
    },
    {
      id: 'problem',
      label: 'Problem Hunting',
      hint: 'Notice daily annoyances, bottlenecks, workarounds, and things that feel broken.'
    },
    {
      id: 'observations',
      label: 'Observations',
      hint: 'Capture what you actually see people doing, saying, avoiding, or struggling with.'
    },
    {
      id: 'challenge',
      label: 'Challenge Mode',
      hint: 'Question assumptions, flip defaults, and ask "why does this even work this way?"'
    }
  ];

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(ts) {
    if (!ts) return '';
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleString();
    }
  }

  function refreshIcons(root = document) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    } else {
      // Minimal fallback text symbol when offline without CDN
      root.querySelectorAll('i[data-lucide]').forEach((el) => {
        if (!el.textContent) el.textContent = '•';
      });
    }
  }

  function showToast(message, type = 'info', duration = 3600) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'all 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, duration);
  }

  function openModal({ title, bodyHtml, footerHtml = '', wide = false, onMount = null }) {
    const backdrop = document.getElementById('appModal');
    const card = document.getElementById('modalCard');
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    const footerEl = document.getElementById('modalFooter');

    card.classList.toggle('modal-wide', Boolean(wide));
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    footerEl.innerHTML = footerHtml;
    backdrop.classList.add('open');
    refreshIcons(card);
    if (typeof onMount === 'function') onMount({ bodyEl, footerEl, close: closeModal });
  }

  function closeModal() {
    const backdrop = document.getElementById('appModal');
    backdrop?.classList.remove('open');
  }

  function confirmDialog({ title, message, confirmLabel = 'Delete', danger = true }) {
    return new Promise((resolve) => {
      openModal({
        title,
        bodyHtml: `<p style="color:var(--text-secondary);line-height:1.6;">${escapeHtml(message)}</p>`,
        footerHtml: `
          <button class="btn btn-secondary" id="confirmCancelBtn">Cancel</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirmOkBtn">${escapeHtml(confirmLabel)}</button>
        `,
        onMount: ({ footerEl, close }) => {
          footerEl.querySelector('#confirmCancelBtn').onclick = () => {
            close();
            resolve(false);
          };
          footerEl.querySelector('#confirmOkBtn').onclick = () => {
            close();
            resolve(true);
          };
        }
      });
    });
  }

  function compressImageFile(file, maxWidth = 640, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Please choose a valid image file.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode image.'));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportDiscoveryPdf(sessions) {
    const list = Array.isArray(sessions) ? sessions : [sessions];
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>MindMesh Discovery Report</title>
<style>
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181625; margin: 32px; line-height: 1.55; }
  h1, h2, h3 { font-family: 'Plus Jakarta Sans', Inter, sans-serif; margin-top: 0; }
  .session { page-break-after: always; margin-bottom: 40px; }
  .session:last-child { page-break-after: auto; }
  .meta { color: #534f68; font-size: 13px; margin-bottom: 18px; }
  .section { margin-bottom: 22px; padding: 14px 16px; border: 1px solid #e2deef; border-radius: 10px; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #f3edff; color: #5b21b6; }
  .card-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .thought { padding: 10px 12px; border-radius: 8px; background: #f8f7fc; border: 1px solid #e6e2f2; font-size: 13px; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #6b6685; font-weight: 700; margin-top: 8px; }
  @media print { body { margin: 18px; } }
</style>
</head>
<body>
  <div style="border-bottom:2px solid #7c3aed;padding-bottom:12px;margin-bottom:24px;">
    <h1 style="margin-bottom:4px;">MindMesh – Discovery Report</h1>
    <div style="color:#534f68;font-size:13px;">Observe. Question. Connect. Innovate. · Exported ${escapeHtml(formatDate(Date.now()))}</div>
  </div>
  ${list
    .map(
      (s) => `
    <div class="session">
      <h2>${escapeHtml(s.title)}</h2>
      <div class="meta">Mode: ${escapeHtml(s.mode)} · Thoughts: ${s.thoughts.length} · Problems: ${s.problems.length} · Solutions: ${s.solutions.length} · Updated ${escapeHtml(formatDate(s.updatedAt))}</div>

      <div class="section">
        <h3>Original Thought Cards</h3>
        <div class="card-grid">
          ${s.thoughts.map((t) => `<div class="thought">${escapeHtml(t.text)}</div>`).join('') || '<p>No thoughts captured.</p>'}
        </div>
      </div>

      ${
        s.analysis
          ? `<div class="section">
        <h3>AI Connect Analysis <span class="badge">${s.analysis.isDemo ? 'Demo Mode Sample' : 'Live AI'}</span></h3>
        <p><strong>Summary:</strong> ${escapeHtml(s.analysis.summary || '')}</p>
        <p><strong>Themes:</strong> ${(s.analysis.themes || []).map((th) => escapeHtml(th.title)).join(', ')}</p>
        <p><strong>Contradictions &amp; Recurring Issues:</strong> ${(s.analysis.contradictions || []).map((c) => escapeHtml(c.title)).join(', ')}</p>
      </div>`
          : ''
      }

      ${
        s.problems.length
          ? `<div class="section">
        <h3>Discovered Problems</h3>
        ${s.problems
          .map(
            (p) => `<div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid #eee;">
          <strong>${escapeHtml(p.statement)}</strong>
          <div class="label">Root Causes</div><div>${escapeHtml(p.rootCauses)}</div>
          <div class="label">People Affected</div><div>${escapeHtml(p.peopleAffected)}</div>
          <div class="label">Why It Matters</div><div>${escapeHtml(p.whyItMatters)}</div>
          <div class="label">Existing Limitations</div><div>${escapeHtml(p.existingLimitations)}</div>
          <div class="label">Potential Opportunities (AI Hypothesis)</div><div>${escapeHtml(p.potentialOpportunities)}</div>
        </div>`
          )
          .join('')}
      </div>`
          : ''
      }

      ${
        s.solutions.length
          ? `<div class="section">
        <h3>Generated Solutions</h3>
        ${s.solutions
          .map(
            (sol) => `<div style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #eee;">
          <strong>${escapeHtml(sol.name)}</strong> <span class="badge">${escapeHtml(sol.approach)}</span>
          <p>${escapeHtml(sol.overview)}</p>
          <div class="label">Problem Addressed</div><div>${escapeHtml(sol.problemAddressed)}</div>
          <div class="label">Proposed Solution &amp; Mechanism</div><div>${escapeHtml(sol.proposedSolution)} — ${escapeHtml(sol.workingMechanism)}</div>
          <div class="label">Target Users &amp; Feasibility</div><div>${escapeHtml(sol.targetUsers)} · ${escapeHtml(sol.feasibility)}</div>
          <div class="label">Challenges &amp; Uniqueness</div><div>${escapeHtml(sol.challenges)} | ${escapeHtml(sol.uniqueness)}</div>
          ${
            sol.refinements?.length
              ? `<div class="label">Refinement Log (${sol.refinements.length} entries)</div>
                 <ul>${sol.refinements.map((r) => `<li><strong>${escapeHtml(r.role === 'user' ? r.actionLabel || 'User' : 'AI')}:</strong> ${escapeHtml(r.content)}</li>`).join('')}</ul>`
              : ''
          }
        </div>`
          )
          .join('')}
      </div>`
          : ''
      }
    </div>`
    )
    .join('')}
  <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      showToast('Pop-up blocked — allow pop-ups to print/save PDF.', 'warning');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  global.MindMeshUtils = {
    PASTELS,
    THINKING_MODES,
    uid,
    escapeHtml,
    formatDate,
    refreshIcons,
    showToast,
    openModal,
    closeModal,
    confirmDialog,
    compressImageFile,
    downloadJson,
    exportDiscoveryPdf
  };
})(window);
