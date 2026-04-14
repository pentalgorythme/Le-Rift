(function attachPentaBattleUi(global) {
  function createBattleUiController({ dom, bridge }) {
    const refs = {
      heroList: dom?.heroList,
      spellList: dom?.spellList,
      mobList: dom?.mobList,
      actionBoard: dom?.actionBoard,
      actionBoardBanner: dom?.actionBoardBanner,
      actionBoardDetail: dom?.actionBoardDetail,
      actionBoardStatus: dom?.actionBoardStatus,
      hpContent: dom?.hpContent,
      hpValueContent: dom?.hpValueContent,
      pmContent: dom?.pmContent,
      paContent: dom?.paContent,
      diceContent: dom?.diceContent,
      badgeWave: dom?.badgeWave,
      badgeTurn: dom?.badgeTurn,
      badgePhase: dom?.badgePhase,
      topbarOrder: dom?.topbarOrder,
    };

    if (!bridge) {
      return {
        renderHeroList() {},
        renderMobList() {},
        renderSpellPanel() {},
        updateTopbar() {},
      };
    }

    function getState() {
      return bridge.getState?.() || {};
    }

    function getRoleData() {
      return bridge.getRoleData?.() || {};
    }

    function getSpellRangeLabelForUi(owner, spell) {
      if (!spell) return "—";
      if (bridge.isOmniMeleeAutoAttack?.(owner, spell)) return "1 (cac + diagonales)";
      if (spell.key === "circle_kick") return "1 (direction)";
      const maxRange = bridge.getSpellRange?.(owner, spell);
      const minRange = bridge.getSpellMinRange?.(owner, spell);
      return minRange > 0 ? `${minRange}-${maxRange}` : `${maxRange}`;
    }

    function getActionBoardSlotDefs() {
      return [
        { spellIndex: 1, label: "S", slotClass: "slot-s" },
        { spellIndex: 2, label: "D", slotClass: "slot-d" },
        { spellIndex: 3, label: "F", slotClass: "slot-f" },
        { spellIndex: 0, label: "AA", slotClass: "slot-aa" },
      ];
    }

    function getTopbarStatusItems(unit) {
      const items = [];
      if (!unit) return items;
      if (unit.parryStacks > 0) items.push({ text: `🗡${unit.parryStacks}`, title: `Parry ${unit.parryStacks}` });
      if (unit.tauntStacks > 0) items.push({ text: `🪝${unit.tauntStacks}`, title: `Taunt ${unit.tauntStacks}` });
      if (unit.pendingKnockdown || unit.knockedDownThisTurn) items.push({ text: "🫨", title: "Knockdown" });
      if (unit.pendingCollisionStun || unit.stunnedThisTurn) items.push({ text: "💫", title: "Stun" });
      if (unit.slowNextRound > 0) items.push({ text: "❄", title: "Ralenti" });
      if (unit.shield > 0) items.push({ text: `🛡${unit.shield}`, title: `Bouclier ${unit.shield}` });
      if (unit.invisible) items.push({ text: "👁", title: "Invisible" });
      if (unit.bleedDamage > 0) items.push({ text: `🩸${unit.bleedDamage}`, title: `Saignement ${unit.bleedDamage}` });
      if (unit.poisons && unit.poisons.length) {
        const totalPoison = unit.poisons.reduce((sum, value) => sum + value, 0);
        items.push({ text: `☠${totalPoison}`, title: `Poison ${totalPoison}` });
      }
      return items.slice(0, 4);
    }

    function buildActionBoardLegendHtml(items) {
      if (!items?.length) return "";
      return `<div class="legend">${items.map((item) => `<span class="legend-chip"><span class="legend-dot" style="color:${item.color};background:${item.color}"></span>${item.label}</span>`).join("")}</div>`;
    }

    function getActionBoardSpellOwner(active, selected, ctx) {
      const hoveredTopbar = ctx.hoveredTopbarUnitId ? ctx.units.find((unit) => unit.id === ctx.hoveredTopbarUnitId) : null;
      if (hoveredTopbar) return hoveredTopbar.isMob ? null : hoveredTopbar;
      if (selected?.isMob) return null;
      if (ctx.deploymentPhase) return selected && !selected.isMob ? selected : (active && !active.isMob ? active : null);
      if (active && !active.isMob) return active;
      if (selected && !selected.isMob) return selected;
      return null;
    }

    function getActionBoardFocusUnit(active, selected, ctx) {
      const hoveredTopbar = ctx.hoveredTopbarUnitId ? ctx.units.find((unit) => unit.id === ctx.hoveredTopbarUnitId) : null;
      if (hoveredTopbar) return hoveredTopbar;
      if (selected) return selected;
      if (ctx.deploymentPhase) return active || null;
      if (active) return active;
      return null;
    }

    function renderTopbarOrder() {
      if (!refs.topbarOrder) return;
      const ctx = getState();
      const roleDataMap = getRoleData();
      refs.topbarOrder.innerHTML = "";
      if (!ctx.gameStarted || !ctx.turnOrderIds?.length) return;

      const availableCharges = bridge.getAvailableResurrectionCharges?.() || 0;
      const fallenHeroes = ctx.fallenHeroes || [];
      const canReviveNow = bridge.canUseCombatResurrection?.() && availableCharges > 0 && fallenHeroes.length > 0;
      const renderedDeadHeroIds = new Set();

      ctx.turnOrderIds.forEach((id, idx) => {
        const unit = ctx.units.find((entry) => entry.id === id);
        if (!unit) return;

        const chip = document.createElement("div");
        const isActive = ctx.deploymentPhase ? unit.id === ctx.selectedUnitId : idx === ctx.currentTurnIndex;
        const isSelected = unit.id === ctx.selectedUnitId;
        const hpPct = Math.max(0, Math.min(100, Math.round((unit.hp / Math.max(1, unit.maxHp || 1)) * 100)));
        const pokerValue = unit.pokerHand && unit.pokerHand !== "Rien" ? unit.pokerHand : "—";
        const statusItems = getTopbarStatusItems(unit);
        chip.className = `turn-order-chip${isActive ? " active" : ""}${isSelected ? " selected" : ""}${unit.isMob ? " is-mob" : ""}${unit.hp <= 0 ? " dead" : ""}`;
        chip.dataset.unitId = unit.id;
        chip.innerHTML = `
          <div class="turn-order-top">
            <div class="turn-order-face"><img src="${bridge.getUnitImgSrc?.(unit.role) || ""}" alt="${roleDataMap[unit.role]?.name || unit.role}"></div>
            <div class="turn-order-meta">
              <div class="turn-order-index">${bridge.getOrdinal?.(unit.id) || `${idx + 1}e`}</div>
              <div class="turn-order-name">${roleDataMap[unit.role]?.name || unit.role}</div>
            </div>
            <div class="turn-order-statuses">${statusItems.map((item) => `<span class="turn-order-status-chip" title="${item.title}">${item.text}</span>`).join("")}</div>
          </div>
          <div class="turn-order-vitals">
            <div class="turn-order-hp-track"><div class="turn-order-hp-fill" style="width:${hpPct}%"></div></div>
            <div class="turn-order-values"><span>${unit.hp}/${unit.maxHp} PV</span><span>${pokerValue}</span></div>
          </div>
        `;
        bridge.applyImgFallback?.(chip.querySelector(".turn-order-face img"), bridge.getUnitImgFallback?.(unit.role));
        chip.addEventListener("mouseenter", () => {
          bridge.setHoveredTopbarUnitId?.(unit.id);
          bridge.setHoveredActionBoardIndex?.(null);
          renderSpellPanel();
        });
        chip.addEventListener("mouseleave", () => {
          const nextCtx = getState();
          if (nextCtx.hoveredTopbarUnitId === unit.id) {
            bridge.setHoveredTopbarUnitId?.(null);
            bridge.setHoveredActionBoardIndex?.(null);
            renderSpellPanel();
          }
        });
        chip.addEventListener("click", () => {
          bridge.setSelectedUnitId?.(unit.id);
          bridge.setHoveredTopbarUnitId?.(null);
          bridge.setHoveredActionBoardIndex?.(null);
          renderSpellPanel();
          bridge.renderBoard?.();
          renderHeroList();
          renderMobList();
          updateTopbar();
        });
        refs.topbarOrder.appendChild(chip);
      });

      fallenHeroes.forEach((fallen) => {
        if (renderedDeadHeroIds.has(fallen.id)) return;
        renderedDeadHeroIds.add(fallen.id);

        const chip = document.createElement("div");
        const roleName = roleDataMap[fallen.role]?.name || fallen.role;
        chip.className = "turn-order-chip dead fallen-hero";
        chip.dataset.unitId = fallen.id;
        chip.innerHTML = `
          <div class="turn-order-top">
            <div class="turn-order-face"><img src="${bridge.getUnitImgSrc?.(fallen.role) || ""}" alt="${roleName}"></div>
            <div class="turn-order-meta">
              <div class="turn-order-index">Tombé</div>
              <div class="turn-order-name">${roleName}</div>
            </div>
            <div class="turn-order-statuses">
              <span class="turn-order-status-chip" title="Héros tombé">☠</span>
            </div>
          </div>
          <div class="turn-order-vitals">
            <div class="turn-order-hp-track is-dead"><div class="turn-order-hp-fill" style="width:0%"></div></div>
            <div class="turn-order-values"><span>0 PV</span><span>Hors combat</span></div>
          </div>
          <div class="turn-order-dead-actions">
            <button class="turn-order-rez-btn" type="button"${canReviveNow ? "" : " disabled"}>${canReviveNow ? "REZ" : "REZ indispo"}</button>
          </div>
        `;
        bridge.applyImgFallback?.(chip.querySelector(".turn-order-face img"), bridge.getUnitImgFallback?.(fallen.role));
        const rezBtn = chip.querySelector(".turn-order-rez-btn");
        rezBtn?.addEventListener("click", (event) => {
          event.stopPropagation();
          if (!canReviveNow) return;
          bridge.reviveHeroInCombat?.(fallen.id);
        });
        refs.topbarOrder.appendChild(chip);
      });
    }

    function focusTopbarOnActive(force) {
      const active = bridge.getFocusedHero?.();
      if (!active) {
        bridge.setLastTopbarFocusId?.(null);
        return;
      }
      const ctx = getState();
      if (!force && ctx.lastTopbarFocusId === active.id) return;

      bridge.setLastTopbarFocusId?.(active.id);
      requestAnimationFrame(() => {
        const chip = refs.topbarOrder?.querySelector(`.turn-order-chip[data-unit-id="${active.id}"]`);
        if (chip) {
          chip.scrollIntoView({ behavior: force ? "auto" : "smooth", inline: "center", block: "nearest" });
        }
      });
    }

    function updateActionBoardPanels(selected, active, legendItems) {
      if (!refs.actionBoard || !refs.actionBoardBanner || !refs.actionBoardDetail || !refs.hpContent || !refs.hpValueContent || !refs.pmContent || !refs.paContent || !refs.diceContent) {
        return;
      }

      const ctx = getState();
      const roleDataMap = getRoleData();
      const focus = getActionBoardFocusUnit(active, selected, ctx);
      const spellOwner = getActionBoardSpellOwner(active, selected, ctx);
      const detailIndex = Number.isInteger(ctx.hoveredActionBoardIndex) ? ctx.hoveredActionBoardIndex : ctx.selectedSpellIndex;
      const detailSpell = spellOwner && Number.isInteger(detailIndex) ? bridge.getSpellList?.(spellOwner)?.[detailIndex] || null : null;
      const detailShortcut = detailIndex === 0 ? "AA" : detailIndex === 1 ? "S" : detailIndex === 2 ? "D" : detailIndex === 3 ? "F" : "";

      refs.actionBoardBanner.innerHTML = `<span style="color:#f0d080">Journal</span>`;

      if (!focus) {
        refs.actionBoardDetail.innerHTML = ctx.deploymentPhase
          ? `<div class="detail-kicker">Preparation</div><div class="detail-title">Place tes heros</div><div class="detail-copy">Selectionne un heros, place-le sur une case libre, puis lance la vague.</div>`
          : `<div class="detail-kicker">En attente</div><div class="detail-title">Aucune action</div><div class="detail-copy">Selectionne une unite pour afficher ses infos ici.</div>`;
        refs.hpContent.innerHTML = `<span class="widget-label">PV</span><div class="hp-bar-shell"><div class="hp-bar-fill" style="height:0%"></div></div>`;
        refs.hpValueContent.innerHTML = `<span class="widget-value widget-value-major">-- / --</span>`;
        refs.pmContent.innerHTML = `<span class="widget-value widget-value-boost" style="color:#62d98b">🪶--</span>`;
        refs.paContent.innerHTML = `<span class="widget-value widget-value-major">⚡--</span>`;
        refs.diceContent.innerHTML = `<span class="widget-label">Des</span><div class="dice-row"><span class="widget-value">Aucun</span></div>`;
        return;
      }

      const roleData = roleDataMap[focus.role] || {};
      const accent = roleData.colorHex || "#f0d080";

      if (detailSpell) {
        const used = bridge.isAutoAttack?.(detailSpell)
          ? (spellOwner.autoAttacksUsed || 0) >= bridge.getAutoAttackCap?.(spellOwner)
          : (spellOwner.spellUsedCount?.[detailSpell.key] || 0) >= (detailSpell.usesPerTurn || 1);
        const cdRemaining = bridge.getSpellCooldownRemaining?.(spellOwner, detailSpell) || 0;
        const onCD = ((detailSpell.key === "shadow" || detailSpell.key === "stealth") && spellOwner.shadowCooldown > 0) || cdRemaining > 0;
        const usable = bridge.canUseSpell?.(spellOwner, detailSpell);
        let stateText = `Raccourci ${detailShortcut || "—"}`;

        if (onCD) stateText = `Recharge ${cdRemaining} tour${cdRemaining > 1 ? "s" : ""}`;
        else if (used) stateText = bridge.isAutoAttack?.(detailSpell) ? "AA déjà utilisée" : "Sort dépensé";
        else if (!usable) stateText = "Indisponible";
        else if (ctx.selectedSpellIndex === detailIndex) stateText = "Sélection active";

        refs.actionBoardDetail.innerHTML = `
          <div class="detail-kicker">${bridge.isAutoAttack?.(detailSpell) ? "Auto-attaque" : "Sort"}${detailShortcut ? ` · ${detailShortcut}` : ""}</div>
          <div class="detail-title">${detailSpell.name}</div>
          <div class="detail-meta">
            <span class="detail-chip">PO ${getSpellRangeLabelForUi(spellOwner, detailSpell)}</span>
            <span class="detail-chip">${bridge.getSpellDamageText?.(detailSpell, spellOwner) || ""}</span>
            <span class="detail-chip">${stateText}</span>
          </div>
          <div class="detail-copy">${detailSpell.desc}</div>
          ${buildActionBoardLegendHtml(legendItems)}
        `;
      } else {
        const subtitleChips = focus.team === "MOB"
          ? [focus.pokerHand && focus.pokerHand !== "Rien" ? focus.pokerHand : null].filter(Boolean)
          : [focus.race || roleData.race || null, "Hero", focus.pokerHand && focus.pokerHand !== "Rien" ? focus.pokerHand : null].filter(Boolean);
        const panelMode = focus.team === "MOB" ? "Ennemi" : ctx.deploymentPhase ? "Déploiement" : "Tour actif";
        const bodyCopy = focus.team === "MOB"
          ? (roleData.flavor || "Cet ennemi n'a pas encore de description.")
          : ctx.deploymentPhase
          ? "Choisis une case libre de la zone de départ. Les orbes S, D, F et AA s'arment quand le combat commence."
          : "Survole un orbe pour lire le sort ici. Clique ensuite sur la grille, ou utilise A / S / D / F au clavier.";

        refs.actionBoardDetail.innerHTML = `
          <div class="detail-kicker">${panelMode}</div>
          <div class="detail-title"><span style="color:${accent}">${roleData.name || focus.role}</span></div>
          <div class="detail-meta">${subtitleChips.map((chip) => `<span class="detail-chip">${chip}</span>`).join("")}</div>
          <div class="detail-copy">${bodyCopy}</div>
        `;
      }

      const aaLeft = Math.max(0, bridge.getAutoAttackCap?.(focus) - (focus.autoAttacksUsed || 0));
      const marksText = focus.role === "scholar"
        ? `${bridge.getNalfeinMarkBonus?.(focus) || 0} bonus`
        : bridge.hasNalfeinMarks?.(focus)
        ? `${focus.manaMarks} · ${focus.manaMarkTurns} tours`
        : "Aucun";
      const hpPct = Math.max(0, Math.min(100, Math.round((focus.hp / Math.max(1, focus.maxHp)) * 100)));

      refs.hpContent.innerHTML = `<span class="widget-label">PV</span><div class="hp-bar-shell"><div class="hp-bar-fill" style="height:${hpPct}%"></div></div>`;
      refs.hpValueContent.innerHTML = `<span class="widget-value widget-value-major">${focus.hp}/${focus.maxHp}</span>`;
      refs.pmContent.innerHTML = `<span class="widget-value widget-value-boost" style="color:#62d98b">🪶${focus.moveLeft}</span>`;
      refs.paContent.innerHTML = `<span class="widget-value widget-value-major" style="color:#f4f6fb">⚡${bridge.getRemainingActions?.(focus) || 0}</span>`;
      const diceValues = Array.isArray(focus.chromas) && focus.chromas.length ? focus.chromas : [];
      const extraLabel = focus.role === "scholar" ? marksText : (focus.pokerHand && focus.pokerHand !== "Rien" ? focus.pokerHand : "Main neutre");
      refs.diceContent.innerHTML = `
        <span class="widget-label">Des</span>
        <div class="dice-row">${diceValues.length ? diceValues.map((die, idx) => `<span class="die-chip" data-slot="${idx + 1}">${die}</span>`).join("") : `<span class="widget-value">Aucun</span>`}</div>
        <span class="widget-value">${extraLabel}</span>
      `;
      if (refs.actionBoardStatus) {
        refs.actionBoardStatus.textContent = `PV ${focus.hp}/${focus.maxHp} · PM ${focus.moveLeft} · PA ${bridge.getRemainingActions?.(focus) || 0} · AA ${aaLeft}/${bridge.getAutoAttackCap?.(focus) || 0}`;
      }
    }

    function renderSpellPanel() {
      if (!refs.spellList) return;
      const active = bridge.getFocusedHero?.();
      refs.spellList.innerHTML = "";

      const ctx = getState();
      const selected = ctx.units.find((unit) => unit.id === ctx.selectedUnitId);
      if (!selected) bridge.setHoveredActionBoardIndex?.(null);

      const nextCtx = getState();
      const focus = getActionBoardFocusUnit(active, selected, nextCtx);
      const spellOwner = getActionBoardSpellOwner(active, selected, nextCtx);
      const spells = spellOwner ? bridge.getSpellList?.(spellOwner) || [] : [];
      let legendItems = [];

      getActionBoardSlotDefs().forEach((slot) => {
        const spell = spells[slot.spellIndex] || null;
        const btn = document.createElement("button");
        btn.type = "button";

        const usable = spell && spellOwner && bridge.canUseSpell?.(spellOwner, spell);
        const used = spell && (bridge.isAutoAttack?.(spell)
          ? (spellOwner.autoAttacksUsed || 0) >= bridge.getAutoAttackCap?.(spellOwner)
          : (spellOwner.spellUsedCount?.[spell.key] || 0) >= (spell.usesPerTurn || 1));
        const cdRemaining = spell && spellOwner ? bridge.getSpellCooldownRemaining?.(spellOwner, spell) || 0 : 0;
        const onCD = spell && spellOwner ? (((spell.key === "shadow" || spell.key === "stealth") && spellOwner.shadowCooldown > 0) || cdRemaining > 0) : false;
        const disabled = nextCtx.deploymentPhase || !nextCtx.gameStarted || !spellOwner || !spell || !usable || onCD || nextCtx.mobsActing;
        btn.className = `action-orb ${slot.slotClass}${spellOwner && nextCtx.selectedSpellIndex === slot.spellIndex ? " selected" : ""}${disabled ? " disabled" : ""}`;

        if (slot.label === "AA") {
          const owner = spellOwner || focus;
          const aaCap = owner ? bridge.getAutoAttackCap?.(owner) || 0 : 0;
          const aaLeft = owner ? Math.max(0, aaCap - (owner.autoAttacksUsed || 0)) : 0;
          btn.innerHTML = `<span class="action-orb-stack"><span class="action-orb-main">AA</span><span class="action-orb-sub">${owner ? `${aaLeft}/${aaCap}` : "--/--"}</span></span>`;
        } else {
          btn.innerHTML = `<span class="action-orb-main">${slot.label}</span>`;
        }

        if (spell) {
          btn.setAttribute("aria-label", `${slot.label} · ${spell.name}`);
          btn.addEventListener("mouseenter", () => {
            bridge.setHoveredActionBoardIndex?.(slot.spellIndex);
            updateActionBoardPanels(selected, active, legendItems);
          });
          btn.addEventListener("mouseleave", () => {
            const hoverCtx = getState();
            if (hoverCtx.hoveredActionBoardIndex === slot.spellIndex) {
              bridge.setHoveredActionBoardIndex?.(null);
              updateActionBoardPanels(selected, active, legendItems);
            }
          });
          if (!disabled) {
            btn.addEventListener("click", () => {
              const currentState = getState();
              bridge.clearHoveredSpellCell?.();
              bridge.setSelectedSpellIndex?.(currentState.selectedSpellIndex === slot.spellIndex ? null : slot.spellIndex);
              updateTopbar();
              bridge.renderBoard?.();
              renderSpellPanel();
            });
          }
        } else {
          btn.disabled = true;
          btn.setAttribute("aria-label", slot.label);
        }

        refs.spellList.appendChild(btn);
      });

      const currentState = getState();
      if (spellOwner && currentState.selectedSpellIndex !== null && spells[currentState.selectedSpellIndex]) {
        const preview = bridge.buildSpellPreviewCells?.(spellOwner, spells[currentState.selectedSpellIndex]);
        legendItems = bridge.getPreviewLegendItems?.(preview) || [];
      }
      updateActionBoardPanels(selected, active, legendItems);
    }

    function renderHeroList() {
      if (!refs.heroList) return;
      const ctx = getState();
      const roleDataMap = getRoleData();
      const active = bridge.getFocusedHero?.();
      refs.heroList.innerHTML = "";

      ctx.units.filter((unit) => unit.team === "HERO").forEach((unit) => {
        const row = document.createElement("div");
        const pct = Math.round(Math.max(0, unit.hp / unit.maxHp) * 100);
        row.className = `hero-row${active && unit.id === active.id ? " active-turn" : ""}${unit.id === ctx.selectedUnitId ? " selected" : ""}`;
        row.innerHTML = `<div class="hero-row-top"><div class="hero-dot"><img src="${bridge.getUnitImgSrc?.(unit.role) || ""}" alt=""></div><div><div class="hero-row-name">${roleDataMap[unit.role]?.name || unit.role}</div><div style="font-size:10px;color:var(--muted)">${unit.hp}/${unit.maxHp} PV</div></div><div class="hero-row-order">${bridge.getOrdinal?.(unit.id) || "—"}</div></div><div class="mini-hp-bar"><div class="mini-hp-fill" style="width:${pct}%"></div></div><div class="hero-row-stats"><span>🪶${unit.moveLeft}</span><span>⚡${bridge.getRemainingActions?.(unit) || 0}</span><span>🗡${Math.max(0, (bridge.getAutoAttackCap?.(unit) || 0) - (unit.autoAttacksUsed || 0))}/${bridge.getAutoAttackCap?.(unit) || 0}</span><span style="color:var(--gold)">${unit.pokerHand !== "Rien" ? unit.pokerHand : ""}</span></div>`;
        bridge.applyImgFallback?.(row.querySelector(".hero-dot img"), bridge.getUnitImgFallback?.(unit.role));
        row.addEventListener("mouseenter", () => bridge.setHoveredUnit?.(unit.id));
        row.addEventListener("mouseleave", () => bridge.setHoveredUnit?.(null));
        row.addEventListener("click", () => {
          if (unit.isMob) return;
          bridge.setSelectedUnitId?.(unit.id);
          renderSpellPanel();
          bridge.renderBoard?.();
          renderHeroList();
          renderMobList();
          updateTopbar();
        });
        refs.heroList.appendChild(row);
      });

      const earnedCharges = bridge.getEarnedResurrectionCharges?.() || 0;
      const availableCharges = bridge.getAvailableResurrectionCharges?.() || 0;
      const fallenHeroes = ctx.fallenHeroes || [];

      if (earnedCharges > 0 || fallenHeroes.length > 0) {
        const canReviveNow = bridge.canUseCombatResurrection?.() && availableCharges > 0 && fallenHeroes.length > 0;
        const section = document.createElement("div");
        section.className = "hero-res-panel";
        section.innerHTML = `<div class="hero-res-head"><div class="hero-res-title">Résurrection tactique</div><div class="hero-res-count">${availableCharges}/${earnedCharges} charge(s)</div></div><div class="hero-res-note">${fallenHeroes.length > 0 ? "Choisis le bon moment pour faire revenir un allié pendant un tour héros." : "Aucun allié à rappeler pour le moment."}</div>`;

        fallenHeroes.forEach((fallen) => {
          const row = document.createElement("div");
          const deathInfo = Number.isInteger(fallen.deathX) && Number.isInteger(fallen.deathY)
            ? `Retour près de ${fallen.deathX + 1},${fallen.deathY + 1}`
            : "Retour au point de secours";
          row.className = "hero-res-card";
          row.innerHTML = `<div class="hero-dot"><img src="${bridge.getUnitImgSrc?.(fallen.role) || ""}" alt=""></div><div class="hero-res-meta"><div class="hero-row-name">${roleDataMap[fallen.role]?.name || fallen.role}</div><div class="hero-res-sub">50% PV · ${deathInfo}</div></div><button class="hero-res-action" type="button">${availableCharges <= 0 ? "Aucune charge" : canReviveNow ? "Réanimer" : "Tour héros requis"}</button>`;
          bridge.applyImgFallback?.(row.querySelector(".hero-dot img"), bridge.getUnitImgFallback?.(fallen.role));
          const btn = row.querySelector(".hero-res-action");
          btn.disabled = !canReviveNow;
          btn.addEventListener("click", (event) => {
            event.stopPropagation();
            bridge.reviveHeroInCombat?.(fallen.id);
          });
          section.appendChild(row);
        });

        refs.heroList.appendChild(section);
      }
    }

    function renderMobList() {
      if (!refs.mobList) return;
      const ctx = getState();
      const roleDataMap = getRoleData();
      refs.mobList.innerHTML = "";

      ctx.units.filter((unit) => unit.team === "MOB").forEach((unit) => {
        const row = document.createElement("div");
        const pct = Math.round(Math.max(0, unit.hp / unit.maxHp) * 100);
        const spellRef = (bridge.getSpellList?.(unit) || []).find((spell) => (spell.damage || 0) > 0) || null;
        const damageInfo = spellRef ? ` · ⚔${bridge.getSpellDmg?.(unit, spellRef) || 0}` : "";
        row.className = `mob-row${unit.id === ctx.selectedUnitId ? " selected" : ""}`;
        row.innerHTML = `<div class="mob-row-top"><div class="mob-dot"><img src="${bridge.getUnitImgSrc?.(unit.role) || ""}" alt=""></div><div><div class="mob-name">${roleDataMap[unit.role]?.name || unit.role}</div><div style="font-size:9px;color:var(--muted)">${unit.hp}/${unit.maxHp}${damageInfo}</div></div><div class="mob-order">${bridge.getOrdinal?.(unit.id) || "—"}</div></div><div class="mob-hp-bar"><div class="mob-hp-fill" style="width:${pct}%"></div></div>`;
        bridge.applyImgFallback?.(row.querySelector(".mob-dot img"), bridge.getUnitImgFallback?.(unit.role));
        row.addEventListener("mouseenter", () => bridge.setHoveredUnit?.(unit.id));
        row.addEventListener("mouseleave", () => bridge.setHoveredUnit?.(null));
        row.addEventListener("click", () => {
          bridge.setSelectedUnitId?.(unit.id);
          bridge.setHoveredTopbarUnitId?.(null);
          bridge.setHoveredActionBoardIndex?.(null);
          renderSpellPanel();
          bridge.renderBoard?.();
          renderHeroList();
          renderMobList();
          updateTopbar();
        });
        refs.mobList.appendChild(row);
      });

      if (!ctx.units.some((unit) => unit.team === "MOB")) {
        refs.mobList.innerHTML = `<div style="color:var(--muted);font-size:11px;padding:8px;font-family:'Cinzel',serif;letter-spacing:0.05em">Aucun ennemi</div>`;
      }
    }

    function updateTopbar() {
      if (!refs.badgeWave || !refs.badgeTurn || !refs.badgePhase || !refs.topbarOrder) return;
      const ctx = getState();
      const roleDataMap = getRoleData();

      if (!ctx.gameStarted) {
        refs.badgeWave.textContent = "Vague —";
        refs.badgeTurn.textContent = "Round — · Tour —";
        refs.badgePhase.textContent = "—";
        refs.topbarOrder.innerHTML = "";
        bridge.setLastTopbarFocusId?.(null);
        bridge.updateResurrectionButton?.();
        bridge.updateActionButtons?.();
        return;
      }

      renderTopbarOrder();
      const active = bridge.getFocusedHero?.();
      if (!active) {
        bridge.updateResurrectionButton?.();
        bridge.updateActionButtons?.();
        return;
      }

      refs.badgeWave.textContent = `Vague ${ctx.waveNumber}`;
      refs.badgeTurn.textContent = ctx.deploymentPhase
        ? "Déploiement"
        : ctx.wavePrepActive
        ? `Repositionnement ${ctx.currentTurnIndex + 1}/${ctx.turnOrderIds.length}`
        : `Round ${ctx.roundNumber} · Tour ${ctx.currentTurnIndex + 1}/${ctx.turnOrderIds.length}`;

      if (ctx.mobsActing) refs.badgePhase.textContent = "⚔ Mobs…";
      else if (ctx.deploymentPhase) refs.badgePhase.textContent = `📍 ${roleDataMap[active.role]?.name || active.role} · placement libre`;
      else if (ctx.selectedSpellIndex !== null) refs.badgePhase.textContent = `🎯 ${bridge.getSpellList?.(active)?.[ctx.selectedSpellIndex]?.name || ""}`;
      else if (active.wavePrepOnly) refs.badgePhase.textContent = `🪶 ${roleDataMap[active.role]?.name || active.role} · PM normaux · 0 action`;
      else refs.badgePhase.textContent = `${active.isMob ? "👿" : "⚡"} ${roleDataMap[active.role]?.name || active.role} · ${bridge.getRemainingActions?.(active) || 0} actions`;

      focusTopbarOnActive(false);
      bridge.updateResurrectionButton?.();
      bridge.updateActionButtons?.();
    }

    return {
      renderHeroList,
      renderMobList,
      renderSpellPanel,
      updateTopbar,
    };
  }

  global.PentaBattleUi = {
    createBattleUiController,
  };
})(window);
