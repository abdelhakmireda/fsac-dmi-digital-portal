/* DMI — interactions de la vitrine. Aucune logique métier ni authentification. */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Rail continu : descente le long des marges, virage souple dans chaque espace
 * entre deux sections. Les ordonnées ne reculent jamais.
 */
export function makeJourneyPath(nodes) {
    if (nodes.length < 2) return '';
    const first = nodes[0];
    let d = `M ${first.x} ${first.top}`;
    for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i], b = nodes[i + 1];
        // Le trait ne traverse le contenu qu'entre les sections.
        const y1 = Math.max(a.top, Math.min(a.bottom + 12, b.top - 18));
        const y2 = Math.max(y1, b.top - 12);
        const middle = (y1 + y2) / 2;
        d += ` L ${a.x} ${y1} C ${a.x} ${middle} ${b.x} ${middle} ${b.x} ${y2} L ${b.x} ${b.top}`;
    }
    const last = nodes.at(-1);
    d += ` L ${last.x} ${Math.max(last.top, last.bottom - 16)}`;
    return d;
}

/** 0 exactement en haut, 1 exactement quand la page atteint son bas. */
export function journeyProgress(scrollTop, start, maxScroll) {
    return clamp((scrollTop - start) / Math.max(1, maxScroll - start), 0, 1);
}

/** Position le guide exactement à la pointe du trait visible, dans le même SVG. */
function lengthAtY(path, length, targetY) {
    if (targetY <= path.getPointAtLength(0).y) return 0;
    if (targetY >= path.getPointAtLength(length).y) return length;
    let low = 0, high = length;
    for (let i = 0; i < 22; i++) {
        const middle = (low + high) / 2;
        if (path.getPointAtLength(middle).y < targetY) low = middle;
        else high = middle;
    }
    return (low + high) / 2;
}

