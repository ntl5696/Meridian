const $ = id => document.getElementById(id);

// Light and dark
$('theme-toggle').addEventListener('click', () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) { /* private browsing */ }
});

// Put the visitor's own system first
if (/mac/i.test(navigator.platform)) {
    const mac = document.querySelector('.actions [data-platform="mac"]');
    const windows = document.querySelector('.actions [data-platform="windows"]');
    mac.classList.replace('ghost', 'solid');
    windows.classList.replace('solid', 'ghost');
    mac.parentElement.prepend(mac);
}

// Tour tabs
const tabs = [...document.querySelectorAll('[role="tab"]')];
const selectTab = tab => {
    tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        $(t.getAttribute('aria-controls')).hidden = !on;
    });
    // On a phone the row of tabs scrolls sideways.
    const row = tab.parentElement;
    row.scrollLeft = tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
};
tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', e => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const next = tabs[(to + tabs.length) % tabs.length];
        selectTab(next);
        next.focus();
    });
});

// Copy the site's address for a friend
$('copy-link').addEventListener('click', async e => {
    const button = e.currentTarget;
    try {
        await navigator.clipboard.writeText('https://trymeridianwriter.com');
        button.textContent = 'Link copied';
        setTimeout(() => { button.textContent = 'Copy the link'; }, 2500);
    } catch (err) {
        button.textContent = 'trymeridianwriter.com';
    }
});

// The page you can type on. With Danger Mode on it behaves like the app:
// five quiet seconds, then a five-second fade.
const draft = $('draft'), page = $('page'), danger = $('danger');
const status = $('draft-status'), bringBack = $('bring-back');
let idle, fade, lost = '';

const say = text => { status.textContent = text; };
const calm = () => danger.checked ? 'Keep typing.' : 'Nothing you type here is saved or sent.';

const measure = () => {
    const words = (draft.value.trim().match(/\S+/g) || []).length;
    $('count').textContent = words + (words === 1 ? ' word' : ' words');
    draft.style.height = 'auto';
    draft.style.height = draft.scrollHeight + 'px';
};

const wake = () => {
    clearTimeout(idle);
    clearTimeout(fade);
    page.classList.remove('fading');
    if (!danger.checked || !draft.value.trim()) return;
    idle = setTimeout(() => {
        page.classList.add('fading');
        say('Your words are fading. Type to save them.');
        fade = setTimeout(() => {
            lost = draft.value;
            draft.value = '';
            page.classList.remove('fading');
            measure();
            say('Gone. The app won’t be this forgiving.');
            bringBack.hidden = false;
        }, 5000);
    }, 5000);
};

draft.addEventListener('input', () => {
    bringBack.hidden = true;
    say(calm());
    measure();
    wake();
});
danger.addEventListener('change', () => {
    bringBack.hidden = true;
    say(calm());
    wake();
    if (danger.checked) draft.focus();
});
bringBack.addEventListener('click', () => {
    danger.checked = false;
    draft.value = lost;
    bringBack.hidden = true;
    say(calm());
    measure();
    draft.focus();
});
