export function createHeelClick() {
    const heelBuffers = [];
    let heelIndex = 0;
    function makeHeelStrike(audioCtx, rate) {
        const buffer = audioCtx.createBuffer(1, Math.ceil(rate * 0.16), rate);
        const samples = buffer.getChannelData(0);
        // Short bands of impact noise give the heel a hard edge and a hollow body.
        function contact(delay, volume, hardness) {
            const start = Math.round(delay * rate);
            const smoothing = hz => 1 - Math.exp(-2 * Math.PI * hz / rate);
            const high = smoothing(6200 * hardness);
            const mid = smoothing(1450 * hardness);
            const low = smoothing(320);
            const bass = smoothing(90);
            let edge = 0, wood = 0, floor = 0, rumble = 0;
            for (let i = start; i < samples.length; i++) {
                const t = (i - start) / rate;
                const noise = Math.random() * 2 - 1;
                edge += high * (noise - edge);
                wood += mid * (noise - wood);
                floor += low * (noise - floor);
                rumble += bass * (noise - rumble);
                samples[i] += volume * (
                    (edge - wood) * hardness * Math.exp(-480 * t) +
                    (wood - floor) * Math.exp(-155 * t) +
                    (floor - rumble) * 1.3 * Math.exp(-70 * t)
                );
            }
        }
        contact(0, 0.43, 1);
        // One impact per animation contact; delayed taps sound like extra steps.
        return buffer;
    }

    return function play(audioCtx, masterGainNode, trackSceneAudioNode = node => node, gainMultiplier = 1) {
        if (audioCtx?.state !== 'running' || !masterGainNode || !(gainMultiplier > 0)) return;
        const strike = trackSceneAudioNode(audioCtx.createBufferSource());
        strike.buffer = heelBuffers[heelIndex] ??= makeHeelStrike(audioCtx, audioCtx.sampleRate);
        strike.playbackRate.value = (heelIndex % 2 ? 0.97 : 1.02) + Math.random() * 0.02;
        heelIndex = (heelIndex + 1) % 6;
        if (gainMultiplier !== 1 && Number.isFinite(gainMultiplier) && gainMultiplier > 0 && typeof audioCtx.createGain === 'function') {
            const boost = audioCtx.createGain();
            boost.gain.value = gainMultiplier;
            strike.connect(boost);
            boost.connect(masterGainNode);
            strike.onended = () => {
                try { strike.disconnect(); boost.disconnect(); } catch {}
            };
        } else {
            strike.connect(masterGainNode);
        }
        strike.start();
    };
}
