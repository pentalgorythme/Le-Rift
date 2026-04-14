(function attachPentaCoreState(global) {
  const INITIAL_BOARD_STATE = Object.freeze({
    width: 20,
    height: 20,
    cellSizeIndex: 2,
    currentHeroSpawnPoints: [],
    canvasLastMetrics: null,
    treeWindRaf: 0,
    cameraPan: null,
    suppressClickUntil: 0,
    actionBoardGesture: null,
  });

  function createBoardState() {
    return {
      width: INITIAL_BOARD_STATE.width,
      height: INITIAL_BOARD_STATE.height,
      cellSizeIndex: INITIAL_BOARD_STATE.cellSizeIndex,
      currentHeroSpawnPoints: [],
      canvasLastMetrics: null,
      treeWindRaf: 0,
      cameraPan: null,
      suppressClickUntil: 0,
      actionBoardGesture: null,
    };
  }

  function createMapState() {
    return {
      activeChunkData: null,
      terrainMap: null,
      props: [],
      blockedCells: new Set(),
      sightBlockedCells: new Set(),
      maxHeight: 0,
      iso: null,
      label: "",
      manifest: null,
      meta: null,
      spawnZones: { heroes: [], mobs: [] },
      propImageCache: new Map(),
    };
  }

  function createLobbyState() {
    return {
      selectedHeroes: [],
      maxSelectedHeroes: 3,
      entryNoticeKind: null,
      readyPlayerIds: [],
      lockedHeroIds: [],
    };
  }

  function createRunState() {
    return {
      units: [],
      walls: [],
      iceZones: [],
      deadMarkers: [],
      selectedUnitId: null,
      currentTurnIndex: 0,
      gameStarted: false,
      roundNumber: 1,
      waveNumber: 1,
      waveRoundNumber: 1,
      selectedSpellIndex: null,
      turnOrderIds: [],
      isAnimating: false,
      mobsActing: false,
      totalKills: 0,
      totalTurns: 0,
      heroRunStats: new Map(),
      lastMobKillHeroId: null,
      fallenHeroes: [],
      resurrectionChargesUsed: 0,
      wavePrepActive: false,
      pendingCombatTurnOrderIds: [],
      deploymentPhase: false,
      firstWaveLaunching: false,
      waveConfigs: new Map(),
      mapObjects: [],
      waveSpawnPlans: [],
      spawnedUniqueObjects: new Map(),
    };
  }

  function createUiState() {
    return {
      activeHitVfx: [],
      activeTileVfx: [],
      hoveredUnitId: null,
      hoveredTopbarUnitId: null,
      hoveredActionBoardIndex: null,
      hoveredSpellCell: null,
      showPropBlockedTiles: false,
      lastTopbarFocusId: null,
      unitRenderEls: new Map(),
      deadMarkerEls: new Map(),
      overlays: {
        guideOpen: false,
        lobbyConfirmOpen: false,
        audioPanelOpen: false,
      },
    };
  }

  function createAudioState() {
    return {
      activeAudio: null,
      ambienceAudio: null,
      musicUnlocked: false,
      currentMusicMode: null,
      currentMusicPath: "",
      combatTrackIndex: 0,
      currentGameMusicSelection: "auto_combat",
      musicMuted: false,
      vfxMuted: false,
      musicVolume: 1,
      vfxVolume: 1,
    };
  }

  function createSessionState() {
    return {
      mode: "local",
      authority: "client",
      lifecycle: "lobby",
      activeRunId: null,
      lastCommandSeq: 0,
      commandLog: [],
      eventLog: [],
      transport: {
        connected: false,
        roomId: null,
        playerId: null,
        latencyMs: null,
      },
    };
  }

  function createAppState() {
    return {
      board: createBoardState(),
      map: createMapState(),
      lobby: createLobbyState(),
      run: createRunState(),
      ui: createUiState(),
      audio: createAudioState(),
      session: createSessionState(),
    };
  }

  function resetLobbyState(appState) {
    const target = appState || state;
    const nextLobby = createLobbyState();
    Object.keys(nextLobby).forEach((key) => {
      target.lobby[key] = nextLobby[key];
    });
  }

  function resetRunState(appState) {
    const target = appState || state;
    const nextRun = createRunState();
    const nextBoard = createBoardState();
    const nextUi = createUiState();
    const nextAudio = createAudioState();

    Object.keys(nextRun).forEach((key) => {
      target.run[key] = nextRun[key];
    });

    Object.keys(nextBoard).forEach((key) => {
      target.board[key] = nextBoard[key];
    });

    Object.keys(nextUi).forEach((key) => {
      target.ui[key] = nextUi[key];
    });

    Object.keys(nextAudio).forEach((key) => {
      target.audio[key] = nextAudio[key];
    });

    target.session.lifecycle = "lobby";
    target.session.activeRunId = null;
  }

  const state = createAppState();

  global.PentaCoreState = {
    INITIAL_BOARD_STATE,
    createAppState,
    createAudioState,
    createBoardState,
    createLobbyState,
    createMapState,
    createRunState,
    createSessionState,
    createUiState,
    resetLobbyState,
    resetRunState,
    state,
  };
})(window);
