const { app, BrowserWindow, Menu, shell, ipcMain, dialog, nativeTheme, net } = require('electron');
const path = require('path');
const fs = require('fs');
const projectStore = require('./project-store');
const updateCheck = require('./update-check');

// Two copies running at once would overwrite each other's files.
if (!app.requestSingleInstanceLock()) app.quit();

function createWindow () {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 860,
    minHeight: 560,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#121212' : '#ffffff',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'New Project...', click: () => win.webContents.send('menu-action', 'new-project') },
        { label: 'Import Backup...', click: () => win.webContents.send('menu-action', 'open-project') },
        { label: 'All Projects', click: () => win.webContents.send('menu-action', 'close-project') },
        { type: 'separator' },
        { label: 'New Document', click: () => win.webContents.send('menu-action', 'new-file'), accelerator: 'CmdOrCtrl+N' },
        { label: 'New Folder', click: () => win.webContents.send('menu-action', 'new-folder') },
        { label: 'Rename Document', click: () => win.webContents.send('menu-action', 'rename-active-file'), accelerator: 'F2' },
        { label: 'Move Document to Trash', click: () => win.webContents.send('menu-action', 'delete-active-file') },
        { type: 'separator' },
        { label: 'Take Snapshot', click: () => win.webContents.send('menu-action', 'take-snapshot'), accelerator: 'CmdOrCtrl+5' },
        { label: 'Show Project Files', click: () => win.webContents.send('menu-action', 'show-files') },
        { label: 'Export Backup (.fsb)', click: () => win.webContents.send('menu-action', 'save-backup'), accelerator: 'CmdOrCtrl+S' },
        { type: 'separator' },
        { label: 'Compile Manuscript...', click: () => win.webContents.send('menu-action', 'compile-manuscript'), accelerator: 'CmdOrCtrl+Shift+E' },
        {
          label: 'Download Current Document As',
          submenu: [
            { label: 'Markdown (.md)', click: () => win.webContents.send('menu-action', 'download-document-md') },
            { label: 'Plain Text (.txt)', click: () => win.webContents.send('menu-action', 'download-document-txt') },
            { label: 'Web Page (.html)', click: () => win.webContents.send('menu-action', 'download-document-html') },
            { label: 'Rich Text (.rtf)', click: () => win.webContents.send('menu-action', 'download-document-rtf') },
            { label: 'Word Document (.docx)', click: () => win.webContents.send('menu-action', 'download-document-docx') },
            { label: 'EPUB Publication (.epub)', click: () => win.webContents.send('menu-action', 'download-document-epub') },
            { label: 'PDF Document (.pdf)', click: () => win.webContents.send('menu-action', 'download-document-pdf') }
          ]
        },
        { type: 'separator' },
        { label: 'Document Statistics', click: () => win.webContents.send('menu-action', 'show-document-stats') },
        { type: 'separator' },
        { label: 'Print Current Document', click: () => win.webContents.send('menu-action', 'download-document-pdf'), accelerator: 'CmdOrCtrl+P' },
        { label: 'Print Manuscript', click: () => win.webContents.send('menu-action', 'export-manuscript-pdf') },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find and Replace', click: () => win.webContents.send('menu-action', 'find-and-replace'), accelerator: 'CmdOrCtrl+F' },
        { label: 'Search Project', click: () => win.webContents.send('menu-action', 'search-project'), accelerator: 'CmdOrCtrl+Alt+F' },
        { label: 'Go to Document or Command', click: () => win.webContents.send('menu-action', 'quick-open'), accelerator: 'CmdOrCtrl+K' },
        { type: 'separator' },
        { label: 'Clear Document Text', click: () => win.webContents.send('menu-action', 'clear-document-text') },
        { label: 'Insert Current Date & Time', click: () => win.webContents.send('menu-action', 'insert-datetime'), accelerator: 'CmdOrCtrl+T' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Write', click: () => win.webContents.send('menu-action', 'view-write'), accelerator: 'CmdOrCtrl+1' },
        { label: 'Corkboard', click: () => win.webContents.send('menu-action', 'view-cork'), accelerator: 'CmdOrCtrl+2' },
        { label: 'Outliner', click: () => win.webContents.send('menu-action', 'view-outline'), accelerator: 'CmdOrCtrl+3' },
        { label: 'Whole Manuscript', click: () => win.webContents.send('menu-action', 'view-manuscript'), accelerator: 'CmdOrCtrl+4' },
        { type: 'separator' },
        { label: 'Focus Mode', click: () => win.webContents.send('menu-action', 'toggle-focus'), accelerator: 'CmdOrCtrl+Shift+F' },
        { label: 'Typewriter Scrolling', click: () => win.webContents.send('menu-action', 'toggle-typewriter-scroll') },
        { type: 'separator' },
        // Ctrl+B and Ctrl+I belong to bold and italic in the editor.
        { label: 'Toggle Binder', click: () => win.webContents.send('menu-action', 'toggle-left-sidebar'), accelerator: 'CmdOrCtrl+Alt+B' },
        { label: 'Toggle Inspector', click: () => win.webContents.send('menu-action', 'toggle-right-sidebar'), accelerator: 'CmdOrCtrl+Alt+I' },
        { label: 'Writing History', click: () => win.webContents.send('menu-action', 'toggle-calendar-stats'), accelerator: 'CmdOrCtrl+H' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        {
          label: 'Always on Top',
          type: 'checkbox',
          checked: false,
          click: (menuItem) => win.setAlwaysOnTop(menuItem.checked)
        },
        { label: 'Reset Window Size', click: () => win.setSize(1360, 860) },
        { type: 'separator' },
        { role: 'close' }
      ]
    },
    {
      role: 'help',
      submenu: [
        { label: 'Check for Updates', click: () => win.webContents.send('menu-action', 'check-updates') },
        { type: 'separator' },
        { label: 'Support Meridian', click: () => shell.openExternal('https://trymeridianwriter.com/#support') },
        { label: 'Report a Problem', click: () => shell.openExternal('https://github.com/ntl5696/Meridian/issues/new') }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  // Load the index.html of the app.
  win.loadFile('index.html');

  // Right-click menu for text: spelling suggestions and clipboard.
  win.webContents.on('context-menu', (_event, params) => {
    if (!params.isEditable && !params.selectionText) return;
    const items = params.dictionarySuggestions.map(word => ({
      label: word, click: () => win.webContents.replaceMisspelling(word)
    }));
    if (params.misspelledWord) {
      items.push({
        label: 'Add to Dictionary',
        click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord)
      }, { type: 'separator' });
    }
    if (params.isEditable) items.push({ role: 'cut' });
    items.push({ role: 'copy' });
    if (params.isEditable) items.push({ role: 'paste' }, { role: 'pasteAndMatchStyle' });
    Menu.buildFromTemplate(items).popup({ window: win });
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
}

app.on('second-instance', () => {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  if (!app.hasSingleInstanceLock()) return;
  projectStore.register({ ipcMain, app, shell, dialog, BrowserWindow });
  updateCheck.register({ ipcMain, app, net, shell });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Match the window frame and native menus to the app's theme.
ipcMain.on('set-theme', (_event, theme) => {
  nativeTheme.themeSource = theme === 'dark' ? 'dark' : 'light';
});

ipcMain.handle('print-to-pdf', async (event, options = {}) => {
  const webContents = event.sender;
  const win = BrowserWindow.fromWebContents(webContents);
  
  // The window's own background would otherwise fill the page margins.
  win.setBackgroundColor('#ffffff');
  const pdfOptions = {
    margins: options.margins || { marginType: 'none' },
    pageSize: options.pageSize || 'Letter',
    printBackground: options.printBackground !== false,
    displayHeaderFooter: !!options.displayHeaderFooter,
    headerTemplate: options.headerTemplate || '<div></div>',
    footerTemplate: options.footerTemplate || '<div></div>'
  };
  
  try {
    const data = await webContents.printToPDF(pdfOptions);
    const { filePath } = await dialog.showSaveDialog(win, {
      title: 'Save PDF',
      defaultPath: options.filename || 'manuscript.pdf',
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] }
      ]
    });
    
    if (filePath) {
      fs.writeFileSync(filePath, data);
      return { success: true, filePath };
    }
    return { success: false, cancelled: true };
  } catch (error) {
    console.error('Failed to write PDF:', error);
    return { success: false, error: error.message };
  }
});
