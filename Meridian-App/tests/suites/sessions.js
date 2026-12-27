module.exports = async T => {
    const { ex, wait, shot, type, clickOn, ok } = T;
    await ex(
        `localStorage.clear();localStorage.setItem('flowstate_workspaces',JSON.stringify([{id:'w1',name:'Book',createdAt:1}]));localStorage.setItem('flowstate_documents_w1',JSON.stringify([{id:'d1',folderId:null,title:'One',content:'<p>Five words sit right here</p>',words:5,modifiedAt:1}]));0`,
    );
    await T.reload();
    await ex(`FS.workspaces.openWorkspace('w1');FS.inspector.show('session');0`);
    await shot('20-session-tab');
    // word goal must finish by itself (never did before)
    await ex(
        `document.querySelector('#goal-type-toggle [data-type=words]').click();document.querySelector('#words-presets [data-value=custom]').click();FS.dom.inputCustomWords.value=4;FS.dom.btnStartSession.click();0`,
    );
    await wait(700);
    await type(' and one two');
    await wait(200);
    ok(
        'live count is session words',
        /^\s*3 words/.test(await ex(`FS.dom.indicatorWords.innerText`)),
        await ex(`FS.dom.indicatorWords.innerText`),
    );
    await shot('21-session');
    ok('autosaves mid-session', /one two/.test(await ex(`FS.storage.getDocument('d1').content`)));
    await type(' three');
    await wait(1500);
    ok('word goal completes', (await ex(`FS.state.currentView`)) === 'results', await ex(`FS.state.currentView`));
    ok('results show session words', (await ex(`FS.dom.resStatWords.innerText`)) === '4', await ex(`FS.dom.resStatWords.innerText`));
    await shot('22-results');
    await clickOn('#btn-home');
    ok('back to editor', await ex(`document.querySelector('.app-sidebar').offsetWidth>0&&FS.state.currentView==='main'`));
    // discard
    const before = await ex(`FS.storage.getDocument('d1').content`);
    await ex(`FS.dom.btnStartSession.click();0`);
    await wait(600);
    await type(' junk');
    await ex(`FS.dom.btnAbandonSession.click();0`);
    await wait(200);
    await clickOn('.dialog .danger-btn');
    ok(
        'discard rolls back',
        (await ex(`FS.storage.getDocument('d1').content`)) === before,
        await ex(`FS.storage.getDocument('d1').content`),
    );
    // hardcore burn
    await ex(`document.querySelector('.mode-card[data-mode=hardcore]').click();FS.dom.btnStartSession.click();0`);
    await wait(600);
    await type(' burn');
    ok('hardcore does not autosave', !/burn/.test(await ex(`FS.storage.getDocument('d1').content`)));
    await ex(`FS.state.lastTypedTime-=5100;0`);
    await wait(1200);
    await shot('23-hardcore');
    await ex(`FS.state.hardcoreTimeLeft=0.1;0`);
    await wait(400);
    ok(
        'burn restores + leaves session',
        (await ex(`FS.storage.getDocument('d1').content`)) === before && !(await ex(`document.body.classList.contains('session-active')`)),
    );
    await clickOn('#btn-home');
    ok('binder back after burn', await ex(`document.querySelector('.app-sidebar').offsetWidth>0`));
};
