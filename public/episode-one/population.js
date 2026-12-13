const format = count => String(count).padStart(3, '0');

export function createPopulation(panel) {
    const online = panel.querySelector('[data-online]');
    const npcs = panel.querySelector('[data-npcs]');
    let previous = -1;
    let nextHeartbeat = 0;
    let pending = false;

    async function heartbeat() {
        pending = true;
        try {
            const visitor = localStorage.getItem('bbl-intro-visitor');
            if (!visitor) throw new Error('No visitor');
            const response = await fetch('/api/presence', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitor }),
                signal: AbortSignal.timeout(8000),
            });
            if (!response.ok) throw new Error('Presence unavailable');
            const { online: count } = await response.json();
            if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid count');
            online.textContent = format(count);
            panel.dataset.connected = 'true';
        } catch {
            online.textContent = '—';
            panel.dataset.connected = 'false';
        } finally {
            pending = false;
        }
    }

    // Only visible, running gameplay frames renew the visitor's lease.
    return function update(guards) {
        if (!panel.isConnected) return;
        const now = Date.now();
        if (!pending && now >= nextHeartbeat) {
            nextHeartbeat = now + 10000;
            void heartbeat();
        }
        let count = 0;
        for (const guard of guards) {
            if (guard.model?.visible && guard.model.parent && guard.state !== 'hidden' && !guard.performanceRetired) count++;
        }
        if (previous !== count) {
            npcs.textContent = format(count);
            previous = count;
        }
    };
}
