// Projects on disk. Each project is a folder that can be copied, synced or
// backed up like anything else:
//
//   <root>/My Novel/project.json         binder, titles, synopses, settings
//   <root>/My Novel/Documents/<id>.html  the text of each document
//   <root>/My Novel/Snapshots/*.json     saved earlier versions
//   <root>/Backups/My Novel/*.fsb        automatic backups (importable)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PROJECT_FILE = 'project.json';
const BACKUPS = 'Backups';
const KEEP_BACKUPS = 10;

const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Write beside the target, then swap it in, so a crash or a full disk can never
// leave a half-written file. OneDrive and antivirus tools hold files open for a
// moment, hence the retries.
function writeAtomic(file, data) {
  const tmp = file + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  for (let attempt = 0; ; attempt++) {
    try {
      return fs.renameSync(tmp, file);
    } catch (e) {
      if (attempt >= 6 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      pause(30 * (attempt + 1));
    }
  }
}

// Ids can come from an imported file, so never use one as a path unchecked.
function safeId(id) {
  id = String(id);
  if (/^[a-z0-9_-]{1,80}$/.test(id) && !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(id)) return id;
  return 'x' + crypto.createHash('sha1').update(id).digest('hex');
}

function folderName(name) {
  let s = String(name || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d|backups)$/i.test(s)) s = '_' + s;
  return s || 'Untitled';
}

class ProjectStore {
  constructor(defaultRoot, configFile) {
    this.configFile = configFile;
    this.projects = new Map(); // id -> { dir, name, json }
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch (e) { /* first run */ }
    this.custom = !!saved.projectsDir;
    this.root = saved.projectsDir || defaultRoot;
  }

  _uniqueDir(parent, name) {
    const base = folderName(name);
    for (let n = 1; ; n++) {
      const dir = path.join(parent, n === 1 ? base : `${base} ${n}`);
      if (!fs.existsSync(dir)) return dir;
    }
  }

  _dir(id) {
    const p = this.projects.get(id);
    if (!p) throw new Error('This project is no longer in the projects folder.');
    return p.dir;
  }

  // Everything the project list needs, without reading any document text.
  list() {
    const out = { root: this.root, projects: [], unreadable: [] };
    this.projects.clear();
    if (!fs.existsSync(this.root)) {
      if (this.custom) out.error = 'The projects folder could not be found: ' + this.root;
      return out;
    }
    for (const entry of fs.readdirSync(this.root, { withFileTypes: true })) {
      const dir = path.join(this.root, entry.name);
      const file = path.join(dir, PROJECT_FILE);
      if (entry.name === BACKUPS || !fs.existsSync(file)) continue;
      try {
        let json = fs.readFileSync(file, 'utf8');
        const meta = JSON.parse(json);
        if (!meta.workspace || !meta.workspace.id || !Array.isArray(meta.documents)) throw new Error('not a project');
        // A folder duplicated in Explorer is a second project, not the same one.
        if (this.projects.has(meta.workspace.id)) {
          meta.workspace.id = 'ws_' + crypto.randomUUID();
          meta.workspace.name = entry.name;
          json = JSON.stringify(meta, null, 1);
          writeAtomic(file, json);
        }
        this.projects.set(meta.workspace.id, { dir, name: meta.workspace.name, json });
        out.projects.push({
          workspace: meta.workspace,
          docs: meta.documents.length,
          words: meta.documents.reduce((n, d) => n + (d.words || 0), 0),
          edited: Math.max(meta.workspace.createdAt || 0, ...meta.documents.map(d => d.modifiedAt || 0))
        });
      } catch (e) {
        out.unreadable.push(entry.name);
      }
    }
    return out;
  }

  load(id) {
    const dir = this._dir(id);
    const json = fs.readFileSync(path.join(dir, PROJECT_FILE), 'utf8');
    const meta = JSON.parse(json);
    this.projects.get(id).json = json;
    const missing = [];
    const fill = (doc) => {
      try {
        doc.content = fs.readFileSync(path.join(dir, 'Documents', safeId(doc.id) + '.html'), 'utf8');
      } catch (e) {
        // Anything but "not there" (such as a cloud file that is offline) must
        // stop the project opening, or an empty page could be saved over it.
        if (e.code !== 'ENOENT') throw e;
        doc.content = '';
        missing.push(doc.title);
      }
    };
    meta.documents.forEach(fill);
    (meta.trash || []).forEach(t => t.docs.forEach(fill));
    return { ...meta, missing };
  }

