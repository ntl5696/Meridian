// Corkboard, outliner and continuous manuscript: three views over the same
// ordered list of documents that the binder shows and the compiler exports.
window.FS.planning = {
    LABELS: ['red', 'amber', 'green', 'blue', 'violet'],
    STATUSES: ['To do', 'First draft', 'Revised', 'Final'],

    render: function() {
        const mode = window.FS.state.mode;
        if (!window.FS.state.activeWorkspaceId || mode === 'write') return;
        const folders = window.FS.storage.getFoldersFromStorage();
        if (!folders.some(f => f.id === window.FS.state.scopeFolderId)) window.FS.state.scopeFolderId = null;
        const pane = document.getElementById('planning-pane');
        const scroll = pane.dataset.rendered === mode ? pane.scrollTop : 0;
        pane.innerHTML = '';
        pane.dataset.rendered = mode;
        this[mode](pane, window.FS.storage.getGroups(window.FS.state.scopeFolderId));
        window.FS.ui.icons();
        pane.scrollTop = scroll;
    },

    _preview: function(doc) {
        const text = window.FS.utils.toPlainText(doc.content).replace(/\s+/g, ' ');
        return text ? text.slice(0, 160) + (text.length > 160 ? '…' : '') : 'What happens here?';
    },

    _header: function(pane, detail) {
        const { state, storage } = window.FS;
        const head = document.createElement('header');
        head.className = 'planning-head';
        const folder = storage.getFoldersFromStorage().find(f => f.id === state.scopeFolderId);
        const ws = window.FS.workspaces.getWorkspaces().find(w => w.id === state.activeWorkspaceId);
        head.innerHTML = '<div><h2></h2><p></p></div>';
        head.querySelector('h2').textContent = folder ? folder.name : ws.name;
        head.querySelector('p').textContent = detail;
        if (folder) {
            const all = document.createElement('button');
            all.className = 'secondary-btn btn-sm';
            all.textContent = 'Show whole project';
            all.addEventListener('click', () => {
                state.scopeFolderId = null;
                window.FS.sidebar.refreshAll();
            });
            head.appendChild(all);
        }
        pane.appendChild(head);
    },

    _totals: function(groups) {
        const docs = groups.flatMap(g => g.docs);
        const words = docs.reduce((n, d) => n + (d.words || 0), 0);
        return `${window.FS.utils.plural(docs.length, 'document')}, ${window.FS.utils.plural(words, 'word')}`;
    },

    _select: function(options, value, label, onChange) {
        const sel = document.createElement('select');
        sel.className = 'quiet-select';
        sel.setAttribute('aria-label', label);
        options.forEach(([v, text]) => sel.add(new Option(text, v, false, v === (value || ''))));
        sel.addEventListener('change', () => onChange(sel.value));
        return sel;
    },

    statusSelect: function(doc, onChange) {
        return this._select([['', 'No status'], ...this.STATUSES.map(s => [s, s])], doc.status, 'Status', onChange);
    },

    // Save one field from a planning view without rebuilding the view being typed in.
    _patch: function(docId, patch) {
        window.FS.storage.updateDocument(docId, patch);
        if (docId === window.FS.state.activeDocId) window.FS.inspector.refresh();
    },

    /* --- Corkboard --- */
    cork: function(pane, groups) {
        this._header(pane, this._totals(groups));
        const scope = window.FS.state.scopeFolderId;
        groups.forEach(({ folder, docs }) => {
            // Folders that only hold other folders need no cards of their own.
            const isParent = folder && groups.some(g => g.folder && g.folder.parentId === folder.id);
            if (!docs.length && isParent && folder.id !== scope) return;
            const section = document.createElement('section');
            section.className = 'cork-group';
            if (folder && folder.id !== scope) {
                const h = document.createElement('h3');
                h.textContent = window.FS.storage.folderPath(folder.id).join('  ›  ');
                section.appendChild(h);
            }
            const grid = document.createElement('div');
            grid.className = 'cork-grid';
            grid.dataset.folder = folder ? folder.id : '';
            docs.forEach(doc => grid.appendChild(this._card(doc)));

            const add = document.createElement('button');
            add.className = 'cork-add';
            add.innerHTML = '<i data-lucide="plus"></i> New card';
            add.addEventListener('click', () => {
                const id = window.FS.sidebar.createNewDocument(folder ? folder.id : null, true);
                const title = document.querySelector(`.cork-card[data-id="${id}"] .cork-title`);
                if (title) { title.focus(); title.select(); }
            });
            grid.appendChild(add);
            section.appendChild(grid);
            pane.appendChild(section);
        });
        this._cardDnD(pane);
    },

    _card: function(doc) {
        const card = document.createElement('article');
        card.className = 'cork-card';
        card.dataset.id = doc.id;
        if (doc.label) card.dataset.label = doc.label;
        card.innerHTML = `
            <div class="cork-card-head">
                <span class="cork-grip" title="Drag to reorder"><i data-lucide="grip-vertical"></i></span>
                <input class="cork-title" aria-label="Title">
                <button class="tree-action-btn" title="Open document"><i data-lucide="arrow-up-right"></i></button>
            </div>
            <textarea class="cork-synopsis" aria-label="Synopsis"></textarea>
            <footer><span class="cork-words">${window.FS.utils.plural(doc.words || 0, 'word')}</span></footer>`;

        const title = card.querySelector('.cork-title');
        title.value = doc.title;
        title.addEventListener('change', () => {
            title.value = title.value.trim() || doc.title;
            this._patch(doc.id, { title: title.value });
            window.FS.sidebar.renderSidebarTree();
        });
        title.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') card.querySelector('.cork-synopsis').focus();
        });

        const synopsis = card.querySelector('.cork-synopsis');
        synopsis.value = doc.synopsis || '';
        synopsis.placeholder = this._preview(doc);
        synopsis.addEventListener('input', () => this._patch(doc.id, { synopsis: synopsis.value }));

        card.querySelector('button').addEventListener('click', () => window.FS.sidebar.selectDocument(doc.id));
        card.querySelector('footer').prepend(this.statusSelect(doc, v => this._patch(doc.id, { status: v })));

        // Only the grip starts a drag, so text inside the card stays selectable.
        const grip = card.querySelector('.cork-grip');
        grip.addEventListener('pointerdown', () => { card.draggable = true; });
        grip.addEventListener('pointerup', () => { card.draggable = false; });
        card.addEventListener('contextmenu', (e) => {
            if (e.target.closest('input, textarea')) return;
            e.preventDefault();
            window.FS.sidebar.openItemMenu(doc.id, e.clientX, e.clientY);
        });
        return card;
    },

    _cardDnD: function(pane) {
        let drag = null;
        const clear = () => pane.querySelectorAll('.drop-before,.drop-after')
            .forEach(c => c.classList.remove('drop-before', 'drop-after'));
        const side = (card, e) => {
            const r = card.getBoundingClientRect();
            return e.clientX < r.left + r.width / 2 ? 'before' : 'after';
        };
        pane.querySelectorAll('.cork-card').forEach(card => {
            card.addEventListener('dragstart', (e) => {
                drag = card.dataset.id;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', drag);
                card.classList.add('dragging');
            });
            card.addEventListener('dragend', () => {
                drag = null;
                card.draggable = false;
                card.classList.remove('dragging');
                clear();
            });
            card.addEventListener('dragover', (e) => {
                if (!drag || drag === card.dataset.id) return;
                e.preventDefault();
                clear();
                card.classList.add('drop-' + side(card, e));
            });
            card.addEventListener('drop', (e) => {
                if (!drag || drag === card.dataset.id) return;
                e.preventDefault();
                const ref = window.FS.storage.getDocument(card.dataset.id);
                window.FS.sidebar.moveDocument(drag, ref.folderId, ref.id, side(card, e));
            });
        });
        // Dropping on "New card" files the card at the end of that group.
        pane.querySelectorAll('.cork-add').forEach((add) => {
            add.addEventListener('dragover', (e) => { if (drag) e.preventDefault(); });
            add.addEventListener('drop', (e) => {
                if (!drag) return;
                e.preventDefault();
                window.FS.sidebar.moveDocument(drag, add.parentElement.dataset.folder || null);
            });
        });
    },

    /* --- Outliner --- */
    outline: function(pane, groups) {
        this._header(pane, this._totals(groups));
        const excluded = window.FS.storage.getExcludedIds();
        const table = document.createElement('table');
        table.className = 'outline';
        table.innerHTML = `<thead><tr>
            <th>Title and synopsis</th><th>Label</th><th>Status</th>
            <th class="num">Words</th><th class="num">Target</th><th>Progress</th><th>Compile</th>
        </tr></thead>`;
        groups.forEach(({ folder, docs, depth }, i) => {
            const body = document.createElement('tbody');
            if (folder) {
                // Totals include everything in subfolders.
                let end = i + 1;
                while (end < groups.length && groups[end].depth > depth) end++;
                const all = groups.slice(i, end).flatMap(g => g.docs);
                const words = all.reduce((n, d) => n + (d.words || 0), 0);
                const target = all.reduce((n, d) => n + (d.target || 0), 0);
                const row = document.createElement('tr');
                row.className = 'outline-folder';
                row.innerHTML = `<th colspan="3" scope="rowgroup" style="padding-left: ${8 + depth * 18}px">${window.FS.utils.escapeHtml(folder.name)}</th>
                    <td class="num">${words.toLocaleString()}</td>
                    <td class="num">${target ? target.toLocaleString() : ''}</td><td colspan="2"></td>`;
                body.appendChild(row);
            }
            docs.forEach(doc => {
                const row = this._outlineRow(doc, !excluded.has(doc.id));
                row.firstElementChild.style.paddingLeft = `${8 + (folder ? depth + 1 : 0) * 18}px`;
                body.appendChild(row);
            });
            table.appendChild(body);
        });
        pane.appendChild(table);
    },

    _outlineRow: function(doc, included) {
        const row = document.createElement('tr');
        row.dataset.id = doc.id;
        row.innerHTML = `
            <td><button class="outline-title"></button><input class="outline-synopsis" aria-label="Synopsis" placeholder="Add a synopsis"></td>
            <td></td><td></td>
            <td class="num">${(doc.words || 0).toLocaleString()}</td>
            <td class="num"><input class="outline-target" type="number" min="0" step="100" placeholder="0" aria-label="Word target"></td>
            <td><div class="meter"><span></span></div></td>
            <td><input type="checkbox" aria-label="Include in compile" ${included ? 'checked' : ''}></td>`;
        const cells = row.children;
        const title = row.querySelector('.outline-title');
        title.textContent = doc.title;
        title.addEventListener('click', () => window.FS.sidebar.selectDocument(doc.id));

        const synopsis = row.querySelector('.outline-synopsis');
        synopsis.value = doc.synopsis || '';
        synopsis.addEventListener('input', () => this._patch(doc.id, { synopsis: synopsis.value }));

        const dot = document.createElement('span');
        dot.className = 'label-dot';
        const paintDot = v => { if (v) dot.dataset.label = v; else delete dot.dataset.label; };
        paintDot(doc.label);
        const names = this.LABELS.map(l => [l, l[0].toUpperCase() + l.slice(1)]);
        cells[1].append(dot, this._select([['', 'None'], ...names], doc.label, 'Label', v => {
            this._patch(doc.id, { label: v });
            paintDot(v);
            window.FS.sidebar.renderSidebarTree();
        }));
        cells[2].appendChild(this.statusSelect(doc, v => this._patch(doc.id, { status: v })));

        const bar = row.querySelector('.meter');
        const paint = t => {
            bar.classList.toggle('empty', !t);
            bar.firstChild.style.width = t ? Math.min(100, (doc.words || 0) / t * 100) + '%' : 0;
            bar.classList.toggle('done', !!t && doc.words >= t);
        };
        paint(doc.target);
        const target = row.querySelector('.outline-target');
        target.value = doc.target || '';
        target.addEventListener('input', () => {
            const t = Math.max(0, parseInt(target.value) || 0);
            this._patch(doc.id, { target: t });
            paint(t);
        });
        row.querySelector('[type=checkbox]').addEventListener('change', (e) => {
            window.FS.storage.setIncluded(doc.id, e.target.checked);
            window.FS.sidebar.renderSidebarTree();
            window.FS.inspector.refresh();
        });
        return row;
    },

    /* --- Continuous manuscript (Scrivener's "scrivenings") --- */
    manuscript: function(pane, groups) {
        const page = document.createElement('div');
        page.className = 'manuscript';
        // The whole-project view reads like the finished book, so skip what won't compile.
        if (!window.FS.state.scopeFolderId) {
            const excluded = window.FS.storage.getExcludedIds();
            groups = groups.map(g => ({ folder: g.folder, depth: g.depth, docs: g.docs.filter(d => !excluded.has(d.id)) }));
        }
        this._header(page, this._totals(groups));
        let pending = []; // folder headings wait until there is something under them
        groups.forEach(({ folder, docs, depth }) => {
            pending = pending.filter(p => p.depth < depth);
            if (folder && folder.id !== window.FS.state.scopeFolderId) pending.push({ folder, depth });
            if (docs.length) pending.splice(0).forEach(({ folder, depth }) => {
                const h = document.createElement('h2');
                h.className = 'manuscript-folder';
                h.classList.toggle('nested', depth > 0);
                h.textContent = folder.name;
                page.appendChild(h);
            });
            docs.forEach(doc => page.appendChild(this._manuscriptSection(doc)));
        });
        pane.appendChild(page);
    },

    _manuscriptSection: function(doc) {
        const { storage, state, dom, utils, editor, sidebar } = window.FS;
        const section = document.createElement('section');
        section.className = 'manuscript-section';
        section.innerHTML = `<h3><button title="Open on its own"></button></h3>
            <div class="rich-text-editor" contenteditable="true" data-placeholder="Nothing written yet"></div>`;
        const link = section.querySelector('button');
        link.textContent = doc.title;
        link.addEventListener('click', () => sidebar.selectDocument(doc.id));

        const body = section.querySelector('.rich-text-editor');
        body.innerHTML = utils.normalizeContent(doc.content);
        body.spellcheck = dom.editorTextarea.spellcheck;
        body.setAttribute('aria-label', doc.title);
        let counted = utils.countWords(doc.content);
        body.addEventListener('input', (e) => {
            window.FS.formats.onInput(body, e);
            const words = utils.liveWordCount(body);
            storage.updateDocument(doc.id, { content: body.innerHTML, words });
            // The single-document editor autosaves its own copy, so mark it out of date.
            if (doc.id === state.activeDocId) {
                editor._staleDocId = doc.id;
                editor.updateStatusBar();
            }
            if (words > counted) {
                editor.recordDailyWords(words - counted);
                counted = words;
            }
            sidebar.updateWordCount(doc.id, words);
        });
        body.addEventListener('keydown', editor.handleTypingKey);
        return section;
    }
};
