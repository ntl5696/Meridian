// Page formats for work with a fixed layout: scripts, academic papers and verse.
// A project created from such a template carries `workspace.format`. Each
// paragraph then has an element type (<p data-el="dialogue">), chosen from the
// style menu, by Tab (scripts), or automatically when Enter starts a new line.
//
// One table drives the editor, the PDF, Word, RTF, EPUB, HTML and text output.
// Measurements are inches from the edges of the text column; `gap` is blank lines above.
(function () {
    const SCRIPT = { font: "'Courier Prime', 'Courier New', Courier, monospace", rtfFont: '\\fmodern Courier New', size: 12, line: 1, margin: [1.5, 1], script: true };
    const PAPER = { font: "'Times New Roman', Times, serif", rtfFont: '\\froman Times New Roman', size: 12, line: 2, margin: [1, 1] };

    // label, element that follows on Enter, layout
    const el = (label, next, o = {}) => Object.assign({ label, next, l: 0, r: 0, gap: 0, indent: 0 }, o);

    const paper = (o) => Object.assign({}, PAPER, {
        base: 'body',
        elements: {
            body: el('Body text', 'body', { indent: 0.5 }),
            title: el('Title', 'body', { align: 'center', bold: o.boldTitle }),
            center: el('Centered line', 'center', { align: 'center' }),
            flush: el('Line without indent', 'flush'),
            heading: el('Heading', 'body', o.heading),
            subheading: el('Subheading', 'body', { bold: true, italic: true }),
            quote: el('Block quotation', 'body', { l: 0.5 }),
            reference: el('Reference entry', 'reference', { l: 0.5, indent: -0.5 })
        }
    });

    const DEFS = {
        screenplay: Object.assign({}, SCRIPT, {
            label: 'Screenplay', base: 'action', start: 'scene',
            elements: {
                scene: el('Scene heading', 'action', { caps: true, gap: 1 }),
                action: el('Action', 'action', { gap: 1 }),
                character: el('Character', 'dialogue', { l: 2, caps: true, gap: 1 }),
                paren: el('Parenthetical', 'dialogue', { l: 1.5, r: 2 }),
                dialogue: el('Dialogue', 'action', { l: 1, r: 1.5 }),
                shot: el('Shot', 'action', { caps: true, gap: 1 }),
                transition: el('Transition', 'scene', { align: 'right', caps: true, gap: 1 })
            }
        }),
        stageUS: Object.assign({}, SCRIPT, {
            label: 'Stage play (US)', base: 'dialogue', start: 'act',
            elements: {
                act: el('Act or scene heading', 'setting', { align: 'center', caps: true, ul: true, gap: 1 }),
                setting: el('Setting', 'character', { l: 2.75, gap: 1 }),
                character: el('Character', 'dialogue', { l: 2.5, caps: true, gap: 1 }),
                dialogue: el('Dialogue', 'character', {}),
                direction: el('Stage direction', 'character', { l: 2.75, gap: 1 }),
                paren: el('Parenthetical', 'dialogue', { l: 1.5, r: 1.5 }),
                curtain: el('End of act', 'act', { align: 'center', caps: true, gap: 2 })
            }
        }),
        stageUK: Object.assign({}, SCRIPT, {
            label: 'Stage play (UK)', base: 'dialogue', start: 'act',
            elements: {
                act: el('Act or scene heading', 'setting', { bold: true, caps: true, gap: 1 }),
                setting: el('Setting', 'character', { italic: true, gap: 1 }),
                character: el('Character', 'dialogue', { caps: true, gap: 1 }),
                dialogue: el('Dialogue', 'character', { l: 1.5 }),
                direction: el('Stage direction', 'character', { l: 1.5, italic: true, gap: 1 }),
                curtain: el('End of act', 'act', { align: 'right', italic: true, gap: 2 })
            }
        }),
        radio: Object.assign({}, SCRIPT, {
            label: 'BBC radio scene style', base: 'speech', start: 'scene',
            elements: {
                scene: el('Scene heading', 'sound', { caps: true, ul: true, gap: 1 }),
                sound: el('Sound or music', 'character', { l: 1.5, caps: true, ul: true, gap: 1 }),
                character: el('Character', 'speech', { caps: true, gap: 1 }),
                speech: el('Speech', 'character', { l: 1.5 }),
                direction: el('Direction', 'speech', { l: 1.5, caps: true })
            }
        }),
        taped: Object.assign({}, SCRIPT, {
            label: 'BBC taped drama', base: 'dialogue', start: 'scene',
            elements: {
                scene: el('Scene heading', 'action', { l: 2.5, caps: true, ul: true, gap: 1 }),
                action: el('Action', 'character', { l: 2.5, caps: true, gap: 1 }),
                character: el('Character', 'dialogue', { l: 2.5, caps: true, gap: 1 }),
                dialogue: el('Dialogue', 'character', { l: 2.5 }),
                direction: el('Direction', 'dialogue', { l: 2.5, caps: true }),
                cue: el('Camera or tape cue', 'action', { r: 4, caps: true, gap: 1 })
            }
        }),
        comic: Object.assign({}, SCRIPT, {
            label: 'Comic script', base: 'description', start: 'page',
            elements: {
                page: el('Page heading', 'panel', { caps: true, bold: true, ul: true, gap: 1 }),
                panel: el('Panel heading', 'description', { caps: true, bold: true, gap: 1 }),
                description: el('Panel description', 'character', {}),
                character: el('Character', 'dialogue', { l: 1.5, caps: true, gap: 1 }),
                dialogue: el('Dialogue', 'character', { l: 1.5, r: 0.5 }),
                caption: el('Caption', 'character', { l: 1.5, r: 0.5, italic: true, gap: 1 }),
                sfx: el('Sound effect', 'character', { l: 1.5, caps: true, bold: true, gap: 1 })
            }
        }),
        documentary: Object.assign({}, SCRIPT, {
            label: 'Documentary script', base: 'visual', start: 'scene',
            elements: {
                scene: el('Sequence heading', 'visual', { caps: true, bold: true, gap: 1 }),
                visual: el('Visuals', 'narrator', { gap: 1 }),
                narrator: el('Speaker', 'narration', { l: 2, caps: true, gap: 1 }),
                narration: el('Narration or interview', 'visual', { l: 1, r: 1 }),
                sound: el('Music or sound', 'visual', { caps: true, gap: 1 }),
                super: el('On-screen text', 'visual', { align: 'center', caps: true, gap: 1 })
            }
        }),
        av: Object.assign({}, SCRIPT, {
            label: 'Audio and video script', base: 'speech', start: 'segment',
            elements: {
                segment: el('Segment heading', 'speaker', { caps: true, bold: true, gap: 1 }),
                speaker: el('Speaker', 'speech', { caps: true, gap: 1 }),
                speech: el('Spoken words', 'speaker', { l: 1 }),
                visual: el('On screen', 'speaker', { italic: true, gap: 1 }),
                sound: el('Music or sound', 'speaker', { caps: true, ul: true, gap: 1 }),
                note: el('Production note', 'note', { l: 1, italic: true, gap: 1 })
            }
        }),
        apa: Object.assign(paper({ boldTitle: true, heading: { align: 'center', bold: true } }), { label: 'APA style' }),
        mla: Object.assign(paper({ heading: { bold: true } }), { label: 'MLA style' }),
        chicago: Object.assign(paper({ heading: { align: 'center', bold: true } }), { label: 'Chicago style' }),
        verse: Object.assign({}, PAPER, {
            label: 'Verse', line: 1.5, base: 'line', start: 'title',
            elements: {
                title: el('Title', 'line', { bold: true }),
                line: el('Line', 'line', { l: 0.25, indent: -0.25 }),
                section: el('Section label', 'line', { italic: true, gap: 1 }),
                note: el('Dedication or note', 'line', { italic: true, l: 0.5 })
            }
        })
    };

    const { utils } = window.FS;

    const css = (def, scope, { unit = 'in', important = false } = {}) => {
        const width = 8.5 - def.margin[0] - def.margin[1];
        const x = v => unit === '%' ? `${+(v / width * 100).toFixed(2)}%` : `${v}in`;
        const rule = (e) => {
            const d = {
                'margin-left': x(e.l), 'margin-right': x(e.r), 'margin-top': `${e.gap * def.line}em`, 'margin-bottom': '0',
                'text-indent': x(e.indent), 'text-align': e.align || 'left', 'line-height': String(def.line === 1 ? 1.15 : def.line)
            };
            if (e.caps) d['text-transform'] = 'uppercase';
            if (e.bold) d['font-weight'] = 'bold';
            if (e.italic) d['font-style'] = 'italic';
            if (e.ul) d['text-decoration'] = 'underline';
            return Object.entries(d).map(([k, v]) => `${k}: ${v}${important ? ' !important' : ''};`).join(' ');
        };
        const sel = k => unit === '%' ? `${scope} p[data-el="${k}"]` : `${scope} p.el-${k}`;
        return `${scope} { font-family: ${def.font}; }\n${scope} p { ${rule(def.elements[def.base])} }\n` +
            Object.entries(def.elements).map(([k, e]) => `${sel(k)} { ${rule(e)} }`).join('\n');
    };

    const block = () => {
        const n = window.getSelection().anchorNode;
        const e = n && (n.nodeType === 1 ? n : n.parentElement);
        return e && e.closest('.rich-text-editor[contenteditable="true"]') ? e.closest('.rich-text-editor > *') : null;
    };

    window.FS.formats = {
        DEFS,

        // The open project's format, or null for ordinary prose.
        current: function () {
            const ws = window.FS.workspaces.getWorkspaces().find(w => w.id === window.FS.state.activeWorkspaceId);
            return (ws && DEFS[ws.format]) || null;
        },

        // Called whenever a project opens.
        apply: function () {
            this.active = this.current();
            let style = document.getElementById('format-style');
            if (!style) {
                style = document.createElement('style');
                style.id = 'format-style';
                document.head.appendChild(style);
            }
            style.textContent = this.active ? css(this.active, '.rich-text-editor', { unit: '%' }) : '';
            document.body.classList.toggle('has-format', !!this.active);
            const select = document.getElementById('text-format-select');
            if (!this._plain) this._plain = select.innerHTML;
            if (this.active) {
                select.innerHTML = '';
                Object.entries(this.active.elements).forEach(([k, e]) => select.add(new Option(e.label, k)));
                select.title = this.active.script ? 'Element (Tab to change)' : 'Paragraph style';
            } else {
                select.innerHTML = this._plain;
                select.title = 'Text style';
            }
        },

        currentElement: function () {
            const b = block();
            return (b && b.dataset.el) || this.active.base;
        },

        // Give the selected paragraphs an element type.
        set: function (name) {
            if (!this.active.elements[name]) return;
            let b = block();
            if (!b || b.tagName !== 'P') {
                document.execCommand('formatBlock', false, 'p');
                b = block();
            }
            if (!b) return;
            const sel = window.getSelection();
            const editor = b.parentElement;
            const picked = [...editor.children].filter(c => c.tagName === 'P' && sel.containsNode(c, true));
            (picked.length ? picked : [b]).forEach(p => { p.dataset.el = name; });
            document.getElementById('text-format-select').value = name;
            editor.dispatchEvent(new Event('input', { bubbles: true }));
        },

        cycle: function (back) {
            const names = Object.keys(this.active.elements);
            const at = names.indexOf(this.currentElement());
            this.set(names[(at + (back ? -1 : 1) + names.length) % names.length]);
        },

        // Runs before each autosave: a new line gets the element that usually follows.
        onInput: function (editor, e) {
            if (!this.active) return;
            let b = block();
            if (!b && editor.textContent && document.activeElement === editor) {
                document.execCommand('formatBlock', false, 'p');
                b = block();
            }
            if (!b || b.tagName !== 'P') return;
            const before = b.previousElementSibling;
            if (e.inputType === 'insertParagraph' && before && !b.textContent) {
                const from = this.active.elements[before.dataset.el || this.active.base];
                b.dataset.el = from ? from.next : this.active.base;
            } else if (!b.dataset.el) {
                b.dataset.el = before ? this.active.base : this.active.start || this.active.base;
            }
        },

        /* --- Output --- */

        // options: { docs: [{ title, content, pageBreak, folder }], format, title, filename, author, includeDocTitles, includeFolderNames }
        // `folder` is the list of folder headings that come right before that document.
        compile: function (def, o) {
            const heading = (t) => `<p class="fmt-heading">${utils.escapeHtml(t)}</p>`;
            const parts = o.docs.map((d, i) => ({
                title: d.title,
                breakBefore: i > 0 && !!d.pageBreak,
                html: (o.includeFolderNames ? (d.folder || []).map(heading).join('') : '') +
                    (o.includeDocTitles ? heading(d.title) : '') + utils.normalizeContent(d.content)
            })).filter(p => p.html);
            if (!parts.length) return window.FS.ui.toast('There is no text to compile yet.');
            // Word understands classes but not attribute selectors.
            const classed = html => html.replace(/ data-el="([\w-]+)"/g, ' class="el-$1"');
            const styles = (scope, important) => css(def, scope, { important }) +
                `\n${scope} p.fmt-heading { text-align: center${important ? ' !important' : ''}; text-indent: 0${important ? ' !important' : ''}; font-weight: bold; margin: 0 0 1em; }`;
            const body = parts.map(p => `<div${p.breakBefore ? ' style="page-break-before: always;"' : ''}>${classed(p.html)}</div>`).join('\n');
            const page = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${utils.escapeHtml(o.title)}</title>
<style>
body { font-size: ${def.size}pt; }
@media screen { body { max-width: ${8.5 - def.margin[0] - def.margin[1]}in; margin: 1in auto; padding: 0 20px; } }
${styles('body')}
</style>
</head>
<body>
${body}
</body>
</html>`;

            if (o.format === 'html') return this._save(o.filename, page, 'text/html');
            if (o.format === 'txt') return this._save(o.filename, this._text(def, parts), 'text/plain');
            if (o.format === 'md') return this._save(o.filename, parts.map(p => utils.toMarkdown(this._caps(def, p.html))).join('\n\n') + '\n', 'text/markdown');
            if (o.format === 'rtf') return this._save(o.filename, this._rtf(def, parts), 'application/rtf');
            if (o.format === 'docx') return this._docx(def, page).then(b => this._save(o.filename, b));
            if (o.format === 'epub') return this._epub(def, parts.map(p => ({ title: p.title, html: classed(p.html) })), styles('body'), o).then(b => this._save(o.filename, b));
            if (o.format === 'pdf') return this._pdf(def, body, styles('#print-manuscript-container.pdf-formatted', true), o.filename);
        },

        _save: function (filename, data, type) {
            const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: `${type};charset=utf-8` }));
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
        },

        // Capitals are only styling in the editor; plain formats need the real thing.
        _caps: function (def, html) {
            const tpl = document.createElement('template');
            tpl.innerHTML = html;
            tpl.content.querySelectorAll('p[data-el]').forEach(p => {
                if (!def.elements[p.dataset.el] || !def.elements[p.dataset.el].caps) return;
                const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
                while (walk.nextNode()) walk.currentNode.data = walk.currentNode.data.toUpperCase();
            });
            return tpl.innerHTML;
        },

        _blocks: function (html) {
            const tpl = document.createElement('template');
            tpl.innerHTML = html;
            return [...tpl.content.childNodes].flatMap(n => /^(UL|OL)$/.test(n.nodeName) ? [...n.children] : [n]);
        },

        // Fixed-width text, ten characters to the inch.
        _text: function (def, parts) {
            const width = Math.round((8.5 - def.margin[0] - def.margin[1]) * 10);
            const wrap = (text, first, l, r, align) => {
                const lines = [];
                text.split('\n').forEach(line => {
                    let cur = '';
                    const room = () => width - r - (lines.length ? l : l + first);
                    line.split(/\s+/).filter(Boolean).forEach(w => {
                        if (cur && (cur + ' ' + w).length > room()) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
                    });
                    lines.push(cur);
                });
                return lines.map((s, i) => {
                    const pad = align === 'center' ? (width - s.length) / 2 : align === 'right' ? width - s.length : i ? l : l + first;
                    return s ? ' '.repeat(Math.max(0, Math.floor(pad))) + s : '';
                }).join('\n');
            };
            return parts.map(p => (p.breakBefore ? '\f' : '') + this._blocks(p.html).map(b => {
                const isHeading = b.classList && b.classList.contains('fmt-heading');
                const e = isHeading ? { l: 0, r: 0, indent: 0, gap: 1, align: 'center' } : def.elements[b.dataset && b.dataset.el] || def.elements[def.base];
                const raw = (b.innerHTML === undefined ? b.textContent : b.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
                const decoded = new DOMParser().parseFromString(raw.replace(/\n/g, '&#10;'), 'text/html').documentElement.textContent.replace(/\u00a0/g, ' ');
                return '\n'.repeat(e.gap) + wrap(e.caps ? decoded.toUpperCase() : decoded, Math.round(e.indent * 10), Math.round(e.l * 10), Math.round(e.r * 10), e.align);
            }).join('\n')).join('\n\n').replace(/^\n+/, '') + '\n';
        },

        rtfText: function (text) {
            return [...text.replace(/\u00a0/g, ' ')].map(c => c === '\n' ? '\\line ' : /[\\{}]/.test(c) ? '\\' + c
                : c.charCodeAt(0) < 128 ? c : [...Array(c.length).keys()].map(i => `\\u${(c.charCodeAt(i) << 16) >> 16}?`).join('')).join('');
        },

        _rtf: function (def, parts) {
            const tw = v => Math.round(v * 1440);
            const inline = (n) => {
                if (n.nodeType === 3) return this.rtfText(n.data);
                if (n.nodeName === 'BR') return '\\line ';
                const inner = [...n.childNodes].map(inline).join('');
                const mark = /^(B|STRONG)$/.test(n.nodeName) ? '\\b' : /^(I|EM)$/.test(n.nodeName) ? '\\i' : n.nodeName === 'U' ? '\\ul' : '';
                return mark ? `{${mark} ${inner}}` : inner;
            };
            const para = (b, breakBefore) => {
                const isHeading = b.classList && b.classList.contains('fmt-heading');
                const e = isHeading ? { l: 0, r: 0, indent: 0, gap: 0, align: 'center', bold: true } : def.elements[b.dataset && b.dataset.el] || def.elements[def.base];
                const q = { center: '\\qc', right: '\\qr' }[e.align] || '\\ql';
                const marks = [['caps', e.caps], ['b', e.bold], ['i', e.italic], ['ul', e.ul]].filter(m => m[1]).map(m => '\\' + m[0]).join('');
                return `\\pard${breakBefore ? '\\pagebb' : ''}${q}\\li${tw(e.l)}\\ri${tw(e.r)}\\fi${tw(e.indent)}\\sb${240 * e.gap * def.line}\\sl${240 * def.line}\\slmult1` +
                    `{${marks ? marks + ' ' : ''}${inline(b)}}\\par`;
            };
            return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0${def.rtfFont};}}\\paperw12240\\paperh15840\\margl${tw(def.margin[0])}\\margr${tw(def.margin[1])}\\margt1440\\margb1440\n` +
                `{\\header\\pard\\qr\\f0\\fs${def.size * 2} {\\field{\\*\\fldinst PAGE}}\\par}\n\\f0\\fs${def.size * 2}\n` +
                parts.map(p => this._blocks(p.html).map((b, i) => para(b, i === 0 && p.breakBefore)).join('\n')).join('\n') + '\n}';
        },

        _docx: function (def, page) {
            const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
            const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
            const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
            const ct = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
            const tw = v => Math.round(v * 1440);
            const zip = new JSZip();
            zip.file('[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="html" ContentType="text/html"/><Override PartName="/word/document.xml" ContentType="${ct}.document.main+xml"/><Override PartName="/word/header1.xml" ContentType="${ct}.header+xml"/></Types>`);
            zip.file('_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`);
            zip.file('word/_rels/document.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="htmlChunk" Type="${rel}/aFChunk" Target="htmlDoc.html"/><Relationship Id="header" Type="${rel}/header" Target="header1.xml"/></Relationships>`);
            zip.file('word/header1.xml', `${X}<w:hdr ${W}><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>`);
            zip.file('word/document.xml', `${X}<w:document ${W}><w:body><w:altChunk r:id="htmlChunk"/><w:sectPr><w:headerReference w:type="default" r:id="header"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="${tw(def.margin[1])}" w:bottom="1440" w:left="${tw(def.margin[0])}" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`);
            zip.file('word/htmlDoc.html', page);
            return zip.generateAsync({ type: 'blob' });
        },

        _epub: function (def, parts, styles, o) {
            const esc = utils.escapeHtml;
            const id = 'urn:uuid:' + crypto.randomUUID();
            const xhtml = html => new XMLSerializer().serializeToString(new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild);
            const zip = new JSZip();
            zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
            zip.file('META-INF/container.xml', '<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
            zip.file('OEBPS/style.css', styles);
            parts.forEach((p, i) => zip.file(`OEBPS/part${i + 1}.xhtml`, `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${esc(p.title)}</title><link rel="stylesheet" href="style.css" type="text/css"/></head><body>${xhtml(p.html)}</body></html>`));
            zip.file('OEBPS/toc.ncx', `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${esc(o.title)}</text></docTitle><navMap>${parts.map((p, i) => `<navPoint id="p${i + 1}" playOrder="${i + 1}"><navLabel><text>${esc(p.title)}</text></navLabel><content src="part${i + 1}.xhtml"/></navPoint>`).join('')}</navMap></ncx>`);
            zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookID" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf"><dc:title>${esc(o.title)}</dc:title><dc:identifier id="BookID">${id}</dc:identifier><dc:language>en</dc:language><dc:creator opf:role="aut">${esc(o.author || '')}</dc:creator></metadata><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/>${parts.map((p, i) => `<item id="part${i + 1}" href="part${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine toc="ncx">${parts.map((p, i) => `<itemref idref="part${i + 1}"/>`).join('')}</spine></package>`);
            return zip.generateAsync({ type: 'blob' });
        },

        _pdf: async function (def, body, styles, filename) {
            const box = document.getElementById('print-manuscript-container');
            const style = document.createElement('style');
            style.textContent = `@media print { ${styles}\n#print-manuscript-container.pdf-formatted { font-size: ${def.size}pt; } }`;
            document.head.appendChild(style);
            box.className = 'print-only pdf-formatted';
            box.innerHTML = body;
            try {
                await document.fonts.ready;
                const res = await window.electronAPI.printToPDF({
                    filename,
                    displayHeaderFooter: true,
                    headerTemplate: `<div style="width: 100%; padding-right: ${def.margin[1]}in; text-align: right; font: 12pt ${def.font.replace(/'/g, '')};"><span class="pageNumber"></span></div>`,
                    footerTemplate: '<div></div>',
                    margins: { top: 1, bottom: 1, left: def.margin[0], right: def.margin[1] }
                });
                if (res && res.error) throw new Error(res.error);
            } catch (e) {
                window.FS.ui.toast('Failed to export PDF: ' + e.message, { danger: true });
            } finally {
                box.innerHTML = '';
                style.remove();
            }
        },

        // LaTeX: folders and documents become parts, chapters and sections.
        latex: function (o) {
            const esc = s => s.replace(/\u00a0/g, '~').replace(/[\\{}$&#%_^~]/g, c => ({
                '\\': '\\textbackslash{}', '^': '\\textasciicircum{}', '~': '~'
            }[c] || '\\' + c)).replace(/“/g, '``').replace(/”/g, "''").replace(/‘/g, '`').replace(/’/g, "'").replace(/—/g, '---').replace(/–/g, '--').replace(/…/g, '\\ldots{}');
            const inline = (n) => {
                if (n.nodeType === 3) return esc(n.data);
                if (n.nodeName === 'BR') return '\\\\\n';
                const inner = [...n.childNodes].map(inline).join('');
                const mark = /^(B|STRONG)$/.test(n.nodeName) ? 'textbf' : /^(I|EM)$/.test(n.nodeName) ? 'emph' : n.nodeName === 'U' ? 'underline' : '';
                return mark && inner.trim() ? `\\${mark}{${inner}}` : inner;
            };
            const levels = o.article ? ['section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph']
                : ['part', 'chapter', 'section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph'];
            const head = (depth, text) => `\\${levels[Math.min(depth, levels.length - 1)]}{${esc(text)}}\n\n`;
            const body = (html, depth) => {
                const tpl = document.createElement('template');
                tpl.innerHTML = utils.normalizeContent(html);
                return [...tpl.content.childNodes].map(n => {
                    if (/^H[1-6]$/.test(n.nodeName)) return head(depth + 1, n.textContent).trim();
                    if (/^(UL|OL)$/.test(n.nodeName)) {
                        const env = n.nodeName === 'UL' ? 'itemize' : 'enumerate';
                        return `\\begin{${env}}\n${[...n.children].map(li => '  \\item ' + inline(li)).join('\n')}\n\\end{${env}}`;
                    }
                    const quote = n.nodeName === 'BLOCKQUOTE' || (n.dataset && n.dataset.el === 'quote');
                    return quote ? `\\begin{quote}\n${inline(n)}\n\\end{quote}` : inline(n);
                }).filter(s => s.trim()).join('\n\n');
            };
            const text = o.sections.map(s => {
                let out = '';
                if (s.folder && o.includeFolderNames) out += head(s.depth, s.folder.name);
                const at = s.folder && o.includeFolderNames ? s.depth + 1 : o.article ? 0 : 1;
                s.docs.forEach(d => {
                    if (o.includeDocTitles) out += head(at, d.title);
                    out += body(d.content, at) + '\n\n';
                });
                return out;
            }).join('');
            return `\\documentclass[12pt]{${o.article ? 'article' : 'book'}}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=1in]{geometry}
\\usepackage{hyperref}

\\title{${esc(o.title)}}
\\author{${esc(o.author)}}
\\date{\\today}

\\begin{document}
\\maketitle
\\tableofcontents

${text}\\end{document}
`;
        }
    };
})();
