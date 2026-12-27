module.exports = async T => {
    const { ex, wait, ok, type, clickOn, shot, w } = T;
    const fs = require('fs'),
        path = require('path'),
        { dialog } = require('electron');
    const out = path.join(process.env.OUT, 'book.pdf');
    try {
        fs.unlinkSync(out);
    } catch {}
    dialog.showSaveDialog = async () => ({ filePath: out });
    await ex(
        `localStorage.clear();localStorage.setItem('flowstate_workspaces',JSON.stringify([{id:'w1',name:'Book',createdAt:1}]));localStorage.setItem('flowstate_documents_w1',JSON.stringify([{id:'d1',folderId:null,title:'One',content:'Alpha line.<div>Beta line.</div>',words:4,modifiedAt:1}]));0`,
    );
    await T.reload();
    await ex(`FS.workspaces.openWorkspace('w1');FS.compileUI.openCompileModal('pdf');FS.dom.btnTriggerCompile.click();0`);
    for (let i = 0; i < 40 && !fs.existsSync(out); i++) await wait(250);
    ok('pdf written', fs.existsSync(out) && fs.statSync(out).size > 3000);
    await wait(800);
    ok(
        'app visible after print',
        await ex(
            `document.getElementById('print-manuscript-container').innerHTML===''&&document.querySelector('.app-shell').offsetHeight>0`,
        ),
    );
    // brand-new document, typed from nothing
    await clickOn('#btn-new-file');
    ok('new doc focuses title', await ex(`document.activeElement.id==='session-title'`));
    await type('Second\nFirst line.\nNext line.');
    await wait(200);
    const d = await ex(`FS.storage.getDocument(FS.state.activeDocId)`);
    ok('title + paragraphs', d.title === 'Second' && d.content === '<p>First line.</p><p>Next line.</p>', d);
    await shot('50-new-doc');
    w.setSize(900, 600);
    await wait(300);
    ok('inspector tucked when narrow', await ex(`document.querySelector('.setup-sidebar').offsetWidth===0`));
    await clickOn('#btn-toggle-inspector');
    ok('inspector opens on request', await ex(`document.querySelector('.setup-sidebar').offsetWidth>0`));
    w.setSize(1366, 860);
    await wait(300);
    ok('inspector back when wide', await ex(`document.querySelector('.setup-sidebar').offsetWidth>0`));
    // results exports via real buttons
    await ex(
        `window.__n=[];HTMLAnchorElement.prototype.click=function(){__n.push(this.download)};for(const f of ['md','txt','html','rtf','docx','epub'])document.getElementById('export-'+f).click();0`,
    );
    await wait(700);
    ok(
        'results export buttons',
        (await ex(`__n.sort().join()`)) === 'second.docx,second.epub,second.html,second.md,second.rtf,second.txt',
        await ex(`__n.join()`),
    );
};
