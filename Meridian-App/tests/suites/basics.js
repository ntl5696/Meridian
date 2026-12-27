module.exports = async T => {
    const { ex, wait, shot, type, key, clickOn, ok } = T;
    await shot('1-first-run');
    await clickOn('#btn-create-workspace');
    await type('The Salt Road');
    await ex(`document.querySelectorAll('.template-picker input')[1].click();0`);
    await shot('2-new-project');
    await type('\n');
    await wait(400);
    ok(
        'template created',
        (await ex(`FS.storage.getDocumentsFromStorage().length`)) === 8,
        await ex(`FS.storage.getDocumentsFromStorage().length`),
    );
    await clickOn('#editor-textarea');
    await type('The boat came in at dusk.\nNobody was waiting on the quay.\nShe counted the lamps twice.');
    const c = await ex(`FS.storage.getDocument(FS.state.activeDocId)`);
    console.log('CONTENT', c.content, c.words);
    ok('autosave words', c.words === 17, c.words);
    await shot('3-write');
    ok('daily recorded', (await ex(`FS.dom.dailyGoalText.innerText`)).startsWith('17 /'), await ex(`FS.dom.dailyGoalText.innerText`));
    // bold via Ctrl+B (used to toggle the sidebar)
    await ex(
        `(()=>{const r=document.createRange();const p=FS.dom.editorTextarea.lastChild;r.selectNodeContents(p);const s=getSelection();s.removeAllRanges();s.addRange(r)})()`,
    );
    await key('b', ['control']);
    await wait(200);
    ok('ctrl+b bolds', /<b>|bold/.test(await ex(`FS.dom.editorTextarea.innerHTML`)), await ex(`FS.dom.editorTextarea.innerHTML`));
    ok('binder still open', !(await ex(`document.body.classList.contains('sidebar-collapsed')`)));
    // compile
    const comp = f =>
        ex(
            `(async()=>{let cap;const o=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return o.call(URL,b)};const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};FS.workspaces.compileBook({format:'${f}',exclusions:FS.storage.getExclusions()});await new Promise(r=>setTimeout(r,600));URL.createObjectURL=o;HTMLAnchorElement.prototype.click=k;return cap?(['docx','epub'].includes('${f}')?JSON.stringify(await JSZip.loadAsync(cap).then(async z=>{let s='';for(const n in z.files)if(/html/.test(n))s+=await z.files[n].async('string');return s})):await cap.text()):'none'})()`,
        );
    for (const f of ['md', 'txt', 'html', 'rtf', 'docx', 'epub']) {
        const t = await comp(f);
        ok('compile ' + f + ' keeps paragraphs', t.includes('dusk') && !/dusk\.\s?Nobody/.test(t), t.slice(-500));
        ok('compile ' + f + ' leaves out research', !t.includes('Protagonist') && !t.includes('Loose ideas'));
        if (f === 'md') console.log(t.slice(-420));
    }
    // session bar etc in s2. views:
    await ex(`FS.sidebar.showMode('cork');0`);
    await shot('4-cork');
    await ex(`FS.sidebar.showMode('outline');0`);
    await shot('5-outline');
    await ex(`FS.sidebar.showMode('manuscript');0`);
    await shot('6-manuscript');
    await clickOn('.manuscript-section .rich-text-editor');
    await key('End', ['control']);
    await type(' Again.');
    await ex(`FS.sidebar.showMode('write');0`);
    const __w = await ex(`FS.dom.editorTextarea.innerHTML`);
    await ex(`FS.sidebar.showMode('manuscript');0`);
    ok('manuscript edit shows in write view', /Again/.test(__w), __w);
    await ex(`FS.sidebar.showMode('write');0`);
    // find/replace
    await ex(`FS.find.open();0`);
    await type('the');
    ok(
        'find count',
        (await ex(`document.getElementById('find-count').textContent`)) === '1 of 3',
        await ex(`document.getElementById('find-count').textContent`),
    );
    await shot('7-find');
    await ex(`document.getElementById('replace-input').value='those';document.getElementById('find-replace-all').click();0`);
    await wait(200);
    ok(
        'replace all',
        ((await ex(`FS.storage.getDocument(FS.state.activeDocId).content`)).match(/those/g) || []).length === 3,
        await ex(`FS.dom.editorTextarea.innerText`),
    );
    await ex(`FS.find.close();FS.dom.editorTextarea.focus();for(let i=0;i<3;i++)document.execCommand('undo');0`);
    await wait(100);
    ok('replace undoable', !/those/.test(await ex(`FS.dom.editorTextarea.innerHTML`)), await ex(`FS.dom.editorTextarea.innerText`));
    // snapshots
    await ex(`FS.inspector.takeSnapshot(FS.state.activeDocId,'First pass').then(()=>0)`);
    await ex(
        `FS.dom.editorTextarea.innerHTML='<p>ruined</p>';FS.dom.editorTextarea.dispatchEvent(new Event('input'));FS.inspector.show('snapshots');0`,
    );
    await wait(400);
    await shot('8-snapshots');
    await clickOn('.snapshot-open');
    await shot('9-snapshot-view');
    await ex(`document.querySelector('.dialog .primary-btn').click();0`);
    await wait(500);
    ok('restore snapshot', /boat/.test(await ex(`FS.dom.editorTextarea.innerText`)));
    ok('pre-restore copy kept', (await ex(`FS.snapshots.list(FS.state.activeDocId).then(l=>l.length)`)) === 2);
    // trash + undo
    const id = await ex(`FS.state.activeDocId`);
    await ex(`FS.sidebar.deleteDocument('${id}');0`);
    await shot('10-trash-toast');
    ok('trashed', (await ex(`FS.storage.getTrash().length`)) === 1 && !(await ex(`FS.state.activeDocId`)));
    await clickOn('.toast:last-child button');
    ok(
        'undo restores in place',
        (await ex(`FS.storage.getDocumentsFromStorage()[0].id`)) === id && (await ex(`FS.state.activeDocId`)) === id,
    );
    await ex(`FS.sidebar.deleteFolder(FS.storage.getFoldersFromStorage()[1].id);0`);
    ok('folder trashed', (await ex(`FS.storage.getDocumentsFromStorage().length`)) === 6);
    await ex(`FS.sidebar.openTrash();0`);
    await shot('11-trash');
    await ex(`document.querySelector('.trash-row .secondary-btn').click();document.querySelector('.dialog .primary-btn').click();0`);
    ok(
        'folder restored',
        (await ex(`FS.storage.getFoldersFromStorage()[1].name`)) === 'Characters' &&
            (await ex(`FS.storage.getDocumentsFromStorage().length`)) === 8,
    );
    // palette
    await key('k', ['control']);
    await wait(300);
    ok('ctrl+k palette', await ex(`document.getElementById('palette').open`));
    await type('chap');
    await shot('12-palette');
    await key('Down');
    await key('Enter');
    ok('palette opens doc', (await ex(`FS.dom.inputSessionTitle.value`)) === 'Chapter 2', await ex(`FS.dom.inputSessionTitle.value`));
    // reorder
    await ex(`(()=>{const d=FS.storage.getDocumentsFromStorage();FS.sidebar.moveDocument(d[2].id,d[0].folderId,d[0].id,'before')})()`);
    ok('reorder', (await ex(`FS.storage.getDocumentsFromStorage()[0].title`)) === 'Chapter 3');
    // search
    await ex(`FS.dom.sidebarSearchInput.value='lamps';FS.dom.sidebarSearchInput.dispatchEvent(new Event('input'));0`);
    await shot('13-search');
    await ex(`FS.dom.sidebarSearchInput.value='';FS.dom.sidebarSearchInput.dispatchEvent(new Event('input'));0`);
    const icons = await ex(`[...document.querySelectorAll('i[data-lucide]')].map(i=>i.dataset.lucide)`);
    ok('every icon exists', !icons.length, icons);
};
