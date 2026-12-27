window.FS = window.FS || {};

// Every command in the app, by name. The native menu, the command palette and
// (outside Electron) keyboard shortcuts all go through here.
window.FS.actions = {
    'new-project': () => window.FS.workspaces.createWorkspace(),
    'open-project': () => document.getElementById('file-import-workspace').click(),
    'close-project': () => window.FS.ui.goHome(),
    'save-backup': () => window.FS.workspaces.backupBook(),
    'save-as': () => window.FS.workspaces.backupBook(),
    'show-files': () => window.FS.storage.reveal(window.FS.state.activeWorkspaceId),
    'check-updates': () => window.FS.updates.check(true),
    'compile-manuscript': () => window.FS.compileUI.openCompileModal(),
    'export-manuscript-pdf': () => window.FS.compileUI.openCompileModal('pdf'),

    'new-file': () => window.FS.sidebar.createNewDocument(window.FS.sidebar.currentFolderId()),
    'new-folder': () => window.FS.sidebar.createNewFolder(),
    'rename-active-file': () => window.FS.withDocument(id => window.FS.sidebar.triggerRenameItem(id, false)),
    'delete-active-file': () => window.FS.withDocument(id => window.FS.sidebar.deleteDocument(id)),
    'take-snapshot': () => window.FS.withDocument(id => window.FS.inspector.takeSnapshot(id)),
    'show-document-stats': () => window.FS.editor.showDocumentStatistics(),

    'find-and-replace': () => window.FS.find.open(),
    'search-project': () => {
        window.FS.ui.toggleSidebar(false);
        window.FS.dom.sidebarSearchInput.focus();
        window.FS.dom.sidebarSearchInput.select();
    },
    'quick-open': () => window.FS.palette.open(),
    'insert-datetime': () => window.FS.withDocument(() => {
        if (window.FS.state.mode !== 'write') return;
        window.FS.dom.editorTextarea.focus();
        document.execCommand('insertText', false, new Date().toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' }));
    }),
    'clear-document-text': () => window.FS.withDocument(async (id) => {
        const { ui, snapshots, editor, storage, sidebar } = window.FS;
        const ok = await ui.dialog({
            title: 'Clear all text in this document?',
            body: 'The current text is saved as a snapshot first, so you can bring it back.',
            confirmLabel: 'Clear text', danger: true
        });
        if (!ok) return;
        editor.autoSaveActiveDocument();
        try {
            await snapshots.take(id, 'Before clearing');
        } catch (e) {
            return ui.toast('Nothing was cleared: the text could not be backed up first.', { danger: true });
        }
        editor.loadContent(storage.updateDocument(id, { content: '', words: 0 }));
        sidebar.refreshAll();
    }),

    'view-write': () => window.FS.sidebar.showMode('write'),
    'view-cork': () => window.FS.sidebar.showMode('cork'),
    'view-outline': () => window.FS.sidebar.showMode('outline'),
    'view-manuscript': () => window.FS.sidebar.showMode('manuscript'),
    'toggle-focus': () => window.FS.ui.toggleComposition(),
    'toggle-typewriter-scroll': () => document.getElementById('btn-typewriter-scroll').click(),
    'toggle-left-sidebar': () => window.FS.ui.toggleSidebar(!window.FS.state.sidebarCollapsed),
    'toggle-right-sidebar': () => window.FS.ui.flipInspector(),
    'toggle-calendar-stats': () => {
        if (window.FS.dom.modals.calendar.classList.contains('active')) window.FS.ui.closeModal('calendar');
        else window.FS.dom.btnCalendarStats.click();
    }
};
['light', 'paper', 'dark'].forEach(t => {
    window.FS.actions['theme-' + t] = () => {
        window.FS.ui.applyTheme(t);
        window.FS.settings.saveAppSettings();
    };
});
['md', 'txt', 'html', 'rtf', 'docx', 'epub', 'pdf'].forEach(f => {
    window.FS.actions['download-document-' + f] = () => window.FS.withDocument(() => window.FS.editor.downloadCurrentDocument(f));
});

window.FS.withDocument = function(fn) {
    if (window.FS.state.activeDocId) return fn(window.FS.state.activeDocId);
    window.FS.ui.toast('Open a document first.');
};

window.FS.runAction = function(name) {
    // On the project list only these make sense; everything else needs a project.
    const anywhere = /^(new-project|open-project|theme-|show-files|check-updates|toggle-calendar-stats)/;
    if (window.FS.state.currentView === 'home' && !anywhere.test(name)) return;
    // Don't act behind an open dialog.
    if (document.querySelector('dialog[open]')) return;
    const action = window.FS.actions[name];
    if (action) action();
};

window.FS.initMenuHandler = function() {
    if (window.electronAPI) {
        window.electronAPI.onMenuAction(window.FS.runAction);
        return;
    }
    const keys = {
        '1': 'view-write', '2': 'view-cork', '3': 'view-outline', '4': 'view-manuscript', '5': 'take-snapshot',
        k: 'quick-open', f: 'find-and-replace', s: 'save-backup',
        'shift+f': 'toggle-focus', 'shift+e': 'compile-manuscript',
        'alt+b': 'toggle-left-sidebar', 'alt+i': 'toggle-right-sidebar'
    };
    window.addEventListener('keydown', (e) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        const action = keys[(e.shiftKey ? 'shift+' : '') + (e.altKey ? 'alt+' : '') + e.key.toLowerCase()];
        if (!action) return;
        e.preventDefault();
        window.FS.runAction(action);
    });
};
