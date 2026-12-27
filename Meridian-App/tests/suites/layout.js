module.exports = async T => {
    const { ex, wait, shot, ok, w, type, key } = T;
    const p = t =>
        Array.from(
            { length: 4 },
            (_, i) =>
                '<p>' +
                t +
                ' The harbour lights went out one at a time, and she counted them the way her father had taught her, aloud and without hurry.</p>',
        ).join('');
    await ex(
        `localStorage.clear();localStorage.setItem('flowstate_workspaces',JSON.stringify([{id:'w1',name:'The Salt Road',createdAt:1},{id:'w2',name:'Field Notes on Weather',createdAt:2}]));0`,
    );
    await ex(`localStorage.setItem('flowstate_folders_w1',JSON.stringify([{id:'f1',name:'Part One',isOpen:true},{id:'f2',name:'Part Two',isOpen:true},{id:'f3',name:'Research',isOpen:false}]));localStorage.setItem('flowstate_compile_exclusions_w1',JSON.stringify(['f3','d6']));localStorage.setItem('flowstate_documents_w1',JSON.stringify([
{id:'d1',folderId:'f1',title:'Arrival',content:${JSON.stringify(p('One.'))},words:100,synopsis:'Mara reaches the island and finds the quay deserted.',label:'green',status:'Revised',target:150,modifiedAt:Date.now()-9e6},
{id:'d2',folderId:'f1',title:'The Lamplighter',content:${JSON.stringify(p('Two.'))},words:100,synopsis:'An old man offers her a room and one rule.',label:'amber',status:'First draft',target:90,modifiedAt:1},
{id:'d3',folderId:'f1',title:'What the Tide Left',content:'',words:0,label:'',status:'To do',modifiedAt:1},
{id:'d4',folderId:'f2',title:'Inland',content:${JSON.stringify(p('Four.'))},words:100,label:'blue',modifiedAt:1},
{id:'d6',folderId:'f3',title:'Salt trade history',content:'notes',words:1,modifiedAt:1}]));0`);
    await T.reload();
    await shot('40-home');
    await ex(`FS.workspaces.openWorkspace('w1');0`);
    await shot('41-write');
    ok(
        'no gaps between paragraphs',
        await ex(
            `(()=>{const p=[...FS.dom.editorTextarea.querySelectorAll('p')];return p.length===4&&p.slice(1).every((x,i)=>Math.abs(x.getBoundingClientRect().top-p[i].getBoundingClientRect().bottom)<2)})()`,
        ),
    );
    await ex(`FS.sidebar.showMode('cork');0`);
    await shot('42-cork');
    await ex(`FS.sidebar.showMode('outline');0`);
    await shot('43-outline');
    await ex(`FS.sidebar.showMode('manuscript');FS.ui.applyTheme('paper');0`);
    await shot('44-manuscript-paper');
    await ex(`FS.sidebar.showMode('cork');FS.ui.applyTheme('light');0`);
    await shot('45-cork-light');
    await ex(`FS.sidebar.showMode('write');FS.ui.toggleComposition();0`);
    await shot('46-focus');
    ok('esc target', await ex(`document.body.classList.contains('composition')`));
    await key('Escape');
    ok('esc leaves focus', !(await ex(`document.body.classList.contains('composition')`)));
    for (const m of ['settings', 'calendar', 'compile']) {
        await ex(
            m === 'compile'
                ? `FS.compileUI.openCompileModal('pdf');0`
                : m === 'calendar'
                  ? `FS.dom.btnCalendarStats.click();0`
                  : `FS.ui.openModal('settings');0`,
        );
        await shot('47-' + m);
        await ex(`FS.ui.closeModal('${m}');0`);
    }
    await ex(`FS.sidebar.openItemMenu('d1',120,200);0`);
    await shot('48-menu');
    await ex(`FS.ui.closeContextMenu();0`);
    // synthetic drag: d1 dropped after d2, then into Part Two
    const drag = (from, to, after) =>
        ex(
            `(()=>{const dt=new DataTransfer(),a=document.querySelector('.tree-item[data-id=${from}]'),b=document.querySelector('.tree-item[data-id=${to}]'),r=b.getBoundingClientRect(),o={bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.x+20,clientY:${after}?r.bottom-2:r.top+2};a.dispatchEvent(new DragEvent('dragstart',o));b.dispatchEvent(new DragEvent('dragover',o));b.dispatchEvent(new DragEvent('drop',o));document.querySelector('#sidebar-tree').dispatchEvent(new DragEvent('dragend',o));return FS.storage.getGroups().map(g=>g.docs.map(d=>d.id).join('')).join('|')})()`,
        );
    let r = await drag('d1', 'd2', true);
    ok('drag reorder', r === 'd2d1d3|d4|d6', r);
    r = await drag('d1', 'f2', false);
    ok('drag into folder', r === 'd2d3|d4d1|d6', r);
    r = await drag('f2', 'f1', false);
    ok('drag folder', r === 'd4d1|d2d3|d6', r);
    for (const [x, y] of [
        [1100, 700],
        [900, 600],
    ]) {
        w.setSize(x, y);
        await wait(250);
        await shot('49-' + x);
        ok(
            'no overflow ' + x,
            await ex(`document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.app-header').scrollWidth<=innerWidth`),
        );
    }
    // settings persist
    await ex(
        `document.getElementById('zoom-select').value='1.3';document.getElementById('zoom-select').dispatchEvent(new Event('change'));document.getElementById('btn-typewriter-scroll').click();FS.runAction('theme-dark');0`,
    );
    const ld = new Promise(r => w.webContents.once('did-finish-load', r));
    w.webContents.reload();
    await ld;
    await wait(300);
    ok(
        'prefs persist',
        await ex(
            `document.body.classList.contains('typewriter-scroll')&&document.body.classList.contains('theme-dark')&&document.getElementById('zoom-select').value==='1.3'`,
        ),
    );
};
