// Ctrl+K: jump to any document or run any command from the keyboard.
window.FS.palette = {
    items: [],
    index: 0,

    COMMANDS: [
        ['view-write', 'Write', 'pen-line', 'Ctrl+1'],
        ['view-cork', 'Corkboard', 'layout-grid', 'Ctrl+2'],
        ['view-outline', 'Outliner', 'list-tree', 'Ctrl+3'],
        ['view-manuscript', 'Whole manuscript', 'scroll-text', 'Ctrl+4'],
        ['toggle-focus', 'Focus mode', 'maximize', 'Ctrl+Shift+F'],
        ['toggle-typewriter-scroll', 'Toggle typewriter scrolling', 'align-vertical-justify-center', ''],
        ['new-file', 'New document', 'file-plus', 'Ctrl+N'],
        ['new-folder', 'New folder', 'folder-plus', ''],
        ['take-snapshot', 'Take snapshot of this document', 'camera', 'Ctrl+5'],
        ['find-and-replace', 'Find and replace', 'search', 'Ctrl+F'],
        ['compile-manuscript', 'Compile manuscript', 'book-open', 'Ctrl+Shift+E'],
        ['show-document-stats', 'Document statistics', 'chart-no-axes-column', ''],
        ['toggle-calendar-stats', 'Writing history', 'calendar', 'Ctrl+H'],
        ['save-backup', 'Back up this project', 'hard-drive-download', 'Ctrl+S'],
        ['toggle-left-sidebar', 'Toggle binder', 'panel-left', 'Ctrl+Alt+B'],
        ['toggle-right-sidebar', 'Toggle inspector', 'panel-right', 'Ctrl+Alt+I'],
        ['theme-light', 'Light theme', 'sun', ''],
        ['theme-paper', 'Paper theme', 'book', ''],
        ['theme-dark', 'Dark theme', 'moon', ''],
        ['show-files', 'Show project files', 'folder-open', ''],
        ['check-updates', 'Check for updates', 'sparkles', ''],
        ['close-project', 'All projects', 'library', '']
    ],

    init: function() {
        this.dlg = document.getElementById('palette');
        this.input = document.getElementById('palette-input');
        this.list = document.getElementById('palette-list');
        this.input.addEventListener('input', () => this.render());
        this.input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const n = this.items.length;
                if (n) this.highlight((this.index + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                this.run(this.index);
            }
        });
        this.dlg.addEventListener('mousedown', (e) => { if (e.target === this.dlg) this.dlg.close(); });
        this.list.addEventListener('click', (e) => {
            const li = e.target.closest('li[data-i]');
            if (li) this.run(+li.dataset.i);
        });
    },

    open: function() {
        const { state } = window.FS;
        if (state.sessionActive || state.currentView === 'home' || !state.activeWorkspaceId || this.dlg.open) return;
        this.input.value = '';
        this.render();
        this.dlg.showModal();
        this.input.focus();
    },

    render: function() {
        const { storage, utils } = window.FS;
        const words = this.input.value.toLowerCase().split(/\s+/).filter(Boolean);
        const matches = text => words.every(w => text.toLowerCase().includes(w));
        const paths = new Map(storage.getFolderTree().map(t => [t.folder.id, t.path.join(' › ')]));
        const docs = storage.getDocumentsFromStorage().map(d => {
            return { icon: 'file-text', label: d.title, hint: paths.get(d.folderId) || '', run: () => window.FS.sidebar.selectDocument(d.id) };
        }).filter(i => matches(i.label + ' ' + i.hint));
        const commands = this.COMMANDS.map(([action, label, icon, hint]) => ({
            icon, label, hint, run: () => window.FS.runAction(action)
        })).filter(i => matches(i.label));

        const shown = words.length ? docs.slice(0, 12) : docs.slice(0, 6);
        this.items = [...shown, ...commands];
        const row = (item, i) => `<li data-i="${i}" id="palette-item-${i}" role="option"><i data-lucide="${item.icon}"></i>
            <span>${utils.escapeHtml(item.label)}</span><small>${utils.escapeHtml(item.hint)}</small></li>`;
        this.list.innerHTML =
            (shown.length ? '<li class="palette-group" role="presentation">Documents</li>' + shown.map(row).join('') : '') +
            (commands.length ? '<li class="palette-group" role="presentation">Commands</li>' + commands.map((c, i) => row(c, i + shown.length)).join('') : '') +
            (this.items.length ? '' : '<li class="palette-group" role="presentation">No matches</li>');
        window.FS.ui.icons();
        this.highlight(0);
    },

    highlight: function(i) {
        this.index = i;
        this.list.querySelectorAll('li[data-i]').forEach(li => {
            const on = +li.dataset.i === i;
            li.setAttribute('aria-selected', String(on));
            if (on) li.scrollIntoView({ block: 'nearest' });
        });
        this.input.setAttribute('aria-activedescendant', 'palette-item-' + i);
    },

    run: function(i) {
        const item = this.items[i];
        if (!item) return;
        this.dlg.close();
        item.run();
    }
};
