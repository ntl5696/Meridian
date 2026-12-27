module.exports = async T => {
    const { ex, wait, shot, ok } = T;
    // data and settings exactly as v1 wrote them
    await ex(
        `localStorage.clear();localStorage.setItem('flowstate_workspaces',JSON.stringify([{id:'w1',name:'Old Book',createdAt:1700000000000}]));localStorage.setItem('flowstate_folders_w1',JSON.stringify([{id:'folder_welcome',name:'Drafts',isOpen:true}]));localStorage.setItem('flowstate_documents_w1',JSON.stringify([{id:'d1',folderId:'folder_welcome',title:'A <b>',content:'one<div>two &lt; three</div><div><br></div><div>four</div>',words:4,modifiedAt:1}]));localStorage.setItem('flowstate_config',JSON.stringify({typewriterVolume:'60',darkMode:false,dailyGoal:800,showDailyGoalWidget:true,autoSave:true}));localStorage.setItem('flowstate_sidebar_collapsed','true');0`,
    );
    T.w.webContents.reload();
    await wait(1500);
    ok('old light theme kept', await ex(`document.body.classList.contains('theme-light')`));
    ok('old goal kept', (await ex(`FS.dom.dailyGoalText.innerText`)).includes('800'));
    await shot('30-home-light');
    await ex(`FS.workspaces.openWorkspace('w1');0`);
    ok('collapsed binder remembered', await ex(`document.querySelector('.app-sidebar').offsetWidth===0`));
    await ex(`FS.runAction('toggle-left-sidebar')`);
    ok('toggle reopens binder', await ex(`document.querySelector('.app-sidebar').offsetWidth>0`));
    ok('title escaped', (await ex(`document.querySelector('.tree-file .tree-item-title').textContent`)) === 'A <b>');
    ok('legacy folder renamed', (await ex(`FS.storage.getFoldersFromStorage()[0].name`)) === 'Manuscript');
    ok(
        'markdown',
        (await ex(`FS.utils.toMarkdown(FS.storage.getDocument('d1').content)`)) === 'one\n\ntwo < three\n\nfour',
        await ex(`FS.utils.toMarkdown(FS.storage.getDocument('d1').content)`),
    );
    // backup -> wipe -> import
    await ex(
        `FS.storage.updateDocument('d1',{synopsis:'syn',target:100,label:'red',status:'Revised'});FS.sidebar.refreshAll();FS.snapshots.take('d1','S1').then(()=>0)`,
    );
    const json = await ex(
        `(async()=>{let cap;const o=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return o.call(URL,b)};const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=()=>{};await FS.workspaces.backupBook();URL.createObjectURL=o;HTMLAnchorElement.prototype.click=k;return cap.text()})()`,
    );
    await ex(`FS.ui.goHome();FS.workspaces.deleteWorkspace('w1');0`);
    await wait(200);
    await ex(`document.querySelector('.dialog .danger-btn').click();0`);
    await wait(400);
    ok(
        'project deleted',
        (await ex(`[FS.workspaces.getWorkspaces().length,localStorage.getItem('flowstate_documents_w1')]`)).join() === '0,' &&
            !require('fs').existsSync(require('path').join(T.ROOT, 'Old Book')),
    );
    await ex(`FS.workspaces.importBook(new File([${JSON.stringify(json)}],'b.fsb')).then(()=>0)`);
    const d = await ex(`FS.storage.getDocument('d1')`);
    ok(
        'import roundtrip',
        d && d.synopsis === 'syn' && d.label === 'red' && (await ex(`FS.snapshots.list('d1').then(l=>l.length)`)) === 1,
        d,
    );
    await ex(
        `FS.workspaces.importBook(new File(['{"workspace":{"id":"v1","name":"V1"},"folders":[],"documents":[]}'],'v1.fsb')).then(()=>0)`,
    );
    ok('v1 backup imports', (await ex(`FS.state.activeWorkspaceId`)) === 'v1');
    await shot('31-empty-project');
    await ex(`FS.workspaces.importBook(new File(['nope'],'x.fsb')).then(()=>0)`);
    ok('bad file reported', /Import failed/.test(await ex(`document.getElementById('toasts').innerText`)));
    // folder unwritable, then recovers
    const fs = require('fs'),
        path = require('path');
    const real = fs.openSync;
    fs.openSync = () => {
        throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
    };
    await ex(`FS.workspaces.openWorkspace('w1');FS.storage.updateDocument('d1',{notes:'x'});0`);
    await wait(1200);
    ok(
        'save error surfaces',
        (await ex(`document.getElementById('status-save').textContent`)) === 'Not saved' &&
            /could not save/.test(await ex(`document.getElementById('toasts').innerText`)),
    );
    fs.openSync = real;
    await wait(5000);
    ok(
        'save retried',
        (await ex(`document.getElementById('status-save').textContent`)) === 'Saved' &&
            /"notes": "x"/.test(fs.readFileSync(path.join(T.ROOT, 'Old Book', 'project.json'), 'utf8')),
    );
    await ex(`FS.inspector.show('details');0`);
    await shot('32-details-light');
};
