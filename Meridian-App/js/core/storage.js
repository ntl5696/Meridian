// Copy that callers may freely modify. Text is shared, not duplicated.
const cloneData = v => Array.isArray(v) ? v.map(cloneData)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cloneData(x)])) : v;

// Projects live in files (see project-store.js). An open project is held in
// memory here, and changes are written out about half a second after they happen.
window.FS.storage = {
    root: '',
    projects: new Map(), // id -> { workspace, summary, data, written, dirty, busy }
    _timer: null,
    _failing: false,

    initFilesystem: function () {
        this._loadList();
        this._migrateLegacy();
        window.addEventListener('beforeunload', (e) => {
            window.FS.editor.autoSaveActiveDocument();
            if (!this.flushSync() && !window.electronAPI.store.confirmClose()) e.preventDefault();
        });
        if (localStorage.getItem('flowstate_sidebar_collapsed') === 'true') {
            window.FS.ui.toggleSidebar(true);
        }
        window.FS.ui.toggleSetupSidebar(window.FS.state.setupSidebarHidden);
    },

    _loadList: function () {
        const { ui } = window.FS;
        const res = window.electronAPI.store.list();
        this.projects.clear();
        if (!res.ok) return ui.toast('The projects folder could not be read: ' + res.error, { danger: true });
        this.root = res.value.root;
        res.value.projects.forEach(p => this.projects.set(p.workspace.id, this._entry(p.workspace, p)));
        if (res.value.error) ui.toast(res.value.error, { danger: true });
        if (res.value.unreadable.length) {
            ui.toast(`Could not read ${res.value.unreadable.join(', ')}. The files are untouched; an automatic backup is in the Backups folder.`, { danger: true });
        }
    },

    _entry: function (workspace, summary) {
        return { workspace, summary, data: null, written: new Map(), dirty: false, busy: null };
    },

    /* --- Loading and saving projects --- */
    _load: function (id) {
        const p = this.projects.get(id);
        if (!p) return null;
        if (!p.data) {
            const res = window.electronAPI.store.load(id);
            if (!res.ok) throw new Error(res.error);
            const v = res.value;
            p.workspace = v.workspace;
            p.data = {
                folders: v.folders || [], documents: v.documents,
                trash: v.trash || [], compile_exclusions: v.compileExclusions || []
            };
            this._allDocs(p).forEach(d => p.written.set(d.id, d.content));
            if (v.missing.length) {
                window.FS.ui.toast(`The text of ${v.missing.join(', ')} is missing from the project folder. Look in the Backups folder.`, { danger: true });
            }
        }
        return p;
    },

    _allDocs: p => [...p.data.documents, ...p.data.trash.flatMap(t => t.docs)],

    // What changed since the last successful save.
    _change: function (p) {
        const strip = ({ content, ...rest }) => rest;
        const docs = this._allDocs(p);
        const ids = new Set(docs.map(d => d.id));
        const contents = {};
        docs.forEach(d => { if (p.written.get(d.id) !== (d.content || '')) contents[d.id] = d.content || ''; });
        return {
            meta: {
                workspace: p.workspace,
                folders: p.data.folders,
                documents: p.data.documents.map(strip),
                trash: p.data.trash.map(t => ({ ...t, docs: t.docs.map(strip) })),
                compileExclusions: p.data.compile_exclusions
            },
            contents,
            removed: [...p.written.keys()].filter(id => !ids.has(id))
        };
    },

    _saved: function (p, change, res) {
        const { ui } = window.FS;
        if (!res.ok) {
            p.dirty = true;
            ui.setSaveState('Not saved', true);
            if (!this._failing) {
                ui.toast(`Meridian could not save: ${res.error} Your text is still here, and Meridian keeps trying.`, { danger: true });
            }
            this._failing = true;
            return false;
        }
        Object.entries(change.contents).forEach(([id, html]) => p.written.set(id, html));
        change.removed.forEach(id => p.written.delete(id));
        this._failing = false;
        if (res.value.conflict) ui.toast('This project was also changed somewhere else. That version is kept in the Backups folder.');
        return true;
    },

    _touch: function (p) {
        p.dirty = true;
        if (!this._failing) window.FS.ui.setSaveState('Saving…');
        if (!this._timer) this._timer = setTimeout(() => this.flush(), this._failing ? 4000 : 450);
    },

    flush: async function () {
        clearTimeout(this._timer);
        this._timer = null;
        for (const [id, p] of this.projects) {
            if (p.busy) await p.busy;
            if (!p.dirty) continue;
            p.dirty = false;
            const change = this._change(p);
            p.busy = window.electronAPI.store.save(id, change)
                .catch(e => ({ ok: false, error: e.message }))
                .then(res => { p.busy = null; this._saved(p, change, res); });
            await p.busy;
        }
        const pending = [...this.projects.values()].some(p => p.dirty);
        if (pending) {
            if (!this._timer) this._timer = setTimeout(() => this.flush(), this._failing ? 4000 : 450);
        } else {
            window.FS.ui.setSaveState('Saved');
        }
        return !pending;
    },

    flushSync: function () {
        let ok = true;
        this.projects.forEach((p, id) => {
            if (!p.dirty && !p.busy) return;
            const change = this._change(p);
            p.dirty = false;
            ok = this._saved(p, change, window.electronAPI.store.saveSync(id, change)) && ok;
        });
        return ok;
    },

    // Adds a project, or replaces the contents of one with the same id.
    putProject: function (workspace, data) {
        const old = this.projects.get(workspace.id);
        const p = this._entry(workspace, null);
        p.data = Object.assign({ folders: [], documents: [], trash: [], compile_exclusions: [] }, cloneData(data));
        if (old) {
            p.written = this._load(workspace.id).written;
            p.busy = old.busy;
        }
        this.projects.set(workspace.id, p);
        this._touch(p);
        return p;
    },

    summary: function (id) {
        const p = this.projects.get(id);
        if (!p.data) return p.summary;
        const docs = p.data.documents;
        return {
            docs: docs.length,
            words: docs.reduce((n, d) => n + (d.words || 0), 0),
            edited: Math.max(p.workspace.createdAt || 0, ...docs.map(d => d.modifiedAt || 0))
        };
    },

    // Version 1 kept everything in browser storage. Move each project to files
    // once, check the copy, and back it up. The old data is left as it was.
    _migrateLegacy: function () {
        const { store } = window.electronAPI;
        const parse = (key) => JSON.parse(localStorage.getItem(key) || '[]') || [];
        let done, legacy;
        try {
            done = parse('flowstate_migrated');
            legacy = parse('flowstate_workspaces');
        } catch (e) {
            return console.error('Old project list is unreadable:', e);
        }
        const moved = [], failed = [];
        legacy.filter(ws => !done.includes(ws.id)).forEach(ws => {
            try {
                if (!this.projects.has(ws.id)) {
                    const data = {};
                    ['folders', 'documents', 'trash', 'compile_exclusions'].forEach(k => { data[k] = parse(`flowstate_${k}_${ws.id}`); });
                    const p = this.putProject(ws, data);
                    const before = this._allDocs(p).map(d => [d.id, d.content || '']);
                    if (!this.flushSync()) throw new Error('the files could not be written');
                    p.data = null;
                    p.written = new Map();
                    const after = new Map(this._allDocs(this._load(ws.id)).map(d => [d.id, d.content]));
                    if (!before.every(([id, text]) => after.get(id) === text)) throw new Error('the copy did not match');
                    const backup = store.backup(ws.id, 'before 1.1');
                    if (!backup.ok) throw new Error(backup.error);
                }
                done.push(ws.id);
                localStorage.setItem('flowstate_migrated', JSON.stringify(done));
                moved.push(ws.id);
            } catch (e) {
                console.error('Could not move project to files:', ws.name, e);
                failed.push(ws.name);
            }
        });
        if (moved.length) {
            window.FS.snapshots.migrate(moved);
            window.FS.ui.toast(`Your projects are now ordinary files in ${this.root}. Each one was backed up there first.`,
                { action: () => this.reveal(), actionLabel: 'Show files' });
        }
        if (failed.length) {
            window.FS.ui.toast(`Could not move ${failed.join(', ')} to files yet. Nothing was lost; Meridian tries again next time it starts.`, { danger: true });
        }
    },

    reveal: async function (id) {
        if (id) await this.flush();
        const res = await window.electronAPI.store.reveal(id);
        if (!res.ok) window.FS.ui.toast('Could not open the folder: ' + res.error, { danger: true });
    },

    chooseRoot: async function () {
        const { ui } = window.FS;
        if (!await this.flush()) return ui.toast('Save your work first: some changes are not on disk yet.', { danger: true });
        const old = this.root;
        const res = await window.electronAPI.store.chooseRoot();
        if (!res.ok) return ui.toast('Nothing was moved. ' + res.error, { danger: true });
        if (!res.value || res.value.root === old) return;
        this._loadList();
        window.FS.workspaces.renderWorkspacesList();
        ui.toast(`Projects are now kept in ${this.root}. The copies in ${old} were left there; delete them when you are ready.`, { danger: false });
    },

    /* --- Project contents --- */
    _read: function (kind, wsId) {
        const p = this._load(wsId || window.FS.state.activeWorkspaceId);
        return p ? cloneData(p.data[kind]) : [];
    },

    _write: function (kind, value, wsId) {
        const p = this._load(wsId || window.FS.state.activeWorkspaceId);
        if (!p) return false;
        p.data[kind] = cloneData(value);
        this._touch(p);
        return true;
    },

    getDocumentsFromStorage: function (wsId) {
        return window.FS.storage._read('documents', wsId);
    },

    getFoldersFromStorage: function (wsId) {
        const folders = window.FS.storage._read('folders', wsId);
        const legacy = folders.find(f => f.id === 'folder_welcome' && f.name === 'Drafts');
        if (legacy) {
            legacy.name = 'Manuscript';
            window.FS.storage._write('folders', folders, wsId);
        }
        return folders;
    },

    saveDocuments: function (docs) {
        return window.FS.storage._write('documents', docs);
    },

    saveFolders: function (folders) {
        return window.FS.storage._write('folders', folders);
    },

    getDocument: function (id) {
        return window.FS.storage.getDocumentsFromStorage().find(d => d.id === id) || null;
    },

    // Merge a patch into one document. Metadata edits don't touch modifiedAt.
    updateDocument: function (id, patch) {
        const docs = window.FS.storage.getDocumentsFromStorage();
        const doc = docs.find(d => d.id === id);
        if (!doc) return null;
        Object.assign(doc, patch);
        if ('content' in patch) doc.modifiedAt = Date.now();
        window.FS.storage.saveDocuments(docs);
        return doc;
    },

    /* --- Folder tree --- */
    // Every folder, parents before children: [{ folder, depth, path }].
    // Siblings keep their array order. Folders whose parent is missing, or that
    // point at each other in a loop, are shown at the top level.
    getFolderTree: function () {
        const folders = window.FS.storage.getFoldersFromStorage();
        const known = new Set(folders.map(f => f.id));
        const seen = new Set(), out = [];
        const visit = (folder, depth, path) => {
            if (seen.has(folder.id)) return;
            seen.add(folder.id);
            const here = [...path, folder.name];
            out.push({ folder, depth, path: here });
            folders.filter(f => f.parentId === folder.id).forEach(f => visit(f, depth + 1, here));
        };
        folders.filter(f => !f.parentId || !known.has(f.parentId)).forEach(f => visit(f, 0, []));
        folders.forEach(f => visit(f, 0, []));
        return out;
    },

    folderPath: function (id) {
        const hit = window.FS.storage.getFolderTree().find(t => t.folder.id === id);
        return hit ? hit.path : [];
    },

    // The folder itself and everything below it.
    folderAndBelow: function (id) {
        const tree = window.FS.storage.getFolderTree();
        const at = tree.findIndex(t => t.folder.id === id);
        if (at === -1) return [];
        let end = at + 1;
        while (end < tree.length && tree[end].depth > tree[at].depth) end++;
        return tree.slice(at, end).map(t => t.folder.id);
    },

    // Folders and their own documents in manuscript order, matching the compiler:
    // a folder's documents come before its subfolders, and documents outside any
    // folder come last.
    getGroups: function (folderId) {
        const { storage } = window.FS;
        const docs = storage.getDocumentsFromStorage();
        const tree = storage.getFolderTree();
        const scope = folderId && new Set(storage.folderAndBelow(folderId));
        const shown = scope ? tree.filter(t => scope.has(t.folder.id)) : tree;
        const base = scope && shown.length ? shown[0].depth : 0;
        const groups = shown.map(t => ({
            folder: t.folder, depth: t.depth - base, docs: docs.filter(d => d.folderId === t.folder.id)
        }));
        if (!folderId) {
            const known = new Set(tree.map(t => t.folder.id));
            const loose = docs.filter(d => !known.has(d.folderId));
            if (loose.length || !groups.length) groups.push({ folder: null, depth: 0, docs: loose });
        }
        return groups;
    },

    /* --- Compile inclusion (shared with the Compile dialog) --- */
    getExclusions: function () {
        return window.FS.storage._read('compile_exclusions');
    },

    // Ids of all documents and folders left out, directly or by a folder above.
    getExcludedIds: function (exclusions) {
        const { storage } = window.FS;
        const out = new Set(exclusions || storage.getExclusions());
        storage.getFolderTree().forEach(({ folder }) => { if (out.has(folder.parentId)) out.add(folder.id); });
        storage.getDocumentsFromStorage().forEach(d => { if (out.has(d.folderId)) out.add(d.id); });
        return out;
    },

    setIncluded: function (docId, included) {
        const { storage } = window.FS;
        const out = storage.getExcludedIds();
        if (included) {
            // A document can't be compiled under an excluded folder, so bring back
            // the folders above it. Everything else that was left out stays out.
            out.delete(docId);
            const doc = storage.getDocument(docId);
            const folders = storage.getFoldersFromStorage();
            let above = doc && doc.folderId;
            for (let i = 0; above && i <= folders.length; i++) {
                out.delete(above);
                const f = folders.find(x => x.id === above);
                above = f && f.parentId;
            }
        } else {
            out.add(docId);
        }
        storage._write('compile_exclusions', [...out]);
    },

    /* --- Trash --- */
    getTrash: function () {
        return window.FS.storage._read('trash');
    },

    trashDocument: function (docId) {
        const docs = window.FS.storage.getDocumentsFromStorage();
        const index = docs.findIndex(d => d.id === docId);
        if (index === -1) return null;
        const entry = { id: 'trash_' + Date.now(), kind: 'doc', docs: [docs[index]], index, deletedAt: Date.now() };
        window.FS.storage._write('trash', [entry, ...window.FS.storage.getTrash()]);
        docs.splice(index, 1);
        window.FS.storage.saveDocuments(docs);
        return entry;
    },

    trashFolder: function (folderId) {
        const { storage } = window.FS;
        const folders = storage.getFoldersFromStorage();
        const index = folders.findIndex(f => f.id === folderId);
        if (index === -1) return null;
        const gone = new Set(storage.folderAndBelow(folderId));
        const docs = storage.getDocumentsFromStorage();
        const entry = {
            id: 'trash_' + Date.now(), kind: 'folder', folder: folders[index], index,
            subfolders: folders.filter(f => gone.has(f.id) && f.id !== folderId),
            docs: docs.filter(d => gone.has(d.folderId)), deletedAt: Date.now()
        };
        storage._write('trash', [entry, ...storage.getTrash()]);
        storage.saveFolders(folders.filter(f => !gone.has(f.id)));
        storage.saveDocuments(docs.filter(d => !gone.has(d.folderId)));
        return entry;
    },

    restoreFromTrash: function (entryId) {
        const { storage } = window.FS;
        const entry = storage.getTrash().find(t => t.id === entryId);
        if (!entry) return null;
        const folders = storage.getFoldersFromStorage();
        const docs = storage.getDocumentsFromStorage();
        if (entry.kind === 'folder') {
            if (!folders.some(f => f.id === entry.folder.parentId)) entry.folder.parentId = null;
            folders.splice(entry.index, 0, entry.folder, ...(entry.subfolders || []));
            storage.saveFolders(folders);
            docs.push(...entry.docs);
        } else {
            const doc = entry.docs[0];
            if (!folders.some(f => f.id === doc.folderId)) doc.folderId = null;
            docs.splice(entry.index, 0, doc);
        }
        storage.saveDocuments(docs);
        storage._write('trash', storage.getTrash().filter(t => t.id !== entryId));
        return entry;
    },

    // entryId omitted: empty the whole trash.
    purgeTrash: function (entryId) {
        const trash = window.FS.storage.getTrash();
        const gone = entryId ? trash.filter(t => t.id === entryId) : trash;
        gone.forEach(t => t.docs.forEach(d => window.FS.snapshots.removeFor(d.id)));
        window.FS.storage._write('trash', entryId ? trash.filter(t => t.id !== entryId) : []);
    }
};
