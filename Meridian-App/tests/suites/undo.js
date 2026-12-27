module.exports = async T => {
    const { ex, wait, shot, clickOn, ok } = T;
    await ex(
        `localStorage.clear();localStorage.setItem('flowstate_workspaces',JSON.stringify([{id:'w1',name:'B',createdAt:1}]));localStorage.setItem('flowstate_documents_w1',JSON.stringify([1,2,3].map(i=>({id:'d'+i,folderId:null,title:'D'+i,content:'text '+i,words:2,modifiedAt:1}))));0`,
    );
    await T.reload();
    await ex(`FS.workspaces.openWorkspace('w1');0`);
    await ex(`FS.sidebar.deleteDocument('d1');0`);
    await wait(200);
    console.log(
        await ex(`JSON.stringify([FS.state.activeDocId,FS.storage.getTrash().length,FS.storage.getDocumentsFromStorage().map(d=>d.id)])`),
    );
    await clickOn('.toast:last-child button');
    const r = await ex(
        `JSON.stringify([FS.state.activeDocId,FS.storage.getTrash().length,FS.storage.getDocumentsFromStorage().map(d=>d.id)])`,
    );
    ok('undo in place', r === '["d1",0,["d1","d2","d3"]]', r);
};
