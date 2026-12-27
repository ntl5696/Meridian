window.FS.utils = {
    computeTextStats: function(text) {
        // Strip HTML tags
        const cleanText = text.replace(/<[^>]*>?/gm, ' ').replace(/&nbsp;/g, ' ');
        const trimmed = cleanText.trim();
        if (!trimmed) {
            return { words: 0, characters: 0 };
        }
        
        const words = trimmed.split(/\s+/).length;
        const characters = cleanText.length;
        return { words, characters };
    },

    escapeHtml: function(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    },

    rgbToHex: function(rgb) {
        if (!rgb) return null;
        const match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)$/);
        if (!match) {
            if (rgb.startsWith('#')) return rgb;
            return null;
        }
        const r = parseInt(match[1]);
        const g = parseInt(match[2]);
        const b = parseInt(match[3]);
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    },

    countWords: function(html) {
        const text = window.FS.utils.toPlainText(html);
        return text ? text.split(/\s+/).length : 0;
    },

    // Same answer as countWords(el.innerHTML) for an element being typed in, but
    // only paragraphs that changed since the last call are counted again.
    liveWordCount: function(el) {
        const counters = this._counters = this._counters || new WeakMap();
        let c = counters.get(el);
        if (!c) {
            const known = new WeakMap(); // paragraph -> words
            const forget = (records) => records.forEach(r => {
                for (let n = r.target; n && n !== el; n = n.parentNode) known.delete(n);
                // Changes made while a paragraph is out of the document are not reported.
                r.addedNodes.forEach(n => known.delete(n));
            });
            const observer = new MutationObserver(forget);
            observer.observe(el, { childList: true, characterData: true, subtree: true });
            c = { known, forget, observer };
            counters.set(el, c);
        }
        c.forget(c.observer.takeRecords());
        let total = 0, loose = null;
        // Text outside any paragraph can continue a word across nodes, so count it together.
        const flush = () => {
            if (loose) total += this.countWords(loose.innerHTML);
            loose = null;
        };
        for (let n = el.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 1 && /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE)$/.test(n.tagName)) {
                flush();
                let words = c.known.get(n);
                if (words === undefined) c.known.set(n, words = this.countWords(n.outerHTML));
                total += words;
            } else {
                loose = loose || document.createElement('div');
                loose.appendChild(n.cloneNode(true));
            }
        }
        flush();
        return total;
    },

    plural: function(n, noun) {
        return `${n.toLocaleString()} ${noun}${n === 1 ? '' : 's'}`;
    },

    // Readable text of a document, one line per paragraph.
    toPlainText: function(html) {
        const el = document.createElement('template');
        el.innerHTML = (html || '')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<(p|div|h[1-6]|li|blockquote)\b/gi, '\n<$1')
            .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '</$1>\n');
        return el.content.textContent.replace(/\u00a0/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    },

    // The editor stores a typed paragraph as bare text or a <div>, but every
    // exporter splits on <p>. Turn paragraphs into <p> so they stay separate.
    normalizeContent: function(html) {
        if (!html || !/<(p|div)\b/i.test(html)) return html || '';
        const tpl = document.createElement('template');
        tpl.innerHTML = html;
        const out = [];
        let run = null;
        const isBlock = n => n.nodeType === 1 && /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE)$/.test(n.tagName);
        const flush = () => {
            if (run && (run.textContent.trim() || run.querySelector('br'))) out.push(run.outerHTML);
            run = null;
        };
        const walk = (parent, align, kind) => {
            Array.from(parent.childNodes).forEach(node => {
                if (!isBlock(node)) {
                    if (!run) {
                        run = document.createElement('p');
                        if (align) run.style.textAlign = align;
                        if (kind) run.dataset.el = kind; // see formats.js
                    }
                    run.appendChild(node);
                } else {
                    flush();
                    if (node.tagName === 'DIV' || node.tagName === 'P') {
                        walk(node, node.style.textAlign || align, node.dataset.el || kind);
                        flush();
                    } else {
                        out.push(node.outerHTML);
                    }
                }
            });
        };
        walk(tpl.content, '');
        flush();
        return out.join('');
    },

    // Markdown (or, with plain set, plain text) with blank lines between paragraphs.
    toMarkdown: function(html, plain) {
        const tpl = document.createElement('template');
        tpl.innerHTML = window.FS.utils.normalizeContent(html);
        const wrap = (text, mark) => {
            const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
            return plain || !m[2] ? text : m[1] + mark + m[2] + mark + m[3];
        };
        const inline = (node) => Array.from(node.childNodes).map(n => {
            if (n.nodeType === 3) return n.data.replace(/\u00a0/g, ' ');
            if (n.nodeType !== 1) return '';
            if (n.tagName === 'BR') return '\n';
            let text = inline(n);
            if (/^(B|STRONG)$/.test(n.tagName) || /^(bold|[7-9]00)$/.test(n.style.fontWeight)) text = wrap(text, '**');
            if (/^(I|EM)$/.test(n.tagName) || n.style.fontStyle === 'italic') text = wrap(text, '*');
            return text;
        }).join('');
        const blocks = [];
        let loose = '';
        const flush = () => { if (loose.trim()) blocks.push(loose.trim()); loose = ''; };
        Array.from(tpl.content.childNodes).forEach(n => {
            const tag = n.nodeType === 1 ? n.tagName : '';
            if (/^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE)$/.test(tag)) {
                flush();
                if (tag === 'UL' || tag === 'OL') {
                    blocks.push(Array.from(n.children)
                        .map((li, i) => (tag === 'OL' ? `${i + 1}. ` : '- ') + inline(li).trim()).join('\n'));
                } else {
                    // Document titles already use the first three heading levels.
                    const prefix = plain ? '' : tag[0] === 'H' ? '#### ' : tag === 'BLOCKQUOTE' ? '> ' : '';
                    const text = inline(n).trim();
                    if (text) blocks.push(prefix + text);
                }
            } else {
                const holder = document.createElement('div');
                holder.appendChild(n.cloneNode(true));
                loose += inline(holder);
            }
        });
        flush();
        return blocks.join('\n\n');
    },

    formatDate: function(ts) {
        if (!ts) return '';
        const mins = Math.floor((Date.now() - ts) / 60000);
        if (mins < 1) return 'just now';
        if (mins < 60) return `${mins} min ago`;
        const d = new Date(ts);
        const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        if (d.toDateString() === new Date().toDateString()) return `today, ${time}`;
        const sameYear = d.getFullYear() === new Date().getFullYear();
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' }) + `, ${time}`;
    }
};
