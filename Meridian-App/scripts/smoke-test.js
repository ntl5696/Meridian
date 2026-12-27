// Starts a packaged Meridian with an empty profile, creates a project, and checks
// that it reaches the disk. Usage: node scripts/smoke-test.js <path to executable>
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const PORT = 9377;

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-smoke-'));
    const profile = path.join(dir, 'profile'), projects = path.join(dir, 'projects');
    fs.mkdirSync(profile);
    fs.mkdirSync(projects);
    fs.writeFileSync(path.join(profile, 'storage.json'), JSON.stringify({ projectsDir: projects }));
    const app = spawn(process.argv[2], [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`], { stdio: 'inherit' });
    app.on('error', e => { console.error(e); process.exit(1); });
    try {
        let page;
        for (let i = 0; i < 120 && !page; i++) {
            await sleep(500);
            if (app.exitCode !== null) throw new Error('Meridian quit with code ' + app.exitCode);
            try {
                page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page');
            } catch { /* not listening yet */ }
        }
        if (!page) throw new Error('No window appeared');
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        const waiting = new Map();
        let id = 0;
        ws.onmessage = m => { const r = JSON.parse(m.data); if (waiting.has(r.id)) waiting.get(r.id)(r); };
        const run = async expression => {
            const r = await new Promise(ok => {
                waiting.set(++id, ok);
                ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
            });
            if (r.error || r.result.exceptionDetails) throw new Error(JSON.stringify(r.error || r.result.exceptionDetails));
            return r.result.result.value;
        };
        for (let i = 0; i < 60 && !await run(`document.readyState === 'complete' && !!(window.FS && FS.workspaces && FS.dom)`); i++) await sleep(500);
        await sleep(1000);
        await run(`FS.workspaces.createWorkspace(); 0`);
        await sleep(1000);
        await run(`document.querySelector('.dialog .field').value = 'Smoke';
            [...document.querySelectorAll('.dialog button')].find(b => /Create project/.test(b.textContent)).click(); 0`);
        await sleep(1500);
        await run(`FS.storage.flush()`);
        const project = JSON.parse(fs.readFileSync(path.join(projects, 'Smoke', 'project.json'), 'utf8'));
        if (!fs.readdirSync(path.join(projects, 'Smoke', 'Documents')).length) throw new Error('No documents were written');
        console.log('Smoke test passed:', Object.keys(project).join(', '));
        app.kill();
        process.exit(0);
    } catch (e) {
        console.error('Smoke test failed:', e);
        if (process.env.GITHUB_ACTIONS) console.log(`::error title=Smoke test::${String(e).split('\n')[0]}`);
        app.kill();
        process.exit(1);
    }
})();
