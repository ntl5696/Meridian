module.exports = async T => {
    const { ex, wait, shot, ok, type, key, clickOn } = T;
    const fs = require('fs'),
        path = require('path');
    const J = JSON.stringify;
    // every template creates, opens and draws in all views
    const n = await ex(`FS.templates.LIST.length`);
    const bad = [];
    await ex(
        `window.mk=(name)=>{const t=FS.templates.LIST.find(t=>t.name===name),now=Date.now()+Math.floor(Math.random()*1e9),{workspace,...d}=FS.templates.build(t,now);FS.storage.putProject(Object.assign({id:'ws_'+now,name,createdAt:now},workspace),d);FS.workspaces.openWorkspace('ws_'+now)};0`,
    );
    const list = await ex(`FS.templates.LIST.map(t=>t.name)`);
    for (const name of list) {
        const r = await ex(
            `mk(${J(name)});FS.ui.icons();for(const m of ['cork','outline','manuscript','write'])FS.sidebar.showMode(m);(()=>{const d=FS.storage.getDocumentsFromStorage();return[d.length,document.querySelectorAll('.tree-file').length]})()`,
        );
        if (r[0] !== r[1]) bad.push([name, ...r]);
    }
    ok('all ' + n + ' templates open', !bad.length, bad);
    await ex(`FS.ui.goHome();FS.workspaces.createWorkspace();0`);
    await wait(300);
    await shot('61-templates');
    ok(
        'icons exist',
        (await ex(`[...document.querySelectorAll('i[data-lucide]')].map(i=>i.dataset.lucide)`)).length === 0,
        await ex(`[...document.querySelectorAll('i[data-lucide]')].map(i=>i.dataset.lucide)`),
    );
    await ex(
        `document.querySelector('.template-side input').value='bbc';document.querySelector('.template-side input').dispatchEvent(new Event('input'));0`,
    );
    ok('template search', (await ex(`[...document.querySelectorAll('.template-picker label')].filter(l=>!l.hidden).length`)) === 2);
    await ex(
        `document.querySelector('.template-side [data-group="Scriptwriting"]').click();document.querySelector('.dialog .field').value='S';0`,
    );
    await shot('62-scripts');
    await ex(`document.querySelector('.dialog .secondary-btn').click();0`);
    // compile helper
    await ex(
        `window.comp=async(f,o={})=>{let cap;const c=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return c.call(URL,b)};const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};const ws=FS.workspaces.getWorkspaces().find(w=>w.id===FS.state.activeWorkspaceId);FS.workspaces.compileBook(Object.assign({},FS.compileUI.DEFAULTS,ws.compile,{format:f,exclusions:FS.storage.getExclusions()},o));for(let i=0;i<30&&!cap;i++)await new Promise(r=>setTimeout(r,100));URL.createObjectURL=c;HTMLAnchorElement.prototype.click=k;if(!cap)return'none';if(!['docx','epub'].includes(f))return cap.text();const z=await JSZip.loadAsync(cap);let s='';for(const n in z.files)if(/html|ncx|opf/.test(n))s+='\\n@@'+n+'\\n'+await z.files[n].async('string');return s};0`,
    );
    // nested folders
    await ex(
        `mk('Novel (with Parts)');const d=FS.storage.getDocumentsFromStorage();d.forEach((x,i)=>{x.content='<p>text'+i+'</p>';x.words=1});const f=FS.storage.getFoldersFromStorage();f.push({id:'sub',parentId:f[0].id,name:'Night & Day',isOpen:true},{id:'deep',parentId:'sub',name:'Deeper',isOpen:true});FS.storage.saveFolders(f);d.push({id:'n1',folderId:'deep',title:'Nested <one>',content:'<h3>Head</h3><p>deep text</p><ul><li>item</li></ul>',words:2,modifiedAt:1});FS.storage.saveDocuments(d);FS.sidebar.refreshAll();0`,
    );
    await shot('63-nested');
    for (const f of ['md', 'txt', 'html', 'rtf', 'docx', 'epub', 'tex']) {
        let t = await ex(`comp('${f}')`);
        const full = t;
        if (f === 'epub')
            t = t
                .split('\n@@')
                .filter(p => /^OEBPS.chap/.test(p))
                .join();
        const at = s => t.toLowerCase().lastIndexOf(s.toLowerCase());
        const n = f === 'html' || f === 'docx' || f === 'epub' ? 'night &amp; day' : f === 'tex' ? 'night \\& day' : 'night & day';
        ok(
            'nested ' + f,
            at('text2') > 0 &&
                at(n) > at('text2') &&
                at('deeper') > at(n) &&
                at('deep text') > at('deeper') &&
                at('text3') > at('deep text') &&
                !/protagonist/i.test(t) &&
                !/Headdeep/.test(t),
            [at('text2'), at(n), at('deeper'), at('deep text'), at('text3')],
        );
        if (f === 'epub') {
            const err = await ex(
                `(async()=>{const s=await comp('epub');return s.split('\\n@@').slice(1).filter(p=>new DOMParser().parseFromString(p.slice(p.indexOf('\\n')+1).trim(),'application/xml').querySelector('parsererror')).map(p=>p.slice(0,40))})()`,
            );
            ok('epub files are valid XML', !err.length, err);
            const h = full.match(/href="(chap_\d+\.xhtml)"[^>]*>Nested/);
            ok('epub contents link right', h && full.split('@@OEBPS/' + h[1])[1].includes('deep text'), h);
        }
    }
    // excluded parent hides nested; including brings only it back
    await ex(`FS.compileUI.loadExclusions();FS.compileUI.handleCheckboxChange(FS.storage.getFoldersFromStorage()[0].id,true,false);0`);
    ok('excluding parent excludes nested', !/deep text/.test(await ex(`comp('md')`)));
    await ex(`FS.storage.setIncluded('n1',true);0`);
    const m2 = await ex(`comp('md')`);
    ok('including nested doc only', /deep text/.test(m2) && !/text0|text1/.test(m2));
    await ex(`FS.compileUI.openCompileModal();0`);
    await shot('64-compile-nested');
    await ex(`FS.compileUI.selectAll();FS.ui.closeModal('compile');0`);
    // drag nesting, no cycles, trash/restore subtree
    const F = `FS.storage.getFoldersFromStorage()`;
    await ex(`FS.sidebar.moveFolder(${F}[0].id,'deep','into');0`);
    ok('no folder loops', (await ex(`${F}[0].parentId`)) === null);
    const drag = (a, b, y) =>
        ex(
            `(()=>{const dt=new DataTransfer(),q=i=>document.querySelector('.tree-item[data-id="'+i+'"]'),a=q(${J(a)}),b=q(${J(b)}),r=b.getBoundingClientRect(),o={bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.x+20,clientY:r.top+r.height*${y}};a.dispatchEvent(new DragEvent('dragstart',o));b.dispatchEvent(new DragEvent('dragover',o));b.dispatchEvent(new DragEvent('drop',o));document.querySelector('#sidebar-tree').dispatchEvent(new DragEvent('dragend',o))})()`,
        );
    const ids = await ex(`${F}.map(f=>f.id)`);
    await drag('sub', ids[1], 0.5);
    ok('drag nests', (await ex(`${F}.find(f=>f.id==='sub').parentId`)) === ids[1]);
    await ex(`FS.sidebar.moveFolderOut('sub');0`);
    ok('move out', !(await ex(`${F}.find(f=>f.id==='sub').parentId`)));
    await drag('sub', ids[0], 0.5);
    const before = await ex(`JSON.stringify(FS.storage.getGroups().map(g=>[g.folder&&g.folder.name,g.depth,g.docs.length]))`);
    await ex(`FS.sidebar.deleteFolder('${ids[0]}');0`);
    ok('trash takes subtree', !(await ex(`${F}.some(f=>f.id==='deep')`)));
    await wait(200);
    await clickOn('.toast:last-child button');
    const after = await ex(`JSON.stringify(FS.storage.getGroups().map(g=>[g.folder&&g.folder.name,g.depth,g.docs.length]))`);
    ok('restore subtree', before === after, [before, after]);
    await ex(`FS.sidebar.showMode('outline');0`);
    await shot('65-outline-nested');
    await ex(`FS.sidebar.showMode('cork');0`);
    await shot('66-cork-nested');
    // loop in imported data still shows everything
    await ex(`FS.storage.saveFolders([{id:'a',parentId:'b',name:'A'},{id:'b',parentId:'a',name:'B'}]);0`);
    ok('looped folders still listed', (await ex(`FS.storage.getFolderTree().length`)) === 2);
    // screenplay
    await ex(
        `mk('Screenplay');FS.storage.updateDocument(FS.state.activeDocId,{content:'',words:0});FS.editor.loadContent(FS.storage.getDocument(FS.state.activeDocId));0`,
    );
    await clickOn('#editor-textarea');
    await type('int. kitchen\nThe kettle screams.\n');
    await key('Tab');
    await type('mara\nTurn it off.');
    const c = await ex(`FS.storage.getDocument(FS.state.activeDocId).content`);
    ok(
        'screenplay flow',
        c ===
            '<p data-el="scene">int. kitchen</p><p data-el="action">The kettle screams.</p><p data-el="character">mara</p><p data-el="dialogue">Turn it off.</p>',
        c,
    );
    ok('style menu follows', (await ex(`document.getElementById('text-format-select').value`)) === 'dialogue');
};
