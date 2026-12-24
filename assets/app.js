import './stimulus_bootstrap.js';
import './styles/app.css';
import './styles/pages/loading.css';
import './styles/pages/chose-avatar.css';
import './styles/pages/vitrine.css';
import { mountVitrine } from './vitrine.js';
import './styles/pages/admin.css';

// Un seul point d'entrée : intro + avatar + thème + vitrine + Turbo.
const html = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const AVATAR_KEY = 'fsac-selected-avatar';
const THEME_KEY = 'fsac-selected-theme';

let app = null;
let stages = [];
let currentStage = null;
let loadingFrame = 0;
let transitionTimer = 0;
let avatarTimer = 0;
let vitrine = null;
let transitioning = false;

function getPreference(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function savePreference(key, value) {
    try { localStorage.setItem(key, value); } catch {}
}
function updateTheme() {
    const dark = html.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
        button.setAttribute('aria-label', dark ? 'Passer en mode clair' : 'Passer en mode sombre');
        // Ne pas supprimer les deux spans soleil/lune de votre introduction.
        if (!button.querySelector('.theme-switch__sun'))
            button.textContent = dark ? '☀' : '☾';
    });
}
function toggleTheme() {
    html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
    savePreference(THEME_KEY, html.dataset.theme);
    updateTheme();
}
function getAvatar() {
    return getPreference(AVATAR_KEY, 'man') === 'woman' ? 'woman' : 'man';
}
function updateAvatars(type = getAvatar()) {
    document.querySelectorAll('.avatar-image, [data-vitrine-avatar]').forEach(image => {
        const src = image.dataset[type + 'Src'];
        if (!src) return;
        // Le guide du rail est une image SVG, et non une balise img.
        if (image instanceof SVGElement) image.setAttribute('href', src);
        else {
            image.src = src;
            if (image.alt) image.alt = type === 'woman' ? 'Avatar étudiante FSAC' : 'Avatar étudiant FSAC';
        }
    });
    document.querySelectorAll('[data-select-avatar]').forEach(button => {
        const selected = button.dataset.selectAvatar === type;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('is-selected', selected);
    });
}
function selectAvatar(button) {
    const type = button.dataset.selectAvatar;
    if (!['man', 'woman'].includes(type) || button.getAttribute('aria-pressed') === 'true') return;
    clearTimeout(avatarTimer);
    const image = app?.querySelector('[data-stage="avatar"] .avatar-image');
    if (image && currentStage === 'avatar' && !reducedMotion.matches) {
        image.classList.add('is-changing');
        avatarTimer = setTimeout(() => {
            savePreference(AVATAR_KEY, type);
            updateAvatars(type);
            image.classList.remove('is-changing');
        }, 150);
    } else {
        savePreference(AVATAR_KEY, type);
        updateAvatars(type);
    }
}
function clearLoading() {
    cancelAnimationFrame(loadingFrame);
    loadingFrame = 0;
}
function stopVitrine() {
    vitrine?.destroy();
    vitrine = null;
}
function startVitrine(stage) {
    stopVitrine();
    vitrine = mountVitrine(stage);
}
function showStage(name, { animate = true, preserveScroll = false } = {}) {
    if (!app || transitioning) return;
    const next = stages.find(stage => stage.dataset.stage === name);
    if (!next) return;
    if (currentStage === name && !next.hidden) return;

    clearLoading();
    clearTimeout(transitionTimer);
    stopVitrine();
    const current = stages.find(stage => !stage.hidden);
    const animated = animate && !reducedMotion.matches;

    stages.forEach(stage => stage.classList.remove('stage-enter', 'stage-leave'));
    // Reproduit le fondu/blur de l'introduction vers la vitrine.
    const overlap = animated && current?.dataset.stage === 'avatar' && name === 'vitrine';
    stages.forEach(stage => { stage.hidden = stage !== next && !(overlap && stage === current); });
    currentStage = name;
    if (!preserveScroll) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

    if (overlap) current.classList.add('stage-leave');
    if (animated) next.classList.add('stage-enter');
    if (name === 'vitrine') startVitrine(next);

    if (animated) {
        transitioning = true;
        // Durée cohérente avec stage-enter/stage-leave de votre app.css.
        transitionTimer = setTimeout(() => {
            if (overlap) { current.hidden = true; current.classList.remove('stage-leave'); }
            next.classList.remove('stage-enter');
            transitioning = false;
            vitrine?.refresh();
        }, 910);
    }

    if (name === 'loading') startLoading();
}
function startLoading() {
    clearLoading();
    const stage = stages.find(stage => stage.dataset.stage === 'loading');
    const bar = stage?.querySelector('[data-loading-bar]');
    const percent = stage?.querySelector('[data-loading-percent]');
    if (!stage) return;

    const start = performance.now();
    const duration = reducedMotion.matches ? 0 : 1550;
    function tick(now) {
        if (currentStage !== 'loading') return;
        const value = duration ? Math.min(100, Math.round((now - start) / duration * 100)) : 100;
        if (bar) bar.value = value;
        if (percent) percent.textContent = value + '%';
        stage.style.setProperty('--loading-progress', value + '%');
        if (value < 100) loadingFrame = requestAnimationFrame(tick);
        else showStage('avatar');
    }
    loadingFrame = requestAnimationFrame(tick);
}

