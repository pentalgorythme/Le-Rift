(function bootPentaLobby(global) {
  const state = global.PentaCoreState?.state;
  const dom = global.PentaDom?.dom;
  const createLobbyController = global.PentaLobby?.createLobbyController;
  const createSessionController = global.PentaSession?.createSessionController;
  const createEntryUiController = global.PentaEntryUi?.createEntryUiController;
  const createOverlaysController = global.PentaOverlays?.createOverlaysController;
  const createAudioControlsController = global.PentaAudioControls?.createAudioControlsController;
  const createGameController = global.PentaGame?.createGameController;

  if (!state || !dom || typeof createLobbyController !== "function" || typeof createSessionController !== "function" || typeof createEntryUiController !== "function") {
    console.error("PENTA lobby bootstrap failed");
    return;
  }

  const lobbyController = createLobbyController({
    state,
    dom,
  });

  const entryUiController = createEntryUiController({
    dom,
    callbacks: {
      resetSelection: () => lobbyController.resetSelection(),
    },
  });

  const sessionController = createSessionController({
    state,
    actions: {
      startRun() {
        entryUiController.hideLobby();
        gameController?.startRun?.();
      },
      showLobby(options) {
        entryUiController.showLobby(options);
      },
    },
  });

  const overlaysController = typeof createOverlaysController === "function"
    ? createOverlaysController({
        state,
        dom,
        callbacks: {
          onLobbyConfirm: () => {
            if (typeof global.returnToLobby === "function") {
              global.returnToLobby();
            }
          },
        },
      })
    : null;

  const audioControlsController = typeof createAudioControlsController === "function"
    ? createAudioControlsController({
        state,
        dom,
        bridge: global.__pentaAudioBridge,
      })
    : null;

  const gameController = typeof createGameController === "function"
    ? createGameController({
        state,
        dom,
      })
    : null;

  global.__pentaAppState = state;
  global.__pentaDom = dom;
  global.__pentaOverlaysController = overlaysController;
  global.__pentaEntryController = entryUiController;
  global.__pentaLobbyController = lobbyController;
  global.__pentaSessionController = sessionController;
  global.__pentaGameController = gameController;

  lobbyController.setStartHandler((selectedHeroes) => {
    sessionController.requestStartFromLobby(selectedHeroes);
  });

  lobbyController.initLobby();
  entryUiController.init();
  overlaysController?.init?.();
  audioControlsController?.init?.();
  global.setTimeout(() => {
    try {
      global.applyHeroCardSpellTooltips?.();
      global.updatePropVisionUI?.();
      global.applyActionBoardLayout?.(global.loadActionBoardLayout?.(), { persist: false });
      global.applyBoardCSS?.();
      global.createBoard?.();
      global.tryAutoLoadChunk?.();
    } catch (error) {
      console.error("[PENTA] Background shell bootstrap failed", error);
    }
  }, 0);
})(window);
