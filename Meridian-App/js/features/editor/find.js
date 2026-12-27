// Find and replace in the open document. Matches are painted with the CSS
// Custom Highlight API, so searching never changes the document's markup.
window.FS.find = {
    ranges: [],
    index: -1,

    isOpen: function() {
        return !document.getElementById('find-bar').hidden;
    },

    init: function() {
        const $ = id => document.getElementById(id);
        $('find-input').addEventListener('input', () => this.search(true));
        $('find-case').addEventListener('click', (e) => {
            const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
            e.currentTarget.setAttribute('aria-pressed', String(on));
            this.search(true);
        });
        $('find-next').addEventListener('click', () => this.step(1));
        $('find-prev').addEventListener('click', () => this.step(-1));
        $('find-close').addEventListener('click', () => this.close());
        $('find-replace').addEventListener('click', () => this.replace());
        $('find-replace-all').addEventListener('click', () => this.replaceAll());
        $('find-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); this.step(e.shiftKey ? -1 : 1); }
        });
        $('replace-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); this.replace(); }
        });
        window.FS.dom.editorTextarea.addEventListener('input', () => {
            if (!this.isOpen() || this._replacing) return;
            clearTimeout(this._timer);
            this._timer = setTimeout(() => this.search(false), 150);
        });
    },

    open: function() {
        if (!window.FS.state.activeDocId) return window.FS.ui.toast('Open a document first.');
        const picked = String(getSelection()).trim();
        window.FS.ui.setMode('write');
        document.getElementById('find-bar').hidden = false;
        const input = document.getElementById('find-input');
        if (picked && !picked.includes('\n') && picked.length < 80) input.value = picked;
        input.focus();
        input.select();
        this.search(true);
    },

    close: function() {
        const bar = document.getElementById('find-bar');
        clearTimeout(this._timer);
        this._timer = null;
        if (bar.hidden) return;
        bar.hidden = true;
        const current = this.ranges[this.index];
        this.ranges = [];
        this.paint();
        if (current && window.FS.state.currentView === 'main') {
            window.FS.dom.editorTextarea.focus({ preventScroll: true });
            getSelection().removeAllRanges();
            getSelection().addRange(current);
        }
    },

    search: function(jump) {
        clearTimeout(this._timer);
        this._timer = null;
        const query = document.getElementById('find-input').value;
        const matchCase = document.getElementById('find-case').getAttribute('aria-pressed') === 'true';
        this.ranges = [];
        if (query) {
            // Flatten to one string, remembering where each text node starts.
            const root = window.FS.dom.editorTextarea;
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            const nodes = [];
            let text = '', block = null;
            while (walker.nextNode()) {
                const node = walker.currentNode;
                const b = node.parentElement.closest('p,div,h1,h2,h3,h4,h5,li,blockquote');
                if (block && b !== block) text += '\n';
                block = b;
                nodes.push({ node, start: text.length });
                text += node.data;
            }
            const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[ \\u00a0]');
            const re = new RegExp(escaped, matchCase ? 'gu' : 'giu');
            let n = 0;
            for (const m of text.matchAll(re)) {
                const end = m.index + m[0].length;
                while (nodes[n + 1] && nodes[n + 1].start <= m.index) n++;
                let k = n;
                while (nodes[k + 1] && nodes[k + 1].start < end) k++;
                const range = document.createRange();
                range.setStart(nodes[n].node, m.index - nodes[n].start);
                range.setEnd(nodes[k].node, end - nodes[k].start);
                this.ranges.push(range);
            }
        }
        if (jump) this.index = this.ranges.length ? 0 : -1;
        else this.index = Math.min(this.index, this.ranges.length - 1);
        this.paint(jump);
    },

    paint: function(scroll) {
        const current = this.ranges[this.index];
        if (window.CSS && CSS.highlights) {
            CSS.highlights.set('find', new Highlight(...this.ranges));
            CSS.highlights.set('find-current', new Highlight(...(current ? [current] : [])));
            CSS.highlights.get('find-current').priority = 1;
        }
        const hasQuery = !!document.getElementById('find-input').value;
        document.getElementById('find-count').textContent = this.ranges.length
            ? `${this.index + 1} of ${this.ranges.length}` : (hasQuery ? 'No matches' : '');
        if (scroll && current) {
            const box = window.FS.dom.editorScroll;
            box.scrollTop += current.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
        }
    },

    step: function(by) {
        if (this._timer) this.search(false);
        if (!this.ranges.length) return;
        this.index = (this.index + by + this.ranges.length) % this.ranges.length;
        this.paint(true);
    },

    // Goes through execCommand so every replacement can be undone with Ctrl+Z.
    _swap: function(range, text) {
        window.FS.dom.editorTextarea.focus({ preventScroll: true });
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand(text ? 'insertText' : 'delete', false, text);
    },

    replace: function() {
        if (this._timer) this.search(false);
        const range = this.ranges[this.index];
        if (!range) return;
        const input = document.getElementById('replace-input');
        this._swap(range, input.value);
        // Skip past the new text, in case it contains the search term.
        const caret = getSelection().getRangeAt(0).cloneRange();
        this.search(false);
        const next = this.ranges.findIndex(r => r.compareBoundaryPoints(Range.START_TO_START, caret) >= 0);
        this.index = this.ranges.length ? Math.max(0, next) : -1;
        this.paint(true);
        input.focus();
    },

    replaceAll: function() {
        if (this._timer) this.search(false);
        const count = this.ranges.length;
        if (!count) return;
        const text = document.getElementById('replace-input').value;
        this._replacing = true;
        try {
            [...this.ranges].reverse().forEach(r => this._swap(r, text));
        } finally {
            this._replacing = false;
            window.FS.editor.autoSaveActiveDocument();
            window.FS.editor.handleWordCountChange();
        }
        this.search(true);
        document.getElementById('replace-input').focus();
        window.FS.ui.toast(`Replaced ${count} ${count === 1 ? 'match' : 'matches'}.`);
    }
};
