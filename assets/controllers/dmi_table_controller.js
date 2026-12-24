import { Controller } from '@hotwired/stimulus';

export default class extends Controller {
    static targets = ['query', 'row', 'empty', 'count'];

    connect() {
        this.filter();
    }

    filter() {
        const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const query = normalize(this.queryTarget.value.trim());
        let count = 0;
        for (const row of this.rowTargets) {
            const visible = normalize(row.textContent).includes(query);
            row.hidden = !visible;
            if (visible) count++;
        }
        this.emptyTarget.hidden = count !== 0;
        this.countTarget.textContent = count + ' rôle(s)';
    }
}
