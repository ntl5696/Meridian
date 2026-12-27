// Tells the writer when a newer Meridian is out, with a line on the Projects
// screen. Looks at most once a day, and can be turned off in Settings.
window.FS.updates = {
    KEY: 'flowstate_updates', // { off, checked, latest, hidden, hiddenAt }
    DAY: 24 * 60 * 60 * 1000,

    _read: function () {
        try {
            return JSON.parse(localStorage.getItem(this.KEY)) || {};
        } catch (e) {
            return {};
        }
    },

    _patch: function (patch) {
        localStorage.setItem(this.KEY, JSON.stringify(Object.assign(this._read(), patch)));
    },

    isNewer: function (a, b) {
        const x = a.split('.').map(Number), y = b.split('.').map(Number);
        for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
        return false;
    },

    init: async function () {
        const $ = id => document.getElementById(id);
        const auto = $('chk-updates');
        auto.checked = !this._read().off;
        auto.addEventListener('change', () => {
            this._patch({ off: !auto.checked });
            if (auto.checked) this.check();
            else this.render();
        });
        $('btn-check-updates').addEventListener('click', () => this.check(true));
        $('btn-get-update').addEventListener('click', () => window.electronAPI.updates.open());
        $('btn-hide-update').addEventListener('click', () => {
            this._patch({ hidden: this._read().latest, hiddenAt: Date.now() });
            this.render();
        });
        const saved = this._read();
        this.current = await window.electronAPI.updates.version();
        $('app-version').textContent = `Meridian ${this.current}`;
        this.render();
        if (!saved.off && !(Date.now() - saved.checked < this.DAY)) this.check();
    },

    // Automatic checks stay silent when there is no connection.
    check: async function (asked) {
        const { ui } = window.FS;
        const status = document.getElementById('update-status');
        if (asked) status.textContent = 'Checking…';
        const res = await window.electronAPI.updates.check();
        if (!res.ok) {
            if (asked) status.textContent = 'Could not check. Are you online?';
            return;
        }
        this.current = res.current;
        this._patch({ checked: Date.now(), latest: res.latest, ...(asked ? { hidden: null } : {}) });
        this.render(asked);
        if (!asked) return;
        const found = this.isNewer(res.latest, res.current);
        status.textContent = found ? `Meridian ${res.latest} is available.` : 'You have the newest version.';
        if (!document.getElementById('modal-settings-backdrop').classList.contains('active')) {
            ui.toast(status.textContent, found ? { actionLabel: 'Download', action: () => window.electronAPI.updates.open() } : {});
        }
    },

    render: function (asked) {
        const { off, latest, hidden, hiddenAt } = this._read();
        const snoozed = hidden === latest && Date.now() - hiddenAt < 7 * this.DAY;
        const show = !!latest && this.isNewer(latest, this.current) && !snoozed && (asked || !off);
        document.getElementById('update-notice').hidden = !show;
        if (show) document.getElementById('update-text').textContent = `Meridian ${latest} is available. You have ${this.current}.`;
    }
};
