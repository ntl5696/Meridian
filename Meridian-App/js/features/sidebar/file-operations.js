window.FS.sidebar = window.FS.sidebar || {};

window.FS.sidebar.toggleFolderOpen = function(folderId) {
    const folders = window.FS.storage.getFoldersFromStorage();
    const f = folders.find(folder => folder.id === folderId);
    if (!f) return;
    f.isOpen = !f.isOpen;
    window.FS.storage.saveFolders(folders);
    window.FS.sidebar.renderSidebarTree();
};

window.FS.sidebar.currentFolderId = function() {
    const { state, storage } = window.FS;
    if (state.mode !== 'write') return state.scopeFolderId || null;
    const doc = state.activeDocId && storage.getDocument(state.activeDocId);
    return doc ? doc.folderId : null;
};

// Array order is manuscript order, so moving within the array reorders the book.
window.FS.sidebar.moveDocument = function(docId, folderId, refId, where) {
    const docs = window.FS.storage.getDocumentsFromStorage();
    const from = docs.findIndex(d => d.id === docId);
    if (from === -1 || refId === docId) return;
    const [doc] = docs.splice(from, 1);
    doc.folderId = folderId || null;
    const ref = refId ? docs.findIndex(d => d.id === refId) : -1;
    docs.splice(ref === -1 ? docs.length : ref + (where === 'after' ? 1 : 0), 0, doc);
    window.FS.storage.saveDocuments(docs);
    window.FS.sidebar.refreshAll();
};

// where: 'before' or 'after' a folder, or 'into' it. No refId: end of the top level.
window.FS.sidebar.moveFolder = function(folderId, refId, where) {
    const { storage, sidebar } = window.FS;
    if (refId && storage.folderAndBelow(folderId).includes(refId)) return;
    const folders = storage.getFoldersFromStorage();
    const from = folders.findIndex(f => f.id === folderId);
    if (from === -1) return;
    const [folder] = folders.splice(from, 1);
    const at = folders.findIndex(f => f.id === refId);
    const ref = folders[at];
    if (!ref || where === 'into') {
        folder.parentId = ref ? ref.id : null;
        if (ref) ref.isOpen = true;
        folders.push(folder);
    } else {
        folder.parentId = ref.parentId || null;
        folders.splice(at + (where === 'after' ? 1 : 0), 0, folder);
    }
    storage.saveFolders(folders);
    sidebar.refreshAll();
};

window.FS.sidebar.moveFolderOut = function(folderId) {
    const folder = window.FS.storage.getFoldersFromStorage().find(f => f.id === folderId);
    if (folder && folder.parentId) window.FS.sidebar.moveFolder(folderId, folder.parentId, 'after');
};

window.FS.sidebar.newFolderParent = function() {
    const { state, storage, sidebar } = window.FS;
    if (state.mode !== 'write') return state.scopeFolderId || null;
    const folder = storage.getFoldersFromStorage().find(f => f.id === sidebar.currentFolderId());
    return folder ? folder.parentId || null : null;
};

// Open every folder above an item so it can be seen.
window.FS.sidebar.revealFolder = function(folderId) {
    const folders = window.FS.storage.getFoldersFromStorage();
    let changed = false;
    for (let i = 0, id = folderId; id && i <= folders.length; i++) {
        const f = folders.find(x => x.id === id);
        if (!f) break;
        if (!f.isOpen) { f.isOpen = true; changed = true; }
        id = f.parentId;
    }
    if (changed) window.FS.storage.saveFolders(folders);
};

