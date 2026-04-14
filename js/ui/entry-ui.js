(function attachPentaEntryUi(global) {
  const WELCOME_STORAGE_KEY = "penta_rift_welcome_seen";

  function getStorageSafe(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function setStorageSafe(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function createEntryUiController({ dom, callbacks = {} }) {
    const {
      entryScreen,
      mainApp,
      entryNotice,
      entryNoticeTitle,
      entryNoticeBody,
      entryNoticeBtn,
    } = dom;
    const { resetSelection = () => {} } = callbacks;

    let bound = false;

    function closeEntryNotice() {
      entryNotice?.classList.remove("visible");
    }

    function openEntryNotice(kind = "welcome") {
      const isDefeat = kind === "defeat";
      if (entryNoticeTitle) {
        entryNoticeTitle.textContent = isDefeat ? "C'etait bien, mais tu peux faire mieux !" : "Bienvenue dans PENTA-TACTIQUE";
      }
      if (entryNoticeBody) {
        entryNoticeBody.textContent = isDefeat
          ? "Encore merci d'essayer Penta."
          : "Essayez de vous rendre le plus loin dans le Rift !\nQuelle équipe vous permettra d'y arriver?\nMerci d'avoir essayé !";
      }
      if (entryNoticeBtn) {
        entryNoticeBtn.textContent = isDefeat ? "Retour au Rift" : "Commencer";
      }
      entryNotice?.classList.add("visible");
      if (kind === "welcome") {
        setStorageSafe(WELCOME_STORAGE_KEY, "1");
      }
    }

    function maybeShowWelcomeNotice() {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("welcome") === "1") {
          openEntryNotice("welcome");
          if (window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`);
          }
          return;
        }
      } catch (_) {}

      if (getStorageSafe(WELCOME_STORAGE_KEY) === "1") {
        return;
      }

      openEntryNotice("welcome");
    }

    function hideLobby() {
      closeEntryNotice();
      if (entryScreen) {
        entryScreen.style.display = "none";
      }
      mainApp?.classList.add("visible");
    }

    function showLobby({ noticeKind = null } = {}) {
      mainApp?.classList.remove("visible");
      if (entryScreen) {
        entryScreen.style.display = "flex";
      }
      resetSelection();
      if (noticeKind) {
        openEntryNotice(noticeKind);
      } else {
        closeEntryNotice();
      }
    }

    function bindEvents() {
      if (bound) return;
      bound = true;
      entryNoticeBtn?.addEventListener("click", closeEntryNotice);
    }

    function init() {
      bindEvents();
      maybeShowWelcomeNotice();
    }

    return {
      closeEntryNotice,
      hideLobby,
      init,
      maybeShowWelcomeNotice,
      openEntryNotice,
      showLobby,
    };
  }

  global.PentaEntryUi = {
    createEntryUiController,
  };
})(window);
