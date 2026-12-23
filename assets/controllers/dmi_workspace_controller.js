import { Controller } from '@hotwired/stimulus';

export default class extends Controller {
    static targets = ['sidebar', 'backdrop', 'toggle'];

    connect() {
        this.media = window.matchMedia('(max-width: 900px)');
        this.onMedia = () => this.sync(false);
        this.media.addEventListener('change', this.onMedia);
        this.sync(false);
    }

    disconnect() {
        this.media?.removeEventListener('change', this.onMedia);
        this.element.classList.remove('is-menu-open');
    }

    toggle() {
        this.sync(!this.element.classList.contains('is-menu-open'));
        if (this.element.classList.contains('is-menu-open')) {
            this.sidebarTarget.querySelector('button.dmi-mobile-toggle')?.focus();
        }
    }

    close() {
        if (!this.element.classList.contains('is-menu-open')) return;
        this.sync(false);
        this.toggleTarget.focus();
    }

    sync(open) {
        const mobile = this.media.matches;
        open = mobile && open;
        this.element.classList.toggle('is-menu-open', open);
        this.toggleTarget.setAttribute('aria-expanded', String(open));
        this.backdropTarget.hidden = !open;
        this.sidebarTarget.inert = mobile && !open;
    }
}
