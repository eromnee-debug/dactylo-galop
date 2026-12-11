/**
 * Dactylo Galop - Lot 4
 * Synthétiseur d'effets sonores doux via la Web Audio API uniquement.
 * Aucun fichier audio externe requis (compatible 100% GitHub Pages).
 */
(() => {
  "use strict";

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  const state = {
    ctx: null,
    muted: false
  };

  function ensureContext() {
    if (state.muted || !AudioCtx) return null;

    if (!state.ctx) {
      try {
        state.ctx = new AudioCtx();
      } catch (_) {
        return null;
      }
    }

    if (state.ctx.state === "suspended") {
      state.ctx.resume().catch(() => {});
    }

    return state.ctx;
  }

  function setMuted(isMuted) {
    state.muted = Boolean(isMuted);
  }

  function isMuted() {
    return state.muted;
  }

  function toggleMute() {
    state.muted = !state.muted;
    if (!state.muted) {
      ensureContext();
    }
    return state.muted;
  }

  /**
   * Clic léger et discret sur bonne frappe, avec légère montée de hauteur selon le combo.
   */
  function playKeyClick(combo = 0) {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Légère progression de fréquence plafonnée pour rester douce
    const pitchOffset = Math.min(combo, 24) * 9;
    const baseFreq = 520 + pitchOffset;

    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.032);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.048);
  }

  /**
   * Petit bruit mat / "toc" doux sur faute de frappe.
   */
  function playMistake() {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(86, now + 0.085);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Petit carillon léger lors du franchissement d'un obstacle.
   */
  function playObstacleJump() {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880.0]; // Ré5 -> La5

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.055, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  /**
   * Carillon joyeux lors de la validation d'un niveau (3 ou 4 notes selon les étoiles).
   */
  function playLevelComplete(stars = 3) {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const melody = stars >= 3
      ? [523.25, 659.25, 783.99, 1046.5] // Do5 - Mi5 - Sol5 - Do6
      : [523.25, 659.25, 783.99];

    melody.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  window.DactyloAudio = {
    setMuted,
    isMuted,
    toggleMute,
    playKeyClick,
    playMistake,
    playObstacleJump,
    playLevelComplete
  };
})();
