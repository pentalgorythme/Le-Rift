(function attachPentaCombatUi(global) {
  function createCombatUiController({ dom, bridge }) {
    const {
      aiOverlay,
      resurrectionPanel,
      resurrectionDesc,
      resurrectionChoices,
      combatResOverlay,
      combatResDesc,
      combatResChoices,
      gameOverScreen,
      goWaveText,
      goWaveNum,
      goTurnNum,
      goKillNum,
      goBreakdown,
      goBreakdownTable,
      goScoreboard,
      goPlayerName,
      goSubmitScoreBtn,
      goScoreStatus,
      goScoreboardTable,
      healScreen,
      healCards,
    } = dom;

    let currentScorePayload = null;
    let scoreSubmitted = false;
    let scoreBindingsReady = false;

    function renderScoreStatus(text, tone = "") {
      if (!goScoreStatus) return;
      goScoreStatus.textContent = text || "";
      goScoreStatus.dataset.tone = tone || "";
    }

    function renderLeaderboardRows(entries = []) {
      if (!goScoreboardTable) return;
      if (!entries.length) {
        goScoreboardTable.innerHTML = `<div class="go-score-empty">Aucun score enregistré pour le moment.</div>`;
        return;
      }
      const renderHeroIcons = (heroes = []) => {
        if (!heroes.length) return "—";
        return `<div class="score-hero-icons">${
          heroes.map((role) => {
            const label = bridge.getRoleName?.(role) || role;
            const src = bridge.getUnitImgSrc?.(role) || "";
            return `<div class="score-hero-icon" title="${label}" aria-label="${label}"><img src="${src}" alt="${label}" data-role="${role}"></div>`;
          }).join("")
        }</div>`;
      };
      goScoreboardTable.innerHTML = `<table class="go-table go-score-table"><thead><tr><th>#</th><th>Pseudo</th><th>Score</th><th>Vague</th><th>Héros joués</th></tr></thead><tbody>${
        entries.map((entry, index) => `<tr>
          <td>${index + 1}</td>
          <td>${entry.playerName}</td>
          <td>${entry.score}</td>
          <td>${entry.wave}</td>
          <td>${renderHeroIcons(entry.heroes || [])}</td>
        </tr>`).join("")
      }</tbody></table>`;
      goScoreboardTable.querySelectorAll("img").forEach((img) => {
        const role = img.dataset.role || null;
        bridge.applyImgFallback?.(img, role ? bridge.getUnitImgFallback?.(role) : null);
      });
    }

    async function refreshLeaderboard() {
      if (!goScoreboardTable) return;
      goScoreboardTable.innerHTML = `<div class="go-score-empty">Chargement du classement…</div>`;
      try {
        const data = await global.PentaScoreboard?.fetchLeaderboard?.(10);
        renderLeaderboardRows(data?.entries || []);
        if (!scoreSubmitted && !(goPlayerName?.value || "").trim()) {
          renderScoreStatus("Entre un pseudo puis envoie ton score.", "");
        }
      } catch (error) {
        renderScoreStatus("Classement indisponible pour le moment.", "warn");
        goScoreboardTable.innerHTML = `<div class="go-score-empty">Le service de classement n'est pas encore connecté.</div>`;
      }
    }

    async function submitCurrentScore() {
      if (!currentScorePayload || !global.PentaScoreboard?.submitRunScore) return;
      const playerName = goPlayerName?.value || "";
      renderScoreStatus("Envoi du score…", "");
      try {
        const result = await global.PentaScoreboard.submitRunScore(currentScorePayload, playerName);
        scoreSubmitted = true;
        if (goPlayerName) goPlayerName.value = global.PentaScoreboard.getSavedPlayerName?.() || goPlayerName.value;
        renderScoreStatus(result?.created ? "Score enregistré dans le classement." : "Score mis à jour.", "ok");
        await refreshLeaderboard();
      } catch (error) {
        renderScoreStatus(error?.message || "Impossible d'envoyer le score.", "warn");
      }
    }

    function ensureScoreboardBindings() {
      if (scoreBindingsReady) return;
      scoreBindingsReady = true;
      goSubmitScoreBtn?.addEventListener("click", () => {
        submitCurrentScore();
      });
      goPlayerName?.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          submitCurrentScore();
        }
      });
    }

    function isHealScreenVisible() {
      return !!healScreen?.classList.contains("visible");
    }

    function isCombatResurrectionOpen() {
      return !!combatResOverlay?.classList.contains("visible");
    }

    function setAiOverlayVisible(visible) {
      aiOverlay?.classList.toggle("show", !!visible);
    }

    function setCombatResurrectionOverlayVisible(visible) {
      combatResOverlay?.classList.toggle("visible", !!visible);
    }

    function renderCombatResurrectionOverlay({ charges, fallenHeroes, onRevive }) {
      if (!combatResChoices || !combatResDesc) return;
      combatResChoices.innerHTML = "";

      if (charges <= 0) {
        combatResDesc.textContent = "Aucune charge disponible. Vous gagnez 1 charge toutes les 5 vagues.";
        return;
      }

      if (!fallenHeroes.length) {
        combatResDesc.textContent = `${charges} charge(s) en réserve. Aucun héros n'est tombé pour l'instant.`;
        return;
      }

      combatResDesc.textContent = `${charges} charge(s) disponible(s). La résurrection est instantanée et ne consomme pas d'action. Le héros revient sur sa case de mort, ou sur une case adjacente libre si elle est occupée.`;
      fallenHeroes.forEach((fallen) => {
        const btn = document.createElement("button");
        const deathInfo = Number.isInteger(fallen.deathX) && Number.isInteger(fallen.deathY)
          ? `Retour près de ${fallen.deathX + 1},${fallen.deathY + 1}`
          : "Retour au point de secours";
        btn.className = "resurrection-btn";
        btn.type = "button";
        btn.innerHTML = `<div class="name">${bridge.getRoleName?.(fallen.role) || fallen.role}</div><div class="meta">50% PV · ${deathInfo}</div>`;
        btn.addEventListener("click", () => onRevive?.(fallen.id));
        combatResChoices.appendChild(btn);
      });
    }

    function showGameOverScreen({ waveNumber, totalTurns, totalKills, rows }) {
      if (!gameOverScreen || !goWaveText || !goWaveNum || !goTurnNum || !goKillNum || !goBreakdown || !goBreakdownTable) return;
      ensureScoreboardBindings();

      goWaveText.textContent = `Vague ${waveNumber} atteinte`;
      goWaveNum.textContent = waveNumber;
      goTurnNum.textContent = totalTurns;
      goKillNum.textContent = totalKills;
      currentScorePayload = global.PentaScoreboard?.buildRunPayload?.({ waveNumber, totalTurns, totalKills, rows }) || null;
      scoreSubmitted = false;

      if (rows.length) {
        goBreakdown.hidden = false;
        goBreakdownTable.innerHTML = `<table class="go-table"><thead><tr><th>Héros</th><th>Dégâts infligés</th><th>Dégâts subis</th><th>Kills</th></tr></thead><tbody>${
          rows.map((row) => `<tr>
            <td class="go-hero-cell"><div class="go-hero-face"><img src="${bridge.getUnitImgSrc?.(row.role) || ""}" alt="${bridge.getRoleName?.(row.role) || row.role}" data-role="${row.role}"></div><span>${bridge.getRoleName?.(row.role) || row.role}</span></td>
            <td>${row.damageDealt}</td>
            <td>${row.damageTaken}</td>
            <td>${row.kills}</td>
          </tr>`).join("")
        }</tbody></table>`;
        goBreakdownTable.querySelectorAll("img").forEach((img) => {
          const role = img.dataset.role || null;
          bridge.applyImgFallback?.(img, role ? bridge.getUnitImgFallback?.(role) : null);
        });
      } else {
        goBreakdown.hidden = true;
        goBreakdownTable.innerHTML = "";
      }

      if (goScoreboard) {
        goScoreboard.hidden = false;
        if (goPlayerName) goPlayerName.value = global.PentaScoreboard?.getSavedPlayerName?.() || "";
        if (currentScorePayload?.score != null) {
          renderScoreStatus(`Score calculé: ${currentScorePayload.score}`, "");
        } else {
          renderScoreStatus("Le score n'a pas pu être calculé.", "warn");
        }
        refreshLeaderboard();
      }

      setTimeout(() => gameOverScreen.classList.add("visible"), 600);
    }

    function showHealScreen({ heroes, earnedCharges, availableCharges }) {
      if (!healCards || !healScreen || !resurrectionPanel || !resurrectionDesc || !resurrectionChoices) return;

      healCards.innerHTML = "";
      heroes.forEach((unit) => {
        const card = document.createElement("div");
        const pct = Math.round((unit.hp / unit.maxHp) * 100);
        card.className = "heal-card";
        card.innerHTML = `<div class="h-name">${bridge.getRoleName?.(unit.role) || unit.role}</div><div class="h-hp">${unit.hp} / ${unit.maxHp} PV</div><div class="h-bar"><div class="h-fill" style="width:${pct}%"></div></div>`;
        healCards.appendChild(card);
      });

      resurrectionPanel.classList.toggle("visible", earnedCharges > 0);
      resurrectionChoices.innerHTML = "";
      if (earnedCharges > 0) {
        resurrectionDesc.textContent = availableCharges > 0
          ? `${availableCharges} charge(s) en réserve. La résurrection se déclenche désormais en plein combat via le bouton REZ.`
          : "Toutes les charges disponibles ont été utilisées. Prochaine charge à la prochaine vague multiple de 5.";
      }

      healScreen.classList.add("visible");
    }

    return {
      isCombatResurrectionOpen,
      isHealScreenVisible,
      renderCombatResurrectionOverlay,
      setAiOverlayVisible,
      setCombatResurrectionOverlayVisible,
      showGameOverScreen,
      showHealScreen,
    };
  }

  global.PentaCombatUi = {
    createCombatUiController,
  };
})(window);
