// A 300,000-word novel. Timings are printed for information; only the text is checked.
const chs = 100,
    wpc = 3000,
    label = '300,000 words';
module.exports = async T => {
    const { ex, wait, clickOn, type, w, ok } = T;
    const fs = require('fs'),
        path = require('path');
    const L = (n, v) => console.log(label + ' | ' + n + ' | ' + v);
    await ex(`(()=>{const V='the a boat harbour lamp salt road quiet evening stone water she he walked turned light dark window door never again before after beneath small old letter river winter hand voice morning'.split(' ');let s=7;const r=n=>(s=(s*16807)%2147483647)%n;const P=()=>{let o=[];for(let i=0;i<80;i++)o.push(V[r(V.length)]);return'<p>'+o.join(' ')+'.</p>'};
const F=[],D=[];for(let i=0;i<${chs};i++){if(i%10===0)F.push({id:'f'+i/10,name:'Part '+(i/10+1),isOpen:true});let c='';for(let k=0;k<${wpc}/80;k++)c+=P();if(i===${chs}-1)c+='<p>the zanzibar marker</p>';D.push({id:'d'+i,folderId:'f'+Math.floor(i/10),title:'Chapter '+(i+1),synopsis:'s',content:c,words:${wpc},modifiedAt:1})}
FS.storage.putProject({id:'big',name:'Big',createdAt:1},{folders:F,documents:D});window.tm=async f=>{const t=performance.now();await f();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));return Math.round(performance.now()-t)};
window.lag=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>lag.push(e.duration))).observe({type:'event',durationThreshold:16,buffered:false});return 0})()`);
    await ex(`FS.workspaces.openWorkspace('big');FS.storage.flush().then(()=>0)`);
    await T.reload();
    await ex(
        `window.tm=async f=>{const t=performance.now();await f();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));return Math.round(performance.now()-t)};0`,
    );
    L('words', (await ex(`FS.storage.getProject?0:0`)) || chs * wpc);
    L('open project ms', await ex(`tm(()=>FS.workspaces.openWorkspace('big'))`));
    for (const id of [`d${Math.floor(chs / 2)}`, 'd0'])
        L('open chapter ms', await ex(`tm(()=>document.querySelector('.tree-item[data-id="${id}"]').click())`));
    // typing: time from key dispatch to the frame after it
    const typ = async n => {
        const a = [];
        for (let i = 0; i < n; i++) {
            const t = Date.now();
            await T.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'e', text: 'e' });
            await T.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e' });
            await ex(`new Promise(r=>requestAnimationFrame(()=>setTimeout(r)))`);
            a.push(Date.now() - t);
        }
        a.sort((x, y) => x - y);
        return `median ${a[n >> 1]} worst ${a[n - 1]}`;
    };
    await clickOn('#editor-textarea p');
    L('typing in chapter ms/key', await typ(40));
    L(
        'project search ms',
        await ex(
            `tm(async()=>{const i=document.getElementById('sidebar-search-input');i.value='zanzibar';i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>{const t0=performance.now();const k=()=>{const n=[...document.querySelectorAll('.tree-file')].filter(e=>e.offsetParent).length;(n&&n<5)||performance.now()-t0>8000?r():setTimeout(k,10)};k()})})`,
        ),
    );
    L('search hits shown', await ex(`[...document.querySelectorAll('.tree-file')].filter(e=>e.offsetParent).length`));
    await ex(
        `(()=>{const i=document.getElementById('sidebar-search-input');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))})()`,
    );
    await wait(400);
    for (const m of ['cork', 'outline', 'manuscript']) L(m + ' view ms', await ex(`tm(()=>FS.sidebar.showMode('${m}'))`));
    const ce = await ex(
        `(()=>{const e=[...document.querySelectorAll('[contenteditable="true"]')].filter(e=>e.offsetParent&&e.id!=='editor-textarea')[0];if(e){e.scrollIntoView({block:'center'});e.focus();getSelection().collapse(e.querySelector('p').firstChild,3)}return !!e})()`,
    );
    if (ce) L('typing in manuscript view ms/key', await typ(15));
    L('manuscript heap MB', await ex(`Math.round(performance.memory.usedJSHeapSize/1048576)`));
    L('back to write ms', await ex(`tm(()=>FS.sidebar.showMode('write'))`));
    await ex(
        `window.comp=async f=>{let cap;const c=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return c.call(URL,b)};const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};const t=performance.now();FS.workspaces.compileBook(Object.assign({},FS.compileUI.DEFAULTS,{format:f,exclusions:[]}));while(!cap&&performance.now()-t<40000)await new Promise(r=>setTimeout(r,20));const ms=Math.round(performance.now()-t);URL.createObjectURL=c;HTMLAnchorElement.prototype.click=k;return cap?ms+' ms, '+(cap.size/1048576).toFixed(1)+' MB':'NOTHING after 40 s'};0`,
    );
    for (const f of ['docx', 'epub', 'rtf', 'md']) L('export ' + f, await ex(`comp('${f}')`));
    await ex(`FS.storage.flush().then(()=>0)`);
    const root = T.ROOT;
    let n = 0,
        b = 0;
    for (const f of fs.readdirSync(root, { recursive: true }))
        if (/\.html$/.test(f)) {
            n++;
            b += fs.statSync(path.join(root, f)).size;
        }
    L('on disk', n + ' files, ' + (b / 1048576).toFixed(1) + ' MB');
    ok(
        'last chapter intact on disk',
        fs
            .readdirSync(root, { recursive: true })
            .some(f => /html$/.test(f) && fs.readFileSync(path.join(root, f), 'utf8').includes('zanzibar')),
    );
};
