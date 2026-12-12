export function anxietyStarburstLabel(random = Math.random) {
  if (random() < .5) {
    const count = 3 + Math.min(7, Math.floor(random() * 8));
    return 'A' + 'a'.repeat(count - 1) + 'h!!!';
  }
  return '?!'.repeat(6).slice(0, 6 + Math.min(6, Math.floor(random() * 7)));
}

// Episode One visual reaction callouts. Dependencies are injected so scene timing and audio remain owned by the scene runtime.
export function createStarburstController({ isInfoModalOpen, isLaughterTakeoverActive, sceneTimeout, playPriceStarburstSound, onShown = () => {}, isBlocked = () => false }) {
        function renderDialogueStarburst(label, duration, playSound = true, allowDuplicates = false, isPriceBurst = false, acrossScreen = false) {
            if (isBlocked()) return;
            if (!allowDuplicates) {
                const existingCallout = [...document.querySelectorAll('.price-star-callout')]
                    .find((element) => element.dataset.starburstLabel === label);
                if (existingCallout) return;
            }

            const callout = document.createElement('div');
            callout.dataset.starburstLabel = label;
            callout.className = isPriceBurst ? 'price-star-callout price-star-price' : 'price-star-callout';
            if (/^(?:[?!]{6,12}|Aa{2,9}h!!!)$/.test(String(label))) callout.classList.add('price-star-anxious');
            if (/\bcentur(?:y|ies)\b/i.test(String(label))) {
                const labelLength = [...String(label)].length;
                const width = Math.min(560, Math.max(420, 300 + labelLength * 16));
                callout.classList.add('price-star-century');
                callout.style.setProperty('--starburst-width', `${width}px`);
            }
            if (/^Bo{3,8}m$/i.test(String(label))) {
                callout.classList.add('price-star-boom');
                callout.style.setProperty('--starburst-width', `${340 + String(label).length * 24}px`);
            }
            callout.setAttribute('aria-hidden', 'true');

            const svgNamespace = 'http://www.w3.org/2000/svg';
            const star = document.createElementNS(svgNamespace, 'svg');
            star.classList.add('price-star-svg');
            star.setAttribute('viewBox', '0 0 300 200');
            star.setAttribute('preserveAspectRatio', 'none');
            star.setAttribute('aria-hidden', 'true');

            const polygon = document.createElementNS(svgNamespace, 'polygon');
            polygon.setAttribute('points', '150,8 165,32 188,10 196,38 225,18 224,48 255,32 246,62 282,54 262,82 295,92 268,112 292,132 258,144 278,168 238,166 248,192 212,180 208,206 180,186 168,208 148,182 128,205 118,178 88,195 92,168 58,176 72,148 35,148 58,124 20,112 52,94 12,80 52,66 22,46 62,46 48,18 82,32 82,2 115,28');
            if (callout.classList.contains('price-star-anxious')) {
                const points = polygon.getAttribute('points').split(' ').map((point, index) => {
                    const [x, y] = point.split(',').map(Number);
                    const scale = index % 2 === 0 ? 1.18 : .9;
                    return [150 + (x - 150) * scale, 100 + (y - 100) * scale].join(',');
                });
                polygon.setAttribute('points', points.join(' '));
                star.setAttribute('viewBox', '-25 -25 350 260');
            }
            polygon.setAttribute('stroke-width', '3');
            polygon.setAttribute('stroke-linejoin', 'miter');
            star.appendChild(polygon);
            callout.appendChild(star);

            const labelElement = document.createElement('span');
            labelElement.className = 'price-star-label';
            labelElement.textContent = label;
            callout.appendChild(labelElement);

            const colorSchemes = [
                { fill: '#ffdd70', stroke: '#000000', text: '#ff2a8d', shadow: '5px 5px 0 #000000' },
                { fill: '#ffdd70', stroke: '#000000', text: '#ff2a8d', shadow: '5px 5px 0 #000000' },
                { fill: '#ffdd70', stroke: '#000000', text: '#ff2a8d', shadow: '5px 5px 0 #000000' },
                { fill: '#ffdd70', stroke: '#000000', text: '#ff2a8d', shadow: '5px 5px 0 #000000' },
            ];
            const scheme = colorSchemes[0];
            polygon.setAttribute('fill', scheme.fill);
            polygon.setAttribute('stroke', scheme.stroke);
            labelElement.style.color = label === 'OMG' || label === 'DISTRACTED' ? '#146eaa' : (isPriceBurst ? '#11b981' : scheme.text);
            labelElement.style.webkitTextStroke = '2px #000';
            labelElement.style.textStroke = '2px #000';
            labelElement.style.textShadow = scheme.shadow;

            document.body.appendChild(callout);
            callout.style.visibility = 'hidden';
            if (callout.classList.contains('price-star-anxious') || callout.classList.contains('price-star-boom')) {
                const textWidth = Math.max(labelElement.scrollWidth, labelElement.offsetWidth);
                const availableWidth = Math.max(1, Math.min(window.innerWidth - 64, (window.innerHeight - 64) * 350 / 260));
                const width = Math.min(availableWidth, Math.max(340, textWidth / .82 + 32));
                callout.style.setProperty('--starburst-width', `${width}px`);
                if (textWidth > width * .82) {
                    labelElement.style.whiteSpace = 'normal';
                    labelElement.style.overflowWrap = 'anywhere';
                }
            }
            if (isPriceBurst) {
                const textWidth = Math.max(labelElement.scrollWidth, labelElement.offsetWidth);
                const availableWidth = Math.max(1, Math.min(window.innerWidth - 64, (window.innerHeight - 64) * 1.5));
                const width = Math.min(availableWidth, Math.max(340, textWidth / 0.72 + 32));
                callout.style.setProperty('--starburst-width', `${width}px`);
                if (textWidth > width * 0.72) {
                    const fontSize = parseFloat(window.getComputedStyle(labelElement).fontSize);
                    labelElement.style.fontSize = `${fontSize * width * 0.72 / textWidth}px`;
                }
            }

            const edgeMargin = 24;
            const safeWidth = Math.min(callout.offsetWidth, Math.max(0, window.innerWidth - edgeMargin * 2));
            const safeHeight = Math.min(callout.offsetHeight, Math.max(0, window.innerHeight - edgeMargin * 2));
            const minX = edgeMargin + safeWidth / 2;
            const maxX = Math.max(minX, window.innerWidth - edgeMargin - safeWidth / 2);
            const minY = edgeMargin + safeHeight / 2;
            const maxY = Math.max(minY, Math.min(acrossScreen ? window.innerHeight : window.innerHeight / 2, window.innerHeight - edgeMargin - safeHeight / 2));
            const otherCallouts = [...document.querySelectorAll('.price-star-callout')]
                .filter((element) => element !== callout);
            let placed = false;

            for (let attempt = 0; attempt < 80; attempt += 1) {
                const x = minX + Math.random() * (maxX - minX);
                const y = minY + Math.random() * (maxY - minY);
                callout.style.left = `${x}px`;
                callout.style.top = `${y}px`;
                callout.style.setProperty('--star-angle', `${-12 + Math.random() * 24}deg`);
                const candidate = callout.getBoundingClientRect();
                const padding = 18;
                const overlaps = otherCallouts.some((other) => {
                    const rect = other.getBoundingClientRect();
                    return candidate.left < rect.right + padding &&
                        candidate.right + padding > rect.left &&
                        candidate.top < rect.bottom + padding &&
                        candidate.bottom + padding > rect.top;
                });
                if (!overlaps) {
                    placed = true;
                    break;
                }
            }

            if (!placed) {
                callout.remove();
                // A single overlay may be shown at a time; skip if no safe placement is available.
                return;
            }

            callout.style.visibility = '';
            onShown(String(label));
            if (playSound && !isLaughterTakeoverActive?.()) playPriceStarburstSound();
            sceneTimeout(() => callout.classList.add('leaving'), Math.max(0, duration - 260));
            sceneTimeout(() => {
                callout.remove();
                if (String(label).toUpperCase() === 'OMG' && !starburstQueue.some((entry) => String(entry.label).toUpperCase() === 'OMG')) {
                    window.__venusOmgPending = false;
                }
            }, duration);
        }

        const starburstQueue = [];
        let starburstQueueActive = false;

        function processStarburstQueue() {
            if (isBlocked() || isInfoModalOpen() || isLaughterTakeoverActive?.() || starburstQueueActive || !starburstQueue.length) return;
            if (document.querySelector('.speech-bubble.thought-image-bubble.visible, .speech-bubble.thought-text-bubble.visible')) {
                sceneTimeout(processStarburstQueue, 180);
                return;
            }

            const next = starburstQueue.shift();
            starburstQueueActive = true;
            renderDialogueStarburst(next.label, next.duration, next.playSound, true, next.isPriceBurst);
            sceneTimeout(() => {
                starburstQueueActive = false;
                processStarburstQueue();
            }, next.duration + 320);
        }

        function clearStarburstQueue() {
            starburstQueue.length = 0;
            starburstQueueActive = false;
            window.__venusOmgPending = false;
        }

        function showDialogueStarburst(label, duration, playSound = true, allowDuplicates = false, isPriceBurst = false) {
            if (isBlocked() || isInfoModalOpen() || isLaughterTakeoverActive?.()) return;
            const normalizedLabel = String(label);
            if (!allowDuplicates) {
                const alreadyQueued = starburstQueue.some((entry) => entry.label === normalizedLabel);
                const alreadyVisible = [...document.querySelectorAll('.price-star-callout')]
                    .some((element) => element.dataset.starburstLabel === normalizedLabel);
                if (alreadyQueued || alreadyVisible) return;
            }
            if (normalizedLabel.toUpperCase() === 'OMG') window.__venusOmgPending = true;
            starburstQueue.push({
                label: normalizedLabel,
                duration: Math.max(1500, Number(duration) || 1800),
                playSound,
                allowDuplicates,
                isPriceBurst,
            });
            processStarburstQueue();
        }

        function showPriceStarburst(prices, duration) {
            showDialogueStarburst(prices.join('  →  '), duration, true, false, true);
        }

        return { renderDialogueStarburst, processStarburstQueue, showDialogueStarburst, showPriceStarburst, clearStarburstQueue };
}