// stay: keep the current planning view instead of opening the new document.
window.FS.sidebar.createNewDocument = function(folderId = null, stay = false) {
    const { storage, sidebar, state } = window.FS;
    if (!state.activeWorkspaceId) return;
    const docs = storage.getDocumentsFromStorage();
    const newDoc = {
        id: 'doc_' + Date.now(),
        folderId: folderId,
        title: 'Untitled',
        content: '',
        words: 0,
        modifiedAt: Date.now()
    };

    // Follow the open document when adding to the same folder.
    const active = docs.findIndex(d => d.id === state.activeDocId);
    if (!stay && state.mode === 'write' && active !== -1 && docs[active].folderId === folderId) docs.splice(active + 1, 0, newDoc);
    else docs.push(newDoc);
    if (!storage.saveDocuments(docs)) return;

    sidebar.revealFolder(folderId);

    if (stay) {
        sidebar.refreshAll();
        return newDoc.id;
    }
    sidebar.selectDocument(newDoc.id);
    const title = window.FS.dom.inputSessionTitle;
    title.focus();
    title.select();
    return newDoc.id;
};

window.FS.sidebar.duplicateDocument = function(docId) {
    const docs = window.FS.storage.getDocumentsFromStorage();
    const at = docs.findIndex(d => d.id === docId);
    if (at === -1) return;
    docs.splice(at + 1, 0, Object.assign({}, docs[at], {
        id: 'doc_' + Date.now(), title: docs[at].title + ' copy', modifiedAt: Date.now()
    }));
    window.FS.storage.saveDocuments(docs);
    window.FS.sidebar.refreshAll();
};

window.FS.sidebar.createNewFolder = function(parentId = null) {
    if (!window.FS.state.activeWorkspaceId) return;
    const folders = window.FS.storage.getFoldersFromStorage();
    const newFolder = { id: 'folder_' + Date.now(), parentId, name: 'Untitled folder', isOpen: true };
    folders.push(newFolder);
    window.FS.storage.saveFolders(folders);
    window.FS.sidebar.revealFolder(parentId);
    window.FS.ui.toggleSidebar(false);
    window.FS.sidebar.refreshAll();
    window.FS.sidebar.triggerRenameItem(newFolder.id, true);
};

window.FS.sidebar.renameItem = function(itemId, isFolder, name) {
    if (isFolder) {
        const folders = window.FS.storage.getFoldersFromStorage();
        const f = folders.find(folder => folder.id === itemId);
        if (f) f.name = name;
        window.FS.storage.saveFolders(folders);
    } else {
        window.FS.storage.updateDocument(itemId, { title: name });
    }
    window.FS.sidebar.refreshAll();
};

window.FS.sidebar.triggerRenameItem = function(itemId, isFolder) {
    window.FS.ui.toggleSidebar(false);
    const doc = !isFolder && window.FS.storage.getDocument(itemId);
    if (doc) {
        window.FS.sidebar.revealFolder(doc.folderId);
        window.FS.sidebar.renderSidebarTree();
    }
    const itemEl = document.querySelector(`.tree-item[data-id="${itemId}"]`);
    if (!itemEl) return;
    const titleEl = itemEl.querySelector('.tree-item-title');
    if (!titleEl) return;
    const originalName = titleEl.textContent;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'rename-input';
    input.value = originalName;
    itemEl.draggable = false;
    titleEl.replaceWith(input);
    input.focus();
    input.select();

    let resolved = false;
    const finish = (save) => {
        if (resolved) return;
        resolved = true;
        if (save) window.FS.sidebar.renameItem(itemId, isFolder, input.value.trim() || originalName);
        else window.FS.sidebar.renderSidebarTree();
    };
    input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') finish(true);
        else if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
};

window.FS.sidebar._afterTrash = function(entry, name) {
    const { state, sidebar, ui } = window.FS;
    if (!entry) return;
    if (entry.kind === 'folder' && [entry.folder, ...entry.subfolders].some(f => f.id === state.scopeFolderId)) state.scopeFolderId = null;
    if (entry.docs.some(d => d.id === state.activeDocId)) sidebar.clearActiveDocument();
    sidebar.refreshAll();
    ui.toast(`Moved “${name}” to the trash.`, { action: () => sidebar.restore(entry.id) });
};

