// Right-hand panel: everything about the open document that isn't its text.
window.FS.inspector = {
    tab: 'notes',

    init: function() {
        const $ = id => document.getElementById(id);
        const save = patch => {
            const id = window.FS.state.activeDocId;
            if (id) window.FS.storage.updateDocument(id, patch);
            return id;
        };

        $('inspector-tabs').addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (btn) this.show(btn.dataset.tab);
        });
        $('insp-synopsis').addEventListener('input', (e) => save({ synopsis: e.target.value }));
        $('insp-notes').addEventListener('input', (e) => save({ notes: e.target.value }));
        ['insp-synopsis', 'insp-notes'].forEach(id => $(id).addEventListener('change', () => window.FS.planning.render()));

        const status = $('insp-status');
        status.add(new Option('No status', ''));
        window.FS.planning.STATUSES.forEach(s => status.add(new Option(s, s)));
        status.addEventListener('change', () => { save({ status: status.value }); window.FS.planning.render(); });

        const labels = $('insp-labels');
        ['', ...window.FS.planning.LABELS].forEach(l => {
            const btn = document.createElement('button');
            btn.className = 'label-swatch';
            btn.dataset.label = l;
            btn.title = l ? l[0].toUpperCase() + l.slice(1) : 'No label';
            btn.setAttribute('aria-label', btn.title);
            btn.addEventListener('click', () => { if (save({ label: l })) window.FS.sidebar.refreshAll(); });
            labels.appendChild(btn);
        });

        $('insp-target').addEventListener('input', (e) => {
            save({ target: Math.max(0, parseInt(e.target.value) || 0) });
            window.FS.editor.updateStatusBar();
            this.refreshStats();
        });
        $('insp-target').addEventListener('change', () => window.FS.planning.render());
        $('insp-include').addEventListener('change', (e) => {
            if (!window.FS.state.activeDocId) return;
            window.FS.storage.setIncluded(window.FS.state.activeDocId, e.target.checked);
            window.FS.sidebar.renderSidebarTree();
            window.FS.planning.render();
        });
        $('insp-break').addEventListener('change', (e) => save({ pageBreak: e.target.checked }));
        $('btn-take-snapshot').addEventListener('click', () => {
            this.takeSnapshot(window.FS.state.activeDocId, $('snapshot-name').value.trim());
            $('snapshot-name').value = '';
        });
        $('snapshot-name').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') $('btn-take-snapshot').click();
        });
        this.show(this.tab);
    },

    show: function(tab) {
        this.tab = tab;
        document.querySelectorAll('#inspector-tabs button').forEach(b => {
            b.setAttribute('aria-selected', String(b.dataset.tab === tab));
        });
        document.querySelectorAll('.inspector-panel').forEach(p => { p.hidden = p.dataset.panel !== tab; });
        if (tab === 'snapshots') this.renderSnapshots();
    },

    refresh: function() {
        const $ = id => document.getElementById(id);
        const doc = window.FS.state.activeDocId && window.FS.storage.getDocument(window.FS.state.activeDocId);
        $('inspector-doc').textContent = doc ? doc.title : 'No document open';
        document.querySelectorAll('.inspector-panel[data-needs-doc] :is(input, textarea, select, button)')
            .forEach(el => { el.disabled = !doc; });
        const d = doc || {};
        const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
        set('insp-synopsis', d.synopsis || '');
        set('insp-notes', d.notes || '');
        set('insp-status', d.status || '');
        set('insp-target', d.target || '');
        document.querySelectorAll('.label-swatch').forEach(b => {
            b.setAttribute('aria-pressed', String(!!doc && b.dataset.label === (d.label || '')));
        });
        $('insp-include').checked = !!doc && !window.FS.storage.getExcludedIds().has(d.id);
        // Books already break between chapters; only fixed page formats need this.
        $('insp-break').closest('label').hidden = !window.FS.formats.active;
        $('insp-break').checked = !!d.pageBreak;
        this.refreshStats();
        if (this.tab === 'snapshots') this.renderSnapshots();
    },

    refreshStats: function() {
        const doc = window.FS.state.activeDocId && window.FS.storage.getDocument(window.FS.state.activeDocId);
        const words = doc ? doc.words || 0 : 0;
        const target = doc ? doc.target || 0 : 0;
        const meter = document.getElementById('insp-meter');
        meter.classList.toggle('empty', !target);
        meter.classList.toggle('done', !!target && words >= target);
        meter.firstElementChild.style.width = target ? Math.min(100, words / target * 100) + '%' : 0;
        const text = !doc ? '' : target
            ? `${words.toLocaleString()} of ${target.toLocaleString()} words`
            : `${window.FS.utils.plural(words, 'word')}, no target set`;
        document.getElementById('insp-progress').textContent = text;
        document.getElementById('insp-modified').textContent = doc ? `Edited ${window.FS.utils.formatDate(doc.modifiedAt)}` : '';
    },

    takeSnapshot: async function(docId, name) {
        if (!docId) return window.FS.ui.toast('Open a document first.');
        if (docId === window.FS.state.activeDocId) window.FS.editor.autoSaveActiveDocument();
        try {
            await window.FS.snapshots.take(docId, name);
            window.FS.ui.toast('Snapshot saved.');
            this.renderSnapshots();
        } catch (e) {
            console.error(e);
            window.FS.ui.toast('The snapshot could not be saved.', { danger: true });
        }
    },

    renderSnapshots: async function() {
        const list = document.getElementById('snapshot-list');
        const docId = window.FS.state.activeDocId;
        let snaps = [];
        try {
            if (docId) snaps = await window.FS.snapshots.list(docId);
        } catch (e) {
            console.error(e);
            list.innerHTML = '<p class="muted">The snapshots could not be read.</p>';
            return;
        }
        if (docId !== window.FS.state.activeDocId) return;
        list.innerHTML = snaps.length ? '' : '<p class="muted">Save a version before a big rewrite, and come back to it whenever you like.</p>';
        snaps.forEach(s => {
            const row = document.createElement('div');
            row.className = 'snapshot-row';
            row.innerHTML = `<button class="snapshot-open"><strong></strong><small></small></button>
                <button class="icon-button" title="Delete snapshot"><i data-lucide="x"></i></button>`;
            row.querySelector('strong').textContent = s.name;
            row.querySelector('small').textContent = `${window.FS.utils.formatDate(s.createdAt)}, ${window.FS.utils.plural(s.words, 'word')}`;
            row.querySelector('.snapshot-open').addEventListener('click', () => this.viewSnapshot(s));
            row.querySelector('.icon-button').addEventListener('click', async () => {
                await window.FS.snapshots.remove(s);
                this.renderSnapshots();
                window.FS.ui.toast(`Deleted “${s.name}”.`, {
                    action: async () => { await window.FS.snapshots.importAll(window.FS.state.activeWorkspaceId, [s]); this.renderSnapshots(); }
                });
            });
            list.appendChild(row);
        });
        window.FS.ui.icons();
    },

    viewSnapshot: async function(snap) {
        const body = document.createElement('div');
        body.className = 'snapshot-view rich-text-editor';
        body.innerHTML = snap.content || '<p>(Empty)</p>';
        const ok = await window.FS.ui.dialog({
            title: `${snap.name}, ${window.FS.utils.formatDate(snap.createdAt)}`,
            body, wide: true, confirmLabel: 'Restore this version', cancelLabel: 'Close'
        });
        if (!ok || !window.FS.storage.getDocument(snap.docId)) return;
        try {
            // Never replace text we haven't kept a copy of.
            await window.FS.snapshots.take(snap.docId, 'Before restoring');
        } catch (e) {
            console.error(e);
            return window.FS.ui.toast('Nothing was restored: the current text could not be backed up first.', { danger: true });
        }
        const doc = window.FS.storage.updateDocument(snap.docId, { content: snap.content, words: snap.words });
        if (snap.docId === window.FS.state.activeDocId) window.FS.editor.loadContent(doc);
        window.FS.sidebar.refreshAll();
        window.FS.ui.toast('Version restored. The previous text is saved as a snapshot.');
    }
};