  // change: { meta, contents: { docId: html }, removed: [docId] }
  save(id, change) {
    const name = change.meta.workspace.name;
    let project = this.projects.get(id);
    let conflict = false;
    if (!project) {
      fs.mkdirSync(this.root, { recursive: true });
      project = { dir: this._uniqueDir(this.root, name), name, json: null };
    } else if (project.json !== null) {
      // Another computer may have synced a newer copy in. Keep that copy.
      let disk = null;
      try { disk = fs.readFileSync(path.join(project.dir, PROJECT_FILE), 'utf8'); } catch (e) { /* folder moved: recreated below */ }
      if (disk !== null && disk !== project.json) {
        this.backup(id, 'changed elsewhere');
        conflict = true;
      }
    }
    const docs = path.join(project.dir, 'Documents');
    fs.mkdirSync(docs, { recursive: true });
    // Text first, then the index that refers to it.
    for (const [docId, html] of Object.entries(change.contents)) writeAtomic(path.join(docs, safeId(docId) + '.html'), html);
    const json = JSON.stringify({ format: 'meridian-project', version: 3, ...change.meta }, null, 1);
    writeAtomic(path.join(project.dir, PROJECT_FILE), json);
    project.json = json;
    this.projects.set(id, project);
    for (const docId of change.removed) fs.rmSync(path.join(docs, safeId(docId) + '.html'), { force: true });

    if (project.name !== name) {
      project.name = name;
      try {
        const dir = this._uniqueDir(this.root, name);
        fs.renameSync(project.dir, dir);
        project.dir = dir;
      } catch (e) { /* a file is open somewhere; the old folder name still works */ }
    }
    return { conflict };
  }

  /* --- Snapshots --- */
  _snapFile(id, snap) {
    return path.join(this._dir(id), 'Snapshots', `${safeId(snap.docId)}__${safeId(snap.id)}.json`);
  }

  snapshots(id, docId) {
    const dir = path.join(this._dir(id), 'Snapshots');
    if (!fs.existsSync(dir)) return [];
    const prefix = docId ? safeId(docId) + '__' : '';
    return fs.readdirSync(dir)
      .filter(f => f.startsWith(prefix) && f.endsWith('.json'))
      .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
      .filter(s => !docId || s.docId === docId);
  }

  putSnapshots(id, snaps) {
    fs.mkdirSync(path.join(this._dir(id), 'Snapshots'), { recursive: true });
    snaps.forEach(s => writeAtomic(this._snapFile(id, s), JSON.stringify(s)));
  }

  removeSnapshots(id, snaps) {
    snaps.forEach(s => fs.rmSync(this._snapFile(id, s), { force: true }));
  }

  /* --- Backups --- */
  _backupDir(id) {
    return path.join(this.root, BACKUPS, folderName(this.projects.get(id).name));
  }

  backup(id, label) {
    const { missing, format, ...data } = this.load(id);
    const dir = this._backupDir(id);
    fs.mkdirSync(dir, { recursive: true });
    const d = new Date(), two = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    const file = path.join(dir, `${label} ${stamp}.fsb`);
    writeAtomic(file, JSON.stringify({ ...data, snapshots: this.snapshots(id) }));
    return file;
  }

