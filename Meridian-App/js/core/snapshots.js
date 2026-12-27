// Earlier versions of a document, kept as files in the project's Snapshots folder.
window.FS.snapshots = {
    _call: async function (method, ...args) {
        // A brand-new project has no folder until its first save.
        await window.FS.storage.flush();
        const res = await window.electronAPI.store[method](...args);
        if (!res.ok) throw new Error(res.error);
        return res.value;
    },

    _ws: () => window.FS.state.activeWorkspaceId,

    take: async function (docId, name) {
        const doc = window.FS.storage.getDocument(docId);
        if (!doc) return null;
        const snap = {
            id: 'snap_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            docId, name: name || 'Snapshot',
            title: doc.title, content: doc.content, words: doc.words || 0, createdAt: Date.now()
        };
        await this._call('putSnapshots', this._ws(), [snap]);
        return snap;
    },

    list: async function (docId) {
        const all = await this._call('snapshots', this._ws(), docId);
        return all.sort((a, b) => b.createdAt - a.createdAt);
    },

    remove: async function (snap) {
        await this._call('removeSnapshots', this._ws(), [{ id: snap.id, docId: snap.docId }]);
    },

    removeFor: async function (docId) {
        const ws = this._ws();
        const all = await this._call('snapshots', ws, docId);
        if (all.length) await this._call('removeSnapshots', ws, all.map(s => ({ id: s.id, docId: s.docId })));
    },

    // Every snapshot in a project, for backups.
    all: function (wsId) {
        return this._call('snapshots', wsId, null);
    },

    importAll: function (wsId, snaps) {
        return this._call('putSnapshots', wsId, snaps);
    },

    // An earlier build kept snapshots in IndexedDB.
    migrate: async function (wsIds) {
        try {
            if (!(await indexedDB.databases()).some(d => d.name === 'meridian')) return;
            const all = await new Promise((resolve, reject) => {
                const open = indexedDB.open('meridian');
                open.onerror = () => reject(open.error);
                open.onsuccess = () => {
                    const req = open.result.transaction('snapshots').objectStore('snapshots').getAll();
                    req.onsuccess = () => { open.result.close(); resolve(req.result); };
                    req.onerror = () => reject(req.error);
                };
            });
            for (const id of wsIds) {
                const p = window.FS.storage._load(id);
                const docIds = new Set(window.FS.storage._allDocs(p).map(d => d.id));
                const mine = all.filter(s => docIds.has(s.docId));
                if (mine.length) await this.importAll(id, mine);
            }
        } catch (e) {
            console.error('Old snapshots could not be moved:', e);
            window.FS.ui.toast('Some older snapshots could not be moved to files.', { danger: true });
        }
    }
};
