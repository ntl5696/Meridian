module.exports = async T => {
    const { ex, ok, wait, clickOn, type, key } = T;
    const fs = require('fs'),
        path = require('path');
    await ex(
        `window.mk=(docs)=>{FS.storage.putProject({id:'w',name:'W',createdAt:1},{folders:[],documents:docs});FS.workspaces.openWorkspace('w')};mk([{id:'a',folderId:null,title:'A',content:'<p>one two</p><p>three</p>',words:3,modifiedAt:1},{id:'b',folderId:null,title:'B',content:'bare text<div>second</div>',words:3,modifiedAt:1}]);0`,
    );
    // counter equals the full recount through random edits, undo, moves
    const bad = [];
    for (const seed of [5, 77, 1234, 99991])
        bad.push(
            ...(await ex(
                `(async()=>{const h=document.createElement('div');h.contentEditable=true;document.body.appendChild(h);h.innerHTML='loose <b>te</b>xt<p>a b</p><ul><li>x</li><li>y z</li></ul>tail<br>end<blockquote>q r</blockquote><h2>H</h2>';let s=SEED;const r=n=>(s=s*16807%2147483647)%n,bad=[];let gone=null;
for(let i=0;i<3000;i++){const ns=[...h.querySelectorAll('*')],n=ns[r(ns.length)]||h,tw=document.createTreeWalker(h,4),ts=[];while(tw.nextNode())ts.push(tw.currentNode);const t=ts[r(ts.length||1)];
switch(r(10)){case 0:t&&(t.data+=' w'+i);break;case 1:t&&t.insertData(r(t.length+1),' ');break;case 2:t&&t.deleteData(r(t.length+1),3);break;case 3:h.insertBefore(Object.assign(document.createElement(['p','div','h3','span'][r(4)]),{innerHTML:'new <i>pa</i>ra&nbsp;x'}),h.childNodes[r(h.childNodes.length+1)]||null);break;case 4:if(n!==h&&h.childNodes.length>6){gone=n;n.remove()}break;case 5:if(gone){gone.append(' g'+i);h.append(gone);gone=null}break;case 6:h.append('txt'+i);break;case 7:if(n!==h&&n.parentNode!==h)h.insertBefore(n,h.firstChild);break;case 8:t&&t.parentNode.insertBefore(document.createElement('br'),t);break;case 9:if(r(40)===0)h.innerHTML='<p>re set</p>z';else await 0}
if(r(3)===0){const a=FS.utils.liveWordCount(h),b=FS.utils.countWords(h.innerHTML);if(a!==b)bad.push([i,a,b])}}h.remove();return bad})()`.replace(
                    'SEED',
                    seed,
                ),
            )),
        );
    ok('counter matches full recount (random edits)', !bad.length, bad.slice(0, 5));
    const D = id => ex(`FS.storage.getDocument('${id}')`),
        sb = () => ex(`document.getElementById('editor-footer-words').textContent`);
    await ex(`FS.sidebar.selectDocument('b');FS.editor.autoSaveActiveDocument();0`);
    ok('opening is not an edit', (await D('b')).modifiedAt === 1);
    await ex(`FS.sidebar.selectDocument('a');0`);
    await clickOn('#editor-textarea p');
    await key('End');
    await type(' more words');
    let d = await D('a');
    ok('typing saved + counted', d.words === 5 && /more words/.test(d.content) && /^5 /.test(await sb()), [d, await sb()]);
    await ex(`document.execCommand('undo');0`);
    d = await D('a');
    ok(
        'undo saved + counted',
        d.words === (await ex(`FS.utils.countWords(${JSON.stringify(d.content)})`)) &&
            d.content === (await ex(`FS.dom.editorTextarea.innerHTML`)),
        d,
    );
    // manuscript edits of the active doc reach every reader of the single editor
    const man = async t => {
        await ex(
            `FS.sidebar.showMode('manuscript');(()=>{const e=document.querySelector('.manuscript-section .rich-text-editor');e.focus();getSelection().selectAllChildren(e.lastElementChild);getSelection().collapseToEnd()})()`,
        );
        await type(t);
    };
    await man(' alpha');
    let w = (await D('a')).words;
    ok('status bar in manuscript', (await sb()).startsWith(w + ' '), [await sb(), w]);
    await ex(`FS.editor.autoSaveActiveDocument();0`);
    ok('autosave keeps manuscript text', /alpha/.test((await D('a')).content));
    await man(' bravo');
    await ex(`FS.sidebar.showMode('write');0`);
    ok('write view shows it', await ex(`/alpha bravo/.test(FS.dom.editorTextarea.textContent)`));
    await clickOn('#editor-textarea p');
    await type('Z');
    ok('typing after keeps it', /bravo/.test((await D('a')).content) && /Z/.test((await D('a')).content));
    await man(' charlie');
    await ex(`FS.sidebar.selectDocument('b');0`);
    await clickOn('#editor-textarea p');
    await type('Q');
    ok(
        'switching documents keeps both',
        /charlie/.test((await D('a')).content) && /Q/.test((await D('b')).content) && !/charlie/.test((await D('b')).content),
    );
    await ex(`FS.sidebar.selectDocument('a');0`);
    await man(' delta');
    ok(
        'single export has it',
        /delta/.test(
            await ex(
                `(async()=>{let cap;const c=URL.createObjectURL;URL.createObjectURL=b=>{cap=b;return c.call(URL,b)};const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};FS.editor.downloadCurrentDocument('html');await new Promise(r=>setTimeout(r,300));URL.createObjectURL=c;HTMLAnchorElement.prototype.click=k;return cap?cap.text():'none'})()`,
            ),
        ),
    );
    await man(' echo');
    await ex(`FS.editor.startSession();0`);
    await wait(600);
    await ex(`FS.editor.completeSession(true);0`);
    ok('session keeps it', /echo/.test((await D('a')).content));
    await ex(`FS.ui.switchView('main');0`);
    await man(' foxtrot');
    await T.reload();
    await ex(`FS.workspaces.openWorkspace('w');0`);
    ok('survives closing at once', /foxtrot/.test((await D('a')).content));
    // replace all + single undo steps + stale find
    await ex(
        `mk([{id:'r',folderId:null,title:'R',content:Array(1250).fill('<p>'+'the harbour lamp turned salt road quiet evening '.repeat(10)+'</p>').join(''),words:100000,modifiedAt:1}]);0`.replace(
            'mk(',
            '((docs)=>{FS.storage.putProject({id:"w2",name:"W2",createdAt:1},{folders:[],documents:docs});FS.workspaces.openWorkspace("w2")})(',
        ),
    );
    await ex(
        `FS.sidebar.selectDocument('r');FS.find.open();document.getElementById('find-input').value='lamp';FS.find.search(true);document.getElementById('replace-input').value='bright light';FS.find.ranges.length`,
    );
    await ex(`FS.find.ranges=FS.find.ranges.slice(0,1000);0`);
    const t = await ex(`(()=>{const t=performance.now();FS.find.replaceAll();return Math.round(performance.now()-t)})()`);
    d = await D('r');
    ok('replace all saved once', (d.content.match(/bright light/g) || []).length === 1000 && d.words === 101000, d.words);
    console.log('1000 replacements ms', t);
    const rn = await ex(`FS.find.ranges.length`);
    await ex(`FS.dom.editorTextarea.focus();getSelection().collapse(FS.dom.editorTextarea.querySelector('p').firstChild,0);0`);
    await type('lamp ');
    await wait(300);
    const rn2 = await ex(`FS.find.ranges.length`);
    ok('find count follows typing', rn2 === rn + 1, [rn, rn2]);
    await ex(`FS.storage.flush().then(()=>0)`);
    ok(
        'on disk',
        fs
            .readdirSync(T.ROOT, { recursive: true })
            .some(f => /html$/.test(f) && fs.readFileSync(path.join(T.ROOT, f), 'utf8').includes('bright light')),
    );
};
