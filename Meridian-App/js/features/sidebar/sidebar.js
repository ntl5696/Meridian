window.FS.sidebar = window.FS.sidebar || {};

window.FS.sidebar.renderSidebarTree = function() {
    const { storage, state, dom, utils } = window.FS;
    const tree = dom.sidebarTree;
    tree.innerHTML = '';

    const excluded = storage.getExcludedIds();
    const docs = storage.getDocumentsFromStorage();

    if (state.searchQuery) {
        window.FS.sidebar.renderSearchResults(docs);
    } else {
        const hosts = [tree]; // where rows go at each depth
        storage.getGroups().forEach(({ folder, depth, docs: nested }, i, groups) => {
            let host = tree;
            if (folder) {
                let below = nested.length;
                for (let j = i + 1; j < groups.length && groups[j].depth > depth; j++) below += groups[j].docs.length;
                const row = document.createElement('div');
                row.className = 'tree-item tree-folder';
                row.classList.toggle('active-file', state.mode !== 'write' && state.scopeFolderId === folder.id);
                row.classList.toggle('excluded', excluded.has(folder.id));
                row.dataset.id = folder.id;
                row.draggable = true;
                row.tabIndex = 0;
                row.setAttribute('role', 'treeitem');
                row.setAttribute('aria-expanded', String(!!folder.isOpen));
                row.innerHTML = `
                    <button class="folder-arrow" tabindex="-1" aria-label="Expand or collapse"><i data-lucide="chevron-right"></i></button>
                    <span class="tree-item-icon"><i data-lucide="${folder.isOpen ? 'folder-open' : 'folder'}"></i></span>
                    <span class="tree-item-title">${utils.escapeHtml(folder.name)}</span>
                    <span class="tree-count">${below || ''}</span>
                    <span class="tree-item-actions">
                        <button class="tree-action-btn" data-act="add" title="New document in this folder"><i data-lucide="plus"></i></button>
                        <button class="tree-action-btn" data-act="menu" title="More"><i data-lucide="ellipsis"></i></button>
                    </span>`;
                hosts[depth].appendChild(row);
                host = document.createElement('div');
                host.className = 'folder-sub-tree';
                host.hidden = !folder.isOpen;
                host.setAttribute('role', 'group');
                hosts[depth].appendChild(host);
                hosts[depth + 1] = host;
            }
            nested.forEach(doc => host.appendChild(window.FS.sidebar.createFileTreeRow(doc, excluded.has(doc.id))));
        });
        if (!docs.length && !storage.getFoldersFromStorage().length) {
            tree.innerHTML = '<p class="tree-empty">This project is empty. Add a document or folder to begin.</p>';
        }
    }

    dom.sidebarFilesCount.textContent = `${docs.length} ${docs.length === 1 ? 'document' : 'documents'}`;
    const trashed = storage.getTrash().length;
    document.getElementById('trash-count').textContent = trashed || '';
    window.FS.ui.icons();
};

window.FS.sidebar.renderSearchResults = function(docs) {
    const { state, dom, utils } = window.FS;
    const q = state.searchQuery;
    let hits = 0;
    docs.forEach(doc => {
        const body = [utils.toPlainText(doc.content), doc.synopsis, doc.notes].filter(Boolean).join('\n');
        const at = body.toLowerCase().indexOf(q);
        if (at === -1 && !doc.title.toLowerCase().includes(q)) return;
        hits++;
        const row = window.FS.sidebar.createFileTreeRow(doc, false);
        row.draggable = false;
        if (at !== -1) {
            const from = Math.max(0, at - 24);
            const snippet = document.createElement('span');
            snippet.className = 'tree-snippet';
            snippet.innerHTML = (from ? '…' : '') + utils.escapeHtml(body.slice(from, at)) +
                `<mark>${utils.escapeHtml(body.slice(at, at + q.length))}</mark>` +
                utils.escapeHtml(body.slice(at + q.length, at + q.length + 60));
            row.classList.add('has-snippet');
            row.appendChild(snippet);
        }
        dom.sidebarTree.appendChild(row);
    });
    if (!hits) {
        const p = document.createElement('p');
        p.className = 'tree-empty';
        p.textContent = `Nothing matches “${dom.sidebarSearchInput.value.trim()}”.`;
        dom.sidebarTree.appendChild(p);
    }
};

