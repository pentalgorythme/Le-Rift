(function attachPentaGame(global) {
  function createGameController({ state, dom }) {
    const createBoardSystemController = global.PentaBoardSystem?.createBoardSystemController;
    const createRenderSystemController = global.PentaRenderSystem?.createRenderSystemController;
    const createBattleUiController = global.PentaBattleUi?.createBattleUiController;
    const createCombatUiController = global.PentaCombatUi?.createCombatUiController;
    const createTurnSystemController = global.PentaTurnSystem?.createTurnSystemController;
    const createCombatSystemController = global.PentaCombatSystem?.createCombatSystemController;
    const createInputController = global.PentaInputSystem?.createInputController;

    let initialized = false;
    let controllers = {
      battleUiController: null,
      boardController: null,
      combatController: null,
      combatUiController: null,
      inputController: null,
      renderController: null,
      turnController: null,
    };

    function exposeControllers() {
      global.__pentaBoardController = controllers.boardController;
      global.__pentaRenderController = controllers.renderController;
      global.__pentaBattleUiController = controllers.battleUiController;
      global.__pentaCombatUiController = controllers.combatUiController;
      global.__pentaTurnController = controllers.turnController;
      global.__pentaCombatController = controllers.combatController;
      global.__pentaInputController = controllers.inputController;
    }

    function safeCreate(label, factory) {
      try {
        return factory();
      } catch (error) {
        console.error(`[PENTA] ${label} init failed`, error);
        return null;
      }
    }

    function init() {
      if (initialized) {
        return controllers;
      }

      controllers.boardController = typeof createBoardSystemController === "function"
        ? safeCreate("board-system", () => createBoardSystemController({
            dom,
            bridge: global.__pentaBoardBridge,
          }))
        : null;

      controllers.renderController = typeof createRenderSystemController === "function"
        ? safeCreate("render-system", () => createRenderSystemController({
            bridge: global.__pentaRenderBridge,
          }))
        : null;

      controllers.battleUiController = typeof createBattleUiController === "function"
        ? safeCreate("battle-ui", () => createBattleUiController({
            dom,
            bridge: global.__pentaBattleUiBridge,
          }))
        : null;

      controllers.combatUiController = typeof createCombatUiController === "function"
        ? safeCreate("combat-ui", () => createCombatUiController({
            dom,
            bridge: global.__pentaCombatUiBridge,
          }))
        : null;

      controllers.turnController = typeof createTurnSystemController === "function"
        ? safeCreate("turn-system", () => createTurnSystemController({
            bridge: global.__pentaTurnBridge,
          }))
        : null;

      controllers.combatController = typeof createCombatSystemController === "function"
        ? safeCreate("combat-system", () => createCombatSystemController({
            bridge: global.__pentaCombatBridge,
            ui: controllers.combatUiController,
          }))
        : null;

      controllers.inputController = typeof createInputController === "function"
        ? safeCreate("input-system", () => createInputController({
            dom,
            state,
          }))
        : null;

      exposeControllers();
      safeCreate("input-system runtime bootstrap", () => controllers.inputController?.init?.());
      initialized = true;
      return controllers;
    }

    function startRun() {
      init();
      try {
        if (typeof global.startGame === "function") {
          global.startGame();
        }
      } catch (error) {
        console.error("[PENTA] startGame failed", error);
        try {
          global.addLog?.(`Echec au lancement: ${error?.message || "erreur inconnue"}`, "important");
        } catch (_) {}
      }
      try {
        if (typeof global.startAmbience === "function") {
          global.startAmbience();
        }
      } catch (error) {
        console.error("[PENTA] startAmbience failed", error);
      }
    }

    function getControllers() {
      return controllers;
    }

    return {
      getControllers,
      init,
      startRun,
    };
  }

  global.PentaGame = {
    createGameController,
  };
})(window);
