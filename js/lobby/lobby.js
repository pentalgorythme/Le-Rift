(function attachPentaLobby(global) {
  function createLobbyController({ state, dom }) {
    const {
      heroCards,
      entryInfo,
      enterBtn,
      heroDetailOverlay,
      heroDetailPortrait,
      heroDetailClassDot,
      heroDetailClassIcon,
      heroDetailName,
      heroDetailRace,
      heroDetailPm,
      heroDetailKicker,
      heroDetailPassive,
      heroDetailSpells,
      heroDetailPrevBtn,
      heroDetailNextBtn,
      heroDetailCloseBtn,
      heroDetailToggleBtn,
      heroChoiceOverlay,
      heroChoiceTitle,
      heroChoiceCloseBtn,
      heroChoiceInspectBtn,
      heroChoiceSelectBtn,
      entryHeroSheetsBtn,
      entryLeaderboardBtn,
      entryFullscreenBtn,
      entryLeaderboardOverlay,
      entryLeaderboardCloseBtn,
      entryLeaderboardTable,
      entryLeaderboardStatus,
    } = dom;
    let bound = false;
    let startHandler = null;
    let focusedRole = null;
    let choiceRole = null;
    let lobbyNoticeTimeout = null;
    let leaderboardLoadedOnce = false;

    const roleDataMap = global.ROLE_DATA || {};
    const heroSpellsMap = global.HERO_SPELLS || {};
    const fixedPmMap = global.FIXED_PM || {};
    const uiImgMap = global.UI_CLASS_IMG || {};
    const uiFallbackMap = global.UI_CLASS_IMG_FALLBACK || {};
    const roleDieColorMap = {
      tank: { label: "Vert", glyph: "V", color: "#39d353" },
      warrior: { label: "Rouge", glyph: "R", color: "#ff5c5c" },
      archer: { label: "Jaune", glyph: "J", color: "#ffd84d" },
      mage: { label: "Bleu", glyph: "B", color: "#59a6ff" },
      pixelle: { label: "Mauve", glyph: "M", color: "#c56dff" },
      assassin: { label: "Mauve", glyph: "M", color: "#b44fff" },
      duelist: { label: "Rouge", glyph: "R", color: "#ff8b6b" },
      monk: { label: "Jaune", glyph: "J", color: "#ffcf58" },
      support: { label: "Vert", glyph: "V", color: "#62d6aa" },
      scholar: { label: "Bleu", glyph: "B", color: "#71c6ff" },
    };
    const externalPortraitMap = {
      tank: "ui/rhyno.png",
      warrior: "ui/andglaad.png",
      archer: "ui/reya.png",
      mage: "ui/kerphaelle.png",
      pixelle: "ui/alaskor.png",
      assassin: "ui/keenan.png",
      duelist: "ui/kerryan.png",
      monk: "ui/tatsuya.png",
      support: "ui/xelha.png",
      scholar: "ui/nalfein.png",
    };
    const externalClassIconMap = {
      tank: "ui/classe_rhyno.png",
      warrior: "ui/classe_andglaad.png",
      archer: "ui/classe_reya.png",
      mage: "ui/classe_kerphaelle.png",
      pixelle: "ui/classe_askalor.png",
      assassin: "ui/classe_keenan.png",
      duelist: "ui/classe_kerryan.png",
      monk: "ui/classe_tatsuya.png",
      support: "ui/classe_xelha.png",
      scholar: "ui/classe_nalfein.png",
    };
    const heroPassiveMap = {
      tank: "Passif · Rhyno subit seulement 0.8x les dégâts finaux.",
      warrior: "Passif · Chaque auto-attaque donne un bouclier égal au dé rouge.",
      archer: "Passif · Les auto-attaques appliquent un Saignement égal au dé jaune.",
      mage: "Passif · Si le dé bleu vaut 5, Kerphaelle gagne +2 PO sur ses actions.",
      pixelle: "Passif · Les auto-attaques appliquent Poison selon le dé mauve.",
      assassin: "Passif · Après une exécution, Keenan redevient invisible 2 tours et gagne +2 PM.",
      duelist: "Passif · Sur Paire ou Double paire, Kerryan lance Parry gratuitement.",
      monk: "Passif · Si le dé jaune vaut 5, Tatsuya gagne +2 PM.",
      support: "Passif · À chaque tour, Xelha soigne toute l'équipe de 2x son dé vert.",
      scholar: "Passif · Si le dé bleu vaut 5, les AA de Nalfein infligent aussi leurs dégâts.",
    };

    function getSelectedHeroes() {
      return state.lobby.selectedHeroes.slice();
    }

    function getRoleSignatureLabel(role) {
      return roleDieColorMap[role]?.label || "Chroma";
    }

    function setLobbyNotice(message, duration = 2200) {
      if (!entryInfo) return;
      entryInfo.textContent = message;
      if (lobbyNoticeTimeout) {
        clearTimeout(lobbyNoticeTimeout);
        lobbyNoticeTimeout = null;
      }
      if (duration > 0) {
        lobbyNoticeTimeout = setTimeout(() => {
          lobbyNoticeTimeout = null;
          renderLobby();
        }, duration);
      }
    }

    function renderLobby() {
      heroCards.forEach((card) => {
        card.classList.toggle("selected", state.lobby.selectedHeroes.includes(card.dataset.role));
      });

      if (state.lobby.selectedHeroes.length === state.lobby.maxSelectedHeroes) {
        entryInfo.textContent = "Votre équipe est prête !";
        enterBtn.disabled = false;
        return;
      }

      if (state.lobby.selectedHeroes.length === 0) {
        entryInfo.textContent = `Sélectionnez ${state.lobby.maxSelectedHeroes} héros`;
        enterBtn.disabled = true;
        return;
      }

      entryInfo.textContent = `${state.lobby.selectedHeroes.length}/${state.lobby.maxSelectedHeroes} héros sélectionnés`;
      enterBtn.disabled = true;
    }

    function isSelected(role) {
      return state.lobby.selectedHeroes.includes(role);
    }

    function findSignatureConflict(role) {
      const wanted = getRoleSignatureLabel(role);
      return state.lobby.selectedHeroes.find((selectedRole) => getRoleSignatureLabel(selectedRole) === wanted) || null;
    }

    function toggleHeroSelection(role) {
      const index = state.lobby.selectedHeroes.indexOf(role);
      if (index >= 0) {
        state.lobby.selectedHeroes.splice(index, 1);
        renderLobby();
        renderHeroDetail(role);
        return;
      }

      if (state.lobby.selectedHeroes.length >= state.lobby.maxSelectedHeroes) {
        return;
      }

      const conflictingRole = findSignatureConflict(role);
      if (conflictingRole) {
        const wanted = getRoleSignatureLabel(role);
        const currentName = roleDataMap[conflictingRole]?.name || conflictingRole;
        const nextName = roleDataMap[role]?.name || role;
        setLobbyNotice(`Impossible de choisir ${nextName} : le dé signature ${wanted} est déjà pris par ${currentName}.`);
        renderHeroDetail(role);
        return;
      }

      state.lobby.selectedHeroes.push(role);
      renderLobby();
      renderHeroDetail(role);
    }

    function getRolePortrait(role) {
      return externalPortraitMap[role] || uiImgMap[role] || uiFallbackMap[role] || "";
    }

    function getRolePortraitFallback(role) {
      return uiImgMap[role] || uiFallbackMap[role] || "";
    }

    function getHeroDetailSpellLines(role) {
      const spells = heroSpellsMap[role] || [];
      return spells.map((spell) => {
        const rangeLabel = spell.minRange > 0 ? `${spell.minRange}-${spell.range}` : `${spell.range}`;
        return `<div class="hero-detail-spell"><strong>${spell.name}</strong> · PO ${rangeLabel}${Number.isFinite(spell.damage) ? ` · ${spell.damage} D` : ""}<br>${spell.desc}</div>`;
      }).join("");
    }

    function getHeroRoles() {
      return heroCards.map((card) => card.dataset.role).filter(Boolean);
    }

    function stepHeroDetail(direction) {
      const roles = getHeroRoles();
      if (!roles.length) return;
      const currentIndex = Math.max(0, roles.indexOf(focusedRole));
      const nextIndex = (currentIndex + direction + roles.length) % roles.length;
      openHeroDetail(roles[nextIndex]);
    }

    function renderHeroDetail(role = focusedRole) {
      if (!role || !heroDetailOverlay) return;
      focusedRole = role;
      const data = roleDataMap[role] || {};
      const die = roleDieColorMap[role] || { label: "Chroma", glyph: "?", color: "#d9c7a0" };
      if (heroDetailPortrait) {
        heroDetailPortrait.src = getRolePortrait(role);
        heroDetailPortrait.alt = data.name || role;
        heroDetailPortrait.onerror = () => {
          heroDetailPortrait.onerror = null;
          heroDetailPortrait.src = getRolePortraitFallback(role);
        };
      }
      if (heroDetailClassDot) {
        heroDetailClassDot.childNodes.forEach((node) => {
          if (node.nodeType === Node.TEXT_NODE) node.textContent = die.glyph;
        });
        heroDetailClassDot.style.background = die.color;
        heroDetailClassDot.title = `Dé signature ${die.label}`;
        heroDetailClassDot.classList.remove("has-icon");
      }
      if (heroDetailClassIcon) {
        heroDetailClassIcon.src = externalClassIconMap[role] || "";
        heroDetailClassIcon.alt = `${data.name || role} classe`;
        heroDetailClassIcon.onerror = () => {
          heroDetailClassIcon.onerror = null;
          heroDetailClassDot?.classList.remove("has-icon");
        };
        heroDetailClassIcon.onload = () => {
          heroDetailClassDot?.classList.add("has-icon");
        };
      }
      if (heroDetailName) heroDetailName.textContent = data.name || role;
      if (heroDetailRace) heroDetailRace.textContent = data.race || "—";
      if (heroDetailPm) heroDetailPm.textContent = `${fixedPmMap[role] || 0} PM`;
      if (heroDetailKicker) heroDetailKicker.textContent = `Dé signature · ${die.label}`;
      if (heroDetailPassive) heroDetailPassive.textContent = heroPassiveMap[role] || "Passif à préciser.";
      if (heroDetailSpells) heroDetailSpells.innerHTML = getHeroDetailSpellLines(role);
      if (heroDetailToggleBtn) {
        const alreadySelected = isSelected(role);
        const teamFull = state.lobby.selectedHeroes.length >= state.lobby.maxSelectedHeroes;
        heroDetailToggleBtn.textContent = alreadySelected ? "Retirer de l'équipe" : (teamFull ? "Équipe complète" : "Sélectionner");
        heroDetailToggleBtn.disabled = !alreadySelected && teamFull;
      }
      if (entryHeroSheetsBtn) {
        entryHeroSheetsBtn.textContent = `Voir les fiches Héros`;
      }
    }

    function openHeroDetail(role) {
      closeHeroChoice();
      focusedRole = role;
      renderHeroDetail(role);
      heroDetailOverlay?.classList.add("visible");
    }

    function closeHeroDetail() {
      heroDetailOverlay?.classList.remove("visible");
    }

    function openHeroChoice(role) {
      choiceRole = role;
      heroChoiceTitle.textContent = roleDataMap[role]?.name || role;
      heroChoiceOverlay?.classList.add("visible");
    }

    function closeHeroChoice() {
      heroChoiceOverlay?.classList.remove("visible");
    }

    function renderLobbyLeaderboard(entries = []) {
      if (!entryLeaderboardTable) return;
      if (!entries.length) {
        entryLeaderboardTable.innerHTML = `<div class="entry-leaderboard-empty">Aucun score enregistré pour le moment.</div>`;
        return;
      }
      const renderHeroIcons = (heroes = []) => {
        if (!heroes.length) return "—";
        return `<div class="score-hero-icons">${
          heroes.map((role) => {
            const label = roleDataMap[role]?.name || role;
            const src = uiImgMap[role] || uiFallbackMap[role] || "";
            return `<div class="score-hero-icon" title="${label}" aria-label="${label}"><img src="${src}" alt="${label}" data-role="${role}"></div>`;
          }).join("")
        }</div>`;
      };
      entryLeaderboardTable.innerHTML = `<table class="entry-leaderboard-table"><thead><tr><th>#</th><th>Pseudo</th><th>Score</th><th>Vague</th><th>Héros joués</th></tr></thead><tbody>${
        entries.map((entry, index) => `<tr>
          <td>${index + 1}</td>
          <td>${entry.playerName}</td>
          <td>${entry.score}</td>
          <td>${entry.wave}</td>
          <td>${renderHeroIcons(entry.heroes || [])}</td>
        </tr>`).join("")
      }</tbody></table>`;
      entryLeaderboardTable.querySelectorAll("img").forEach((img) => {
        const role = img.dataset.role || null;
        const fallback = role ? (uiFallbackMap[role] || uiImgMap[role] || "") : "";
        if (!fallback) return;
        img.onerror = () => {
          img.onerror = null;
          img.src = fallback;
        };
      });
    }

    function setLeaderboardStatus(message = "", tone = "") {
      if (!entryLeaderboardStatus) return;
      entryLeaderboardStatus.textContent = message;
      entryLeaderboardStatus.dataset.tone = tone;
    }

    async function refreshLobbyLeaderboard(force = false) {
      if (!entryLeaderboardTable || !global.PentaScoreboard?.fetchLeaderboard) return;
      if (!force && leaderboardLoadedOnce) return;
      entryLeaderboardTable.innerHTML = `<div class="entry-leaderboard-empty">Chargement du classement…</div>`;
      setLeaderboardStatus("", "");
      try {
        const data = await global.PentaScoreboard.fetchLeaderboard(10);
        renderLobbyLeaderboard(data?.entries || []);
        leaderboardLoadedOnce = true;
      } catch (error) {
        setLeaderboardStatus("Classement indisponible pour le moment.", "warn");
        entryLeaderboardTable.innerHTML = `<div class="entry-leaderboard-empty">Le service Cloudflare n'est pas encore connecté.</div>`;
      }
    }

    function openLeaderboard() {
      entryLeaderboardOverlay?.classList.add("visible");
      refreshLobbyLeaderboard(true);
    }

    function closeLeaderboard() {
      entryLeaderboardOverlay?.classList.remove("visible");
    }

    function resetSelection() {
      state.lobby.selectedHeroes.length = 0;
      renderLobby();
      renderHeroDetail();
    }

    function updateFullscreenButton() {
      if (!entryFullscreenBtn) return;
      const active = !!document.fullscreenElement;
      entryFullscreenBtn.textContent = active ? "⤢" : "⛶";
      entryFullscreenBtn.title = active ? "Quitter le plein écran" : "Plein écran";
      entryFullscreenBtn.setAttribute("aria-label", active ? "Quitter le plein écran" : "Plein écran");
    }

    async function toggleFullscreen() {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await document.documentElement.requestFullscreen();
        }
      } catch (_) {
        // Some browsers or contexts may reject fullscreen requests; keep the lobby usable.
      } finally {
        updateFullscreenButton();
      }
    }

    function bindEvents() {
      if (bound) return;
      bound = true;

      heroCards.forEach((card) => {
        card.addEventListener("click", () => {
          focusedRole = card.dataset.role;
          toggleHeroSelection(card.dataset.role);
        });
      });

      heroDetailToggleBtn?.addEventListener("click", () => {
        if (!focusedRole) return;
        toggleHeroSelection(focusedRole);
      });
      heroDetailPrevBtn?.addEventListener("click", () => stepHeroDetail(-1));
      heroDetailNextBtn?.addEventListener("click", () => stepHeroDetail(1));
      heroDetailCloseBtn?.addEventListener("click", closeHeroDetail);
      heroDetailOverlay?.addEventListener("click", (event) => {
        if (event.target === heroDetailOverlay) closeHeroDetail();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && heroDetailOverlay?.classList.contains("visible")) {
          closeHeroDetail();
        }
        if (event.key === "Escape" && heroChoiceOverlay?.classList.contains("visible")) {
          closeHeroChoice();
        }
        if (event.key === "Escape" && entryLeaderboardOverlay?.classList.contains("visible")) {
          closeLeaderboard();
        }
      });

      heroChoiceCloseBtn?.addEventListener("click", closeHeroChoice);
      heroChoiceOverlay?.addEventListener("click", (event) => {
        if (event.target === heroChoiceOverlay) closeHeroChoice();
      });
      heroChoiceInspectBtn?.addEventListener("click", () => {
        if (!choiceRole) return;
        openHeroDetail(choiceRole);
      });
      heroChoiceSelectBtn?.addEventListener("click", () => {
        if (!choiceRole) return;
        toggleHeroSelection(choiceRole);
        closeHeroChoice();
      });
      entryHeroSheetsBtn?.addEventListener("click", () => {
        openHeroDetail(focusedRole || heroCards[0]?.dataset.role || null);
      });
      entryLeaderboardBtn?.addEventListener("click", openLeaderboard);
      entryLeaderboardCloseBtn?.addEventListener("click", closeLeaderboard);
      entryLeaderboardOverlay?.addEventListener("click", (event) => {
        if (event.target === entryLeaderboardOverlay) closeLeaderboard();
      });

      enterBtn.addEventListener("click", () => {
        if (state.lobby.selectedHeroes.length !== state.lobby.maxSelectedHeroes || typeof startHandler !== "function") {
          return;
        }
        startHandler(getSelectedHeroes());
      });
      entryFullscreenBtn?.addEventListener("click", toggleFullscreen);
      document.addEventListener("fullscreenchange", updateFullscreenButton);
    }

    function setStartHandler(handler) {
      startHandler = handler;
    }

    function initLobby() {
      bindEvents();
      renderLobby();
      renderHeroDetail(heroCards[0]?.dataset.role || null);
      updateFullscreenButton();
      refreshLobbyLeaderboard();
    }

    return {
      getSelectedHeroes,
      initLobby,
      renderLobby,
      resetSelection,
      setStartHandler,
      toggleHeroSelection,
    };
  }

  global.PentaLobby = {
    createLobbyController,
  };
})(window);