window.FS.sidebar.createFileTreeRow = function(doc, isExcluded) {
    const { state, utils } = window.FS;
    const row = document.createElement('div');
    row.className = 'tree-item tree-file';
    row.classList.toggle('active-file', state.mode === 'write' && state.activeDocId === doc.id);
    row.classList.toggle('excluded', !!isExcluded);
    if (isExcluded) row.title = 'Not included when compiling';
    row.dataset.id = doc.id;
    row.draggable = true;
    row.tabIndex = 0;
    row.setAttribute('role', 'treeitem');
    row.innerHTML = `
        <span class="tree-item-icon"><i data-lucide="file-text"></i></span>
        <span class="tree-item-title">${utils.escapeHtml(doc.title)}</span>
        ${doc.label ? `<span class="label-dot" data-label="${utils.escapeHtml(doc.label)}"></span>` : ''}
        <span class="tree-count">${(doc.words || 0).toLocaleString()}</span>
        <span class="tree-item-actions">
            <button class="tree-action-btn" data-act="menu" title="More"><i data-lucide="ellipsis"></i></button>
        </span>`;
    return row;
};

// Cheap in-place update while typing, instead of rebuilding the tree.
window.FS.sidebar.updateWordCount = function(docId, words) {
    const el = document.querySelector(`.tree-file[data-id="${docId}"] .tree-count`);
    if (el) el.textContent = words.toLocaleString();
};

window.FS.sidebar.selectDocument = function(docId) {
    const { state, dom, storage, ui } = window.FS;
    if (state.sessionActive) window.FS.editor.completeSession(true);

    const doc = storage.getDocument(docId);
    if (!doc) return;

    state.activeDocId = docId;
    localStorage.setItem('flowstate_active_doc_id', docId);
    window.FS.workspaces.updateWorkspace(state.activeWorkspaceId, { lastDocId: docId });

    window.FS.find.close();
    window.FS.editor.loadContent(doc);
    window.FS.editor.showSessionSetup(true);
    ui.setMode('write');
    window.FS.sidebar.renderSidebarTree();
    window.FS.inspector.refresh();
};

window.FS.sidebar.selectFolder = function(folderId) {
    const { state, ui } = window.FS;
    state.scopeFolderId = folderId;
    ui.setMode(state.mode === 'write' ? 'cork' : state.mode);
    window.FS.sidebar.renderSidebarTree();
};

// Switch views and keep the binder's highlighted row in step.
window.FS.sidebar.showMode = function(mode) {
    window.FS.ui.setMode(mode);
    window.FS.sidebar.renderSidebarTree();
    window.FS.editor.updateStatusBar();
};

