(function attachPentaAudioControls(global) {
  function createAudioControlsController({ state, dom, bridge }) {
    const {
      audioControl,
      audioBtn,
      audioPanel,
      musicToggleBtn,
      vfxToggleBtn,
      musicSlider,
      vfxSlider,
      musicTrackSelect,
    } = dom;
    const audioState = state?.audio || null;
    const overlaysState = state?.ui?.overlays || null;

    let bound = false;

    function syncStateFromBridge() {
      if (!audioState || !bridge) return;
      audioState.musicMuted = !!bridge.isMusicMuted?.();
      audioState.vfxMuted = !!bridge.isVfxMuted?.();
      audioState.musicVolume = typeof bridge.getMusicVolume === "function" ? bridge.getMusicVolume() : audioState.musicVolume;
      audioState.vfxVolume = typeof bridge.getVfxVolume === "function" ? bridge.getVfxVolume() : audioState.vfxVolume;
      audioState.currentGameMusicSelection = typeof bridge.getTrackSelection === "function"
        ? bridge.getTrackSelection()
        : audioState.currentGameMusicSelection;
      if (overlaysState) {
        overlaysState.audioPanelOpen = !!bridge.isPanelOpen?.();
      }
    }

    function bindEvents() {
      if (bound || !bridge) return;
      bound = true;

      document.addEventListener("click", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
      }, { once: true });
      document.addEventListener("keydown", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
      }, { once: true });

      audioBtn?.addEventListener("click", (event) => {
        event.stopPropagation();
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
        bridge.togglePanel?.();
        syncStateFromBridge();
      });

      audioPanel?.addEventListener("click", (event) => event.stopPropagation());

      musicToggleBtn?.addEventListener("click", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
        bridge.toggleMusicMuted?.();
        syncStateFromBridge();
      });
      vfxToggleBtn?.addEventListener("click", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
        bridge.toggleVfxMuted?.();
        syncStateFromBridge();
      });

      musicSlider?.addEventListener("input", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
        bridge.setMusicVolume?.(musicSlider.value);
        syncStateFromBridge();
      });

      vfxSlider?.addEventListener("input", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
        bridge.setVfxVolume?.(vfxSlider.value);
        syncStateFromBridge();
      });

      musicTrackSelect?.addEventListener("change", () => {
        bridge.unlockMusic?.();
        if (audioState) audioState.musicUnlocked = true;
        bridge.setTrackSelection?.(musicTrackSelect.value);
        syncStateFromBridge();
      });

      document.addEventListener("click", (event) => {
        if (!audioControl?.contains(event.target)) {
          bridge.closePanel?.();
          syncStateFromBridge();
        }
      });
    }

    function init() {
      bridge?.initUI?.();
      syncStateFromBridge();
      bindEvents();
    }

    return {
      init,
    };
  }

  global.PentaAudioControls = {
    createAudioControlsController,
  };
})(window);
