// Boots the real electron-main.js against a throwaway profile and drives it.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const APP = path.join(__dirname, '..'),
    OUT = process.env.OUT,
    SUITE = process.env.SUITE;
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
const UD = path.join(OUT, 'ud-' + SUITE),
    DOCS = path.join(OUT, 'docs-' + SUITE);
for (const d of [UD, DOCS]) fs.rmSync(d, { recursive: true, force: true });
fs.mkdirSync(DOCS);
app.setPath('userData', UD);
app.setPath('documents', DOCS);
const { shell } = require('electron');
shell.trashItem = async p => fs.rmSync(p, { recursive: true });
shell.openPath = async () => '';
const opened = [];
shell.openExternal = async u => {
    opened.push(u);
};
// Tests never touch the network.
const { net } = require('electron');
const requests = [];
net.fetch = async u => {
    requests.push(u);
    if (!T || T.latest === null) throw new Error('offline');
    return { ok: true, json: async () => ({ tag_name: T.latest }) };
};
let T = null;
shell.showItemInFolder = () => {};
require(path.join(APP, 'electron-main.js'));
app.whenReady().then(async () => {
    await new Promise(r => setTimeout(r, 1500));
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1366, 860);
    await w.loadFile(path.join(APP, 'index.html'));
    w.webContents.on('console-message', e => {
        if (['error', 'warning'].includes(e.level) && !/Security Warning/.test(e.message))
            console.log('CONSOLE', e.level, e.message.slice(0, 300), e.sourceId.split('/').pop() + ':' + e.lineNumber);
    });
    w.webContents.debugger.attach();
    await w.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    T = {
        app,
        opened,
        requests,
        latest: 'v0.0.1',
        DOCS,
        ROOT: path.join(DOCS, 'Meridian'),
        reload: async () => {
            const l = new Promise(r => w.webContents.once('did-finish-load', r));
            w.webContents.reload();
            await l;
            await T.wait(500);
        },
        w,
        wait: ms => new Promise(r => setTimeout(r, ms)),
        ex: c => w.webContents.executeJavaScript(c, true),
        shot: async n => {
            await T.wait(350);
            for (let i = 0; i < 4; i++)
                try {
                    fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG());
                    break;
                } catch (e) {
                    await T.wait(200);
                }
        },
        cdp: (m, p) => w.webContents.debugger.sendCommand(m, p),
        type: async t => {
            for (const c of t) {
                const e = c === '\n' ? { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' } : { key: c, text: c };
                await T.cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...e });
                await T.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: e.key });
            }
            await T.wait(150);
        },
        key: async (k, m = []) => {
            w.webContents.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: m });
            w.webContents.sendInputEvent({ type: 'keyUp', keyCode: k, modifiers: m });
            await T.wait(200);
        },
        click: async (x, y, o = {}) => {
            w.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1, ...o });
            w.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1, ...o });
            await T.wait(200);
        },
        clickOn: async (sel, o) => {
            const r = await T.ex(
                `(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return[Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()`,
            );
            await T.click(r[0], r[1], o);
        },
        ok: (n, c, x) => console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))),
    };
    try {
        await require(path.join(__dirname, 'suites', SUITE + '.js'))(T);
    } catch (e) {
        console.log('THREW', e.stack || e);
    }
    console.log('DONE');
    app.exit(0);
});