window.FS.sidebar.openItemMenu = function(id, x, y) {
    const { sidebar, storage, ui } = window.FS;
    const folder = storage.getFoldersFromStorage().find(f => f.id === id);
    if (folder) {
        ui.contextMenu(x, y, [
            { label: 'New document here', icon: 'file-plus', action: () => sidebar.createNewDocument(id) },
            { label: 'New folder inside', icon: 'folder-plus', action: () => sidebar.createNewFolder(id) },
            { label: 'Show as corkboard', icon: 'layout-grid', action: () => { window.FS.state.mode = 'cork'; sidebar.selectFolder(id); } },
            { label: 'Read continuously', icon: 'scroll-text', action: () => { window.FS.state.mode = 'manuscript'; sidebar.selectFolder(id); } },
            { label: 'Rename', icon: 'pencil', action: () => sidebar.triggerRenameItem(id, true) },
            ...(folder.parentId ? [{ label: 'Move out one level', icon: 'corner-left-up', action: () => sidebar.moveFolderOut(id) }] : []),
            '-',
            { label: 'Move to trash', icon: 'trash-2', danger: true, action: () => sidebar.deleteFolder(id) }
        ]);
        return;
    }
    const included = !storage.getExcludedIds().has(id);
    ui.contextMenu(x, y, [
        { label: 'Open', icon: 'file-text', action: () => sidebar.selectDocument(id) },
        { label: 'Rename', icon: 'pencil', action: () => sidebar.triggerRenameItem(id, false) },
        { label: 'Duplicate', icon: 'copy', action: () => sidebar.duplicateDocument(id) },
        { label: 'Take snapshot', icon: 'camera', action: () => window.FS.inspector.takeSnapshot(id) },
        {
            label: included ? 'Leave out of compile' : 'Include in compile',
            icon: included ? 'book-x' : 'book-check',
            action: () => { storage.setIncluded(id, !included); sidebar.refreshAll(); }
        },
        '-',
        { label: 'Move to trash', icon: 'trash-2', danger: true, action: () => sidebar.deleteDocument(id) }
    ]);
};

// Re-render everything that shows document metadata.
window.FS.sidebar.refreshAll = function() {
    window.FS.sidebar.renderSidebarTree();
    window.FS.planning.render();
    window.FS.inspector.refresh();
    window.FS.ui.updateActiveDocumentHeader();
};

window.FS.sidebar.initDragAndDrop = function(tree) {
    let dragId = null;
    const isFolder = id => window.FS.storage.getFoldersFromStorage().some(f => f.id === id);
    const clear = () => tree.querySelectorAll('.drop-before,.drop-after,.drop-into')
        .forEach(el => el.classList.remove('drop-before', 'drop-after', 'drop-into'));

    // Where would a drop at this event land? null means "end of loose documents".
    const target = (e) => {
        const row = e.target.closest('.tree-item');
        if (!row || row.dataset.id === dragId) return { row: null };
        const r = row.getBoundingClientRect();
        const at = (e.clientY - r.top) / r.height;
        const before = at < 0.5;
        const overFolder = row.classList.contains('tree-folder');
        if (isFolder(dragId)) {
            // Edges reorder, the middle nests. A folder can't go inside itself.
            if (!overFolder || window.FS.storage.folderAndBelow(dragId).includes(row.dataset.id)) return { row: null };
            return { row, where: at < 0.3 ? 'before' : at > 0.7 ? 'after' : 'into' };
        }
        return { row, where: overFolder ? 'into' : (before ? 'before' : 'after') };
    };

    tree.addEventListener('dragstart', (e) => {
        const row = e.target.closest('.tree-item');
        if (!row) return;
        dragId = row.dataset.id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragId);
        row.classList.add('dragging');
    });
    tree.addEventListener('dragend', () => {
        dragId = null;
        clear();
        tree.querySelectorAll('.dragging').forEach(el => el.classList.remove('dragging'));
    });
    tree.addEventListener('dragover', (e) => {
        if (!dragId) return;
        e.preventDefault();
        clear();
        const t = target(e);
        if (t.row) t.row.classList.add('drop-' + t.where);
    });
    tree.addEventListener('dragleave', (e) => {
        if (!tree.contains(e.relatedTarget)) clear();
    });
    tree.addEventListener('drop', (e) => {
        if (!dragId) return;
        e.preventDefault();
        const id = dragId;
        const t = target(e);
        clear();
        if (isFolder(id)) {
            if (t.row) window.FS.sidebar.moveFolder(id, t.row.dataset.id, t.where);
            else if (!e.target.closest('.tree-item')) window.FS.sidebar.moveFolder(id, null);
        } else if (!t.row) {
            if (!e.target.closest('.tree-item')) window.FS.sidebar.moveDocument(id, null);
        } else if (t.where === 'into') {
            window.FS.sidebar.moveDocument(id, t.row.dataset.id);
        } else {
            const ref = window.FS.storage.getDocument(t.row.dataset.id);
            window.FS.sidebar.moveDocument(id, ref.folderId, ref.id, t.where);
        }
    });
};