  // At most one a day, keeping the last few. Labelled backups are never pruned.
  autoBackup(id) {
    if (!this.projects.has(id)) return null; // brand new, nothing on disk yet
    const dir = this._backupDir(id);
    const autos = () => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^auto \d{4}-.*\.fsb$/.test(f)).sort() : [];
    const last = autos().pop();
    if (last) {
      const at = fs.statSync(path.join(dir, last)).mtimeMs;
      const edited = fs.statSync(path.join(this._dir(id), PROJECT_FILE)).mtimeMs;
      if (Date.now() - at < 20 * 3600e3 || edited < at) return null;
    }
    const file = this.backup(id, 'auto');
    autos().slice(0, -KEEP_BACKUPS).forEach(f => fs.rmSync(path.join(dir, f), { force: true }));
    return file;
  }

  // Copies everything to a new place and uses it from now on. The old folder is
  // left alone, so nothing is lost if the new place turns out to be wrong.
  moveRoot(target) {
    const to = path.resolve(target), from = path.resolve(this.root);
    if (to === from) return { root: from };
    if ((to + path.sep).startsWith(from + path.sep)) throw new Error('Choose a folder outside the current one.');
    this.list();
    const existing = new Set(new ProjectStore(to, '').list().projects.map(p => p.workspace.id));
    for (const [id, p] of this.projects) {
      if (existing.has(id)) throw new Error(`That folder already holds a copy of “${p.name}”.`);
    }
    for (const p of this.projects.values()) fs.cpSync(p.dir, this._uniqueDir(to, path.basename(p.dir)), { recursive: true });
    const backups = path.join(from, BACKUPS);
    if (fs.existsSync(backups)) fs.cpSync(backups, path.join(to, BACKUPS), { recursive: true, force: false });
    writeAtomic(this.configFile, JSON.stringify({ projectsDir: to }));
    this.root = to;
    this.custom = true;
    this.list();
    return { root: to };
  }
}

function register({ ipcMain, app, shell, dialog, BrowserWindow }) {
  const store = new ProjectStore(path.join(app.getPath('documents'), 'Meridian'), path.join(app.getPath('userData'), 'storage.json'));
  const attempt = async (fn) => {
    try {
      return { ok: true, value: await fn() };
    } catch (e) {
      console.error('Project store:', e);
      return { ok: false, error: e.message };
    }
  };
  // Loading a project, and the last save as the window closes, have to block.
  const sync = (name, fn) => ipcMain.on(name, (event, ...args) => {
    try {
      event.returnValue = { ok: true, value: fn(...args) };
    } catch (e) {
      console.error('Project store:', e);
      event.returnValue = { ok: false, error: e.message };
    }
  });
  const handle = (name, fn) => ipcMain.handle(name, (event, ...args) => attempt(() => fn(...args, event)));

  sync('store-list', () => store.list());
  sync('store-load', id => store.load(id));
  sync('store-save-sync', (id, change) => store.save(id, change));
  sync('store-backup', (id, label) => store.backup(id, label));
  sync('store-confirm-close', () => dialog.showMessageBoxSync({
    type: 'warning', title: 'Meridian', message: 'Your latest changes could not be saved.',
    detail: 'If you close now, they are lost. Keep Meridian open and check that the disk is not full and the projects folder is available.',
    buttons: ['Keep open', 'Close and lose changes'], defaultId: 0, cancelId: 0, noLink: true
  }) === 1);

  handle('store-save', (id, change) => store.save(id, change));
  handle('store-auto-backup', id => store.autoBackup(id));
  handle('store-snapshots', (id, docId) => store.snapshots(id, docId));
  handle('store-put-snapshots', (id, snaps) => store.putSnapshots(id, snaps));
  handle('store-remove-snapshots', (id, snaps) => store.removeSnapshots(id, snaps));
  // The recycle bin, not a permanent delete.
  handle('store-remove', async (id) => {
    await shell.trashItem(store._dir(id));
    store.projects.delete(id);
  });
  handle('store-reveal', async (id) => {
    if (id) return shell.showItemInFolder(path.join(store._dir(id), PROJECT_FILE));
    fs.mkdirSync(store.root, { recursive: true });
    const problem = await shell.openPath(store.root);
    if (problem) throw new Error(problem);
  });
  handle('store-choose-root', async (event) => {
    const { filePaths } = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
      title: 'Keep projects in this folder', properties: ['openDirectory', 'createDirectory']
    });
    return filePaths[0] ? store.moveRoot(filePaths[0]) : null;
  });
}

module.exports = { ProjectStore, register };