// Délégation globale, valable après chaque navigation Turbo.
document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const navigation = target.closest('[data-go]');
    if (navigation) {
        event.preventDefault();
        showStage(navigation.dataset.go);
        return;
    }
    const theme = target.closest('[data-theme-toggle]');
    if (theme) { event.preventDefault(); toggleTheme(); return; }
    const avatar = target.closest('[data-select-avatar]');
    if (avatar) { event.preventDefault(); selectAvatar(avatar); }
});

// Le loader global de navigation reste optionnel si votre base contient #page-loader.
function showLoader() {
    const loader = document.querySelector('#page-loader');
    loader?.classList.add('is-active');
    loader?.setAttribute('aria-hidden', 'false');
}
function hideLoader() {
    const loader = document.querySelector('#page-loader');
    loader?.classList.remove('is-active');
    loader?.setAttribute('aria-hidden', 'true');
}
document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!link || link.hasAttribute('data-go') || link.hasAttribute('data-no-loader') ||
        link.hasAttribute('download') || link.target === '_blank' ||
        link.getAttribute('href')?.startsWith('#') || link.origin !== location.origin ||
        link.href === location.href) return;
    showLoader();
});
document.addEventListener('submit', event => {
    const form = event.target;
    if (event.defaultPrevented || !(form instanceof HTMLFormElement) ||
        form.hasAttribute('data-no-loader') || form.target === '_blank') return;
    showLoader();
});
document.addEventListener('turbo:before-visit', showLoader);
document.addEventListener('turbo:before-fetch-request', event => {
    if (!(event.target instanceof Element) || !event.target.closest('turbo-frame')) showLoader();
});
document.addEventListener('turbo:render', hideLoader);
document.addEventListener('turbo:fetch-request-error', hideLoader);
window.addEventListener('pageshow', hideLoader);
window.addEventListener('load', hideLoader);

// Nettoyage impératif des observers et animations lorsque Turbo change la page.
function reset() {
    clearLoading();
    clearTimeout(transitionTimer);
    clearTimeout(avatarTimer);
    stopVitrine();
    app?.querySelectorAll('.is-changing').forEach(image => image.classList.remove('is-changing'));
    transitioning = false;
    currentStage = null;
}
function initialize() {
    hideLoader();
    html.classList.add('dmi-interactive');
    html.dataset.theme = getPreference(THEME_KEY, html.dataset.theme || 'light') === 'dark' ? 'dark' : 'light';
    updateTheme();
    updateAvatars();
    const nextApp = document.querySelector('#fsac-app');
    if (nextApp === app && currentStage !== null) return;

    reset();
    app = nextApp;
    stages = app ? [...app.querySelectorAll('[data-stage]')] : [];
    if (!stages.length) return; // Les futures pages de connexion ne sont pas concernées.

    const vitrineStage = stages.find(stage => stage.dataset.stage === 'vitrine');
    const hashTarget = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (hashTarget && vitrineStage?.contains(hashTarget)) {
        showStage('vitrine', { animate: false, preserveScroll: true });
        requestAnimationFrame(() => hashTarget.scrollIntoView({ behavior: 'instant' }));
    } else {
        // Comme dans votre vidéo : chaque chargement complet commence par le loading.
        showStage('loading', { animate: false });
    }
}

document.addEventListener('turbo:load', initialize);
document.addEventListener('turbo:before-cache', () => {
    reset();
    hideLoader();
    stages.forEach(stage => stage.classList.remove('stage-enter', 'stage-leave'));
    // Le snapshot en cache est toujours lisible, sans loader bloqué.
    stages.forEach(stage => { stage.hidden = stage.dataset.stage !== 'vitrine'; });
    app = null;
});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
else initialize();