window.FS.sidebar.deleteFolder = function(folderId) {
    const folder = window.FS.storage.getFoldersFromStorage().find(f => f.id === folderId);
    if (folder) window.FS.sidebar._afterTrash(window.FS.storage.trashFolder(folderId), folder.name);
};

window.FS.sidebar.deleteDocument = function(docId) {
    // A session keeps writing to its document, so finish it before removing the document.
    if (window.FS.state.sessionActive && window.FS.state.activeDocId === docId) {
        window.FS.editor.completeSession(true);
        window.FS.ui.switchView('main');
    }
    const doc = window.FS.storage.getDocument(docId);
    if (doc) window.FS.sidebar._afterTrash(window.FS.storage.trashDocument(docId), doc.title);
};

window.FS.sidebar.restore = function(entryId) {
    const entry = window.FS.storage.restoreFromTrash(entryId);
    if (!entry) return;
    window.FS.sidebar.refreshAll();
    if (!window.FS.state.activeDocId && entry.docs[0]) window.FS.sidebar.selectDocument(entry.docs[0].id);
};

window.FS.sidebar.openTrash = function() {
    const { storage, sidebar, ui, utils } = window.FS;
    const body = document.createElement('div');
    body.className = 'trash-list';

    const render = () => {
        const trash = storage.getTrash();
        body.innerHTML = trash.length ? '' : '<p class="muted">The trash is empty.</p>';
        trash.forEach(t => {
            const words = t.docs.reduce((n, d) => n + (d.words || 0), 0);
            const row = document.createElement('div');
            row.className = 'trash-row';
            row.innerHTML = `
                <i data-lucide="${t.kind === 'folder' ? 'folder' : 'file-text'}"></i>
                <div><strong>${utils.escapeHtml(t.kind === 'folder' ? t.folder.name : t.docs[0].title)}</strong>
                <small>${t.kind === 'folder' ? `${utils.plural(t.docs.length, 'document')}, ` : ''}${utils.plural(words, 'word')}, deleted ${utils.formatDate(t.deletedAt)}</small></div>
                <button type="button" class="secondary-btn btn-sm">Restore</button>
                <button type="button" class="icon-button" title="Delete forever"><i data-lucide="x"></i></button>`;
            row.querySelector('.secondary-btn').addEventListener('click', () => { sidebar.restore(t.id); render(); });
            row.querySelector('.icon-button').addEventListener('click', () => { purge(t.id); });
            body.appendChild(row);
        });
        if (trash.length > 1) {
            const empty = document.createElement('button');
            empty.type = 'button';
            empty.className = 'link-btn danger';
            empty.textContent = 'Empty trash';
            empty.addEventListener('click', () => purge());
            body.appendChild(empty);
        }
        ui.icons();
    };
    const purge = async (id) => {
        const ok = await ui.dialog({
            title: id ? 'Delete forever?' : 'Empty the trash?',
            body: 'The text and its snapshots cannot be recovered.',
            confirmLabel: id ? 'Delete forever' : 'Empty trash', danger: true
        });
        if (!ok) return;
        storage.purgeTrash(id);
        sidebar.renderSidebarTree();
        render();
    };
    render();
    ui.dialog({ title: 'Trash', body, confirmLabel: 'Done', hideCancel: true, wide: true });
};

window.FS.sidebar.clearActiveDocument = function() {
    const { state, dom, ui } = window.FS;
    state.activeDocId = null;
    localStorage.removeItem('flowstate_active_doc_id');
    dom.editorTextarea.innerHTML = '';
    dom.editorTextarea.removeAttribute('contenteditable');
    dom.inputSessionTitle.value = '';
    ui.switchView('main');
    ui.updateActiveDocumentHeader();
    window.FS.editor.showSessionSetup(true);
    window.FS.editor.updateStatusBar();
    window.FS.inspector.refresh();
};