export function mountVitrine(root) {
    const $ = selector => root.querySelector(selector);
    const $$ = selector => [...root.querySelectorAll(selector)];
    const abort = new AbortController();
    const signal = abort.signal;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const on = (target, name, callback, options = {}) =>
        target?.addEventListener(name, callback, { ...options, signal });

    const main = $('.journey'), svg = $('.journey-track');
    const base = $('.rail-base'), progress = $('.rail-progress'), guide = $('.rail-guide');
    let total = 0, geometryFrame = 0, scrollFrame = 0, newsTimer = 0, observer, resizeObserver;

    root.classList.add('journey-ready');

    function updateRail() {
        if (!total || !main || root.hidden) return;
        const scroll = document.scrollingElement || document.documentElement;
        const pageTop = root.getBoundingClientRect().top + scroll.scrollTop;
        const maxScroll = Math.max(0, scroll.scrollHeight - scroll.clientHeight);

        // Contrairement à scrollY + innerHeight / 2, on parcourt réellement
        // le chemin entier. Le premier et le dernier point sont atteignables.
        const fraction = journeyProgress(scroll.scrollTop, pageTop, maxScroll);
        const first = progress.getPointAtLength(0);
        const last = progress.getPointAtLength(total);
        const y = first.y + fraction * (last.y - first.y);
        const length = fraction <= 0 ? 0 : fraction >= 1 ? total : lengthAtY(progress, total, y);
        const point = progress.getPointAtLength(length);
        progress.style.strokeDashoffset = String(total - length);
        guide.setAttribute('transform', `translate(${point.x} ${point.y})`);
        guide.setAttribute('visibility', 'visible');

        // Le point de section change de couleur quand le guide le dépasse.
        $$('.journey-section').forEach(section => {
            const marker = section.querySelector('.journey-point');
            if (!marker) return;
            const rect = main.getBoundingClientRect();
            const markerRect = marker.getBoundingClientRect();
            const localY = (markerRect.top + markerRect.height / 2 - rect.top) *
                (main.clientHeight / Math.max(1, rect.height));
            section.classList.toggle('visited', point.y >= localY);
        });

        // Navigation active : basée sur la section réellement lue.
        let active = '#accueil';
        const nav = $$('.nav-links a[href^="#"]');
        nav.forEach(link => {
            const target = document.getElementById(link.hash.slice(1));
            if (target && target.getBoundingClientRect().top <= innerHeight * .33) active = link.hash;
        });
        nav.forEach(link => {
            const selected = link.hash === active;
            link.classList.toggle('active', selected);
            if (selected) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    }

    function buildRail() {
        if (!main || !svg || !base || !progress || !guide || root.hidden) return;
        const bounds = main.getBoundingClientRect();
        const width = main.clientWidth, height = main.clientHeight;
        if (!width || !height || !bounds.width || !bounds.height) return;
        // Neutralise même une animation scale() de la section parente.
        const scaleX = width / bounds.width, scaleY = height / bounds.height;
        const mobile = matchMedia('(max-width: 650px)').matches;

        const nodes = $$('[data-node]').map((node, index) => {
            const rect = node.getBoundingClientRect();
            const marker = node.querySelector('.journey-point')?.getBoundingClientRect();
            // Les extrémités de hero et fin se trouvent dans les marges.
            const x = mobile ? 8 : node.dataset.side === 'left' ? 20 : width - 20;
            return {
                x: marker ? (marker.left + marker.width / 2 - bounds.left) * scaleX : x,
                top: index === 0 ? 16 : marker
                    ? (marker.top + marker.height / 2 - bounds.top) * scaleY
                    : (rect.top - bounds.top) * scaleY + 20,
                bottom: (rect.bottom - bounds.top) * scaleY
            };
        });
        const d = makeJourneyPath(nodes);
        if (!d) return;
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        base.setAttribute('d', d);
        progress.setAttribute('d', d);
        total = progress.getTotalLength();
        progress.style.strokeDasharray = String(total);
        progress.style.strokeDashoffset = String(total);
        updateRail();
    }

    function queueGeometry() {
        if (geometryFrame) return;
        geometryFrame = requestAnimationFrame(() => {
            geometryFrame = 0;
            buildRail();
        });
    }

    function queueScroll() {
        if (scrollFrame) return;
        scrollFrame = requestAnimationFrame(() => {
            scrollFrame = 0;
            updateRail();
        });
    }

    // Cartes: trois au départ; la hauteur du parcours est recalculée automatiquement.
    $$('[data-list]').forEach(list => {
        const cards = [...list.querySelectorAll('[data-card]')];
        const control = $('[data-expand="' + list.dataset.list + '"]');
        if (!control || cards.length <= 3) return;
        control.hidden = false;
        // Réouvrir la vitrine après avoir changé l'avatar ne modifie pas le libellé original.
        control.dataset.label ||= control.textContent.trim();
        function expand(open) {
            cards.forEach((card, index) => { card.hidden = !open && index >= 3; });
            control.setAttribute('aria-expanded', String(open));
            control.textContent = open ? 'Réduire la liste ↑' : control.dataset.label;
            queueGeometry();
        }
        expand(control.getAttribute('aria-expanded') === 'true');
        on(control, 'click', () => expand(control.getAttribute('aria-expanded') !== 'true'));
    });

    // Apparition au défilement: ne jamais masquer les éléments déjà visibles.
    const reveal = $$('[data-reveal]');
    if (!reduced && 'IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
                observer.unobserve(entry.target);
            }
        }), { threshold: 0.07 });
        reveal.forEach(item => {
            if (item.getBoundingClientRect().top < innerHeight && item.getBoundingClientRect().bottom > 0)
                item.classList.add('revealed');
            else if (!item.classList.contains('revealed')) observer.observe(item);
        });
    } else reveal.forEach(item => item.classList.add('revealed'));

    // Bandeau: pause, précédent, suivant.
    const news = $$('.news-track a'), pause = $('[data-news="pause"]');
    let activeNews = 0, paused = reduced;
    function renderNews() {
        news.forEach((item, index) => { item.hidden = index !== activeNews; });
        if (pause) {
            pause.textContent = paused ? '▶' : 'Ⅱ';
            pause.setAttribute('aria-label', paused ? 'Reprendre le défilement' : 'Mettre en pause');
            pause.setAttribute('aria-pressed', String(paused));
        }
    }
    function scheduleNews() {
        clearInterval(newsTimer);
        if (!paused && news.length > 1) {
            newsTimer = setInterval(() => {
                if (!$('.news-banner')?.matches(':focus-within,:hover')) {
                    activeNews = (activeNews + 1) % news.length;
                    renderNews();
                }
            }, 6500);
        }
    }
    $$('[data-news]').forEach(button => on(button, 'click', () => {
        if (button.dataset.news === 'pause') paused = !paused;
        else if (news.length) activeNews = (activeNews + (button.dataset.news === 'next' ? 1 : -1) + news.length) % news.length;
        renderNews();
        scheduleNews();
    }));
    if (news.length) { renderNews(); scheduleNews(); }

    // Dialogues et menu mobile. La connexion reste un point d'intégration.
    function openDialog(id) {
        const dialog = $('#' + id);
        if (dialog && !dialog.open) dialog.showModal();
    }
    on(root, 'click', event => {
        const target = event.target instanceof Element ? event.target.closest('button,a') : null;
        if (!target) return;
        if (target.matches('[data-auth]')) { event.preventDefault(); openDialog('connexion'); }
        if (target.matches('[data-open-shortcuts]')) openDialog('shortcuts');
        if (target.matches('[data-dialog-close]')) target.closest('dialog')?.close();
        if (target.matches('.menu-toggle')) {
            const open = target.getAttribute('aria-expanded') !== 'true';
            target.setAttribute('aria-expanded', String(open));
            $('#menu')?.classList.toggle('menu-open', open);
        }
        if (target.closest('#menu') && target.matches('a')) {
            $('#menu')?.classList.remove('menu-open');
            $('.menu-toggle')?.setAttribute('aria-expanded', 'false');
        }
    });

    on(root, 'keydown', event => {
        if (event.key === 'Escape') {
            $('#menu')?.classList.remove('menu-open');
            $('.menu-toggle')?.setAttribute('aria-expanded', 'false');
        }
    });

    const flag = $('[data-urgent="true"]');
    if (flag && !root.dataset.urgentShown) {
        const card = flag.closest('.card'), container = $('[data-urgent-content]');
        if (card && container) {
            container.replaceChildren();
            for (const element of [card.querySelector('h3'), card.querySelector('p')]) {
                if (!element) continue;
                const p = document.createElement('p');
                p.textContent = element.textContent;
                container.append(p);
            }
            root.dataset.urgentShown = 'true';
            openDialog('urgence');
        }
    }

    on(window, 'resize', queueGeometry, { passive: true });
    on(window, 'scroll', queueScroll, { passive: true });
    on(root, 'toggle', queueGeometry, { capture: true });
    on(root, 'animationend', queueGeometry);
    if ('ResizeObserver' in window && main) {
        resizeObserver = new ResizeObserver(queueGeometry);
        resizeObserver.observe(main);
    }
    buildRail();
    document.fonts?.ready.then(() => { if (!signal.aborted) queueGeometry(); });

    return {
        refresh: queueGeometry,
        destroy() {
            abort.abort();
            observer?.disconnect();
            resizeObserver?.disconnect();
            cancelAnimationFrame(geometryFrame);
            cancelAnimationFrame(scrollFrame);
            clearInterval(newsTimer);
            $$('dialog[open]').forEach(dialog => dialog.close());
            root.classList.remove('journey-ready');
        }
    };
}
