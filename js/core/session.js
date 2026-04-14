(function attachPentaSession(global) {
  const SESSION_LOG_LIMIT = 80;

  function pushLogEntry(target, entry) {
    target.push(entry);
    if (target.length > SESSION_LOG_LIMIT) {
      target.splice(0, target.length - SESSION_LOG_LIMIT);
    }
  }

  function clonePayload(payload) {
    if (!payload || typeof payload !== "object") return payload ?? null;
    return JSON.parse(JSON.stringify(payload));
  }

  function createSessionController({ state, actions = {} }) {
    const sessionState = state.session;
    const createSnapshot = global.PentaSnapshot?.createReplicableSnapshot;

    function nextSeq() {
      sessionState.lastCommandSeq = (sessionState.lastCommandSeq || 0) + 1;
      return sessionState.lastCommandSeq;
    }

    function recordCommand(type, payload = null) {
      const entry = {
        seq: nextSeq(),
        type,
        payload: clonePayload(payload),
        at: new Date().toISOString(),
      };
      pushLogEntry(sessionState.commandLog, entry);
      return entry;
    }

    function recordEvent(type, payload = null) {
      const entry = {
        seq: nextSeq(),
        type,
        payload: clonePayload(payload),
        at: new Date().toISOString(),
      };
      pushLogEntry(sessionState.eventLog, entry);
      return entry;
    }

    function setLifecycle(lifecycle, payload = null) {
      sessionState.lifecycle = lifecycle;
      recordEvent("session.lifecycle_changed", { lifecycle, ...(payload || {}) });
    }

    function requestStartFromLobby(selectedHeroes) {
      const resolvedHeroes = Array.isArray(selectedHeroes)
        ? selectedHeroes.slice()
        : state.lobby.selectedHeroes.slice();

      recordCommand("session.start_local_run_requested", { selectedHeroes: resolvedHeroes });

      if (resolvedHeroes.length !== state.lobby.maxSelectedHeroes) {
        recordEvent("session.start_local_run_rejected", {
          reason: "invalid_hero_count",
          selectedHeroes: resolvedHeroes,
          requiredHeroCount: state.lobby.maxSelectedHeroes,
        });
        return false;
      }

      const runId = `run_${Date.now()}`;
      sessionState.activeRunId = runId;
      setLifecycle("booting_run", { runId, selectedHeroes: resolvedHeroes });

      try {
        actions.startRun?.(resolvedHeroes);
      } catch (error) {
        sessionState.activeRunId = null;
        setLifecycle("lobby", { bootFailed: true });
        recordEvent("session.start_local_run_failed", {
          selectedHeroes: resolvedHeroes,
          message: error?.message || "unknown_error",
        });
        throw error;
      }

      setLifecycle("in_run", { runId });
      recordEvent("session.run_started", { runId, selectedHeroes: resolvedHeroes });
      return true;
    }

    function returnToLobby({ noticeKind = null, cleanup = null, reason = "player_exit" } = {}) {
      const activeRunId = sessionState.activeRunId;
      recordCommand("session.return_to_lobby_requested", { noticeKind, reason, runId: activeRunId });

      if (typeof cleanup === "function") {
        cleanup();
      }

      sessionState.activeRunId = null;
      setLifecycle("lobby", { noticeKind, reason });
      actions.showLobby?.({ noticeKind });
      recordEvent("session.returned_to_lobby", { noticeKind, reason, runId: activeRunId });
    }

    function syncReturnToLobby(noticeKind) {
      const runId = sessionState.activeRunId;
      sessionState.activeRunId = null;
      setLifecycle("lobby", { noticeKind, runId });
      recordEvent("session.returned_to_lobby", { noticeKind, runId });
    }

    return {
      createSnapshot: () => (typeof createSnapshot === "function" ? createSnapshot(state) : null),
      recordCommand,
      recordEvent,
      requestStartFromLobby,
      returnToLobby,
      setLifecycle,
      syncReturnToLobby,
    };
  }

  global.PentaSession = {
    createSessionController,
  };
})(window);
