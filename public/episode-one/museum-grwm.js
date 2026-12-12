export function parseGrwmVtt(text) {
  const seconds = value => value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  return text.replace(/\r/g, '').split(/\n\s*\n/).flatMap(block => {
    const lines = block.trim().split('\n');
    const index = lines.findIndex(line => line.includes('-->'));
    if (index < 0) return [];
    const timing = lines[index].match(/^(\d{2}:\d{2}(?::\d{2})?\.\d{3})\s+-->\s+(\d{2}:\d{2}(?::\d{2})?\.\d{3})/);
    if (!timing) return [];
    const start = seconds(timing[1]), end = seconds(timing[2]);
    return end > start ? [{ start, end, text: lines.slice(index + 1).join('\n') }] : [];
  });
}

export function grwmCaptionAt(cues, time) {
  return cues.filter(cue => time >= cue.start && time < cue.end).map(cue => cue.text).join('\n');
}

// A dedicated playlist, independent of the opening video grid.
export function selectGrwmVideos(pool, random = Math.random, intro = null) {
  const intros = [...new Set((Array.isArray(intro) ? intro : [intro])
    .filter(url => typeof url === 'string' && url.trim()))];
  const selectedIntro = intros.length ? intros[Math.floor(random() * intros.length)] : null;
  const urls = [...new Set(pool.filter((url) => typeof url === 'string' && url.trim() && !intros.includes(url)))];
  for (let i = urls.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [urls[i], urls[j]] = [urls[j], urls[i]];
  }
  const selected = urls.slice(0, Math.min(urls.length, random() < 0.5 ? 2 : 3));
  return selectedIntro ? [selectedIntro, ...selected] : selected;
}

