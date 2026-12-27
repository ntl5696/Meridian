// The update notice. T.latest is what the fake GitHub answers.
module.exports = async T => {
    const { ex, ok, wait, clickOn, shot, app } = T;
    const current = app.getVersion();
    const next = current.replace(/^\d+/, n => +n + 1);
    const notice = () => ex(`!document.getElementById('update-notice').hidden && document.getElementById('update-text').textContent`);
    const status = () => ex(`document.getElementById('update-status').textContent`);
    const fresh = async (patch = {}) => {
        await ex(`localStorage.setItem('flowstate_updates', JSON.stringify(${JSON.stringify(patch)})); 0`);
        T.requests.length = 0;
        await T.reload();
        await wait(300);
    };

    T.latest = 'v' + current;
    await fresh();
    ok('no notice when up to date', (await notice()) === false);
    ok('asks once', T.requests.length === 1, T.requests);
    await fresh({ checked: Date.now(), latest: current });
    ok('asks at most once a day', T.requests.length === 0);
    ok('settings show the version', (await ex(`document.getElementById('app-version').textContent`)) === 'Meridian ' + current);

    T.latest = 'v' + next;
    await fresh();
    ok('notice for a newer version', ((await notice()) || '').includes(next), await notice());
    await shot('update-notice');
    await clickOn('#btn-get-update');
    ok('download opens the release page', T.opened.join() === 'https://github.com/ntl5696/Meridian/releases/latest', T.opened);
    await clickOn('#btn-hide-update');
    ok('not now hides it', (await notice()) === false);
    await T.reload();
    ok('and it stays hidden', (await notice()) === false);
    await ex(`FS.updates._patch({ hiddenAt: Date.now() - 8 * FS.updates.DAY }); FS.updates.render(); 0`);
    ok('comes back after a week', !!(await notice()));

    await fresh({ off: true });
    ok('off means no request and no notice', T.requests.length === 0 && (await notice()) === false, T.requests);
    await ex(`FS.runAction('check-updates'); 0`);
    await wait(300);
    ok('checking by hand still works', (await status()).includes(next) && !!(await notice()), await status());
    await ex(`FS.ui.openModal('settings'); document.getElementById('chk-updates').scrollIntoView(); 0`);
    await shot('update-settings');
    await ex(`FS.ui.closeModal('settings'); 0`);

    for (const bad of ['v0.9.0', 'nonsense', null]) {
        T.latest = bad;
        await fresh();
        ok('no notice for ' + bad, (await notice()) === false, await notice());
    }
    ok('offline is quiet', (await ex(`document.getElementById('toasts').textContent`)) === '');
    await ex(`FS.updates.check(true)`);
    ok('offline is explained when asked', /online/.test(await status()), await status());
    ok(
        'compares numbers, not text',
        await ex(`FS.updates.isNewer('1.10.0', '1.9.9') && !FS.updates.isNewer('1.1.0', '1.1.0') && !FS.updates.isNewer('1.1.9', '1.2.0')`),
    );
};
