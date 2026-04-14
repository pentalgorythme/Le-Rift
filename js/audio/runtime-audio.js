(function attachPentaRuntimeAudio(global) {
  const AUDIO_PREFS_STORAGE_KEY = "penta_audio_prefs_v1";
  const audioRuntimeCache = {
    sfxByPath: new Map(),
    musicByPath: new Map(),
  };

  function getStorageSafe(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function setStorageSafe(key, value) {
    try {
      global.localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage failures in local-file mode.
    }
  }

  function saveAudioPrefs() {
    setStorageSafe(AUDIO_PREFS_STORAGE_KEY, JSON.stringify({
      musicMuted: !!musicMuted,
      vfxMuted: !!vfxMuted,
      musicVolume: Number(musicVolume),
      vfxVolume: Number(vfxVolume),
      currentGameMusicSelection: currentGameMusicSelection || "auto_combat",
    }));
  }

  function loadAudioPrefs() {
    const raw = getStorageSafe(AUDIO_PREFS_STORAGE_KEY);
    if (!raw) return;
    try {
      const prefs = JSON.parse(raw);
      musicMuted = !!prefs.musicMuted;
      vfxMuted = !!prefs.vfxMuted;
      musicVolume = Math.max(0, Math.min(1, Number.isFinite(Number(prefs.musicVolume)) ? Number(prefs.musicVolume) : 1));
      vfxVolume = Math.max(0, Math.min(1, Number.isFinite(Number(prefs.vfxVolume)) ? Number(prefs.vfxVolume) : 1));
      currentGameMusicSelection = typeof prefs.currentGameMusicSelection === "string" && prefs.currentGameMusicSelection
        ? prefs.currentGameMusicSelection
        : "auto_combat";
    } catch (_) {
      // Ignore malformed persisted settings.
    }
  }

  function markAudioCacheUsage(entry, { played = false } = {}) {
    if (!entry) return entry;
    const now = Date.now();
    entry.lastUsedAt = now;
    entry.useCount = (entry.useCount || 0) + 1;
    if (played) {
      entry.lastPlayedAt = now;
      entry.playCount = (entry.playCount || 0) + 1;
    }
    return entry;
  }

  function getCachedSfxEntry(path) {
    if (!path) return null;
    let entry = audioRuntimeCache.sfxByPath.get(path);
    if (!entry) {
      const prototypeAudio = new Audio(path);
      prototypeAudio.preload = "auto";
      entry = {
        path,
        prototypeAudio,
        createdAt: Date.now(),
        lastUsedAt: 0,
        lastPlayedAt: 0,
        useCount: 0,
        playCount: 0,
      };
      audioRuntimeCache.sfxByPath.set(path, entry);
    }
    return markAudioCacheUsage(entry);
  }

  function getOrCreateMusicEntry(path, baseVolume = 0.12) {
    if (!path) return null;
    let entry = audioRuntimeCache.musicByPath.get(path);
    if (!entry) {
      entry = {
        path,
        createdAt: Date.now(),
        lastUsedAt: 0,
        lastStartedAt: 0,
        useCount: 0,
        playCount: 0,
        baseVolume,
      };
      audioRuntimeCache.musicByPath.set(path, entry);
    }
    entry.baseVolume = baseVolume;
    return markAudioCacheUsage(entry);
  }

  function getAudioCacheSnapshot() {
    const toSnapshot = (entry) => ({
      path: entry.path,
      createdAt: entry.createdAt || 0,
      lastUsedAt: entry.lastUsedAt || 0,
      lastPlayedAt: entry.lastPlayedAt || 0,
      lastStartedAt: entry.lastStartedAt || 0,
      useCount: entry.useCount || 0,
      playCount: entry.playCount || 0,
      baseVolume: entry.baseVolume,
    });
    return {
      sfx: [...audioRuntimeCache.sfxByPath.values()].map(toSnapshot),
      music: [...audioRuntimeCache.musicByPath.values()].map(toSnapshot),
    };
  }

  function getEffectiveVfxVolume(base = 1) {
    return (vfxMuted ? 0 : 1) * vfxVolume * base;
  }

  function getEffectiveMusicVolume(base = 1) {
    return (musicMuted ? 0 : 1) * musicVolume * base;
  }

  function getMusicTrackById(id) {
    return MUSIC_TRACKS.find((track) => track.id === id) || null;
  }

  function getCurrentMenuTrack() {
    return getMusicTrackById(MENU_MUSIC_ID) || MUSIC_TRACKS[0] || null;
  }

  function getCurrentCombatTrack() {
    return getMusicTrackById(COMBAT_MUSIC_IDS[combatTrackIndex % COMBAT_MUSIC_IDS.length]) || null;
  }

  function populateMusicTrackOptions() {
    if (!musicTrackSelect) return;
    const previous = musicTrackSelect.value || currentGameMusicSelection;
    musicTrackSelect.innerHTML = "";
    const autoOption = document.createElement("option");
    autoOption.value = "auto_combat";
    autoOption.textContent = "Auto Combat";
    musicTrackSelect.appendChild(autoOption);
    MUSIC_TRACKS.forEach((track) => {
      const option = document.createElement("option");
      option.value = track.id;
      option.textContent = track.label;
      musicTrackSelect.appendChild(option);
    });
    musicTrackSelect.value = [...musicTrackSelect.options].some((option) => option.value === previous)
      ? previous
      : "auto_combat";
  }

  function applyCurrentMusicVolume() {
    if (!ambienceAudio) return;
    const base = Number(ambienceAudio.dataset.baseVolume || 0.12);
    ambienceAudio.volume = getEffectiveMusicVolume(base);
  }

  function updateAudioUI() {
    if (musicToggleBtn) {
      musicToggleBtn.textContent = musicMuted ? "OFF" : "ON";
      musicToggleBtn.classList.toggle("off", musicMuted);
    }
    if (vfxToggleBtn) {
      vfxToggleBtn.textContent = vfxMuted ? "OFF" : "ON";
      vfxToggleBtn.classList.toggle("off", vfxMuted);
    }
    if (musicSlider) musicSlider.value = String(Math.round(musicVolume * 100));
    if (vfxSlider) vfxSlider.value = String(Math.round(vfxVolume * 100));
    if (musicValueEl) musicValueEl.textContent = `${Math.round(musicVolume * 100)}%`;
    if (vfxValueEl) vfxValueEl.textContent = `${Math.round(vfxVolume * 100)}%`;
    if (musicTrackSelect) musicTrackSelect.value = currentGameMusicSelection;
    if (musicTrackValueEl) {
      const label = currentGameMusicSelection === "auto_combat"
        ? "Auto"
        : (getMusicTrackById(currentGameMusicSelection)?.label || "Auto");
      musicTrackValueEl.textContent = label;
    }
    if (audioBtn) {
      const bothOff = musicMuted && vfxMuted;
      const icon = bothOff ? "🔇" : (musicMuted ? "🎚" : "🔊");
      audioBtn.textContent = icon;
      audioBtn.title = `Audio ${musicMuted ? "music off" : "music on"} / ${vfxMuted ? "sfx off" : "sfx on"}`;
      audioBtn.setAttribute("aria-label", audioBtn.title);
    }
  }

  function playAudio(path, vol = 0.5) {
    if (!path) return;
    try {
      const entry = getCachedSfxEntry(path);
      const audio = entry?.prototypeAudio?.cloneNode?.(true) || new Audio(path);
      audio.volume = getEffectiveVfxVolume(vol);
      activeAudio = audio;
      markAudioCacheUsage(entry, { played: true });
      audio.play().catch(() => {});
    } catch (_) {}
  }

  function getCastSoundPool(unit) {
    return CAST_SOUND_VARIANTS[unit?.role] || CAST_SOUND_VARIANTS.warrior;
  }

  function getAbilitySoundPath(caster, spell) {
    if (caster?.role === "shadow_orc") {
      if (isAutoAttack(spell)) return ROLE_HIT_SOUND.shadow_orc || `${SND}/aa.wav`;
      return rand(getCastSoundPool(caster));
    }
    if (isAutoAttack(spell)) return `${SND}/aa.wav`;
    return SPELL_SOUND_BY_KEY[spell?.key] || rand(getCastSoundPool(caster));
  }

  function getAbilitySoundVolume(spell) {
    return isAutoAttack(spell) ? 0.24 : 0.45;
  }

  function playBackgroundMusic(path, { volume = 0.12, loop = true, mode = null, onEnded = null } = {}) {
    if (!musicUnlocked || !path) return;
    if (ambienceAudio && currentMusicPath === path && currentMusicMode === mode && !ambienceAudio.paused) return;
    stopAmbience();
    try {
      const cacheEntry = getOrCreateMusicEntry(path, volume);
      ambienceAudio = new Audio(path);
      ambienceAudio.dataset.baseVolume = String(volume);
      ambienceAudio.volume = getEffectiveMusicVolume(volume);
      ambienceAudio.loop = loop;
      ambienceAudio.onended = onEnded || null;
      currentMusicPath = path;
      currentMusicMode = mode;
      if (cacheEntry) {
        cacheEntry.lastStartedAt = Date.now();
        cacheEntry.playCount = (cacheEntry.playCount || 0) + 1;
      }
      ambienceAudio.play().catch(() => {});
    } catch (_) {}
  }

  function stopAmbience() {
    if (!ambienceAudio) {
      currentMusicPath = "";
      currentMusicMode = null;
      return;
    }
    try {
      ambienceAudio.onended = null;
      ambienceAudio.pause();
    } catch (_) {}
    ambienceAudio = null;
    currentMusicPath = "";
    currentMusicMode = null;
  }

  function startMenuMusic(force = false) {
    const track = getCurrentMenuTrack();
    if (!musicUnlocked || !track) return;
    if (!force && currentMusicMode === "menu" && ambienceAudio && !ambienceAudio.paused && currentMusicPath === track.path) return;
    playBackgroundMusic(track.path, { volume: track.baseVolume, loop: true, mode: "menu" });
  }

  function playNextCombatTrack(force = false) {
    if (!musicUnlocked || !COMBAT_MUSIC_IDS.length) return;
    if (!force && currentMusicMode === "combat" && ambienceAudio && !ambienceAudio.paused) return;
    const track = getCurrentCombatTrack();
    if (!track) return;
    combatTrackIndex = (combatTrackIndex + 1) % COMBAT_MUSIC_IDS.length;
    playBackgroundMusic(track.path, {
      volume: track.baseVolume,
      loop: false,
      mode: "combat",
      onEnded: () => {
        if (currentMusicMode === "combat" && currentGameMusicSelection === "auto_combat") playNextCombatTrack(true);
      },
    });
  }

  function startSelectedGameMusic(force = false) {
    if (currentGameMusicSelection === "auto_combat") {
      playNextCombatTrack(force);
      return;
    }
    const track = getMusicTrackById(currentGameMusicSelection);
    if (!track) return;
    playBackgroundMusic(track.path, {
      volume: track.baseVolume,
      loop: true,
      mode: "combat",
    });
  }

  function startAmbience(force = false) {
    startSelectedGameMusic(force);
  }

  function syncBackgroundMusic(force = false) {
    if (gameStarted || document.getElementById("mainApp").classList.contains("visible")) startAmbience(force);
    else startMenuMusic(force);
  }

  function unlockMusic() {
    if (musicUnlocked) return;
    musicUnlocked = true;
    syncBackgroundMusic(true);
  }

  global.__pentaAudioBridge = {
    initUI() {
      loadAudioPrefs();
      populateMusicTrackOptions();
      updateAudioUI();
    },
    isPanelOpen() { return audioControlEl.classList.contains("open"); },
    isMusicMuted() { return musicMuted; },
    isVfxMuted() { return vfxMuted; },
    getMusicVolume() { return musicVolume; },
    getVfxVolume() { return vfxVolume; },
    getTrackSelection() { return currentGameMusicSelection; },
    getAudioCacheSnapshot() { return getAudioCacheSnapshot(); },
    unlockMusic() { unlockMusic(); },
    togglePanel() { audioControlEl.classList.toggle("open"); },
    closePanel() { audioControlEl.classList.remove("open"); },
    toggleMusicMuted() {
      musicMuted = !musicMuted;
      applyCurrentMusicVolume();
      if (!musicMuted && musicUnlocked && (!ambienceAudio || ambienceAudio.paused)) {
        syncBackgroundMusic(true);
      }
      saveAudioPrefs();
      updateAudioUI();
    },
    toggleVfxMuted() {
      vfxMuted = !vfxMuted;
      saveAudioPrefs();
      updateAudioUI();
    },
    setMusicVolume(value) {
      musicVolume = Math.max(0, Math.min(1, Number(value) / 100));
      applyCurrentMusicVolume();
      if (musicUnlocked && musicVolume > 0 && !musicMuted && (!ambienceAudio || ambienceAudio.paused)) {
        syncBackgroundMusic(true);
      }
      saveAudioPrefs();
      updateAudioUI();
    },
    setVfxVolume(value) {
      vfxVolume = Math.max(0, Math.min(1, Number(value) / 100));
      saveAudioPrefs();
      updateAudioUI();
    },
    setTrackSelection(value) {
      currentGameMusicSelection = value || "auto_combat";
      if (gameStarted || document.getElementById("mainApp").classList.contains("visible")) syncBackgroundMusic(true);
      saveAudioPrefs();
      updateAudioUI();
    },
  };

  Object.assign(global, {
    applyCurrentMusicVolume,
    getAbilitySoundPath,
    getAbilitySoundVolume,
    getAudioCacheSnapshot,
    getCastSoundPool,
    getCurrentCombatTrack,
    getCurrentMenuTrack,
    getEffectiveMusicVolume,
    getEffectiveVfxVolume,
    getMusicTrackById,
    playAudio,
    playBackgroundMusic,
    playNextCombatTrack,
    populateMusicTrackOptions,
    startAmbience,
    startMenuMusic,
    startSelectedGameMusic,
    stopAmbience,
    syncBackgroundMusic,
    unlockMusic,
    updateAudioUI,
  });

  global.PentaRuntimeAudio = {
    applyCurrentMusicVolume,
    getAbilitySoundPath,
    getAbilitySoundVolume,
    getAudioCacheSnapshot,
    getCastSoundPool,
    getCurrentCombatTrack,
    getCurrentMenuTrack,
    getEffectiveMusicVolume,
    getEffectiveVfxVolume,
    getMusicTrackById,
    playAudio,
    playBackgroundMusic,
    playNextCombatTrack,
    populateMusicTrackOptions,
    startAmbience,
    startMenuMusic,
    startSelectedGameMusic,
    stopAmbience,
    syncBackgroundMusic,
    unlockMusic,
    updateAudioUI,
  };
})(window);