window.FS.sidebar.initSidebarEvents = function() {
    const { dom, sidebar } = window.FS;
    const tree = dom.sidebarTree;

    dom.sidebarSearchInput.addEventListener('input', (e) => {
        window.FS.state.searchQuery = e.target.value.toLowerCase().trim();
        sidebar.renderSidebarTree();
    });
    dom.sidebarSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && e.target.value) {
            e.preventDefault();
            e.target.value = '';
            e.target.dispatchEvent(new Event('input'));
        }
    });

    // New documents land beside whatever the writer is working on.
    dom.btnNewFile.addEventListener('click', () => sidebar.createNewDocument(sidebar.currentFolderId()));
    // Beside the current folder, or inside it when a folder is what's selected.
    dom.btnNewFolder.addEventListener('click', () => sidebar.createNewFolder(sidebar.newFolderParent()));
    document.getElementById('btn-empty-new').addEventListener('click', () => sidebar.createNewDocument(sidebar.currentFolderId()));
    document.getElementById('btn-trash').addEventListener('click', () => sidebar.openTrash());

    const activate = (row) => {
        if (row.classList.contains('tree-folder')) sidebar.selectFolder(row.dataset.id);
        else sidebar.selectDocument(row.dataset.id);
    };

    tree.addEventListener('click', (e) => {
        const row = e.target.closest('.tree-item');
        if (!row || e.target.closest('.rename-input')) return;
        const id = row.dataset.id;
        const act = e.target.closest('[data-act]');
        if (act && act.dataset.act === 'add') return sidebar.createNewDocument(id);
        if (act) {
            const r = act.getBoundingClientRect();
            return sidebar.openItemMenu(id, r.left, r.bottom + 4);
        }
        if (e.target.closest('.folder-arrow')) return sidebar.toggleFolderOpen(id);
        // The second click of a double-click means "rename", not "open again".
        if (e.detail > 1) return;
        activate(row);
    });

    tree.addEventListener('dblclick', (e) => {
        const row = e.target.closest('.tree-item');
        if (!row || e.target.closest('button, .rename-input')) return;
        sidebar.triggerRenameItem(row.dataset.id, row.classList.contains('tree-folder'));
    });

    tree.addEventListener('contextmenu', (e) => {
        const row = e.target.closest('.tree-item');
        if (!row || e.target.closest('.rename-input')) return;
        e.preventDefault();
        sidebar.openItemMenu(row.dataset.id, e.clientX, e.clientY);
    });

    tree.addEventListener('keydown', (e) => {
        const row = e.target.closest('.tree-item');
        if (!row || e.target !== row) return;
        const id = row.dataset.id;
        const isFolder = row.classList.contains('tree-folder');
        const rows = [...tree.querySelectorAll('.tree-item')].filter(r => r.offsetParent);
        const at = rows.indexOf(row);
        const refocus = () => { const r = tree.querySelector(`[data-id="${id}"]`); if (r) r.focus(); };
        const open = row.getAttribute('aria-expanded') === 'true';

        if (e.key === 'ArrowDown') { if (rows[at + 1]) rows[at + 1].focus(); }
        else if (e.key === 'ArrowUp') { if (rows[at - 1]) rows[at - 1].focus(); }
        else if ((e.key === 'ArrowRight' && isFolder && !open) || (e.key === 'ArrowLeft' && isFolder && open)) {
            sidebar.toggleFolderOpen(id);
            refocus();
        }
        else if (e.key === 'Enter') activate(row);
        else if (e.key === 'F2') sidebar.triggerRenameItem(id, isFolder);
        else if (e.key === 'Delete') { if (isFolder) sidebar.deleteFolder(id); else sidebar.deleteDocument(id); }
        else return;
        e.preventDefault();
        e.stopPropagation();
    });

    sidebar.initDragAndDrop(tree);
};
