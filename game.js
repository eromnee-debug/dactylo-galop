/**
 * Dactylo Galop - Lot 4
 * Moteur complet : combos & multiplicateurs, calcul d'étoiles (1 à 3),
 * synthèse audio (audio.js), sauvegarde sécurisée dans localStorage,
 * niveaux progressifs (levels.js) et scène équestre (canvas.js).
 */
(() => {
  "use strict";

  // =========================================================
  // 1. CONFIGURATION & ÉTAT GLOBAL
  // =========================================================
  const strictMode = true; // true = attend la bonne touche en cas d'erreur
  const STORAGE_KEY = "dactylo_galop_save_v2";
  const HOME_ROW_CODES = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon"];

  const LEVELS = Array.isArray(window.DactyloLevels) ? window.DactyloLevels : [];

  const state = {
    activeView: "welcome", // "welcome" | "playing" | "summary"
    visualAidEnabled: true,
    muted: false,

    currentLevelIndex: 0,
    phraseIndex: 0,
    currentText: "",
    cursorIndex: 0,

    score: 0,
    streak: 0,
    maxStreak: 0,
    correctKeystrokes: 0,
    totalKeystrokes: 0,
    startTime: null,
    endTime: null,
    wrongPassedIndices: new Set(),
    wpmTimerId: null,

    // Progression sauvegardée par niveau : { [id]: { completed, stars, bestScore, bestWpm, bestAccuracy } }
    levelStats: {},
    recommendedLevelId: 0
  };

  // =========================================================
  // 2. RÉFÉRENCES DOM
  // =========================================================
  const canvas = document.getElementById("gameCanvas");
  const typingBox = document.getElementById("typingBox");
  const virtualKeyboard = document.getElementById("virtualKeyboard");
  const handsPanel = document.getElementById("handsPanel");

  const statLevelEl = document.getElementById("stat-level");
  const statScoreEl = document.getElementById("stat-score");
  const statComboBox = document.getElementById("statComboBox");
  const statComboEl = document.getElementById("stat-combo");
  const statAccuracyEl = document.getElementById("stat-accuracy");
  const statWpmEl = document.getElementById("stat-wpm");

  const levelTitleDisplay = document.getElementById("levelTitleDisplay");
  const levelProgressDisplay = document.getElementById("levelProgressDisplay");
  const levelGoalDisplay = document.getElementById("levelGoalDisplay");
  const pedagogicalTipEl = document.getElementById("pedagogicalTip");

  const toggleAudioBtn = document.getElementById("toggleAudioBtn");
  const toggleVisualAidBtn = document.getElementById("toggleVisualAidBtn");
  const openLevelsBtn = document.getElementById("openLevelsBtn");

  // Modale Accueil / Sélecteur de niveaux
  const welcomeOverlay = document.getElementById("welcomeOverlay");
  const totalStarsBadge = document.getElementById("totalStarsBadge");
  const closeWelcomeBtn = document.getElementById("closeWelcomeBtn");
  const startRecommendedBtn = document.getElementById("startRecommendedBtn");
  const launchSasBtn = document.getElementById("launchSasBtn");
  const levelsGrid = document.getElementById("levelsGrid");

  // Modale Récapitulatif de fin de niveau
  const summaryOverlay = document.getElementById("summaryOverlay");
  const summaryStatusBadge = document.getElementById("summaryStatusBadge");
  const summaryStarsEl = document.getElementById("summaryStars");
  const summaryTitle = document.getElementById("summaryTitle");
  const summarySubtitle = document.getElementById("summarySubtitle");
  const sumScoreEl = document.getElementById("sumScore");
  const sumAccuracyEl = document.getElementById("sumAccuracy");
  const sumWpmEl = document.getElementById("sumWpm");
  const sumBestLineEl = document.getElementById("sumBestLine");
  const sumTipTextEl = document.getElementById("sumTipText");
  const retryLevelBtn = document.getElementById("retryLevelBtn");
  const summaryLevelsBtn = document.getElementById("summaryLevelsBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");

  const keyElementsByCode = new Map();
  virtualKeyboard.querySelectorAll(".key[data-code]").forEach((keyEl) => {
    keyElementsByCode.set(keyEl.dataset.code, keyEl);
  });

  // =========================================================
  // 3. CORRESPONDANCE CARACTÈRES -> EVENT.CODE (AZERTY BELGE)
  // =========================================================
  const LEFT_HAND_CODES = new Set([
    "Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5",
    "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT",
    "KeyA", "KeyS", "KeyD", "KeyF", "KeyG",
    "IntlBackslash", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB"
  ]);

  const FINGER_CLASSES = ["lp", "lr", "lm", "li", "th", "ri", "rm", "rr", "rp"];

  const CHAR_TO_KEY_COMBO = {
    " ": { code: "Space", shift: false, altGr: false },

    // Rangée 1
    "²": { code: "Backquote", shift: false, altGr: false },
    "³": { code: "Backquote", shift: true, altGr: false },
    "&": { code: "Digit1", shift: false, altGr: false },
    "1": { code: "Digit1", shift: true, altGr: false },
    "|": { code: "Digit1", shift: false, altGr: true },
    "é": { code: "Digit2", shift: false, altGr: false },
    "2": { code: "Digit2", shift: true, altGr: false },
    "@": { code: "Digit2", shift: false, altGr: true },
    '"': { code: "Digit3", shift: false, altGr: false },
    "3": { code: "Digit3", shift: true, altGr: false },
    "#": { code: "Digit3", shift: false, altGr: true },
    "'": { code: "Digit4", shift: false, altGr: false },
    "4": { code: "Digit4", shift: true, altGr: false },
    "(": { code: "Digit5", shift: false, altGr: false },
    "5": { code: "Digit5", shift: true, altGr: false },
    "§": { code: "Digit6", shift: false, altGr: false },
    "6": { code: "Digit6", shift: true, altGr: false },
    "è": { code: "Digit7", shift: false, altGr: false },
    "7": { code: "Digit7", shift: true, altGr: false },
    "!": { code: "Digit8", shift: false, altGr: false },
    "8": { code: "Digit8", shift: true, altGr: false },
    "ç": { code: "Digit9", shift: false, altGr: false },
    "9": { code: "Digit9", shift: true, altGr: false },
    "{": { code: "Digit9", shift: false, altGr: true },
    "à": { code: "Digit0", shift: false, altGr: false },
    "0": { code: "Digit0", shift: true, altGr: false },
    "}": { code: "Digit0", shift: false, altGr: true },
    ")": { code: "Minus", shift: false, altGr: false },
    "°": { code: "Minus", shift: true, altGr: false },
    "-": { code: "Equal", shift: false, altGr: false },
    "_": { code: "Equal", shift: true, altGr: false },

    // Rangée 2
    "a": { code: "KeyQ", shift: false, altGr: false },
    "z": { code: "KeyW", shift: false, altGr: false },
    "e": { code: "KeyE", shift: false, altGr: false },
    "€": { code: "KeyE", shift: false, altGr: true },
    "r": { code: "KeyR", shift: false, altGr: false },
    "t": { code: "KeyT", shift: false, altGr: false },
    "y": { code: "KeyY", shift: false, altGr: false },
    "u": { code: "KeyU", shift: false, altGr: false },
    "i": { code: "KeyI", shift: false, altGr: false },
    "o": { code: "KeyO", shift: false, altGr: false },
    "p": { code: "KeyP", shift: false, altGr: false },
    "^": { code: "BracketLeft", shift: false, altGr: false },
    "¨": { code: "BracketLeft", shift: true, altGr: false },
    "[": { code: "BracketLeft", shift: false, altGr: true },
    "$": { code: "BracketRight", shift: false, altGr: false },
    "*": { code: "BracketRight", shift: true, altGr: false },
    "]": { code: "BracketRight", shift: false, altGr: true },

    // Rangée 3
    "q": { code: "KeyA", shift: false, altGr: false },
    "s": { code: "KeyS", shift: false, altGr: false },
    "d": { code: "KeyD", shift: false, altGr: false },
    "f": { code: "KeyF", shift: false, altGr: false },
    "g": { code: "KeyG", shift: false, altGr: false },
    "h": { code: "KeyH", shift: false, altGr: false },
    "j": { code: "KeyJ", shift: false, altGr: false },
    "k": { code: "KeyK", shift: false, altGr: false },
    "l": { code: "KeyL", shift: false, altGr: false },
    "m": { code: "Semicolon", shift: false, altGr: false },
    "ù": { code: "Quote", shift: false, altGr: false },
    "%": { code: "Quote", shift: true, altGr: false },
    "´": { code: "Quote", shift: false, altGr: true },
    "µ": { code: "Backslash", shift: false, altGr: false },
    "£": { code: "Backslash", shift: true, altGr: false },
    "`": { code: "Backslash", shift: false, altGr: true },

    // Rangée 4
    "<": { code: "IntlBackslash", shift: false, altGr: false },
    ">": { code: "IntlBackslash", shift: true, altGr: false },
    "\\": { code: "IntlBackslash", shift: false, altGr: true },
    "w": { code: "KeyZ", shift: false, altGr: false },
    "x": { code: "KeyX", shift: false, altGr: false },
    "c": { code: "KeyC", shift: false, altGr: false },
    "v": { code: "KeyV", shift: false, altGr: false },
    "b": { code: "KeyB", shift: false, altGr: false },
    "n": { code: "KeyN", shift: false, altGr: false },
    ",": { code: "KeyM", shift: false, altGr: false },
    "?": { code: "KeyM", shift: true, altGr: false },
    ";": { code: "Comma", shift: false, altGr: false },
    ".": { code: "Comma", shift: true, altGr: false },
    ":": { code: "Period", shift: false, altGr: false },
    "/": { code: "Period", shift: true, altGr: false },
    "=": { code: "Slash", shift: false, altGr: false },
    "+": { code: "Slash", shift: true, altGr: false },
    "~": { code: "Slash", shift: false, altGr: true }
  };

  "azertyuiopqsdfghjklmwxcvbn".split("").forEach((letter) => {
    const baseCombo = CHAR_TO_KEY_COMBO[letter];
    CHAR_TO_KEY_COMBO[letter.toUpperCase()] = {
      code: baseCombo.code,
      shift: true,
      altGr: false
    };
  });

  function normalizeEventCode(code) {
    if (code === "IntlHash") return "Backslash";
    return code;
  }

  function getFingerIdFromKey(keyEl) {
    if (!keyEl) return null;
    for (const id of FINGER_CLASSES) {
      if (keyEl.classList.contains(`f-${id}`)) return id;
    }
    return null;
  }

  // =========================================================
  // 4. SAUVEGARDE SÉCURISÉE (localStorage + try/catch)
  // =========================================================
  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);

      if (data && typeof data.levelStats === "object" && data.levelStats !== null) {
        state.levelStats = data.levelStats;
      }
      if (typeof data.recommended === "number") {
        state.recommendedLevelId = Math.min(LEVELS.length - 1, Math.max(0, data.recommended));
      }
      if (data && data.preferences) {
        if (typeof data.preferences.visualAidEnabled === "boolean") {
          state.visualAidEnabled = data.preferences.visualAidEnabled;
        }
        if (typeof data.preferences.muted === "boolean") {
          state.muted = data.preferences.muted;
        }
      }
    } catch (_) {
      // Stockage bloqué ou mode privé : fonctionne normalement sans persistance
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          levelStats: state.levelStats,
          recommended: state.recommendedLevelId,
          preferences: {
            visualAidEnabled: state.visualAidEnabled,
            muted: state.muted
          }
        })
      );
    } catch (_) {
      // Ignore proprement si le stockage est désactivé
    }
  }

  // =========================================================
  // 5. GAMIFICATION : COMBO, MULTIPLICATEUR & ÉTOILES
  // =========================================================
  function getScoreMultiplier(streak) {
    if (streak >= 30) return 4;
    if (streak >= 15) return 3;
    if (streak >= 5) return 2;
    return 1;
  }

  function calculateStars(level, accuracy, wpm) {
    if (level.isSetupStep) return 3;

    const accOk = accuracy >= level.goal.minAccuracy;
    const wpmOk = wpm >= level.goal.minWpm;

    if (accOk && wpmOk) return 3;
    if (accOk || (accuracy >= level.goal.minAccuracy - 5 && wpm >= Math.max(0, level.goal.minWpm - 3))) {
      return 2;
    }
    return 1;
  }

  function renderStarsHTML(starsCount) {
    let html = "";
    for (let i = 1; i <= 3; i++) {
      html += i <= starsCount ? "<span>★</span>" : '<span class="star-empty">☆</span>';
    }
    return html;
  }

  function getTotalEarnedStars() {
    return LEVELS.reduce((sum, lvl) => {
      const stats = state.levelStats[lvl.id];
      return sum + (stats && stats.stars ? stats.stars : 0);
    }, 0);
  }

  // =========================================================
  // 6. GESTION DES NIVEAUX & VUES (ACCUEIL / JEU / BILAN)
  // =========================================================
  function getCurrentLevel() {
    return LEVELS[state.currentLevelIndex] || LEVELS[0];
  }

  function startLevel(levelId) {
    const index = LEVELS.findIndex((lvl) => lvl.id === levelId);
    if (index === -1) return;

    if (state.wpmTimerId) {
      window.clearInterval(state.wpmTimerId);
      state.wpmTimerId = null;
    }

    const level = LEVELS[index];
    state.currentLevelIndex = index;
    state.phraseIndex = 0;
    state.currentText = level.phrases[0];
    state.cursorIndex = 0;
    state.score = 0;
    state.streak = 0;
    state.maxStreak = 0;
    state.correctKeystrokes = 0;
    state.totalKeystrokes = 0;
    state.startTime = null;
    state.endTime = null;
    state.wrongPassedIndices.clear();
    state.activeView = "playing";

    welcomeOverlay.classList.add("hidden");
    summaryOverlay.classList.add("hidden");

    updateLevelHeaderUI();
    renderPhrase();
    updateStatsUI();
  }

  function updateLevelHeaderUI() {
    const level = getCurrentLevel();
    statLevelEl.textContent = String(level.id);
    levelTitleDisplay.textContent = `Niveau ${level.id} — ${level.title}`;
    levelProgressDisplay.textContent = level.isSetupStep
      ? "Sas d'installation"
      : `Série ${state.phraseIndex + 1}/${level.phrases.length}`;
    levelGoalDisplay.textContent = level.goal.label;
    pedagogicalTipEl.innerHTML = `💡 <strong>Conseil :</strong> ${level.tip}`;
  }

  function showWelcomeScreen() {
    state.activeView = "welcome";
    summaryOverlay.classList.add("hidden");
    welcomeOverlay.classList.remove("hidden");

    const maxPossibleStars = LEVELS.length * 3;
    totalStarsBadge.textContent = `⭐ ${getTotalEarnedStars()} / ${maxPossibleStars} étoiles`;

    const recLevel = LEVELS.find((l) => l.id === state.recommendedLevelId) || LEVELS[0];
    startRecommendedBtn.textContent = `▶ Démarrer : Niveau ${recLevel.id} (${recLevel.title})`;
    renderLevelsGrid();
  }

  function renderLevelsGrid() {
    levelsGrid.innerHTML = "";
    LEVELS.forEach((lvl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-card";

      const saved = state.levelStats[lvl.id];
      const isCompleted = Boolean(saved && saved.completed);
      const stars = saved && saved.stars ? saved.stars : 0;
      const isRecommended = lvl.id === state.recommendedLevelId;

      if (isCompleted) btn.classList.add("is-completed");
      if (isRecommended) btn.classList.add("is-recommended");

      const statusBadge = isCompleted ? "✓ Réussi" : isRecommended ? "★ Conseillé" : `Niveau ${lvl.id}`;
      const recordsHTML = isCompleted
        ? `<div class="level-card-records">
             <span>Niv. ${lvl.id} • ${lvl.category}</span>
             <span>${saved.bestWpm || 0} MPM • ${saved.bestScore || 0} pts</span>
           </div>`
        : `<div class="level-card-records">
             <span>${lvl.category}</span>
             <span>${lvl.goal.minWpm > 0 ? `${lvl.goal.minWpm} MPM` : "Posture"}</span>
           </div>`;

      btn.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">${statusBadge}</span>
          <span class="level-stars-inline" aria-label="${stars} sur 3 étoiles">${renderStarsHTML(stars)}</span>
        </div>
        <div class="level-card-title">Niv. ${lvl.id} — ${lvl.title}</div>
        <div class="level-card-preview">${lvl.instruction}</div>
        ${recordsHTML}
      `;

      btn.addEventListener("click", () => startLevel(lvl.id));
      levelsGrid.appendChild(btn);
    });
  }

  function showSummaryScreen() {
    state.activeView = "summary";
    state.endTime = Date.now();
    if (state.wpmTimerId) {
      window.clearInterval(state.wpmTimerId);
      state.wpmTimerId = null;
    }

    const level = getCurrentLevel();
    const accuracy = computeAccuracy();
    const wpm = computeCurrentWpm();
    const stars = calculateStars(level, accuracy, wpm);
    const goalMet = stars === 3;

    // Mise à jour des records sauvegardés
    const prev = state.levelStats[level.id] || {
      completed: false,
      stars: 0,
      bestScore: 0,
      bestWpm: 0,
      bestAccuracy: 0
    };

    const isNewRecord = state.score > prev.bestScore || wpm > prev.bestWpm;
    state.levelStats[level.id] = {
      completed: true,
      stars: Math.max(prev.stars, stars),
      bestScore: Math.max(prev.bestScore, state.score),
      bestWpm: Math.max(prev.bestWpm, wpm),
      bestAccuracy: Math.max(prev.bestAccuracy, accuracy)
    };

    if (level.id + 1 < LEVELS.length) {
      state.recommendedLevelId = Math.max(state.recommendedLevelId, level.id + 1);
    }
    saveProgress();

    if (window.DactyloAudio) {
      window.DactyloAudio.playLevelComplete(stars);
    }

    summaryStarsEl.innerHTML = renderStarsHTML(stars);
    summaryStatusBadge.textContent = goalMet
      ? "🏆 Objectif atteint — 3 étoiles !"
      : stars === 2
        ? "✨ Très bien — 2 étoiles !"
        : "👍 Exercice terminé — 1 étoile";
    summaryStatusBadge.classList.toggle("goal-missed", !goalMet);

    summaryTitle.textContent = `Niveau ${level.id} terminé — ${level.title}`;
    summarySubtitle.textContent = goalMet
      ? "Ton cheval galope avec assurance, tu peux passer à l'étape suivante !"
      : `Objectif 3 étoiles : ${level.goal.label}. Recommence ou continue !`;

    sumScoreEl.textContent = String(state.score);
    sumAccuracyEl.textContent = `${accuracy}%`;
    sumWpmEl.textContent = `${wpm} MPM`;

    const saved = state.levelStats[level.id];
    sumBestLineEl.textContent =
      (isNewRecord ? "🌟 Nouveau record ! " : "") +
      `Meilleur score : ${saved.bestScore} pts • Meilleure vitesse : ${saved.bestWpm} MPM • Combo max : ${state.maxStreak}`;

    sumTipTextEl.textContent = level.tip;

    const hasNext = state.currentLevelIndex + 1 < LEVELS.length;
    nextLevelBtn.style.display = hasNext ? "inline-flex" : "none";

    summaryOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 7. RENDU DE LA PHRASE, STATS & PRÉFÉRENCES (AIDE / SON)
  // =========================================================
  function computeAccuracy() {
    if (state.totalKeystrokes === 0) return 100;
    return Math.round((state.correctKeystrokes / state.totalKeystrokes) * 100);
  }

  function computeCurrentWpm() {
    if (state.startTime === null || state.correctKeystrokes === 0) return 0;
    const endRef = state.endTime || Date.now();
    const elapsedMinutes = (endRef - state.startTime) / 60000;
    if (elapsedMinutes <= 0.008) return 0;
    return Math.round(state.correctKeystrokes / 5 / elapsedMinutes);
  }

  function renderPhrase() {
    const level = getCurrentLevel();
    typingBox.innerHTML = "";

    if (level.isSetupStep) {
      typingBox.classList.add("setup-prompt");
      typingBox.innerHTML = `
        <span>Pose tes doigts sur <strong>Q S D F</strong> et <strong>J K L M</strong>, puis appuie sur</span>
        <span class="setup-space-pill">Espace</span>
        <span>avec le pouce pour lancer la séance !</span>
      `;
      highlightNextVirtualKeys();
      return;
    }

    typingBox.classList.remove("setup-prompt");
    const chars = state.currentText.split("");
    chars.forEach((ch, idx) => {
      const span = document.createElement("span");
      span.className = "typing-char";
      if (ch === " ") {
        span.classList.add("char-space");
      }
      span.textContent = ch;

      if (idx < state.cursorIndex) {
        span.classList.add(
          state.wrongPassedIndices.has(idx) ? "char-wrong-passed" : "char-done"
        );
      } else if (idx === state.cursorIndex) {
        span.classList.add("char-current");
      }

      typingBox.appendChild(span);
    });

    highlightNextVirtualKeys();
  }

  function updateStatsUI() {
    const multiplier = getScoreMultiplier(state.streak);
    statScoreEl.textContent = String(state.score);
    statComboEl.textContent = `${state.streak} (×${multiplier})`;
    statComboBox.classList.toggle("combo-hot", multiplier >= 2);
    statAccuracyEl.textContent = `${computeAccuracy()}%`;
    statWpmEl.textContent = `${computeCurrentWpm()} MPM`;
  }

  function applyVisualAidUI() {
    document.body.classList.toggle("visual-aid-hidden", !state.visualAidEnabled);
    toggleVisualAidBtn.setAttribute("aria-pressed", String(state.visualAidEnabled));

    if (state.visualAidEnabled) {
      toggleVisualAidBtn.textContent = "👁️ Aide : Activée";
      toggleVisualAidBtn.className = "btn-pill btn-aid-on";
    } else {
      toggleVisualAidBtn.textContent = "🙈 Mode boîte";
      toggleVisualAidBtn.className = "btn-pill btn-aid-off";
    }
  }

  function applyAudioUI() {
    if (window.DactyloAudio) {
      window.DactyloAudio.setMuted(state.muted);
    }
    toggleAudioBtn.setAttribute("aria-pressed", String(!state.muted));

    if (state.muted) {
      toggleAudioBtn.textContent = "🔇 Muet";
      toggleAudioBtn.className = "btn-pill btn-sound-off";
    } else {
      toggleAudioBtn.textContent = "🔊 Son";
      toggleAudioBtn.className = "btn-pill btn-sound-on";
    }
  }

  // =========================================================
  // 8. GUIDAGE CLAVIER VIRTUEL & SCHÉMA DES DEUX MAINS
  // =========================================================
  function clearNextKeyHighlights() {
    virtualKeyboard.querySelectorAll(".key.next-key, .key.home-row-guide").forEach((el) => {
      el.classList.remove("next-key", "home-row-guide");
    });
    handsPanel.querySelectorAll(".finger-active").forEach((el) => {
      el.classList.remove("finger-active");
    });
  }

  function highlightActiveFingers(fingerIds) {
    fingerIds.forEach((fingerId) => {
      handsPanel
        .querySelectorAll(`[data-finger="${fingerId}"]`)
        .forEach((el) => el.classList.add("finger-active"));
    });
  }

  function highlightNextVirtualKeys() {
    clearNextKeyHighlights();

    const level = getCurrentLevel();
    if (level.isSetupStep) {
      HOME_ROW_CODES.forEach((code) => {
        const el = keyElementsByCode.get(code);
        if (el) el.classList.add("home-row-guide");
      });
    }

    if (state.cursorIndex >= state.currentText.length) return;
    const expectedChar = state.currentText[state.cursorIndex];
    const combo = CHAR_TO_KEY_COMBO[expectedChar];
    if (!combo) return;

    const activeFingers = new Set();

    const targetKey = keyElementsByCode.get(combo.code);
    if (targetKey) {
      targetKey.classList.add("next-key");
      const mainFinger = getFingerIdFromKey(targetKey);
      if (mainFinger) activeFingers.add(mainFinger);
    }

    if (combo.shift) {
      const shiftCode = LEFT_HAND_CODES.has(combo.code) ? "ShiftRight" : "ShiftLeft";
      const shiftEl = keyElementsByCode.get(shiftCode);
      if (shiftEl) {
        shiftEl.classList.add("next-key");
        const shiftFinger = getFingerIdFromKey(shiftEl);
        if (shiftFinger) activeFingers.add(shiftFinger);
      }
    }

    if (combo.altGr) {
      const altGrEl = keyElementsByCode.get("AltRight");
      if (altGrEl) {
        altGrEl.classList.add("next-key");
        const altFinger = getFingerIdFromKey(altGrEl);
        if (altFinger) activeFingers.add(altFinger);
      }
    }

    highlightActiveFingers(activeFingers);
  }

  function triggerErrorFlashOnCurrentChar() {
    const currentSpan = typingBox.children[state.cursorIndex];
    if (!currentSpan) return;

    currentSpan.classList.remove("char-error");
    void currentSpan.offsetWidth;
    currentSpan.classList.add("char-error");
  }

  // =========================================================
  // 9. GESTION DES ENTRÉES CLAVIER (KEYDOWN / KEYUP)
  // =========================================================
  const IGNORED_TYPING_CODES = new Set([
    "ShiftLeft", "ShiftRight",
    "ControlLeft", "ControlRight",
    "AltLeft", "AltRight",
    "MetaLeft", "MetaRight",
    "CapsLock", "Tab", "Escape",
    "Enter", "Backspace",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"
  ]);

  function handleKeyDown(e) {
    const code = normalizeEventCode(e.code);

    if (
      state.activeView === "playing" &&
      (code === "Space" ||
        code === "Tab" ||
        (!e.ctrlKey && !e.metaKey && (e.key === "'" || e.key === "/")))
    ) {
      e.preventDefault();
    }

    const virtualKey = keyElementsByCode.get(code);
    if (virtualKey) {
      virtualKey.classList.add("pressed");
    }

    if (state.activeView !== "playing") return;
    if (e.ctrlKey || e.metaKey || IGNORED_TYPING_CODES.has(code)) return;
    if (e.key.length !== 1 && e.key !== "Dead") return;

    processCharacterInput(e.key, code);
  }

  function handleKeyUp(e) {
    const code = normalizeEventCode(e.code);
    const virtualKey = keyElementsByCode.get(code);
    if (virtualKey) {
      virtualKey.classList.remove("pressed");
    }
  }

  function releaseAllPressedKeys() {
    virtualKeyboard.querySelectorAll(".key.pressed").forEach((el) => {
      el.classList.remove("pressed");
    });
  }

  function processCharacterInput(typedChar, eventCode) {
    const level = getCurrentLevel();

    // Cas spécial Niveau 0 : validation du Sas avec Espace
    if (level.isSetupStep) {
      if (eventCode === "Space" || typedChar === " ") {
        const prev = state.levelStats[0] || { bestScore: 0, bestWpm: 0, bestAccuracy: 100 };
        state.levelStats[0] = {
          completed: true,
          stars: 3,
          bestScore: prev.bestScore,
          bestWpm: prev.bestWpm,
          bestAccuracy: 100
        };
        state.recommendedLevelId = Math.max(state.recommendedLevelId, 1);
        saveProgress();

        if (window.DactyloAudio) {
          window.DactyloAudio.playObstacleJump();
        }
        if (window.EquestrianScene) {
          window.EquestrianScene.onCorrectKey({ streak: 4, multiplier: 1, wpm: 20, isSpace: true });
        }
        startLevel(1);
      }
      return;
    }

    if (state.cursorIndex >= state.currentText.length) return;

    if (state.startTime === null) {
      state.startTime = Date.now();
      state.wpmTimerId = window.setInterval(updateStatsUI, 500);
    }

    const expectedChar = state.currentText[state.cursorIndex];
    const expectedCombo = CHAR_TO_KEY_COMBO[expectedChar];

    const matchesDeadKey =
      typedChar === "Dead" && expectedCombo && expectedCombo.code === eventCode;

    const isCorrect = typedChar === expectedChar || matchesDeadKey;
    state.totalKeystrokes += 1;

    if (isCorrect) {
      state.correctKeystrokes += 1;
      state.streak += 1;
      state.maxStreak = Math.max(state.maxStreak, state.streak);

      const multiplier = getScoreMultiplier(state.streak);
      state.score += 10 * multiplier;
      state.cursorIndex += 1;

      renderPhrase();

      if (window.DactyloAudio) {
        window.DactyloAudio.playKeyClick(state.streak);
      }

      if (window.EquestrianScene) {
        window.EquestrianScene.onCorrectKey({
          streak: state.streak,
          multiplier,
          wpm: computeCurrentWpm(),
          isSpace: typedChar === " "
        });
      }
    } else {
      state.streak = 0;
      state.score = Math.max(0, state.score - 2);

      if (window.DactyloAudio) {
        window.DactyloAudio.playMistake();
      }
      if (window.EquestrianScene) {
        window.EquestrianScene.onMistake();
      }

      if (strictMode) {
        triggerErrorFlashOnCurrentChar();
      } else {
        state.wrongPassedIndices.add(state.cursorIndex);
        state.cursorIndex += 1;
        renderPhrase();
        triggerErrorFlashOnCurrentChar();
      }
    }

    updateStatsUI();

    if (state.cursorIndex >= state.currentText.length) {
      clearNextKeyHighlights();

      if (state.phraseIndex + 1 < level.phrases.length) {
        state.phraseIndex += 1;
        state.currentText = level.phrases[state.phraseIndex];
        state.cursorIndex = 0;
        state.wrongPassedIndices.clear();
        updateLevelHeaderUI();
        window.setTimeout(renderPhrase, 320);
      } else {
        if (window.EquestrianScene) {
          window.EquestrianScene.onPhraseComplete();
        }
        window.setTimeout(showSummaryScreen, 380);
      }
    }
  }

  // =========================================================
  // 10. INITIALISATION & ÉCOUTEURS D'INTERFACE
  // =========================================================
  function init() {
    loadProgress();
    applyVisualAidUI();
    applyAudioUI();

    if (window.EquestrianScene) {
      window.EquestrianScene.init(canvas);
      window.EquestrianScene.setOnJumpCallback(() => {
        if (window.DactyloAudio) {
          window.DactyloAudio.playObstacleJump();
        }
      });
    }

    const initialLevelIdx = LEVELS.findIndex((l) => l.id === state.recommendedLevelId);
    state.currentLevelIndex = initialLevelIdx !== -1 ? initialLevelIdx : 0;
    const initLvl = getCurrentLevel();
    state.currentText = initLvl.phrases[0];
    updateLevelHeaderUI();
    renderPhrase();
    updateStatsUI();

    showWelcomeScreen();

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", releaseAllPressedKeys);

    toggleAudioBtn.addEventListener("click", () => {
      if (window.DactyloAudio) {
        state.muted = window.DactyloAudio.toggleMute();
      } else {
        state.muted = !state.muted;
      }
      applyAudioUI();
      saveProgress();
      toggleAudioBtn.blur();
    });

    toggleVisualAidBtn.addEventListener("click", () => {
      state.visualAidEnabled = !state.visualAidEnabled;
      applyVisualAidUI();
      saveProgress();
      toggleVisualAidBtn.blur();
    });

    openLevelsBtn.addEventListener("click", () => {
      openLevelsBtn.blur();
      showWelcomeScreen();
    });

    closeWelcomeBtn.addEventListener("click", () => {
      welcomeOverlay.classList.add("hidden");
      state.activeView = "playing";
    });

    startRecommendedBtn.addEventListener("click", () => {
      startLevel(state.recommendedLevelId);
    });

    launchSasBtn.addEventListener("click", () => {
      startLevel(0);
    });

    retryLevelBtn.addEventListener("click", () => {
      startLevel(getCurrentLevel().id);
    });

    summaryLevelsBtn.addEventListener("click", () => {
      showWelcomeScreen();
    });

    nextLevelBtn.addEventListener("click", () => {
      const nextIdx = state.currentLevelIndex + 1;
      if (nextIdx < LEVELS.length) {
        startLevel(LEVELS[nextIdx].id);
      } else {
        showWelcomeScreen();
      }
    });
  }

  init();
})();
