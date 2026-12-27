// Runs the app's tests: npm test, or npm test -- basics pdf
// Each suite starts the real app with an empty profile and its own Documents
// folder in the system's temporary folder, so your own projects are never touched.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const electron = require('electron');
const all = fs.readdirSync(path.join(__dirname, 'suites')).map(f => path.basename(f, '.js'));
const chosen = process.argv.slice(2);
const unknown = chosen.filter(n => !all.includes(n));
if (unknown.length) {
    console.error(`No such suite: ${unknown.join(', ')}. Choose from ${all.join(', ')}.`);
    process.exit(1);
}
const out = fs.mkdtempSync(path.join(process.env.TEST_OUTPUT || os.tmpdir(), 'meridian-tests-'));

// These two depend on real keyboard focus, so nothing else may run beside them.
const ALONE = ['basics', 'undo'];

const run = name => new Promise(resolve => {
    const dir = path.join(out, name);
    fs.mkdirSync(dir);
    const child = spawn(electron, [path.join(__dirname, 'app.js')], { env: { ...process.env, SUITE: name, OUT: dir } });
    let log = '';
    child.stdout.on('data', d => { log += d; });
    child.stderr.on('data', d => { log += d; });
    const timer = setTimeout(() => { log += '\nTHREW timed out\n'; child.kill(); }, 180000);
    child.on('close', () => {
        clearTimeout(timer);
        fs.writeFileSync(path.join(dir, 'log.txt'), log);
        const lines = log.split(/\r?\n/);
        const passed = lines.filter(l => l.startsWith('PASS ')).length;
        const bad = lines.filter(l => /^(FAIL|THREW|CONSOLE error)/.test(l));
        // Without the last line the app died partway through.
        if (!lines.includes('DONE')) bad.push('The suite did not finish. Last output: ' + lines.slice(-6).join(' | '));
        if (!passed) bad.push('Nothing was checked.');
        console.log(`${bad.length ? 'FAILED' : 'ok    '} ${name}: ${passed} passed`);
        bad.forEach(l => {
            console.log('       ' + l.slice(0, 700));
            if (process.env.GITHUB_ACTIONS) console.log(`::error title=${name}::${l.slice(0, 400)}`);
        });
        resolve(!bad.length);
    });
});

(async () => {
    const names = chosen.length ? chosen : all;
    const queue = names.filter(n => !ALONE.includes(n));
    const results = [];
    const worker = async () => { while (queue.length) results.push(await run(queue.shift())); };
    await Promise.all([worker(), worker(), worker()]);
    for (const name of names.filter(n => ALONE.includes(n))) results.push(await run(name));
    const ok = results.every(Boolean);
    console.log(ok ? `All ${results.length} suites passed.` : `Logs and screenshots: ${out}`);
    if (ok) fs.rmSync(out, { recursive: true, force: true, maxRetries: 5 });
    process.exit(ok ? 0 : 1);
})();
