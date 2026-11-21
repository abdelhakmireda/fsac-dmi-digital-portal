
import './stimulus_bootstrap.js';
import './styles/app.css';
import './styles/pages/loading.css';
import './styles/pages/chose-avatar.css';
import './styles/pages/vitrine.css';

const html = document.documentElement;
const body = document.body;
const app = document.querySelector('#fsac-app');
const loader = document.querySelector('#page-loader');
const menu = document.querySelector('.mobile-menu');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const AVATAR_KEY = 'fsac-selected-avatar';

const stages = app ? [...app.querySelectorAll('[data-stage]')] : [];
const loadingStage = app?.querySelector('[data-stage="loading"]');
const bar = app?.querySelector('[data-loading-bar]');
const percent = app?.querySelector('[data-loading-percent]');
const avatar = app?.querySelector('.avatar-image');

let loadingTimer = null;
let avatarTimer = null;
let transitionTimer = null;
let currentStage = 'loading';
let transitioning = false;
let loaderVisible = false;

const clearLoading = () => {
    clearInterval(loadingTimer);
    loadingTimer = null;
};

const closeMenu = () => {
    if (!menu) return;
    menu.hidden = true;
    body.style.overflow = '';
};

const openMenu = () => {
    if (!menu) return;
    menu.hidden = false;
    body.style.overflow = 'hidden';
};

const showLoader = () => {
    if (!loader || loaderVisible) return;
    loaderVisible = true;
    loader.classList.add('is-active');
    loader.setAttribute('aria-hidden', 'false');
};

const hideLoader = () => {
    if (!loader) return;
    loaderVisible = false;
    loader.classList.remove('is-active');
    loader.setAttribute('aria-hidden', 'true');
};

const updateTheme = () => {
    const dark = html.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
        button.setAttribute('aria-label', dark ? 'Passer en mode clair' : 'Passer en mode sombre');
    });
};

const toggleTheme = () => {
    html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
    updateTheme();
};

const getAvatar = () => {
    try {
        const saved = localStorage.getItem(AVATAR_KEY);
        return ['man', 'woman'].includes(saved) ? saved : 'man';
    } catch {
        return 'man';
    }
};

const updateAvatars = (type = getAvatar()) => {
    document.querySelectorAll('.avatar-image, [data-vitrine-avatar]').forEach(image => {
        const src = image.dataset[`${type}Src`];
        if (src) image.src = src;
        image.alt = type === 'woman' ? 'Avatar étudiante FSAC' : 'Avatar étudiant FSAC';
    });

    document.querySelectorAll('[data-select-avatar]').forEach(button => {
        const selected = button.dataset.selectAvatar === type;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('is-selected', selected);
    });
};

const selectAvatar = button => {
    if (!avatar || avatar.classList.contains('is-changing')) return;
    const type = button.dataset.selectAvatar;
    if (!['man', 'woman'].includes(type) || button.getAttribute('aria-pressed') === 'true') return;

    avatar.classList.add('is-changing');
    clearTimeout(avatarTimer);

    avatarTimer = setTimeout(() => {
        try {
            localStorage.setItem(AVATAR_KEY, type);
        } catch {}
        updateAvatars(type);
        avatar.classList.remove('is-changing');
        avatarTimer = null;
    }, reducedMotion ? 0 : 150);
};

const showStage = name => {
    if (!app || transitioning) return;
    const next = app.querySelector(`[data-stage="${name}"]`);
    if (!next) return;

    if (currentStage === name) {
        if (name === 'loading') startLoading();
        return;
    }

    clearLoading();
    clearTimeout(transitionTimer);
    closeMenu();

    const current = app.querySelector('[data-stage]:not([hidden])');

    if (current?.dataset.stage === 'avatar' && name === 'vitrine' && !reducedMotion) {
        transitioning = true;
        next.hidden = false;
        current.classList.remove('stage-enter', 'stage-leave');
        next.classList.remove('stage-enter', 'stage-leave');
        void current.offsetWidth;
        current.classList.add('stage-leave');
        next.classList.add('stage-enter');
        currentStage = name;

        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            current.hidden = true;
            current.classList.remove('stage-leave');
            next.classList.remove('stage-enter');
            transitioning = false;
            current.removeEventListener('animationend', onEnd);
            clearTimeout(transitionTimer);
        };
        const onEnd = event => {
            if (event.target === current) finish();
        };

        current.addEventListener('animationend', onEnd);
        transitionTimer = setTimeout(finish, 1000);
        return;
    }

    stages.forEach(stage => {
        stage.hidden = stage !== next;
        stage.classList.remove('stage-enter', 'stage-leave');
    });

    currentStage = name;

    if (!reducedMotion) {
        next.classList.add('stage-enter');
        next.addEventListener('animationend', event => {
            if (event.target === next) next.classList.remove('stage-enter');
        }, { once: true });
    }

    if (name === 'loading') startLoading();
};

function startLoading() {
    clearLoading();
    let progress = 0;

    if (bar) bar.value = 0;
    if (percent) percent.textContent = '0%';
    loadingStage?.style.setProperty('--loading-progress', '0%');

    if (reducedMotion) {
        showStage('avatar');
        return;
    }

    loadingTimer = setInterval(() => {
        progress++;
        if (bar) bar.value = progress;
        if (percent) percent.textContent = `${progress}%`;
        loadingStage?.style.setProperty('--loading-progress', `${progress}%`);

        if (progress >= 100) {
            clearLoading();
            showStage('avatar');
        }
    }, 15);
}

document.addEventListener('click', event => {
    const target = event.target;

    const menuToggle = target.closest('.menu-toggle');
    if (menuToggle) {
        event.preventDefault();
        openMenu();
        return;
    }

    const menuClose = target.closest('.menu-close');
    if (menuClose) {
        event.preventDefault();
        closeMenu();
        return;
    }

    if (menu && !menu.hidden && target === menu) {
        closeMenu();
        return;
    }

    const navigation = target.closest('[data-go]');
    if (navigation) {
        event.preventDefault();
        showStage(navigation.dataset.go);
        return;
    }

    const themeButton = target.closest('[data-theme-toggle]');
    if (themeButton) {
        event.preventDefault();
        toggleTheme();
        return;
    }

    const avatarButton = target.closest('[data-select-avatar]');
    if (avatarButton) selectAvatar(avatarButton);
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu && !menu.hidden) closeMenu();
});

document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented) return;

    if (
        event.ctrlKey || event.shiftKey || event.altKey || event.metaKey ||
        link.target === '_blank' || link.hasAttribute('download') ||
        link.hasAttribute('data-no-loader') || link.hasAttribute('data-go') ||
        link.getAttribute('href').startsWith('#') ||
        link.origin !== location.origin || link.href === location.href
    ) return;

    showLoader();
});

document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.hasAttribute('data-no-loader') || form.target === '_blank') return;
    showLoader();
});

document.addEventListener('turbo:before-visit', showLoader);
document.addEventListener('turbo:before-fetch-request', event => {
    if (!event.target.closest('turbo-frame')) showLoader();
});
document.addEventListener('turbo:load', hideLoader);
document.addEventListener('turbo:render', hideLoader);
document.addEventListener('turbo:before-cache', hideLoader);

window.addEventListener('load', hideLoader);
window.addEventListener('pageshow', hideLoader);

const initialize = () => {
    updateTheme();
    updateAvatars();

    if (!app || !stages.length) return;

    stages.forEach(stage => {
        stage.hidden = stage.dataset.stage !== 'loading';
    });

    currentStage = 'loading';
    startLoading();
};

initialize();
