/**
 * Dactylo Galop - Lot 3
 * Orchestration pédagogique (levels.js), accueil / sélecteur de niveaux,
 * Sas d'installation (Niveau 0), option Aide visuelle (mode boîte),
 * récapitulatif de fin de niveau et liaison avec canvas.js.
 */
(() => {
  "use strict";

  // =========================================================
  // 1. CONFIGURATION & ÉTAT GLOBAL
  // =========================================================
  const strictMode = true; // true = attend la bonne touche en cas d'erreur
  const STORAGE_KEY = "dactylo_galop_progress_v1";
  const HOME_ROW_CODES = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon"];

  const LEVELS = Array.isArray(window.DactyloLevels) ? window.DactyloLevels : [];

  const state = {
    activeView: "welcome", // "welcome" | "playing" | "summary"
    visualAidEnabled: true,

    currentLevelIndex: 0,
    phraseIndex: 0,
    currentText: "",
    cursorIndex: 0,

    score: 0,
    streak: 0,
    correctKeystrokes: 0,
    totalKeystrokes: 0,
    startTime: null,
    endTime: null,
    wrongPassedIndices: new Set(),
    wpmTimerId: null,

    completedLevels: new Set(),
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
  const statAccuracyEl = document.getElementById("stat-accuracy");
  const statWpmEl = document.getElementById("stat-wpm");

  const levelTitleDisplay = document.getElementById("levelTitleDisplay");
  const levelProgressDisplay = document.getElementById("levelProgressDisplay");
  const levelGoalDisplay = document.getElementById("levelGoalDisplay");
  const pedagogicalTipEl = document.getElementById("pedagogicalTip");

  const toggleVisualAidBtn = document.getElementById("toggleVisualAidBtn");
  const openLevelsBtn = document.getElementById("openLevelsBtn");

  // Modale Accueil / Sélecteur de niveaux
  const welcomeOverlay = document.getElementById("welcomeOverlay");
  const closeWelcomeBtn = document.getElementById("closeWelcomeBtn");
  const startRecommendedBtn = document.getElementById("startRecommendedBtn");
  const launchSasBtn = document.getElementById("launchSasBtn");
  const levelsGrid = document.getElementById("levelsGrid");

  // Modale Récapitulatif de fin de niveau
  const summaryOverlay = document.getElementById("summaryOverlay");
  const summaryStatusBadge = document.getElementById("summaryStatusBadge");
  const summaryTitle = document.getElementById("summaryTitle");
  const summarySubtitle = document.getElementById("summarySubtitle");
  const sumScoreEl = document.getElementById("sumScore");
  const sumAccuracyEl = document.getElementById("sumAccuracy");
  const sumWpmEl = document.getElementById("sumWpm");
  const sumTipTextEl = document.getElementById("sumTipText");
  const retryLevelBtn = document.getElementById("retryLevelBtn");
  const summaryLevelsBtn = document.getElementById("summaryLevelsBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");

  // Indexation rapide des touches virtuelles par event.code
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
  // 4. PERSISTANCE LOCALE & PROGRESSION
  // =========================================================
  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.completed)) {
        state.completedLevels = new Set(data.completed);
      }
      if (typeof data.recommended === "number") {
        state.recommendedLevelId = Math.min(LEVELS.length - 1, Math.max(0, data.recommended));
      }
    } catch (_) {
      // Ignore les erreurs localStorage en mode navigation privée
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          completed: Array.from(state.completedLevels),
          recommended: state.recommendedLevelId
        })
      );
    } catch (_) {
      // Ignore
    }
  }

  // =========================================================
  // 5. GESTION DES NIVEAUX & VUES (ACCUEIL / JEU / BILAN)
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

      const isCompleted = state.completedLevels.has(lvl.id);
      const isRecommended = lvl.id === state.recommendedLevelId;
      if (isCompleted) btn.classList.add("is-completed");
      if (isRecommended) btn.classList.add("is-recommended");

      const statusIcon = isCompleted ? "✓ " : isRecommended ? "★ " : "";
      btn.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">${statusIcon}Niveau ${lvl.id}</span>
          <span class="level-cat">${lvl.category}</span>
        </div>
        <div class="level-card-title">${lvl.title}</div>
        <div class="level-card-preview">${lvl.instruction}</div>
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
    const goalMet = accuracy >= level.goal.minAccuracy && wpm >= level.goal.minWpm;

    state.completedLevels.add(level.id);
    if (level.id + 1 < LEVELS.length) {
      state.recommendedLevelId = Math.max(state.recommendedLevelId, level.id + 1);
    }
    saveProgress();

    summaryStatusBadge.textContent = goalMet
      ? "🏆 Objectif atteint !"
      : "👍 Exercice terminé !";
    summaryStatusBadge.classList.toggle("goal-missed", !goalMet);

    summaryTitle.textContent = `Niveau ${level.id} terminé — ${level.title}`;
    summarySubtitle.textContent = goalMet
      ? "Ton cheval galope avec assurance, tu peux passer à la suite !"
      : `Objectif conseillé : ${level.goal.label}. Tu peux recommencer ou continuer.`;

    sumScoreEl.textContent = String(state.score);
    sumAccuracyEl.textContent = `${accuracy}%`;
    sumWpmEl.textContent = `${wpm} MPM`;
    sumTipTextEl.textContent = level.tip;

    const hasNext = state.currentLevelIndex + 1 < LEVELS.length;
    nextLevelBtn.style.display = hasNext ? "inline-flex" : "none";

    summaryOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 6. RENDU DE LA PHRASE, STATS & AIDE VISUELLE (MODE BOÎTE)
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
    statScoreEl.textContent = String(state.score);
    statAccuracyEl.textContent = `${computeAccuracy()}%`;
    statWpmEl.textContent = `${computeCurrentWpm()} MPM`;
  }

  function toggleVisualAid() {
    state.visualAidEnabled = !state.visualAidEnabled;
    document.body.classList.toggle("visual-aid-hidden", !state.visualAidEnabled);
    toggleVisualAidBtn.setAttribute("aria-pressed", String(state.visualAidEnabled));

    if (state.visualAidEnabled) {
      toggleVisualAidBtn.textContent = "👁️ Aide visuelle : Activée";
      toggleVisualAidBtn.className = "btn-pill btn-aid-on";
    } else {
      toggleVisualAidBtn.textContent = "🙈 Aide visuelle : Masquée (mode boîte)";
      toggleVisualAidBtn.className = "btn-pill btn-aid-off";
    }
  }

  // =========================================================
  // 7. GUIDAGE CLAVIER VIRTUEL & SCHÉMA DES DEUX MAINS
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
  // 8. GESTION DES ENTRÉES CLAVIER (KEYDOWN / KEYUP)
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

    // Empêche les comportements par défaut sur Espace, Tab et ' (Firefox) durant la frappe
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

    // Cas spécial Niveau 0 (Sas d'installation) : Espace lance la séance sur le Niveau 1
    if (level.isSetupStep) {
      if (eventCode === "Space" || typedChar === " ") {
        state.completedLevels.add(0);
        state.recommendedLevelId = Math.max(state.recommendedLevelId, 1);
        saveProgress();
        if (window.EquestrianScene) {
          window.EquestrianScene.onCorrectKey({ streak: 4, wpm: 20, isSpace: true });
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
      state.score += 10;
      state.cursorIndex += 1;
      renderPhrase();

      if (window.EquestrianScene) {
        window.EquestrianScene.onCorrectKey({
          streak: state.streak,
          wpm: computeCurrentWpm(),
          isSpace: typedChar === " "
        });
      }
    } else {
      state.streak = 0;
      state.score = Math.max(0, state.score - 2);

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

    // Fin de la série courante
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
  // 9. INITIALISATION & ÉCOUTEURS D'INTERFACE
  // =========================================================
  function init() {
    loadProgress();

    if (window.EquestrianScene) {
      window.EquestrianScene.init(canvas);
    }

    // Prépare l'affichage du niveau conseillé en arrière-plan
    const initialLevelIdx = LEVELS.findIndex((l) => l.id === state.recommendedLevelId);
    state.currentLevelIndex = initialLevelIdx !== -1 ? initialLevelIdx : 0;
    const initLvl = getCurrentLevel();
    state.currentText = initLvl.phrases[0];
    updateLevelHeaderUI();
    renderPhrase();
    updateStatsUI();

    // Affiche l'écran d'accueil au démarrage
    showWelcomeScreen();

    // Écouteurs clavier
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", releaseAllPressedKeys);

    // Écouteurs boutons
    toggleVisualAidBtn.addEventListener("click", () => {
      toggleVisualAid();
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