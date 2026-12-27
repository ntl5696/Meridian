// Asks GitHub for the newest published version. Nothing about the user or their
// projects is sent, and nothing is downloaded or installed.
const LATEST = 'https://api.github.com/repos/ntl5696/Meridian/releases/latest';
const PAGE = 'https://github.com/ntl5696/Meridian/releases/latest';

function register({ ipcMain, app, net, shell }) {
  ipcMain.handle('app-version', () => app.getVersion());
  ipcMain.handle('update-check', async () => {
    const current = app.getVersion();
    try {
      const res = await net.fetch(LATEST, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(10000)
      });
      if (!res.ok) throw new Error('GitHub answered ' + res.status);
      const match = /^v?(\d+\.\d+\.\d+)$/.exec((await res.json()).tag_name);
      if (!match) throw new Error('Unexpected version number');
      return { ok: true, current, latest: match[1] };
    } catch (error) {
      return { ok: false, current, error: error.message };
    }
  });
  ipcMain.handle('update-open', () => shell.openExternal(PAGE));
}

module.exports = { register };
