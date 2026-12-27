window.FS = window.FS || {};

window.FS.compileUI = {
    exclusions: [],

    init: function() {
        const dom = window.FS.dom;
        if (!dom) return;

        // Register action buttons
        if (dom.btnCompileSelectAll) {
            dom.btnCompileSelectAll.addEventListener('click', () => this.selectAll());
        }
        if (dom.btnCompileDeselectAll) {
            dom.btnCompileDeselectAll.addEventListener('click', () => this.deselectAll());
        }
        if (dom.btnCancelCompile) {
            dom.btnCancelCompile.addEventListener('click', () => window.FS.ui.closeModal('compile'));
        }
        if (dom.btnCloseCompile) {
            dom.btnCloseCompile.addEventListener('click', () => window.FS.ui.closeModal('compile'));
        }
        if (dom.btnTriggerCompile) {
            dom.btnTriggerCompile.addEventListener('click', () => this.triggerCompile());
        }
        if (dom.compileFormatSelect) {
            dom.compileFormatSelect.addEventListener('change', (e) => {
                this.updateLayoutSettingsVisibility(e.target.value);
                this.updatePreview();
            });
        }

        // Live preview listeners
        const previewTriggerElements = [
            dom.compileTemplateSelect,
            dom.compileTrimSizeSelect,
            dom.compileDropCaps,
            dom.compileRunningHeaders,
            dom.compileTitleOrnament,
            dom.compileAuthorInput
        ];
        previewTriggerElements.forEach(elem => {
            if (elem) {
                elem.addEventListener('change', () => {
                    this.updateLayoutSettingsVisibility(dom.compileFormatSelect.value);
                    this.updatePreview();
                });
                elem.addEventListener('input', () => this.updatePreview());
            }
        });

        // Render checklist whenever file structure is changed
        const originalSaveDocs = window.FS.storage.saveDocuments;
        if (originalSaveDocs) {
            window.FS.storage.saveDocuments = (docs) => {
                const saved = originalSaveDocs(docs);
                if (window.FS.dom.modals.compile && window.FS.dom.modals.compile.classList.contains('active')) {
                    this.renderTree();
                }
                return saved;
            };
        }
    },

    updateLayoutSettingsVisibility: function(format) {
        const dom = window.FS.dom;
        const fixed = dom.compileTemplateSelect.value === 'format';
        dom.compilePdfSettingsSection.style.display = format === 'tex' ? 'none' : 'block';
        const show = (el, on) => { el.closest('.settings-control').style.display = on ? '' : 'none'; };
        show(dom.compileTrimSizeSelect, format === 'pdf' && !fixed);
        show(dom.compileRunningHeaders, format === 'pdf' && !fixed);
        // A script or paper has its own fonts, spacing and title page.
        show(dom.compileTitleOrnament, !fixed);
        show(dom.compileDropCaps, !fixed);
        const preview = dom.compileLivePreviewBox.parentElement;
        preview.style.display = preview.previousElementSibling.style.display = fixed ? 'none' : '';
        if (!fixed) preview.previousElementSibling.style.display = 'flex';
        dom.compilePageBreaksFolders.disabled = fixed || format === 'tex';
    },

    updatePreview: function() {
        const dom = window.FS.dom;
        if (!dom || !dom.compileLivePreviewBox) return;

        const template = dom.compileTemplateSelect ? dom.compileTemplateSelect.value : 'classic';
        const trimSize = dom.compileTrimSizeSelect ? dom.compileTrimSizeSelect.value : 'letter';
        const dropCaps = dom.compileDropCaps ? dom.compileDropCaps.checked : false;
        const runningHeaders = dom.compileRunningHeaders ? dom.compileRunningHeaders.value : 'none';
        const titleOrnament = dom.compileTitleOrnament ? dom.compileTitleOrnament.value : 'none';
        const author = dom.compileAuthorInput ? dom.compileAuthorInput.value : 'Meridian Writer';

        // Get active workspace name as book title
        const workspaces = window.FS.workspaces ? window.FS.workspaces.getWorkspaces() : [];
        const ws = workspaces.find(w => w.id === window.FS.state.activeWorkspaceId);
        const bookTitle = ws ? ws.name : 'Book Title';

        // 1. Update template theme class
        dom.compileLivePreviewBox.className = `specimen-${template}`;

        // 2. Update trim size label
        let trimLabel = 'US Letter (8.5" x 11")';
        if (trimSize === 'trade') trimLabel = 'US Trade (6" x 9")';
        else if (trimSize === 'digest') trimLabel = 'US Digest (5.5" x 8.5")';
        else if (trimSize === 'pocket') trimLabel = 'Pocket Book (4.25" x 6.87")';
        if (dom.compilePreviewTrimLabel) {
            dom.compilePreviewTrimLabel.textContent = trimLabel;
        }

        // 3. Update running headers
        if (runningHeaders === 'classic' && dom.compileFormatSelect && dom.compileFormatSelect.value === 'pdf') {
            if (dom.compilePreviewHeader) dom.compilePreviewHeader.style.display = 'flex';
            if (dom.compilePreviewHeaderAuthor) dom.compilePreviewHeaderAuthor.textContent = author;
            if (dom.compilePreviewHeaderTitle) dom.compilePreviewHeaderTitle.textContent = bookTitle;
        } else {
            if (dom.compilePreviewHeader) dom.compilePreviewHeader.style.display = 'none';
        }

        // 4. Update title page ornament preview
        if (dom.compilePreviewOrnament) {
            if (titleOrnament === 'quill') {
                dom.compilePreviewOrnament.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/></svg>`;
            } else if (titleOrnament === 'star') {
                dom.compilePreviewOrnament.innerHTML = '✦';
            } else if (titleOrnament === 'flourish') {
                dom.compilePreviewOrnament.innerHTML = '❧ ❦ ☙';
            } else {
                dom.compilePreviewOrnament.innerHTML = '';
            }
        }

        // 5. Update drop caps
        const previewText = dom.compileLivePreviewBox.querySelector('.compile-preview-text');
        if (dropCaps) {
            if (dom.compilePreviewDropCap) dom.compilePreviewDropCap.style.display = 'block';
            if (dom.compilePreviewFirstWordRest) dom.compilePreviewFirstWordRest.style.display = 'inline';
            if (dom.compilePreviewFirstWordNormal) dom.compilePreviewFirstWordNormal.style.display = 'none';
            if (previewText) previewText.style.textIndent = '0';
        } else {
            if (dom.compilePreviewDropCap) dom.compilePreviewDropCap.style.display = 'none';
            if (dom.compilePreviewFirstWordRest) dom.compilePreviewFirstWordRest.style.display = 'none';
            if (dom.compilePreviewFirstWordNormal) dom.compilePreviewFirstWordNormal.style.display = 'inline';
            if (previewText) previewText.style.textIndent = '';
        }
    },

    openCompileModal: function(preselectedFormat = null) {
        if (!window.FS.state.activeWorkspaceId) {
            window.FS.ui.toast('Open a project first.');
            return;
        }

        this.loadExclusions();
        this.loadOptions();

        // Pre-select format if requested
        if (preselectedFormat && window.FS.dom.compileFormatSelect) {
            window.FS.dom.compileFormatSelect.value = preselectedFormat;
        }

        // Initialize settings visibility
        const currentFormat = window.FS.dom.compileFormatSelect ? window.FS.dom.compileFormatSelect.value : 'md';
        this.updateLayoutSettingsVisibility(currentFormat);
        this.updatePreview();

        // Render folder/document checklists
        this.renderTree();

        // Open modal
        window.FS.ui.openModal('compile');
    },

    // Each project remembers its own choices; templates suggest the first ones.
    DEFAULTS: {
        format: 'md', template: 'classic', trimSize: 'letter', author: 'Meridian Writer',
        includeFolderNames: true, includeDocTitles: true, pageBreaksFolders: true,
        dropCaps: false, runningHeaders: 'none', titleOrnament: 'none'
    },

    _controls: function() {
        const dom = window.FS.dom;
        return {
            format: dom.compileFormatSelect, template: dom.compileTemplateSelect, trimSize: dom.compileTrimSizeSelect,
            author: dom.compileAuthorInput, includeFolderNames: dom.compileIncludeFolderNames,
            includeDocTitles: dom.compileIncludeDocTitles, pageBreaksFolders: dom.compilePageBreaksFolders,
            dropCaps: dom.compileDropCaps, runningHeaders: dom.compileRunningHeaders, titleOrnament: dom.compileTitleOrnament
        };
    },

    loadOptions: function() {
        const ws = window.FS.workspaces.getWorkspaces().find(w => w.id === window.FS.state.activeWorkspaceId);
        const theme = window.FS.dom.compileTemplateSelect;
        const old = theme.querySelector('[value="format"]');
        if (old) old.remove();
        if (window.FS.formats.active) theme.prepend(new Option(`${window.FS.formats.active.label} (this project’s format)`, 'format'));
        const options = Object.assign({}, this.DEFAULTS, ws.compile);
        Object.entries(this._controls()).forEach(([key, el]) => {
            if (el.type === 'checkbox') el.checked = options[key];
            else el.value = options[key];
        });
    },

    loadExclusions: function() {
        this.exclusions = [...window.FS.storage.getExcludedIds()];
    },

    saveExclusions: function() {
        window.FS.storage._write('compile_exclusions', this.exclusions);
    },

    renderTree: function() {
        const list = window.FS.dom.compileTreeList;
        if (!list) return;
        list.innerHTML = '';
        const add = (id, title, words, depth, isFolder) => {
            const row = document.createElement('label');
            row.className = 'compile-tree-item ' + (isFolder ? 'tree-folder' : 'tree-file');
            row.style.marginLeft = `${depth * 18}px`;
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.checked = !this.exclusions.includes(id);
            box.addEventListener('change', () => this.handleCheckboxChange(id, isFolder, box.checked));
            const name = document.createElement('span');
            name.className = 'item-title';
            name.textContent = title;
            const count = document.createElement('span');
            count.className = 'item-word-count';
            count.textContent = `${words.toLocaleString()} w`;
            row.append(box, name, count);
            list.appendChild(row);
        };
        const sum = docs => docs.reduce((n, d) => n + (d.words || 0), 0);
        window.FS.storage.getGroups().forEach(({ folder, depth, docs }, i, groups) => {
            if (folder) {
                let end = i + 1;
                while (end < groups.length && groups[end].depth > depth) end++;
                add(folder.id, folder.name, sum(groups.slice(i, end).flatMap(g => g.docs)), depth, true);
            }
            docs.forEach(d => add(d.id, d.title, d.words || 0, folder ? depth + 1 : 0, false));
        });
    },

    handleCheckboxChange: function(itemId, isFolder, checked) {
        const { storage, sidebar } = window.FS;
        if (isFolder) {
            const folders = storage.folderAndBelow(itemId);
            const ids = [...folders, ...storage.getDocumentsFromStorage().filter(d => folders.includes(d.folderId)).map(d => d.id)];
            this.exclusions = this.exclusions.filter(id => !ids.includes(id));
            if (!checked) this.exclusions.push(...ids);
            else {
                // Ticking a folder has to bring back the folders above it.
                const all = storage.getFoldersFromStorage();
                for (let f = all.find(x => x.id === itemId), i = 0; f && i <= all.length; i++) {
                    const id = f.parentId;
                    this.exclusions = this.exclusions.filter(x => x !== id);
                    f = all.find(x => x.id === id);
                }
            }
            this.saveExclusions();
        } else {
            storage.setIncluded(itemId, checked);
            this.exclusions = storage.getExclusions();
        }
        const top = window.FS.dom.compileTreeList.scrollTop;
        this.renderTree();
        window.FS.dom.compileTreeList.scrollTop = top;
        sidebar.refreshAll();
    },

    selectAll: function() {
        this.exclusions = [];
        this.saveExclusions();
        this.renderTree();
        window.FS.sidebar.refreshAll();
    },

    deselectAll: function() {
        const folders = window.FS.storage.getFoldersFromStorage();
        const docs = window.FS.storage.getDocumentsFromStorage();

        this.exclusions = [
            ...folders.map(f => f.id),
            ...docs.map(d => d.id)
        ];
        this.saveExclusions();
        this.renderTree();
        window.FS.sidebar.refreshAll();
    },

    triggerCompile: function() {
        const dom = window.FS.dom;
        if (!dom) return;

        const options = {};
        Object.entries(this._controls()).forEach(([key, el]) => { options[key] = el.type === 'checkbox' ? el.checked : el.value; });
        window.FS.workspaces.updateWorkspace(window.FS.state.activeWorkspaceId, { compile: Object.assign({}, options) });
        options.exclusions = [...this.exclusions];

        // Close Compile Modal
        window.FS.ui.closeModal('compile');

        // Execute dynamic compilation
        if (window.FS.workspaces && window.FS.workspaces.compileBook) {
            window.FS.workspaces.compileBook(options);
        } else {
            console.error("compileBook function not found under window.FS.workspaces.");
        }
    }
};
