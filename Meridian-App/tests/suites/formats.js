module.exports = async T => {
    const { ex, wait, shot, ok } = T;
    const fs = require('fs'),
        path = require('path'),
        J = JSON.stringify;
    const { dialog } = require('electron');
    await ex(
        `window.mk=(name)=>{const t=FS.templates.LIST.find(t=>t.name===name),now=Date.now(),{workspace,...d}=FS.templates.build(t,now);FS.storage.putProject(Object.assign({id:'ws_'+now,name,createdAt:now},workspace),d);FS.workspaces.openWorkspace('ws_'+now)};0`,
    );
    const names = [
        'Screenplay',
        'Stage Play (US)',
        'Stage Play (UK)',
        'BBC Taped Drama',
        'Comic Script',
        'Paper (APA)',
        'Paper (MLA)',
        'Essay (Chicago Style)',
        'Poem',
        'Novel (with Parts)',
        'Recipe Collection',
    ];
    for (const n of names) {
        const base = path.join(process.env.OUT, 'fmt-' + n.replace(/\W+/g, '_'));
        try {
            fs.unlinkSync(base + '.pdf');
        } catch {}
        dialog.showSaveDialog = async () => ({ filePath: base + '.pdf' });
        await ex(`mk(${J(n)});FS.ui.applyTheme('light');0`);
        await shot('fmt-' + n.replace(/\W+/g, '_'));
        await ex(`FS.compileUI.openCompileModal('pdf');0`);
        if (n === 'Screenplay') await shot('67-compile-script');
        await ex(`FS.dom.btnTriggerCompile.click();0`);
        for (let i = 0; i < 40 && !fs.existsSync(base + '.pdf'); i++) await wait(150);
        await wait(500);
        ok('pdf ' + n, fs.existsSync(base + '.pdf'));
        for (const f of ['docx', 'rtf', 'txt', 'epub']) {
            const b = await ex(
                `(async()=>{let cap;const c=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return c.call(URL,b)};const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};const ws=FS.workspaces.getWorkspaces().find(w=>w.id===FS.state.activeWorkspaceId);FS.workspaces.compileBook(Object.assign({},FS.compileUI.DEFAULTS,ws.compile,{format:'${f}',exclusions:FS.storage.getExclusions()}));for(let i=0;i<30&&!cap;i++)await new Promise(r=>setTimeout(r,50));URL.createObjectURL=c;HTMLAnchorElement.prototype.click=k;return btoa([...new Uint8Array(await cap.arrayBuffer())].map(x=>String.fromCharCode(x)).join(''))})()`,
            );
            fs.writeFileSync(base + '.' + f, Buffer.from(b, 'base64'));
        }
    }
};
