(function attachPentaOverlays(global) {
  function createOverlaysController({ state, dom, callbacks = {} }) {
    const {
      entryGuideBtn,
      guideBtn,
      guideCloseBtn,
      guideOverlay,
      lobbyBtn,
      lobbyConfirmOverlay,
      lobbyConfirmCancelBtn,
      lobbyConfirmOkBtn,
    } = dom;
    const { onLobbyConfirm = () => {} } = callbacks;
    const overlaysState = state?.ui?.overlays || null;

    let bound = false;

    function openGuide() {
      guideOverlay?.classList.add("visible");
      if (overlaysState) overlaysState.guideOpen = true;
    }

    function closeGuide() {
      guideOverlay?.classList.remove("visible");
      if (overlaysState) overlaysState.guideOpen = false;
    }

    function openLobbyConfirm() {
      lobbyConfirmOverlay?.classList.add("visible");
      if (overlaysState) overlaysState.lobbyConfirmOpen = true;
    }

    function closeLobbyConfirm() {
      lobbyConfirmOverlay?.classList.remove("visible");
      if (overlaysState) overlaysState.lobbyConfirmOpen = false;
    }

    function bindEvents() {
      if (bound) return;
      bound = true;

      entryGuideBtn?.addEventListener("click", openGuide);
      guideBtn?.addEventListener("click", openGuide);
      guideCloseBtn?.addEventListener("click", closeGuide);
      guideOverlay?.addEventListener("click", (event) => {
        if (event.target === guideOverlay) {
          closeGuide();
        }
      });

      lobbyBtn?.addEventListener("click", openLobbyConfirm);
      lobbyConfirmCancelBtn?.addEventListener("click", closeLobbyConfirm);
      lobbyConfirmOkBtn?.addEventListener("click", () => {
        closeLobbyConfirm();
        onLobbyConfirm();
      });
      lobbyConfirmOverlay?.addEventListener("click", (event) => {
        if (event.target === lobbyConfirmOverlay) {
          closeLobbyConfirm();
        }
      });
    }

    function init() {
      bindEvents();
    }

    return {
      closeGuide,
      closeLobbyConfirm,
      init,
      openGuide,
      openLobbyConfirm,
    };
  }

  global.PentaOverlays = {
    createOverlaysController,
  };
})(window);
