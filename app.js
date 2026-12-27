(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const storageKey = 'wirepaint-studio-v1';
  const artboard = $('#artboard');
  const canvasWrap = $('#canvasWrap');
  const state = {
    projects: [],
    activeId: null,
    tool: 'select',
    selectedId: null,
    zoom: 1,
    showGrid: false,
    history: [],
    historyIndex: -1,
    dragging: null,
    resizing: null,
    drawing: null,
  };

  const toolMeta = {
    frame: { label: 'Section', tag: 'FRAME', cls: 'frame', size: [520, 120], style: 'outline' },
    text: { label: 'Headline', tag: 'TEXT', cls: 'text', size: [300, 64], style: 'soft' },
    button: { label: 'Primary CTA', tag: 'BUTTON', cls: 'button', size: [150, 44], style: 'dark' },
    image: { label: 'Image placeholder', tag: 'IMAGE', cls: 'image', size: [240, 150], style: 'soft' },
    columns: { label: 'Three columns', tag: 'COLUMNS', cls: 'columns', size: [520, 145], style: 'outline' },
  };

  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const clone = (value) => JSON.parse(JSON.stringify(value));

  function makeProject(name = 'Launch page') {
    return {
      id: uid(),
      name,
      updatedAt: Date.now(),
      blocks: [
        { id: uid(), type: 'frame', tag: 'NAV', name: 'Navigation', content: 'Logo · Product · Pricing · Contact', x: 52, y: 34, w: 856, h: 58, style: 'outline' },
        { id: uid(), type: 'text', tag: 'HERO', name: 'Hero headline', content: 'A better way to build your next big idea', x: 82, y: 142, w: 470, h: 108, style: 'soft' },
        { id: uid(), type: 'text', tag: 'BODY', name: 'Hero supporting copy', content: 'Short, clear, and focused on the outcome your audience wants.', x: 82, y: 270, w: 390, h: 62, style: 'outline' },
        { id: uid(), type: 'button', tag: 'CTA', name: 'Primary call to action', content: 'Get started', x: 82, y: 362, w: 150, h: 44, style: 'dark' },
        { id: uid(), type: 'image', tag: 'MEDIA', name: 'Hero visual', content: 'Product screenshot or illustration', x: 600, y: 132, w: 260, h: 220, style: 'filled' },
        { id: uid(), type: 'columns', tag: 'FEATURES', name: 'Feature cards', content: 'Fast setup · Flexible blocks · Export-ready', x: 82, y: 458, w: 778, h: 112, style: 'outline' },
      ],
    };
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.projects?.length) {
        state.projects = saved.projects;
        state.activeId = saved.activeId || saved.projects[0].id;
      }
    } catch (error) {
      console.warn('Wirepaint storage reset', error);
    }
    if (!state.projects.length) {
      const first = makeProject();
      state.projects = [first];
      state.activeId = first.id;
    }
    const project = activeProject();
    state.activeId = project.id;
    state.history = [clone(project.blocks)];
    state.historyIndex = 0;
    renderAll();
  }

  function persist() {
    localStorage.setItem(storageKey, JSON.stringify({ projects: state.projects, activeId: state.activeId }));
    $('#saveState').textContent = 'All changes saved';
  }

  function activeProject() {
    return state.projects.find((project) => project.id === state.activeId) || state.projects[0];
  }

  function markDirty() {
    const project = activeProject();
    project.updatedAt = Date.now();
    $('#saveState').textContent = 'Saving…';
    window.clearTimeout(markDirty.timer);
    markDirty.timer = window.setTimeout(persist, 250);
  }

  function snapshot() {
    const blocks = clone(activeProject().blocks);
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(blocks);
    state.historyIndex = state.history.length - 1;
    if (state.history.length > 30) {
      state.history.shift();
      state.historyIndex -= 1;
    }
    markDirty();
  }

  function renderAll() {
    renderLandings();
    renderCanvas();
    renderInspector();
    $('#landingName').value = activeProject().name;
    $('#landingCount').textContent = state.projects.length;
    $('#zoomLevel').textContent = `${Math.round(state.zoom * 100)}%`;
    artboard.style.transform = `scale(${state.zoom})`;
    artboard.classList.toggle('show-grid', state.showGrid);
  }

  function renderLandings() {
    const list = $('#landingList');
    list.innerHTML = '';
    state.projects.forEach((project) => {
      const row = document.createElement('button');
      row.className = `landing-row ${project.id === state.activeId ? 'active' : ''}`;
      row.type = 'button';
      row.innerHTML = `<span class="landing-thumb"></span><span>${escapeHtml(project.name)}</span><span class="row-menu" aria-hidden="true">•••</span>`;
      row.addEventListener('click', () => switchProject(project.id));
      list.appendChild(row);
    });
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
  }

  function blockMarkup(block) {
    const selected = block.id === state.selectedId ? ' selected' : '';
    const style = block.style || 'outline';
    return `<div class="block ${escapeHtml(block.type)} ${escapeHtml(style)}${selected}" data-id="${block.id}" style="left:${block.x}px;top:${block.y}px;width:${block.w}px;height:${block.h}px"><span class="block-tag">${escapeHtml(block.tag || block.type)}</span><span class="block-label">${escapeHtml(block.name || block.content || 'Untitled block')}</span>${block.type === 'columns' ? '<span class="column-guides"><i></i><i></i><i></i></span>' : ''}${block.type === 'image' ? '<span class="image-cross">＋</span>' : ''}<span class="handle nw" data-handle="nw"></span><span class="handle ne" data-handle="ne"></span><span class="handle sw" data-handle="sw"></span><span class="handle se" data-handle="se"></span></div>`;
  }

  function renderCanvas() {
    artboard.innerHTML = activeProject().blocks.map(blockMarkup).join('');
    artboard.classList.toggle('show-grid', state.showGrid);
    $('#canvasHint').style.opacity = activeProject().blocks.length ? '0' : '1';
    $$('.block').forEach((element) => {
      element.addEventListener('pointerdown', onBlockPointerDown);
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        selectBlock(element.dataset.id);
      });
      element.querySelectorAll('.handle').forEach((handle) => handle.addEventListener('pointerdown', onResizePointerDown));
    });
  }

  function renderInspector() {
    const block = activeProject().blocks.find((item) => item.id === state.selectedId);
    $('#inspectorEmpty').classList.toggle('hidden', !!block);
    $('#inspectorContent').classList.toggle('hidden', !block);
    if (!block) return;
    $('#selectionPreview').innerHTML = `<span class="preview-type">${escapeHtml(block.tag || block.type)}</span><span class="preview-label">${escapeHtml(block.name || 'Untitled block')}</span>`;
    $('#propName').value = block.name || '';
    $('#propContent').value = block.content || '';
    $('#propX').value = Math.round(block.x);
    $('#propY').value = Math.round(block.y);
    $('#propW').value = Math.round(block.w);
    $('#propH').value = Math.round(block.h);
    $('#propStyle').value = block.style || 'outline';
  }

  function selectBlock(id) {
    state.selectedId = id;
    renderCanvas();
    renderInspector();
  }

  function switchProject(id) {
    state.activeId = id;
    state.selectedId = null;
    const project = activeProject();
    state.activeId = project.id;
    state.history = [clone(project.blocks)];
    state.historyIndex = 0;
    persist();
    renderAll();
  }

  function canvasPoint(event) {
    const rect = artboard.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / state.zoom, 0, 960),
      y: clamp((event.clientY - rect.top) / state.zoom, 0, 620),
    };
  }

  function onBlockPointerDown(event) {
    if (state.tool !== 'select') return;
    const element = event.currentTarget;
    const block = activeProject().blocks.find((item) => item.id === element.dataset.id);
    if (!block) return;
    event.preventDefault();
    selectBlock(block.id);
    const point = canvasPoint(event);
    state.dragging = { id: block.id, dx: point.x - block.x, dy: point.y - block.y };
    element.setPointerCapture?.(event.pointerId);
  }

  function onResizePointerDown(event) {
    if (state.tool !== 'select') return;
    event.preventDefault();
    event.stopPropagation();
    const element = event.currentTarget.closest('.block');
    const block = activeProject().blocks.find((item) => item.id === element?.dataset.id);
    if (!block) return;
    selectBlock(block.id);
    const point = canvasPoint(event);
    state.resizing = { id: block.id, handle: event.currentTarget.dataset.handle, start: point, original: { x: block.x, y: block.y, w: block.w, h: block.h } };
    element.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (state.resizing) {
      const block = activeProject().blocks.find((item) => item.id === state.resizing.id);
      if (!block) return;
      const point = canvasPoint(event);
      const dx = point.x - state.resizing.start.x;
      const dy = point.y - state.resizing.start.y;
      const original = state.resizing.original;
      let x = original.x, y = original.y, w = original.w, h = original.h;
      if (state.resizing.handle.includes('e')) w = clamp(original.w + dx, 24, 960 - original.x);
      if (state.resizing.handle.includes('s')) h = clamp(original.h + dy, 24, 620 - original.y);
      if (state.resizing.handle.includes('w')) { w = clamp(original.w - dx, 24, original.x + original.w); x = original.x + original.w - w; }
      if (state.resizing.handle.includes('n')) { h = clamp(original.h - dy, 24, original.y + original.h); y = original.y + original.h - h; }
      Object.assign(block, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
      renderCanvas();
      renderInspector();
      return;
    }
    if (state.dragging) {
      const block = activeProject().blocks.find((item) => item.id === state.dragging.id);
      if (!block) return;
      const point = canvasPoint(event);
      block.x = clamp(Math.round(point.x - state.dragging.dx), 0, 960 - block.w);
      block.y = clamp(Math.round(point.y - state.dragging.dy), 0, 620 - block.h);
      renderCanvas();
      renderInspector();
      return;
    }
    if (state.drawing) {
      const point = canvasPoint(event);
      const start = state.drawing.start;
      const block = state.drawing.block;
      block.x = Math.round(Math.min(start.x, point.x));
      block.y = Math.round(Math.min(start.y, point.y));
      block.w = Math.max(24, Math.round(Math.abs(point.x - start.x)));
      block.h = Math.max(24, Math.round(Math.abs(point.y - start.y)));
      renderCanvas();
    }
  }

  function onPointerUp() {
    if (state.resizing) {
      state.resizing = null;
      snapshot();
    }
    if (state.dragging) {
      state.dragging = null;
      snapshot();
    }
    if (state.drawing) {
      state.drawing = null;
      snapshot();
      renderInspector();
    }
  }

  function startDrawing(event) {
    if (state.tool === 'select') {
      if (event.target === artboard) selectBlock(null);
      return;
    }
    if (!toolMeta[state.tool]) return;
    event.preventDefault();
    const point = canvasPoint(event);
    const meta = toolMeta[state.tool];
    const block = { id: uid(), type: state.tool, tag: meta.tag, name: meta.label, content: meta.label, x: point.x, y: point.y, w: meta.size[0], h: meta.size[1], style: meta.style };
    block.x = clamp(Math.round(block.x), 0, 960 - block.w);
    block.y = clamp(Math.round(block.y), 0, 620 - block.h);
    activeProject().blocks.push(block);
    state.selectedId = block.id;
    state.drawing = { block, start: point };
    renderCanvas();
    renderInspector();
  }

  function setTool(tool) {
    state.tool = tool;
    $$('.tool[data-tool]').forEach((button) => button.classList.toggle('active', button.dataset.tool === tool));
    artboard.style.cursor = tool === 'select' ? 'default' : 'crosshair';
  }

  function updateSelected(property, value) {
    const block = activeProject().blocks.find((item) => item.id === state.selectedId);
    if (!block) return;
    if (['x', 'y', 'w', 'h'].includes(property)) {
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) return;
      block[property] = Math.round(numeric);
      block.x = clamp(block.x, 0, 960 - Math.max(24, block.w));
      block.y = clamp(block.y, 0, 620 - Math.max(24, block.h));
      block.w = Math.max(24, block.w);
      block.h = Math.max(24, block.h);
    } else {
      block[property] = value;
    }
    renderCanvas();
    renderInspector();
    snapshot();
  }

  function duplicateSelected() {
    const block = activeProject().blocks.find((item) => item.id === state.selectedId);
    if (!block) return;
    const copy = { ...clone(block), id: uid(), name: `${block.name || 'Block'} copy`, x: clamp(block.x + 24, 0, 960 - block.w), y: clamp(block.y + 24, 0, 620 - block.h) };
    activeProject().blocks.push(copy);
    state.selectedId = copy.id;
    snapshot();
    renderCanvas();
    renderInspector();
  }

  function deleteSelected() {
    if (!state.selectedId) return;
    const project = activeProject();
    project.blocks = project.blocks.filter((block) => block.id !== state.selectedId);
    state.selectedId = null;
    snapshot();
    renderCanvas();
    renderInspector();
  }

  function clearCanvas() {
    if (!activeProject().blocks.length) return;
    activeProject().blocks = [];
    state.selectedId = null;
    snapshot();
    renderCanvas();
    renderInspector();
  }

  function undo() {
    if (state.historyIndex <= 0) return;
    state.historyIndex -= 1;
    activeProject().blocks = clone(state.history[state.historyIndex]);
    state.selectedId = null;
    persist();
    renderCanvas();
    renderInspector();
  }

  function redo() {
    if (state.historyIndex >= state.history.length - 1) return;
    state.historyIndex += 1;
    activeProject().blocks = clone(state.history[state.historyIndex]);
    state.selectedId = null;
    persist();
    renderCanvas();
    renderInspector();
  }

  function newLanding() {
    const project = makeProject(`Landing ${state.projects.length + 1}`);
    project.blocks = [];
    state.projects.unshift(project);
    state.activeId = project.id;
    state.selectedId = null;
    state.history = [[]];
    state.historyIndex = 0;
    persist();
    renderAll();
  }

  function exportPrompt() {
    const project = activeProject();
    const lines = project.blocks.map((block, index) => `${index + 1}. ${block.name || block.type} — ${block.type}, at ${block.x}px / ${block.y}px, ${block.w}px × ${block.h}px${block.content ? `, content: “${block.content}”` : ''}`);
    const prompt = `Design and build a responsive landing page called “${project.name}”. Use this wireframe as the source of truth. Preserve the order, hierarchy, and relative spacing of the blocks.\n\nBlocks:\n${lines.join('\n')}\n\nUse accessible HTML, clean CSS, and responsive behavior. Treat placeholders as content slots and keep the visual hierarchy clear.`;
    openModal('AI PROMPT', 'Prompt for your coding or design AI', prompt, 'Copy prompt');
  }

  function exportHtml() {
    const project = activeProject();
    const htmlBlocks = project.blocks.map((block) => {
      const text = escapeHtml(block.content || block.name || '');
      const style = `left:${block.x}px;top:${block.y}px;width:${block.w}px;height:${block.h}px`;
      const tag = block.type === 'button' ? 'button' : block.type === 'text' ? 'p' : block.type === 'frame' ? 'section' : 'div';
      return `  <${tag} class="wire-block wire-${block.type} wire-${block.style || 'outline'}" style="${style}" data-name="${escapeHtml(block.name)}">${text}</${tag}>`;
    }).join('\n');
    const html = `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${escapeHtml(project.name)}</title>\n  <style>body{margin:0;background:#eef1f1;font:14px system-ui;color:#182025}.wire-canvas{position:relative;width:960px;height:620px;margin:48px auto;background:#fff;box-shadow:0 12px 35px #2833351c}.wire-block{position:absolute;display:grid;place-items:center;padding:10px;border:1px solid #aeb9bb;border-radius:5px;box-sizing:border-box;text-align:center}.wire-soft{background:#f4f6f6}.wire-filled{background:#e3e8e7}.wire-dark{background:#182025;color:#fff;border-color:#182025}.wire-button{cursor:pointer}</style>\n</head>\n<body>\n  <main class="wire-canvas" aria-label="${escapeHtml(project.name)}">\n${htmlBlocks}\n  </main>\n</body>\n</html>`;
    openModal('HTML EXPORT', 'Static scaffold for your landing page', html, 'Copy HTML');
    $('#downloadExport').textContent = 'Download .html';
    $('#downloadExport').style.display = 'inline-flex';
  }

  function openModal(kicker, title, output, copyLabel) {
    $('#modalKicker').textContent = kicker;
    $('#modalTitle').textContent = title;
    $('#exportOutput').value = output;
    $('#copyExport').textContent = copyLabel;
    $('#downloadExport').style.display = 'none';
    $('#modalHint').textContent = `${output.length.toLocaleString()} characters`;
    $('#modalBackdrop').classList.remove('hidden');
    $('#exportOutput').focus();
  }

  function closeModal() {
    $('#modalBackdrop').classList.add('hidden');
  }

  function copyExport() {
    const value = $('#exportOutput').value;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(value).then(() => toast('Copied to clipboard')).catch(() => fallbackCopy(value));
    } else {
      fallbackCopy(value);
    }
  }

  function fallbackCopy(value) {
    $('#exportOutput').focus();
    $('#exportOutput').select();
    document.execCommand('copy');
    toast('Copied to clipboard');
  }

  function downloadExport() {
    const blob = new Blob([$('#exportOutput').value], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${activeProject().name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'landing'}.html`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function toast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 1800);
  }

  function bind() {
    $$('.tool[data-tool]').forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));
    $('#newLandingBtn').addEventListener('click', newLanding);
    $('#landingName').addEventListener('change', (event) => { activeProject().name = event.target.value.trim() || 'Untitled landing'; markDirty(); renderLandings(); });
    $('#landingName').addEventListener('keydown', (event) => { if (event.key === 'Enter') event.currentTarget.blur(); });
    $('#gridBtn').addEventListener('click', () => { state.showGrid = !state.showGrid; artboard.classList.toggle('show-grid', state.showGrid); });
    $('#zoomIn').addEventListener('click', () => { state.zoom = clamp(state.zoom + .1, .5, 1.5); renderAll(); });
    $('#zoomOut').addEventListener('click', () => { state.zoom = clamp(state.zoom - .1, .5, 1.5); renderAll(); });
    $('#undoBtn').addEventListener('click', undo);
    $('#redoBtn').addEventListener('click', redo);
    $('#duplicateBtn').addEventListener('click', duplicateSelected);
    $('#deleteBtn').addEventListener('click', deleteSelected);
    $('#clearCanvas').addEventListener('click', clearCanvas);
    $('#closeInspector').addEventListener('click', () => { state.selectedId = null; renderCanvas(); renderInspector(); });
    $('#showStructure').addEventListener('click', () => openModal('STRUCTURE', 'Landing structure', activeProject().blocks.map((block, index) => `${index + 1}. ${block.name} (${block.type})`).join('\n') || 'No blocks yet.', 'Copy structure'));
    $('#exportPromptBtn').addEventListener('click', exportPrompt);
    $('#exportHtmlBtn').addEventListener('click', exportHtml);
    $('#moreBtn').addEventListener('click', () => toast('Tip: use keyboard shortcuts V, F, T, B, I, and C'));
    $('#closeModal').addEventListener('click', closeModal);
    $('#modalBackdrop').addEventListener('click', (event) => { if (event.target === event.currentTarget) closeModal(); });
    $('#copyExport').addEventListener('click', copyExport);
    $('#downloadExport').addEventListener('click', downloadExport);
    ['propName', 'propContent', 'propX', 'propY', 'propW', 'propH', 'propStyle'].forEach((id) => {
      const input = $(`#${id}`);
      input.addEventListener('change', (event) => updateSelected(id.replace('prop', '').toLowerCase(), event.target.value));
    });
    artboard.addEventListener('pointerdown', startDrawing);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', (event) => {
      if (event.target.matches('input, textarea, select')) return;
      const key = event.key.toLowerCase();
      const shortcut = { v: 'select', f: 'frame', t: 'text', b: 'button', i: 'image', c: 'columns' }[key];
      if (shortcut) { event.preventDefault(); setTool(shortcut); }
      if (event.key === 'Escape') { closeModal(); setTool('select'); }
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteSelected(); }
      if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo(); }
      if ((event.ctrlKey || event.metaKey) && key === 'd') { event.preventDefault(); duplicateSelected(); }
    });
  }

  bind();
  load();
})();

