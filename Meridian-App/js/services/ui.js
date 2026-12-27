window.FS.ui = {
    // Only touch placeholders that haven't been turned into icons yet.
    icons: function() {
        if (!window.lucide) return;
        window.lucide.createIcons();
        document.querySelectorAll('svg[data-lucide]').forEach(svg => svg.removeAttribute('data-lucide'));
    },

    switchView: function(viewName) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        window.FS.state.currentView = viewName;
        window.FS.dom.views[viewName].classList.add('active');
        document.body.dataset.view = viewName;
        if (viewName !== 'main') document.body.classList.remove('body-focus-active', 'composition');
    },

    // The four ways to look at a project: write, cork, outline, manuscript.
    setMode: function(mode) {
        if (window.FS.state.sessionActive || !window.FS.state.activeWorkspaceId) return;
        if (mode !== 'manuscript') window.FS.editor.syncFromManuscript();
        window.FS.state.mode = mode;
        document.body.dataset.mode = mode;
        document.querySelectorAll('#view-switch button').forEach(b => {
            b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
        });
        if (window.FS.state.currentView !== 'main') window.FS.ui.switchView('main');
        if (mode !== 'write') {
            window.FS.find.close();
            document.body.classList.remove('composition');
        }
        window.FS.planning.render();
        window.FS.ui.updateActiveDocumentHeader();
    },

    toggleComposition: function(force) {
        const on = force !== undefined ? force : !document.body.classList.contains('composition');
        if (on && (window.FS.state.currentView !== 'main' || window.FS.state.sessionActive)) return;
        if (on) window.FS.ui.setMode('write');
        if (!on && document.body.classList.contains('composition')) document.getElementById('toasts').innerHTML = '';
        document.body.classList.toggle('composition', on);
        if (on) {
            window.FS.dom.editorTextarea.focus();
            window.FS.ui.toast('Focus mode. Press Esc to leave.');
        }
    },

    openModal: function(modalName) {
        if (window.FS.settings && window.FS.settings.initAudioEngine) {
            window.FS.settings.initAudioEngine();
        }
        const modal = window.FS.dom.modals[modalName];
        modal.style.display = '';
        modal.classList.add('active');
    },

    closeModal: function(modalName) {
        window.FS.dom.modals[modalName].classList.remove('active');
    },

    applyTheme: function(themeName) {
        const name = ['light', 'paper', 'dark'].includes(themeName) ? themeName : 'dark';
        document.body.classList.remove('theme-light', 'theme-paper', 'theme-dark');
        document.body.classList.add(`theme-${name}`);
        window.FS.state.currentTheme = name;
        localStorage.setItem('flowstate_theme', name);
        document.querySelectorAll('#theme-toggle button').forEach(b => {
            b.classList.toggle('active', b.dataset.theme === name);
        });
        if (window.electronAPI && window.electronAPI.setTheme) window.electronAPI.setTheme(name);
    },

    toggleSidebar: function(shouldCollapse) {
        window.FS.state.sidebarCollapsed = shouldCollapse;
        document.body.classList.toggle('sidebar-collapsed', shouldCollapse);
        window.FS.dom.btnToggleBinder.setAttribute('aria-pressed', String(!shouldCollapse));
        localStorage.setItem('flowstate_sidebar_collapsed', String(shouldCollapse));
    },

    toggleSetupSidebar: function(shouldHide, remember = true) {
        window.FS.state.setupSidebarHidden = shouldHide;
        document.body.classList.toggle('setup-sidebar-hidden', shouldHide);
        window.FS.dom.btnToggleInspector.setAttribute('aria-pressed', String(!shouldHide));
        if (remember) localStorage.setItem('flowstate_setup_hidden', String(shouldHide));
    },

    flipInspector: function() {
        window.FS.ui.toggleSetupSidebar(!window.FS.state.setupSidebarHidden, innerWidth > 1060);
    },

    updateActiveDocumentHeader: function() {
        const { state, dom } = window.FS;
        const ws = window.FS.workspaces.getWorkspaces().find(w => w.id === state.activeWorkspaceId);
        const parts = [ws ? ws.name : ''];
        const doc = state.activeDocId ? window.FS.storage.getDocument(state.activeDocId) : null;

        if (state.mode === 'write') {
            if (doc) parts.push(...window.FS.storage.folderPath(doc.folderId));
            if (doc) parts.push(doc.title);
        } else {
            parts.push(...window.FS.storage.folderPath(state.scopeFolderId));
        }
        dom.headerDocTitle.textContent = parts.join('  ›  ');
        dom.headerDocPath.title = parts.join(' › ');
        if (doc && document.activeElement !== dom.inputSessionTitle) dom.inputSessionTitle.value = doc.title;
        document.body.classList.toggle('no-doc', !doc);
    },

    setSaveState: function(text, isError) {
        const el = document.getElementById('status-save');
        if (!el) return;
        el.textContent = text;
        el.classList.toggle('error', !!isError);
    },

    /* --- Feedback --- */
    toast: function(message, opts = {}) {
        const host = document.getElementById('toasts');
        const el = document.createElement('div');
        el.className = 'toast' + (opts.danger ? ' danger' : '');
        el.setAttribute('role', opts.danger ? 'alert' : 'status');
        const text = document.createElement('span');
        text.textContent = message;
        el.appendChild(text);
        const close = () => el.remove();
        if (opts.action) {
            const btn = document.createElement('button');
            btn.textContent = opts.actionLabel || 'Undo';
            btn.addEventListener('click', () => { close(); opts.action(); });
            el.appendChild(btn);
        }
        while (host.children.length > 1) host.firstChild.remove();
        host.appendChild(el);
        setTimeout(close, opts.action || opts.danger ? 8000 : 3500);
    },

    // Resolves to null when dismissed, otherwise the input's value (or true).
    // `body` may be a string or a DOM node.
    dialog: function(opts) {
        return new Promise(resolve => {
            const dlg = document.createElement('dialog');
            dlg.className = 'dialog' + (opts.wide ? ' wide' : '') + (opts.size ? ' ' + opts.size : '');
            const form = document.createElement('form');
            form.method = 'dialog';

            const h = document.createElement('h3');
            h.textContent = opts.title;
            form.appendChild(h);

            if (opts.body) {
                const body = typeof opts.body === 'string' ? document.createElement('p') : opts.body;
                if (typeof opts.body === 'string') body.textContent = opts.body;
                form.appendChild(body);
            }

            let input = null;
            if (opts.input) {
                input = document.createElement('input');
                input.type = 'text';
                input.className = 'field';
                input.value = opts.input.value || '';
                input.placeholder = opts.input.placeholder || '';
                input.setAttribute('aria-label', opts.title);
                form.insertBefore(input, h.nextSibling);
            }

            const row = document.createElement('div');
            row.className = 'dialog-actions';
            let result = null;
            if (!opts.hideCancel) {
                const cancel = document.createElement('button');
                cancel.type = 'button';
                cancel.className = 'secondary-btn';
                cancel.textContent = opts.cancelLabel || 'Cancel';
                cancel.addEventListener('click', () => dlg.close());
                row.appendChild(cancel);
            }
            const ok = document.createElement('button');
            ok.type = 'submit';
            ok.className = opts.danger ? 'danger-btn' : 'primary-btn';
            ok.textContent = opts.confirmLabel || 'OK';
            row.appendChild(ok);
            form.appendChild(row);

            form.addEventListener('submit', (e) => {
                if (input && !input.value.trim()) {
                    e.preventDefault();
                    input.focus();
                    return;
                }
                result = input ? input.value.trim() : true;
            });
            dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
            dlg.appendChild(form);
            document.body.appendChild(dlg);
            window.FS.ui.icons();
            dlg.showModal();
            if (input) { input.focus(); input.select(); } else { ok.focus(); }
        });
    },

    // items: { label, icon, action, danger } or '-' for a separator.
    contextMenu: function(x, y, items) {
        window.FS.ui.closeContextMenu();
        const menu = document.createElement('div');
        menu.className = 'context-menu';
        menu.setAttribute('role', 'menu');
        items.forEach(item => {
            if (item === '-') {
                menu.appendChild(document.createElement('hr'));
                return;
            }
            const btn = document.createElement('button');
            btn.setAttribute('role', 'menuitem');
            if (item.danger) btn.className = 'danger';
            btn.innerHTML = `<i data-lucide="${item.icon}"></i><span></span>`;
            btn.lastChild.textContent = item.label;
            btn.addEventListener('click', () => { window.FS.ui.closeContextMenu(); item.action(); });
            menu.appendChild(btn);
        });
        menu.addEventListener('keydown', (e) => {
            if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            const btns = [...menu.querySelectorAll('button')];
            const step = e.key === 'ArrowDown' ? 1 : -1;
            btns[(btns.indexOf(document.activeElement) + step + btns.length) % btns.length].focus();
        });
        document.body.appendChild(menu);
        window.FS.ui.icons();
        const r = menu.getBoundingClientRect();
        menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
        menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
        menu.querySelector('button').focus({ preventScroll: true });
    },

    closeContextMenu: function() {
        document.querySelectorAll('.context-menu').forEach(m => m.remove());
    },

    goHome: async function() {
        if (window.FS.state.sessionActive) {
            const ok = await window.FS.ui.dialog({
                title: 'End your writing session?',
                body: 'Your words are kept, and the session ends now.',
                confirmLabel: 'End session'
            });
            if (!ok) return;
            window.FS.editor.completeSession(true);
        } else {
            window.FS.editor.autoSaveActiveDocument();
        }
        window.FS.find.close();
        window.FS.workspaces.renderWorkspacesList();
        window.FS.ui.switchView('home');
    },

    _initResizer: function(id, cssVar, fromRight) {
        const handle = document.getElementById(id);
        const saved = parseInt(localStorage.getItem('flowstate_' + cssVar));
        const apply = w => {
            const width = Math.min(440, Math.max(210, w));
            document.documentElement.style.setProperty('--' + cssVar, width + 'px');
            return width;
        };
        if (saved) apply(saved);
        handle.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            handle.setPointerCapture(e.pointerId);
            let width;
            const move = ev => { width = apply(fromRight ? innerWidth - ev.clientX : ev.clientX); };
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', () => {
                handle.removeEventListener('pointermove', move);
                if (width) localStorage.setItem('flowstate_' + cssVar, width);
            }, { once: true });
        });
    },

    initUIEvents: function() {
        const { dom, ui } = window.FS;

        dom.btnToggleBinder.addEventListener('click', () => ui.toggleSidebar(!window.FS.state.sidebarCollapsed));
        dom.btnToggleInspector.addEventListener('click', () => ui.flipInspector());
        // In a narrow window the inspector floats over the page, so tuck it away
        // until it's asked for, then restore the writer's own choice when there's room.
        const narrow = matchMedia('(max-width: 1060px)');
        const fit = () => ui.toggleSetupSidebar(narrow.matches || localStorage.getItem('flowstate_setup_hidden') === 'true', false);
        narrow.addEventListener('change', fit);
        fit();
        dom.appLogo.addEventListener('click', ui.goHome);
        document.getElementById('btn-focus').addEventListener('click', () => ui.toggleComposition());
        document.getElementById('btn-exit-focus').addEventListener('click', () => ui.toggleComposition(false));
        document.getElementById('btn-palette').addEventListener('click', () => window.FS.palette.open());
        document.getElementById('view-switch').addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (btn) window.FS.sidebar.showMode(btn.dataset.mode);
        });
        ui._initResizer('binder-resizer', 'binder-width', false);
        ui._initResizer('inspector-resizer', 'inspector-width', true);

        dom.btnExportBook.addEventListener('click', () => window.FS.compileUI.openCompileModal());
        window.FS.compileUI.init();

        dom.btnSettings.addEventListener('click', () => ui.openModal('settings'));
        dom.btnCloseSettings.addEventListener('click', () => { window.FS.settings.saveAppSettings(); ui.closeModal('settings'); });
        dom.btnSaveSettings.addEventListener('click', () => { window.FS.settings.saveAppSettings(); ui.closeModal('settings'); });
        ['btn-close-doc-stats', 'btn-close-doc-stats-ok'].forEach(id => {
            document.getElementById(id).addEventListener('click', () => ui.closeModal('docStats'));
        });

        // Calendar Modal Events
        const openCalendar = () => {
            window.FS.editor.currentCalendarDate = new Date();
            window.FS.editor.initCalendar();
            ui.openModal('calendar');
        };
        dom.btnCalendarStats.addEventListener('click', openCalendar);
        dom.dailyGoalWidget.addEventListener('click', openCalendar);
        dom.btnCloseCalendar.addEventListener('click', () => ui.closeModal('calendar'));

        const shiftMonth = (by) => {
            const d = window.FS.editor.currentCalendarDate;
            d.setDate(1);
            d.setMonth(d.getMonth() + by);
            window.FS.editor.initCalendar();
        };
        dom.btnPrevMonth.addEventListener('click', () => shiftMonth(-1));
        dom.btnNextMonth.addEventListener('click', () => shiftMonth(1));

        window.addEventListener('mousedown', (e) => {
            if (!e.target.closest('.context-menu')) ui.closeContextMenu();
            Object.keys(dom.modals).forEach(key => {
                if (e.target === dom.modals[key]) ui.closeModal(key);
            });
        });
        window.addEventListener('blur', ui.closeContextMenu);

        window.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;
            if (document.querySelector('.context-menu')) return ui.closeContextMenu();
            if (document.querySelector('dialog[open]')) return;
            const open = Object.keys(dom.modals).find(k => dom.modals[k].classList.contains('active'));
            if (open) return ui.closeModal(open);
            if (window.FS.find.isOpen()) return window.FS.find.close();
            ui.toggleComposition(false);
        });
    }
};
