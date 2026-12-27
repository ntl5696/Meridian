module.exports = async T => {
    const { ex, wait, ok } = T;
    const { execFileSync } = require('child_process'),
        path = require('path'),
        fs = require('fs');
    const { dialog } = require('electron');
    await ex(
        `window.mk=(name)=>{const t=FS.templates.LIST.find(t=>t.name===name),now=Date.now(),{workspace,...d}=FS.templates.build(t,now);FS.storage.putProject(Object.assign({id:'ws_'+now,name,createdAt:now},workspace),d);FS.workspaces.openWorkspace('ws_'+now)};0`,
    );
    for (const n of ['Poem', 'Screenplay', 'Podcast Episode', 'Lab Report']) {
        const out = path.join(process.env.OUT, 'blank.pdf');
        try {
            fs.unlinkSync(out);
        } catch {}
        dialog.showSaveDialog = async () => ({ filePath: out });
        await ex(`mk('${n}');FS.compileUI.openCompileModal('pdf');FS.dom.btnTriggerCompile.click();0`);
        for (let i = 0; i < 40 && !fs.existsSync(out); i++) await wait(150);
        await wait(300);
        const b = fs.readFileSync(out, 'latin1');
        const pages = (b.match(/\/Type\s*\/Page\b/g) || []).length;
        ok('new ' + n + ' prints one page', pages === 1, pages);
    }
};
