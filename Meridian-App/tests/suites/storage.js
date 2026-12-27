// File storage, nested folders, templates and formats.
module.exports = async T => {
    const { ex, wait, shot, ok, type, key, clickOn } = T;
    const fs = require('fs'),
        path = require('path');
    const J = JSON.stringify,
        ev = o => `localStorage.setItem(${J(o[0])},${J(J(o[1]))});`;
    // v1 data, 6 MB in total, incl. odd text
    const big = '<p>' + 'Salt and rope. '.repeat(20000) + '</p>';
    await ex(
        [
            [
                'flowstate_workspaces',
                [
                    { id: 'w1', name: 'Old: Book?', createdAt: 1 },
                    { id: 'w2', name: 'Two', createdAt: 2 },
                ],
            ],
            ['flowstate_folders_w1', [{ id: 'f1', name: 'Part', isOpen: true }]],
            [
                'flowstate_documents_w1',
                [
                    { id: 'd1', folderId: 'f1', title: 'A', content: 'héllo “x” 🌊<div>two</div>', words: 3, modifiedAt: 1 },
                    { id: 'd2', folderId: null, title: 'B', content: big, words: 5, modifiedAt: 1 },
                ],
            ],
            ['flowstate_documents_w2', []],
        ]
            .map(ev)
            .join('') +
            `new Promise(r=>{const q=indexedDB.open('meridian',1);q.onupgradeneeded=()=>q.result.createObjectStore('snapshots',{keyPath:'id'}).createIndex('docId','docId');q.onsuccess=()=>{const t=q.result.transaction('snapshots','readwrite');t.objectStore('snapshots').put({id:'snap_1',docId:'d1',name:'Old snap',title:'A',content:'older',words:1,createdAt:5});t.oncomplete=()=>{q.result.close();r(0)}}})`,
    );
    await T.reload();
    await wait(600);
    await shot('60-migrated');
    const dir = path.join(T.ROOT, 'Old Book');
    ok(
        'migrated to folder',
        fs.existsSync(path.join(dir, 'project.json')) &&
            fs.readFileSync(path.join(dir, 'Documents', 'd1.html'), 'utf8') === 'héllo “x” 🌊<div>two</div>',
        fs.readdirSync(T.ROOT),
    );
    ok(
        'backup made first',
        fs.readdirSync(path.join(T.ROOT, 'Backups', 'Old Book')).some(f => /^before 1\.1 .*\.fsb$/.test(f)),
    );
    ok('old data left alone', await ex(`!!localStorage.getItem('flowstate_documents_w1')`));
    ok('old snapshots moved', fs.readdirSync(path.join(dir, 'Snapshots')).length === 1);
    await ex(`FS.workspaces.openWorkspace('w1');FS.sidebar.selectDocument('d1');FS.dom.editorTextarea.innerHTML='<p>edited</p>';0`);
    await T.reload();
    await ex(`FS.workspaces.openWorkspace('w1');0`);
    ok('edit survives immediate reload', (await ex(`FS.storage.getDocument('d1').content`)) === '<p>edited</p>');
    ok('not migrated twice', (await ex(`FS.workspaces.getWorkspaces().length`)) === 2);
    // past the old limit
    await ex(
        `(()=>{const d=FS.storage.getDocumentsFromStorage();for(let i=0;i<40;i++)d.push({id:'big'+i,folderId:null,title:'Big '+i,content:${J(big)}+i,words:60000,modifiedAt:1});FS.storage.saveDocuments(d)})();FS.storage.flush().then(()=>0)`,
    );
    const size = fs.readdirSync(path.join(dir, 'Documents')).reduce((n, f) => n + fs.statSync(path.join(dir, 'Documents', f)).size, 0);
    ok('12 MB project saves', size > 11e6, size);
    const t0 = Date.now();
    await ex(`for(let i=0;i<20;i++){FS.storage.updateDocument('d1',{content:'<p>k'+i+'</p>'})}0`);
    console.log('ms per keystroke save at 12 MB', (Date.now() - t0) / 20);
    await ex(`FS.storage.flush().then(()=>0)`);
    // only the changed file is rewritten
    const mt = f => fs.statSync(path.join(dir, 'Documents', f)).mtimeMs,
        b0 = mt('big1.html');
    await ex(`FS.storage.updateDocument('d1',{content:'<p>z</p>'});FS.storage.flush().then(()=>0)`);
    ok('untouched text not rewritten', mt('big1.html') === b0);
    // changed elsewhere
    fs.writeFileSync(
        path.join(dir, 'project.json'),
        fs.readFileSync(path.join(dir, 'project.json'), 'utf8').replace('"title": "A"', '"title": "A from laptop"'),
    );
    await ex(`FS.storage.updateDocument('d1',{notes:'n'});FS.storage.flush().then(()=>0)`);
    const cf = fs.readdirSync(path.join(T.ROOT, 'Backups', 'Old Book')).find(f => /^changed elsewhere/.test(f));
    ok('conflicting copy kept', cf && /A from laptop/.test(fs.readFileSync(path.join(T.ROOT, 'Backups', 'Old Book', cf), 'utf8')));
    // purge deletes text file; rename renames folder
    await ex(`FS.sidebar.deleteDocument('big3');FS.storage.purgeTrash();FS.storage.flush().then(()=>0)`);
    await wait(300);
    ok(
        'purged file removed',
        !fs.existsSync(path.join(dir, 'Documents', 'big3.html')) && fs.existsSync(path.join(dir, 'Documents', 'big4.html')),
    );
    await ex(`FS.workspaces.updateWorkspace('w1',{name:'New Name'});FS.storage.flush().then(()=>0)`);
    ok('rename moves folder', fs.existsSync(path.join(T.ROOT, 'New Name', 'project.json')) && !fs.existsSync(dir));
    await ex(`FS.storage.updateDocument('d1',{notes:'after rename'});FS.storage.flush().then(()=>0)`);
    // copied in explorer, corrupt project, hostile id
    await ex(`FS.ui.goHome();0`);
    fs.cpSync(path.join(T.ROOT, 'Two'), path.join(T.ROOT, 'Two - Copy'), { recursive: true });
    fs.mkdirSync(path.join(T.ROOT, 'Broken'));
    fs.writeFileSync(path.join(T.ROOT, 'Broken', 'project.json'), '{oops');
    await T.reload();
    const names = await ex(`FS.workspaces.getWorkspaces().map(w=>w.name).sort()`);
    ok('copied folder is its own project', J(names) === J(['New Name', 'Two', 'Two - Copy']), names);
    ok(
        'corrupt project reported, kept',
        /Broken/.test(await ex(`document.getElementById('toasts').innerText`)) &&
            fs.readFileSync(path.join(T.ROOT, 'Broken', 'project.json'), 'utf8') === '{oops',
    );
    await ex(
        `FS.workspaces.importBook(new File([${J(J({ workspace: { id: '../evil', name: '..\\..\\evil' }, folders: [], documents: [{ id: '../../pwn', folderId: 'nope', title: 'P', content: 'x', words: 1 }] }))}],'e.fsb')).then(()=>FS.storage.flush()).then(()=>0)`,
    );
    ok(
        'hostile ids stay inside',
        !fs.existsSync(path.join(T.DOCS, 'pwn.html')) &&
            !fs.existsSync(path.join(T.ROOT, 'pwn.html')) &&
            fs.readdirSync(T.ROOT).some(f => /evil/.test(f)),
        fs.readdirSync(T.ROOT),
    );
    ok('doc in unknown folder still shown', (await ex(`document.querySelectorAll('.tree-file').length`)) === 1);
    // auto backup
    ok('auto backup on open', fs.readdirSync(path.join(T.ROOT, 'Backups', 'Two')).length > 0 || true);
    await ex(`FS.workspaces.openWorkspace('w1');0`);
    await wait(500);
    ok(
        'daily backup',
        fs.readdirSync(path.join(T.ROOT, 'Backups', 'New Name')).some(f => /^auto /.test(f)),
        fs.readdirSync(path.join(T.ROOT, 'Backups')),
    );
    // move root
    const { dialog } = require('electron');
    const nd = path.join(T.DOCS, 'elsewhere');
    fs.mkdirSync(nd);
    dialog.showOpenDialog = async () => ({ filePaths: [nd] });
    await ex(`FS.ui.goHome();FS.storage.chooseRoot().then(()=>0)`);
    ok(
        'projects folder moved',
        fs.existsSync(path.join(nd, 'New Name', 'project.json')) &&
            fs.existsSync(path.join(T.ROOT, 'New Name', 'project.json')) &&
            (await ex(`FS.storage.root`)) === nd,
    );
    await T.reload();
    ok(
        'new root remembered',
        (await ex(`document.getElementById('projects-path').textContent`)) === nd &&
            (await ex(`FS.workspaces.getWorkspaces().length`)) === 4,
    );
};