export function createMuseumGrwm({ pool, intro = null, captions = {}, overlay, video, nextVideo, sceneTimeout, narrate, onHideCupids, onReturnCupids, onIdia, getAudio, onTitleStart = () => {}, onTitleExit = () => {}, onTitlePart = () => {}, onEndWord = () => {}, onAwaitingComplete = () => {}, onPhotoshoot = null, onPreloadPhotoshoot = () => {}, onMuseumReady = () => {} }) {
  const slots = [video, nextVideo];
  const captionElement = overlay.querySelector?.('#museum-grwm-captions');
  const captionCues = new Map();
  const captionRequests = new Set();
  function clearCaptions() { if (captionElement) captionElement.textContent = ''; }
  function preloadCaptions(url) {
    if (!captionElement || !captions[url] || captionRequests.has(url)) return;
    captionRequests.add(url);
    fetch(captions[url]).then(response => {
      if (!response.ok) throw new Error('Captions unavailable');
      return response.text();
    }).then(text => captionCues.set(url, parseGrwmVtt(text))).catch(() => captionCues.set(url, []));
  }
  let phase = 'waiting';
  let run = 0;
  let playlist = [];
  let activeSlot = -1;
  let currentIndex = -1;
  let requestedSlot = -1;
  let switching = false;
  let titleReady = false;
  let endShown = false;
  let loadWait = 0;
  let conversations = 0;
  let conversationGoal = 1;
  let elapsed = 0;
  let crossfadeElapsed = 0;
  let outgoingSlot = -1;
  let glitchElapsed = 0, glitchRemaining = 0, nextGlitchAt = 2 + Math.random() * 3;
  let stalledFor = 0;
  let lastPlaybackTime = 0;
  const prepared = [-1, -1];

  function prepare(slot, index) {
    if (index >= playlist.length) return;
    const clip = slots[slot];
    const currentRun = run;
    const valid = () => currentRun === run && prepared[slot] === index;
    prepared[slot] = index;
    clip.onplaying = () => { if (valid()) reveal(slot, index); };
    clip.onended = () => {
      if (!valid() || activeSlot !== slot || switching) return;
      if (currentIndex + 1 < playlist.length) requestNext();
      else finishVideos();
    };
    clip.onerror = () => {
      if (!valid() || !['title', 'videos'].includes(phase)) return;
      // Skip an unavailable clip while retaining the current picture.
      if (requestedSlot === slot || (activeSlot < 0 && slot === 0)) {
        if (index + 1 < playlist.length) { prepare(slot, index + 1); if (titleReady) play(slot); }
        else finishVideos();
      } else if (activeSlot === slot) {
        if (currentIndex + 1 < playlist.length) requestNext();
        else finishVideos();
      } else prepared[slot] = -1;
    };
    preloadCaptions(playlist[index]);
    clip.src = playlist[index];
    clip.load();
  }

  function play(slot) {
    const currentRun = run, index = prepared[slot];
    const valid = () => currentRun === run && prepared[slot] === index && ['title', 'videos'].includes(phase);
    if (!valid()) return;
    requestedSlot = slot;
    switching = true;
    loadWait = 0;
    const clip = slots[slot];
    const audio = getAudio();
    clip.muted = audio.muted;
    clip.volume = activeSlot < 0 ? audio.volume : 0;
    clip.play().catch(() => {
      if (!valid() || requestedSlot !== slot) return;
      clip.muted = true;
      clip.play().catch(() => { if (valid()) clip.onerror?.(); });
    });
  }

  function reveal(slot, index) {
    if (requestedSlot !== slot || !['title', 'videos'].includes(phase)) return;
    requestedSlot = -1;
    outgoingSlot = activeSlot;
    activeSlot = slot;
    currentIndex = index;
    clearCaptions();
    phase = 'videos';
    glitchElapsed = glitchRemaining = 0;
    nextGlitchAt = 2 + Math.random() * 3;
    stalledFor = 0;
    lastPlaybackTime = slots[slot].currentTime;
    crossfadeElapsed = 0;
    slots[slot].classList.add('active');
    if (outgoingSlot < 0) {
      onHideCupids();
      overlay.classList.add('videos-visible', 'title-exiting');
      onTitleExit();
      sceneTimeout(() => overlay.classList.remove('title-visible', 'title-exiting'), 3200);
    } else {
      // Both videos retain their pictures throughout the overlap.
      slots[outgoingSlot].classList.add('outgoing');
      slots[outgoingSlot].classList.remove('active');
    }
    const oldSlot = outgoingSlot;
    sceneTimeout(() => {
      if (oldSlot >= 0) {
        slots[oldSlot].pause();
        slots[oldSlot].classList.remove('outgoing');
      }
      outgoingSlot = -1;
      switching = false;
      prepare(1 - slot, currentIndex + 1);
    }, 650);
  }

  function requestNext() {
    if (switching) return;
    const slot = activeSlot < 0 ? 0 : 1 - activeSlot;
    if (prepared[slot] !== currentIndex + 1) prepare(slot, currentIndex + 1);
    play(slot);
  }

  function begin() {
    if (phase !== 'waiting') return;
    run++;
    playlist = selectGrwmVideos(pool, Math.random, intro);
    if (!playlist.length) { phase = 'complete'; onIdia(); return; }
    phase = 'title';
    onPreloadPhotoshoot();
    onTitleStart();
    overlay.classList.add('visible', 'title-visible');
    overlay.setAttribute('aria-hidden', 'false');
    prepare(0, 0);
    prepare(1, 1);
    const currentRun = run;
    [0, 1200, 2400].forEach((delay, index) => {
      sceneTimeout(() => { if (currentRun === run && phase === 'title') onTitlePart(index); }, delay);
    });
    sceneTimeout(() => { if (currentRun !== run) return; titleReady = true; if (phase === 'title') play(0); }, 5200);
  }

  function showEnd() {
    if (endShown) return;
    endShown = true;
    overlay.classList.add('end-visible', 'end-first-word');
    onEndWord(0);
    const currentRun = run;
    sceneTimeout(() => {
      if (currentRun !== run || phase !== 'videos' || !overlay.classList.contains('end-visible')) return;
      overlay.classList.add('end-second-word');
      onEndWord(1);
    }, 800);
  }

  function finishVideos() {
    clearCaptions();
    slots.forEach(clip => clip.classList.remove('grwm-glitch'));
    if (activeSlot >= 0) overlay.classList.add('video-blurring');
    if (phase === 'end-fading') return;
    if (overlay.classList.contains('end-visible')) {
      overlay.classList.remove('end-visible');
      phase = 'end-fading';
      const currentRun = run;
      sceneTimeout(() => {
        if (currentRun !== run || phase !== 'end-fading') return;
        phase = 'videos';
        finishVideos();
      }, 700);
      return;
    }
    if (['returning', 'photoshoot', 're-entering', 'conversation', 'complete'].includes(phase)) return;
    phase = 'returning';
    slots.forEach(clip => clip.classList.remove('grwm-glitch'));
    requestedSlot = -1;
    const exitDuration = activeSlot >= 0 ? 3000 : 650;
    if (activeSlot >= 0) {
      overlay.classList.remove('circle-reveal');
      overlay.classList.add('circle-exit');
    } else overlay.classList.remove('visible');
    const currentRun = run;
    let castReady = false, waitReady = false, exitReady = false, photosReady = false;
    const resumeConversations = () => {
      if (currentRun !== run) return;
      phase = 'conversation';
      elapsed = 0;
      conversationGoal = Math.random() < 0.5 ? 1 : 2;
      onAwaitingComplete();
    };
    const beginAwaiting = () => {
      if (currentRun !== run) return;
      phase = 're-entering';
      narrate('Awaiting Venus', 'The CUPIDs are anxious', 120000);
      sceneTimeout(() => {
        if (currentRun !== run || phase !== 're-entering') return;
        waitReady = true;
        if (castReady) resumeConversations();
      }, 4600);
    };
    let museumRevealed = false;
    const revealMuseum = () => {
      if (currentRun !== run || phase !== 'photoshoot' || museumRevealed) return;
      museumRevealed = true;
      onMuseumReady();
    };
    // Restore the ground and opening cast underneath the still-playing circle exit.
    onReturnCupids(() => {
      if (currentRun !== run) return;
      castReady = true;
      if (phase === 're-entering' && waitReady) resumeConversations();
    });
    // Put the first photograph beneath the still-playing circle swipe.
    if (onPhotoshoot) {
      phase = 'photoshoot';
      onPhotoshoot(() => {
        if (currentRun !== run || phase !== 'photoshoot') return;
        photosReady = true;
        revealMuseum();
        if (exitReady) beginAwaiting();
      }, revealMuseum, { swipeDuration: exitDuration / 1000 });
    }
    sceneTimeout(() => {
      if (currentRun !== run) return;
      slots.forEach(clip => {
        clip.onplaying = clip.onended = clip.onerror = null;
        clip.pause(); clip.classList.remove('active', 'outgoing', 'grwm-glitch');
        clip.removeAttribute('src'); clip.load();
      });
      overlay.classList.remove('visible', 'title-visible', 'videos-visible', 'circle-reveal', 'circle-exit', 'title-exiting', 'end-visible', 'end-first-word', 'end-second-word', 'video-blurring');
      overlay.setAttribute('aria-hidden', 'true');
      exitReady = true;
      if (!onPhotoshoot || photosReady) beginAwaiting();
    }, exitDuration);
  }

  function finishVisit() {
    if (phase !== 'conversation') return;
    phase = 'complete'; onIdia();
  }

  return {
    begin,
    reset() {
      clearCaptions();
      run++;
      slots.forEach(clip => { clip.onplaying = clip.onended = clip.onerror = null; clip.pause(); clip.classList.remove('active', 'outgoing', 'grwm-glitch'); clip.removeAttribute('src'); clip.load(); });
      overlay.classList.remove('visible', 'title-visible', 'videos-visible', 'circle-reveal', 'circle-exit', 'title-exiting', 'end-visible', 'end-first-word', 'end-second-word', 'video-blurring');
      overlay.setAttribute('aria-hidden', 'true');
      phase = 'waiting'; activeSlot = currentIndex = requestedSlot = outgoingSlot = -1;
      switching = titleReady = endShown = false; conversations = elapsed = loadWait = stalledFor = 0;
      prepared.fill(-1);
    },
    dialogueFinished() { if (phase === 'conversation' && ++conversations >= conversationGoal) finishVisit(); },
    update(delta, dialogueActive) {
      if (captionElement) {
        const text = phase === 'videos' && activeSlot >= 0
          ? grwmCaptionAt(captionCues.get(playlist[currentIndex]) || [], slots[activeSlot].currentTime)
          : '';
        if (captionElement.textContent !== text) captionElement.textContent = text;
      }
      if (phase === 'conversation') {
        elapsed += delta;
        if (elapsed >= 90 && !dialogueActive) finishVisit();
      }
      if (requestedSlot >= 0) {
        loadWait += delta;
        if (loadWait >= 30) { loadWait = 0; slots[requestedSlot].onerror?.(); }
      }
      if (phase === 'returning' && activeSlot >= 0) {
        const audio = getAudio();
        slots[activeSlot].volume = audio.volume;
        if (audio.muted) slots[activeSlot].muted = true;
      }
      if (phase === 'videos') {
        glitchElapsed += delta;
        glitchRemaining = Math.max(0, glitchRemaining - delta);
        if (!switching && glitchElapsed >= nextGlitchAt) {
          glitchRemaining = 0.22;
          nextGlitchAt = glitchElapsed + 4 + Math.random() * 3;
        }
        const activeVideo = slots[activeSlot];
        if (glitchRemaining > 0) activeVideo.classList.add('grwm-glitch');
        else activeVideo.classList.remove('grwm-glitch');
        if (activeVideo.currentTime > lastPlaybackTime + 0.01) stalledFor = 0;
        else if (!switching) stalledFor += delta;
        lastPlaybackTime = activeVideo.currentTime;
        if (stalledFor >= 15) {
          console.warn('GRWM playback stalled; skipping the unavailable clip.');
          stalledFor = 0;
          if (currentIndex + 1 < playlist.length) requestNext();
          else finishVideos();
          return;
        }
        const audio = getAudio();
        crossfadeElapsed += delta;
        const gain = outgoingSlot >= 0 ? Math.min(1, crossfadeElapsed / 0.65) : 1;
        slots[activeSlot].volume = audio.volume * gain;
        if (audio.muted) slots[activeSlot].muted = true;
        if (outgoingSlot >= 0) slots[outgoingSlot].volume = audio.volume * (1 - gain);
        const clip = slots[activeSlot];
        if (!switching && Number.isFinite(clip.duration) && clip.duration > 0) {
          const remaining = clip.duration - clip.currentTime;
          if (currentIndex === playlist.length - 1 && remaining <= 5.7 && remaining > 4.1) showEnd();
          if (currentIndex === playlist.length - 1 && remaining <= 4.1) { finishVideos(); return; }
          if (currentIndex + 1 < playlist.length && remaining <= 1) requestNext();
          else if (currentIndex === playlist.length - 1 && remaining <= .1) finishVideos();
        }
      }
    },
    get blocksDialogue() { return ['title', 'videos', 'end-fading', 'returning', 'photoshoot', 're-entering'].includes(phase); },
    get blocksCharacterSelection() { return ['title', 'videos', 'end-fading', 'returning', 'photoshoot'].includes(phase); },
    get active() { return !['waiting', 'complete'].includes(phase); },
    get phase() { return phase; },
  };
}
