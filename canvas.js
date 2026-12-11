/**
 * Dactylo Galop - Lot 4
 * Module d'animation de la scène équestre sur Canvas HTML5.
 * Gère le parallax champêtre, les obstacles (jardinière fleurie, rivière, muret en pierre),
 * la cavalière sur son cheval bai/alezan, les particules, les sauts liés aux combos
 * et le callback sonore lors du franchissement d'obstacles.
 */
(() => {
  "use strict";

  const OBSTACLE_TYPES = ["flowerBox", "stream", "stoneWall"];

  const scene = {
    canvas: null,
    ctx: null,
    width: 800,
    height: 320,
    dpr: 1,

    // Image externe optionnelle (chemin relatif GitHub Pages)
    bgImage: null,
    bgImageReady: false,

    // Callback externe (audio.js via game.js) lors d'un saut d'obstacle
    onJumpCallback: null,

    // Horloge & boucle
    rafId: null,
    lastTimestamp: 0,
    elapsed: 0,

    // Cinématique & état lié à la frappe
    scrollOffset: 0,
    speed: 45,
    targetSpeed: 45,
    fluency: 0.25,
    multiplier: 1,
    timeSinceLastHit: 99,
    gaitPhase: 0,

    // Saut d'obstacle
    isJumping: false,
    jumpProgress: 0,
    jumpDuration: 0.72,
    jumpHeight: 68,
    lastJumpObstacleType: "flowerBox",

    // Trébuchement / faute de frappe
    stumbleTimer: 0,
    shakeTimer: 0,
    mistakeBadgeTimer: 0,

    // Entités dynamiques
    obstacles: [],
    nextObstacleIndex: 0,
    distanceUntilNextObstacle: 280,
    particles: [],
    butterflies: [],
    clouds: []
  };

  // =========================================================
  // INITIALISATION & REDIMENSIONNEMENT (devicePixelRatio)
  // =========================================================
  function init(canvasElement) {
    scene.canvas = canvasElement;
    scene.ctx = canvasElement.getContext("2d");

    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        scene.bgImage = img;
        scene.bgImageReady = true;
      }
    };
    img.onerror = () => {
      scene.bgImageReady = false;
    };
    img.src = "./assets/scene.png";

    seedAmbientEntities();
    resize();
    window.addEventListener("resize", resize);

    if (scene.rafId) cancelAnimationFrame(scene.rafId);
    scene.lastTimestamp = performance.now();
    scene.rafId = requestAnimationFrame(loop);
  }

  function setOnJumpCallback(cb) {
    scene.onJumpCallback = typeof cb === "function" ? cb : null;
  }

  function resize() {
    if (!scene.canvas || !scene.canvas.parentElement) return;
    const rect = scene.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    scene.dpr = dpr;
    scene.width = Math.max(320, rect.width);
    scene.height = Math.max(140, rect.height);

    scene.canvas.width = Math.floor(scene.width * dpr);
    scene.canvas.height = Math.floor(scene.height * dpr);
  }

  function seedAmbientEntities() {
    scene.clouds = [
      { x: 110, y: 46, scale: 1.05, speed: 0.06 },
      { x: 430, y: 34, scale: 0.85, speed: 0.045 },
      { x: 760, y: 54, scale: 1.15, speed: 0.075 },
      { x: 1080, y: 38, scale: 0.9, speed: 0.05 }
    ];

    scene.butterflies = [
      { x: 170, y: 120, color: "#68b5ff", phase: 0.2, speed: 22 },
      { x: 640, y: 95, color: "#f6a244", phase: 2.1, speed: 18 }
    ];

    scene.obstacles = [{ type: "flowerBox", x: 520, jumped: false }];
    scene.nextObstacleIndex = 1;
  }

  // =========================================================
  // API PILOTÉE PAR GAME.JS
  // =========================================================
  function onCorrectKey({ streak = 1, multiplier = 1, wpm = 0, isSpace = false } = {}) {
    scene.timeSinceLastHit = 0;
    scene.multiplier = multiplier;

    const streakBoost = Math.min(1, streak / 10);
    const wpmBoost = Math.min(1, wpm / 42);
    scene.fluency = Math.min(1, Math.max(scene.fluency + 0.16, 0.35 + streakBoost * 0.45 + wpmBoost * 0.25));

    if (scene.stumbleTimer > 0) {
      scene.stumbleTimer = Math.max(0, scene.stumbleTimer - 0.22);
    }

    if (!scene.isJumping) {
      spawnDustBurst(1 + (isSpace ? 1 : 0));
    }

    // Lors d'un beau combo, rapproche l'arrivée du prochain obstacle pour rythmer les sauts
    if (streak > 0 && streak % 6 === 0 && scene.obstacles.length === 0) {
      const logicalScale = scene.height / 320;
      const worldWidth = scene.width / logicalScale;
      spawnNextObstacle(Math.max(worldWidth * 0.86, 460));
    }
  }

  function onMistake() {
    scene.multiplier = 1;
    scene.stumbleTimer = 0.58;
    scene.shakeTimer = 0.34;
    scene.mistakeBadgeTimer = 0.85;
    scene.fluency = Math.max(0.15, scene.fluency * 0.35);
    scene.speed = Math.min(scene.speed, 35);
    spawnDustBurst(4, "#d9b382");
  }

  function onPhraseComplete() {
    scene.fluency = 1;
    scene.timeSinceLastHit = 0;
  }

  // =========================================================
  // BOUCLE D'ANIMATION & PHYSIQUE
  // =========================================================
  function loop(timestamp) {
    const rawDt = (timestamp - scene.lastTimestamp) / 1000;
    scene.lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    update(dt);
    render();

    scene.rafId = requestAnimationFrame(loop);
  }

  function update(dt) {
    scene.elapsed += dt;
    scene.timeSinceLastHit += dt;

    if (scene.timeSinceLastHit > 0.7) {
      const decayRate = scene.timeSinceLastHit > 2.2 ? 0.55 : 0.28;
      scene.fluency = Math.max(0.12, scene.fluency - decayRate * dt);
    }

    if (scene.stumbleTimer > 0) {
      scene.stumbleTimer = Math.max(0, scene.stumbleTimer - dt);
      scene.targetSpeed = 12;
    } else {
      const comboBonusSpeed = (scene.multiplier - 1) * 16;
      scene.targetSpeed = 38 + scene.fluency * 240 + comboBonusSpeed;
    }

    if (scene.shakeTimer > 0) scene.shakeTimer = Math.max(0, scene.shakeTimer - dt);
    if (scene.mistakeBadgeTimer > 0) scene.mistakeBadgeTimer = Math.max(0, scene.mistakeBadgeTimer - dt);

    const accel = scene.targetSpeed > scene.speed ? 4.2 : 2.6;
    scene.speed += (scene.targetSpeed - scene.speed) * Math.min(1, accel * dt);

    const logicalScale = scene.height / 320;
    const worldWidth = scene.width / logicalScale;
    const horseX = Math.min(210, worldWidth * 0.25);

    scene.scrollOffset += scene.speed * dt;
    const gaitFrequency = 1.6 + (scene.speed / 285) * 4.2;
    if (!scene.isJumping) {
      scene.gaitPhase += gaitFrequency * Math.PI * 2 * dt;
    }

    scene.clouds.forEach((c) => {
      c.x -= (scene.speed * c.speed + 8) * dt;
      if (c.x < -140) c.x = worldWidth + 140;
    });

    scene.butterflies.forEach((b) => {
      b.phase += dt * 7;
      b.x -= (scene.speed * 0.35 + b.speed) * dt;
      if (b.x < -40) {
        b.x = worldWidth + 60 + Math.random() * 140;
        b.y = 70 + Math.random() * 75;
      }
    });

    // Apparition plus fréquente des obstacles lorsque le multiplicateur de combo monte
    scene.distanceUntilNextObstacle -= scene.speed * dt;
    if (scene.distanceUntilNextObstacle <= 0 && scene.obstacles.length < 3) {
      spawnNextObstacle(worldWidth + 100);
      const spacingBase = Math.max(170, 340 - (scene.multiplier - 1) * 45);
      scene.distanceUntilNextObstacle = spacingBase + Math.random() * 110;
    }

    for (let i = scene.obstacles.length - 1; i >= 0; i--) {
      const obs = scene.obstacles[i];
      obs.x -= scene.speed * dt;

      const distToHorse = obs.x - horseX;
      if (!obs.jumped && !scene.isJumping && distToHorse < 92 && distToHorse > 18 && scene.stumbleTimer <= 0) {
        obs.jumped = true;
        startJump(obs.type);
      }

      if (obs.x < -140) {
        scene.obstacles.splice(i, 1);
      }
    }

    if (scene.isJumping) {
      const jumpSpeedFactor = 0.85 + (scene.speed / 285) * 0.55;
      scene.jumpProgress += (dt / scene.jumpDuration) * jumpSpeedFactor;
      if (scene.jumpProgress >= 1) {
        scene.isJumping = false;
        scene.jumpProgress = 0;
        spawnLandingParticles();
      }
    }

    for (let i = scene.particles.length - 1; i >= 0; i--) {
      const p = scene.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.particles.splice(i, 1);
        continue;
      }
      p.x += (p.vx - scene.speed * 0.55) * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.rotation += p.vRot * dt;
    }
  }

  function spawnNextObstacle(xPos) {
    const type = OBSTACLE_TYPES[scene.nextObstacleIndex % OBSTACLE_TYPES.length];
    scene.nextObstacleIndex += 1;
    scene.obstacles.push({ type, x: xPos, jumped: false });
  }

  function startJump(obstacleType) {
    scene.isJumping = true;
    scene.jumpProgress = 0;
    scene.jumpHeight = obstacleType === "stream" ? 64 : 74;
    scene.lastJumpObstacleType = obstacleType;

    spawnBurst(obstacleType === "stream" ? "water" : "grass", 7);

    if (scene.onJumpCallback) {
      scene.onJumpCallback(obstacleType);
    }
  }

  function spawnLandingParticles() {
    const kind = scene.lastJumpObstacleType === "stream" ? "water" : "grass";
    spawnBurst(kind, 10);
  }

  function spawnDustBurst(count, customColor) {
    const logicalScale = scene.height / 320;
    const worldWidth = scene.width / logicalScale;
    const horseX = Math.min(210, worldWidth * 0.25);
    const groundY = 258;

    for (let i = 0; i < count; i++) {
      scene.particles.push({
        kind: "dust",
        x: horseX - 35 + (Math.random() - 0.5) * 28,
        y: groundY - 4 + (Math.random() - 0.5) * 6,
        vx: -30 - Math.random() * 55,
        vy: -14 - Math.random() * 26,
        gravity: 18,
        size: 4 + Math.random() * 6,
        color: customColor || "rgba(235, 218, 188, 0.75)",
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        rotation: 0,
        vRot: 0
      });
    }
  }

  function spawnBurst(kind, count) {
    const logicalScale = scene.height / 320;
    const worldWidth = scene.width / logicalScale;
    const horseX = Math.min(210, worldWidth * 0.25);
    const groundY = 260;

    for (let i = 0; i < count; i++) {
      const isWater = kind === "water";
      scene.particles.push({
        kind,
        x: horseX + (Math.random() - 0.5) * 44,
        y: groundY - 5,
        vx: (Math.random() - 0.4) * 110,
        vy: -55 - Math.random() * 85,
        gravity: 260,
        size: isWater ? 3 + Math.random() * 3.5 : 4 + Math.random() * 4,
        color: isWater
          ? (Math.random() > 0.4 ? "#7dd3fc" : "#ffffff")
          : (Math.random() > 0.35 ? "#65b741" : "#f48fb1"),
        life: 0.48 + Math.random() * 0.28,
        maxLife: 0.76,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 10
      });
    }
  }

  // =========================================================
  // RENDU PRINCIPAL (COORDONNÉES LOGIQUES H = 320)
  // =========================================================
  function render() {
    const ctx = scene.ctx;
    if (!ctx) return;

    const scale = scene.height / 320;
    const W = scene.width / scale;
    const H = 320;

    ctx.save();
    ctx.setTransform(scene.dpr * scale, 0, 0, scene.dpr * scale, 0, 0);

    if (scene.shakeTimer > 0) {
      const mag = (scene.shakeTimer / 0.34) * 4.5;
      const sx = (Math.random() - 0.5) * 2 * mag;
      const sy = (Math.random() - 0.5) * 1.5 * mag;
      ctx.translate(sx, sy);
    }

    if (scene.bgImageReady && scene.bgImage) {
      drawExternalParallaxBackdrop(ctx, W, H);
    } else {
      drawSkyAndClouds(ctx, W, H);
      drawFarCountryside(ctx, W, H);
      drawMidgroundPasture(ctx, W, H);
    }

    drawPathAndForeground(ctx, W, H);
    scene.obstacles.forEach((obs) => drawObstacle(ctx, obs));
    drawParticles(ctx);

    const horseX = Math.min(210, W * 0.25);
    drawHorseAndRider(ctx, horseX, 256);

    if (scene.mistakeBadgeTimer > 0) {
      drawMistakeIndicator(ctx, horseX + 54, 134);
    }

    ctx.restore();
  }

  function drawExternalParallaxBackdrop(ctx, W, H) {
    const img = scene.bgImage;
    const ratio = img.width / img.height;
    const drawH = H;
    const drawW = drawH * ratio;
    const offset = (scene.scrollOffset * 0.35) % drawW;

    for (let x = -offset; x < W; x += drawW) {
      ctx.drawImage(img, x, 0, drawW + 1, drawH);
    }
  }

  function drawSkyAndClouds(ctx, W, H) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 175);
    skyGrad.addColorStop(0, "#8bcdf8");
    skyGrad.addColorStop(0.65, "#cbeaff");
    skyGrad.addColorStop(1, "#eaf7ff");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    scene.clouds.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);

      ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.arc(24, -6, 26, 0, Math.PI * 2);
      ctx.arc(52, -2, 22, 0, Math.PI * 2);
      ctx.arc(70, 6, 15, 0, Math.PI * 2);
      ctx.arc(-20, 6, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(218, 237, 252, 0.55)";
      ctx.beginPath();
      ctx.ellipse(25, 13, 52, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    const birdBaseX = W - ((scene.scrollOffset * 0.09 + scene.elapsed * 14) % (W + 160));
    drawSkyBird(ctx, birdBaseX, 42, 1);
    drawSkyBird(ctx, birdBaseX + 34, 58, 0.72);
    drawSkyBird(ctx, birdBaseX - 42, 66, 0.6);
  }

  function drawSkyBird(ctx, x, y, s) {
    const flap = Math.sin(scene.elapsed * 5 + x * 0.05) * 3;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = "#6c7f93";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, -flap);
    ctx.quadraticCurveTo(-4, -5, 0, 0);
    ctx.quadraticCurveTo(4, -5, 10, -flap);
    ctx.stroke();
    ctx.restore();
  }

  function drawFarCountryside(ctx, W, H) {
    const tileW = 620;
    const offset = (scene.scrollOffset * 0.16) % tileW;

    ctx.fillStyle = "#b7e19b";
    ctx.beginPath();
    ctx.moveTo(0, 185);
    for (let x = -offset; x <= W + tileW; x += tileW) {
      ctx.quadraticCurveTo(x + 150, 128, x + 310, 154);
      ctx.quadraticCurveTo(x + 470, 178, x + tileW, 142);
    }
    ctx.lineTo(W, 240);
    ctx.lineTo(0, 240);
    ctx.closePath();
    ctx.fill();

    for (let base = -offset; base < W + tileW; base += tileW) {
      ctx.fillStyle = "#e8d78b";
      ctx.beginPath();
      ctx.ellipse(base + 390, 168, 125, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(186, 165, 92, 0.45)";
      ctx.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(base + 300, 168 + i * 7);
        ctx.lineTo(base + 480, 164 + i * 7);
        ctx.stroke();
      }

      drawWindmill(ctx, base + 335, 152, 0.56);
      drawWindmill(ctx, base + 445, 162, 0.92);
      drawBarn(ctx, base + 525, 166);
    }
  }

  function drawWindmill(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    ctx.fillStyle = "#f4efe6";
    ctx.strokeStyle = "#7b6c5d";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-8, -42);
    ctx.lineTo(8, -42);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9d6742";
    ctx.beginPath();
    ctx.moveTo(-10, -42);
    ctx.lineTo(0, -56);
    ctx.lineTo(10, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#7a4e32";
    ctx.fillRect(-3.5, -12, 7, 12);

    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(scene.elapsed * 0.65);
    ctx.strokeStyle = "#6c4832";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -28);
      ctx.stroke();

      ctx.fillStyle = "rgba(248, 241, 228, 0.85)";
      ctx.strokeStyle = "#8c694f";
      ctx.lineWidth = 1;
      ctx.fillRect(1, -27, 7, 20);
      ctx.strokeRect(1, -27, 7, 20);
    }
    ctx.restore();

    ctx.restore();
  }

  function drawBarn(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#a86b42";
    ctx.strokeStyle = "#5c3921";
    ctx.lineWidth = 1.4;
    ctx.fillRect(-18, -20, 36, 20);
    ctx.strokeRect(-18, -20, 36, 20);

    ctx.fillStyle = "#52321e";
    ctx.fillRect(-7, -14, 14, 14);

    ctx.fillStyle = "#854d2b";
    ctx.beginPath();
    ctx.moveTo(-22, -20);
    ctx.lineTo(0, -32);
    ctx.lineTo(22, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawMidgroundPasture(ctx, W, H) {
    const grassGrad = ctx.createLinearGradient(0, 165, 0, 232);
    grassGrad.addColorStop(0, "#9bd85e");
    grassGrad.addColorStop(1, "#7cc647");
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, 168, W, 64);

    const tileW = 360;
    const offset = (scene.scrollOffset * 0.42) % tileW;

    ctx.strokeStyle = "#8f603c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 186);
    ctx.lineTo(W, 186);
    ctx.moveTo(0, 196);
    ctx.lineTo(W, 196);
    ctx.stroke();

    for (let x = -offset; x < W + tileW; x += 45) {
      ctx.fillStyle = "#9c6b45";
      ctx.fillRect(x, 178, 5, 25);
    }

    for (let base = -offset; base < W + tileW; base += tileW) {
      drawTree(ctx, base + 75, 194, 1.0);
      drawTree(ctx, base + 245, 186, 0.72);
    }

    scene.butterflies.forEach((b) => {
      const wingW = 3 + Math.abs(Math.sin(b.phase)) * 6;
      const bobY = Math.sin(b.phase * 0.6) * 5;
      ctx.save();
      ctx.translate(b.x, b.y + bobY);
      ctx.fillStyle = b.color;
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(-wingW * 0.5, 0, wingW, 4.5, -0.3, 0, Math.PI * 2);
      ctx.ellipse(wingW * 0.5, 0, wingW, 4.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawTree(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    ctx.fillStyle = "#8a5634";
    ctx.strokeStyle = "#4d2f1b";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-6, -34, 12, 34);
    ctx.strokeRect(-6, -34, 12, 34);

    ctx.fillStyle = "#6cb344";
    ctx.beginPath();
    ctx.arc(0, -56, 26, 0, Math.PI * 2);
    ctx.arc(-20, -44, 18, 0, Math.PI * 2);
    ctx.arc(20, -44, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#86cc56";
    ctx.beginPath();
    ctx.arc(-6, -62, 16, 0, Math.PI * 2);
    ctx.arc(10, -54, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPathAndForeground(ctx, W, H) {
    ctx.fillStyle = "#76c043";
    ctx.fillRect(0, 214, W, 16);

    const pathGrad = ctx.createLinearGradient(0, 224, 0, 286);
    pathGrad.addColorStop(0, "#e5c896");
    pathGrad.addColorStop(0.55, "#d8b47c");
    pathGrad.addColorStop(1, "#c79e64");
    ctx.fillStyle = pathGrad;
    ctx.fillRect(0, 224, W, 64);

    const tileW = 240;
    const offset = scene.scrollOffset % tileW;
    ctx.fillStyle = "rgba(135, 97, 52, 0.35)";
    for (let base = -offset; base < W + tileW; base += tileW) {
      ctx.beginPath();
      ctx.ellipse(base + 38, 250, 5, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(base + 112, 266, 6.5, 2.6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(base + 186, 244, 4, 1.8, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    const fgGrad = ctx.createLinearGradient(0, 280, 0, H);
    fgGrad.addColorStop(0, "#6ab83c");
    fgGrad.addColorStop(1, "#4c9628");
    ctx.fillStyle = fgGrad;
    ctx.fillRect(0, 282, W, H - 282);

    for (let base = -offset; base < W + tileW; base += tileW) {
      drawFlower(ctx, base + 26, 294, "#ffffff");
      drawFlower(ctx, base + 68, 304, "#fde047");
      drawFlower(ctx, base + 144, 292, "#f48fb1");
      drawFlower(ctx, base + 204, 303, "#ffffff");
    }
  }

  function drawFlower(ctx, x, y, petalColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "#3f7d20";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 0);
    ctx.stroke();

    ctx.fillStyle = petalColor;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawObstacle(ctx, obs) {
    if (obs.type === "flowerBox") {
      drawFlowerBoxObstacle(ctx, obs.x, 260);
    } else if (obs.type === "stream") {
      drawStreamObstacle(ctx, obs.x);
    } else if (obs.type === "stoneWall") {
      drawStoneWallObstacle(ctx, obs.x, 262);
    }
  }

  function drawFlowerBoxObstacle(ctx, x, groundY) {
    ctx.save();
    ctx.translate(x, groundY);

    ctx.fillStyle = "rgba(84, 58, 28, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 48, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b87b4b";
    ctx.strokeStyle = "#5c3921";
    ctx.lineWidth = 1.8;
    ctx.fillRect(-38, -24, 76, 24);
    ctx.strokeRect(-38, -24, 76, 24);

    ctx.strokeStyle = "rgba(92, 57, 33, 0.55)";
    ctx.beginPath();
    ctx.moveTo(-38, -16);
    ctx.lineTo(38, -16);
    ctx.moveTo(-38, -8);
    ctx.lineTo(38, -8);
    ctx.stroke();

    ctx.fillStyle = "#9c6238";
    ctx.strokeStyle = "#5c3921";
    ctx.fillRect(-44, -34, 8, 36);
    ctx.strokeRect(-44, -34, 8, 36);
    ctx.fillRect(36, -34, 8, 36);
    ctx.strokeRect(36, -34, 8, 36);

    ctx.fillStyle = "#57a639";
    ctx.strokeStyle = "#2f641d";
    ctx.beginPath();
    for (let cx = -30; cx <= 30; cx += 15) {
      ctx.arc(cx, -28, 12, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    const spots = [
      [-26, -30, "#f48fb1"], [-14, -25, "#fde047"], [0, -32, "#ffffff"],
      [14, -27, "#fb7185"], [26, -30, "#fde047"]
    ];
    spots.forEach(([fx, fy, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(fx, fy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawStreamObstacle(ctx, x) {
    ctx.save();
    ctx.translate(x, 0);

    ctx.fillStyle = "#62bae8";
    ctx.strokeStyle = "#3f8eb8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 214);
    ctx.bezierCurveTo(6, 236, -12, 260, -24, 320);
    ctx.lineTo(24, 320);
    ctx.bezierCurveTo(32, 266, 42, 236, 46, 214);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const ripple = Math.sin(scene.elapsed * 9) * 2;
    ctx.fillStyle = "#bce9ff";
    ctx.fillRect(-10, 264, 38, 12);

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 262 + ripple * 0.3);
    ctx.lineTo(24, 262 - ripple * 0.3);
    ctx.moveTo(-12, 282);
    ctx.quadraticCurveTo(6, 286 + ripple, 22, 282);
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.2;
    [[-16, 246, 7, 4], [38, 250, 8, 4.5], [-24, 276, 9, 5]].forEach(([sx, sy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    ctx.restore();
  }

  function drawStoneWallObstacle(ctx, x, groundY) {
    ctx.save();
    ctx.translate(x, groundY);

    ctx.fillStyle = "rgba(84, 58, 28, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 48, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#9ca3af";
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 1.8;
    ctx.fillRect(-38, -32, 76, 32);
    ctx.strokeRect(-38, -32, 76, 32);

    const stones = [
      [-35, -30, 22, 9, "#b8c0cc"], [-11, -30, 24, 9, "#a3abb8"], [15, -30, 20, 9, "#c4cbd6"],
      [-35, -19, 16, 9, "#959eab"], [-17, -19, 26, 9, "#b8c0cc"], [11, -19, 24, 9, "#a3abb8"],
      [-35, -8, 24, 7, "#b0b7c3"], [-9, -8, 22, 7, "#9ca3af"], [15, -8, 20, 7, "#b8c0cc"]
    ];
    stones.forEach(([sx, sy, sw, sh, col]) => {
      ctx.fillStyle = col;
      ctx.strokeStyle = "#525b68";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 3);
      ctx.fill();
      ctx.stroke();
    });

    ctx.fillStyle = "#9c6238";
    ctx.strokeStyle = "#5c3921";
    ctx.lineWidth = 1.6;
    ctx.fillRect(-44, -36, 8, 38);
    ctx.strokeRect(-44, -36, 8, 38);
    ctx.fillRect(36, -36, 8, 38);
    ctx.strokeRect(36, -36, 8, 38);

    ctx.restore();
  }

  function drawHorseAndRider(ctx, baseX, groundY) {
    const jumpArc = scene.isJumping ? Math.sin(Math.PI * scene.jumpProgress) : 0;
    const jumpY = -jumpArc * scene.jumpHeight;

    const strideScale = Math.min(1, scene.speed / 210);
    const gallopBob = scene.isJumping ? 0 : Math.sin(scene.gaitPhase * 2) * (1.5 + strideScale * 4.5);

    let pitch = 0;
    if (scene.isJumping) {
      pitch = -0.26 * Math.cos(Math.PI * scene.jumpProgress);
    } else if (scene.stumbleTimer > 0) {
      pitch = 0.14 * Math.sin(scene.elapsed * 32);
    } else {
      pitch = Math.cos(scene.gaitPhase * 2) * 0.035 * strideScale;
    }

    ctx.save();
    ctx.fillStyle = `rgba(74, 52, 28, ${0.32 - jumpArc * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(baseX, groundY + 4, 48 - jumpArc * 14, 8 - jumpArc * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(baseX, groundY + jumpY + gallopBob);
    ctx.rotate(pitch);

    const legAngles = computeLegAngles(strideScale);

    drawHorseLeg(ctx, -28, -40, legAngles.farHind, "#8a3f19", false);
    drawHorseLeg(ctx, 25, -40, legAngles.farFront, "#8a3f19", false);
    drawHorseTail(ctx, -40, -64, strideScale);

    ctx.fillStyle = "#b85f2b";
    ctx.strokeStyle = "#3e1f0d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-38, -66);
    ctx.bezierCurveTo(-48, -50, -36, -34, -14, -34);
    ctx.lineTo(18, -34);
    ctx.bezierCurveTo(38, -34, 46, -52, 34, -68);
    ctx.bezierCurveTo(18, -72, -16, -72, -38, -66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(224, 134, 72, 0.42)";
    ctx.beginPath();
    ctx.ellipse(-22, -58, 13, 8, -0.2, 0, Math.PI * 2);
    ctx.ellipse(22, -55, 11, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#5aa897";
    ctx.strokeStyle = "#2b594f";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-20, -70, 30, 21, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#6d3b1d";
    ctx.strokeStyle = "#361a0a";
    ctx.beginPath();
    ctx.moveTo(-16, -71);
    ctx.quadraticCurveTo(-4, -67, 8, -73);
    ctx.lineTo(10, -65);
    ctx.quadraticCurveTo(-4, -60, -16, -65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawHorseHeadAndNeck(ctx, strideScale);

    drawHorseLeg(ctx, -31, -40, legAngles.nearHind, "#b85f2b", true);
    drawHorseLeg(ctx, 22, -40, legAngles.nearFront, "#b85f2b", false);

    drawYoungRider(ctx, strideScale);

    ctx.restore();
  }

  function computeLegAngles(strideScale) {
    if (scene.isJumping) {
      const p = scene.jumpProgress;
      if (p < 0.48) {
        return {
          nearFront: { hip: -1.15, knee: 1.45 },
          farFront:  { hip: -0.95, knee: 1.35 },
          nearHind:  { hip: 0.72, knee: -0.35 },
          farHind:   { hip: 0.58, knee: -0.25 }
        };
      }
      return {
        nearFront: { hip: -0.58, knee: 0.15 },
        farFront:  { hip: -0.45, knee: 0.12 },
        nearHind:  { hip: -0.38, knee: 0.95 },
        farHind:   { hip: -0.26, knee: 0.85 }
      };
    }

    const amp = 0.25 + strideScale * 0.55;
    const p1 = scene.gaitPhase;
    const p2 = scene.gaitPhase + 0.75;
    const p3 = scene.gaitPhase + Math.PI;
    const p4 = scene.gaitPhase + Math.PI + 0.75;

    return {
      nearFront: { hip: Math.sin(p1) * amp, knee: Math.max(0, Math.cos(p1) * amp * 1.35) },
      farFront:  { hip: Math.sin(p2) * amp, knee: Math.max(0, Math.cos(p2) * amp * 1.35) },
      nearHind:  { hip: Math.sin(p3) * amp, knee: Math.max(0, -Math.cos(p3) * amp * 1.1) },
      farHind:   { hip: Math.sin(p4) * amp, knee: Math.max(0, -Math.cos(p4) * amp * 1.1) }
    };
  }

  function drawHorseLeg(ctx, x, y, angles, color, hasWhiteSock) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angles.hip);

    ctx.fillStyle = color;
    ctx.strokeStyle = "#3e1f0d";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-4.5, 0, 9, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.translate(0, 18);
    ctx.rotate(angles.knee);

    ctx.fillStyle = hasWhiteSock ? "#f5efe6" : color;
    ctx.beginPath();
    ctx.roundRect(-3.4, 0, 6.8, 19, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3a312c";
    ctx.beginPath();
    ctx.roundRect(-4, 17, 8, 5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawHorseTail(ctx, x, y, strideScale) {
    const wave = Math.sin(scene.elapsed * (4 + strideScale * 6)) * (4 + strideScale * 5);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#4d2712";
    ctx.strokeStyle = "#2b1407";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-24, -8 + wave * 0.4, -42, 10 + wave);
    ctx.quadraticCurveTo(-28, 22 + wave * 0.6, -12, 16);
    ctx.quadraticCurveTo(-6, 12, 0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHorseHeadAndNeck(ctx, strideScale) {
    const headNod = scene.isJumping ? 0.08 : Math.sin(scene.gaitPhase * 2 + 0.6) * 0.04 * strideScale;

    ctx.save();
    ctx.translate(28, -62);
    ctx.rotate(headNod);

    ctx.fillStyle = "#4d2712";
    ctx.strokeStyle = "#2b1407";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.quadraticCurveTo(-22, -26, -6, -38);
    ctx.lineTo(12, -36);
    ctx.lineTo(6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#b85f2b";
    ctx.strokeStyle = "#3e1f0d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.quadraticCurveTo(4, -22, 14, -36);
    ctx.lineTo(26, -28);
    ctx.quadraticCurveTo(18, -4, 12, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(13, -38);
    ctx.lineTo(17, -48);
    ctx.lineTo(22, -39);
    ctx.lineTo(44, -24);
    ctx.quadraticCurveTo(47, -17, 40, -14);
    ctx.lineTo(25, -18);
    ctx.lineTo(14, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff8ee";
    ctx.beginPath();
    ctx.moveTo(24, -36);
    ctx.lineTo(41, -24);
    ctx.lineTo(38, -20);
    ctx.lineTo(22, -32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1e1b18";
    ctx.beginPath();
    ctx.arc(25, -31, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(25.7, -31.7, 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#4b2c17";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, -37);
    ctx.lineTo(35, -20);
    ctx.moveTo(32, -26);
    ctx.lineTo(38, -16);
    ctx.moveTo(35, -18);
    ctx.quadraticCurveTo(16, -8, -14, -14);
    ctx.stroke();

    ctx.restore();
  }

  function drawYoungRider(ctx, strideScale) {
    const leanForward = scene.isJumping ? 0.24 : 0.1 + strideScale * 0.08;
    const bounce = scene.isJumping ? -4 : Math.sin(scene.gaitPhase * 2 - 0.5) * 2.2 * strideScale;

    ctx.save();
    ctx.translate(-3, -68 + bounce);

    ctx.fillStyle = "#eadec8";
    ctx.strokeStyle = "#473729";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(8, 12);
    ctx.lineTo(2, 16);
    ctx.lineTo(-9, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3f2718";
    ctx.beginPath();
    ctx.roundRect(0, 12, 7.5, 19, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(0, 28, 12, 4.5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.rotate(leanForward);

    ctx.fillStyle = "#4e7b74";
    ctx.strokeStyle = "#263d39";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-7, -25, 14, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#bce0c7";
    ctx.beginPath();
    ctx.roundRect(2, -22, 8, 10, 3);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#f4c5a6";
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(6, -13);
    ctx.lineTo(18, -6);
    ctx.stroke();

    ctx.fillStyle = "#4a382c";
    ctx.beginPath();
    ctx.arc(19, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f4c5a6";
    ctx.strokeStyle = "#5c3b28";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(2, -33, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(6.5, -33.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b45345";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(6.2, -30.5, 2.5, 0.1, Math.PI * 0.75);
    ctx.stroke();

    const hairWave = Math.sin(scene.elapsed * (5 + strideScale * 6)) * (2.5 + strideScale * 3.5);
    ctx.fillStyle = "#bc7747";
    ctx.strokeStyle = "#6e3f20";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-5, -34);
    ctx.quadraticCurveTo(-18, -36 + hairWave * 0.4, -24, -27 + hairWave);
    ctx.quadraticCurveTo(-16, -24 + hairWave * 0.6, -5, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#4b4f56";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1.5, -36, 9, Math.PI * 0.98, Math.PI * 2.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, -36);
    ctx.lineTo(14.5, -34.5);
    ctx.lineTo(7, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function drawParticles(ctx) {
    scene.particles.forEach((p) => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.kind === "grass") {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.25, p.size, p.size * 0.45);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawMistakeIndicator(ctx, x, y) {
    const alpha = Math.min(1, scene.mistakeBadgeTimer / 0.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y - (0.85 - scene.mistakeBadgeTimer) * 14);

    ctx.fillStyle = "#fef2f2";
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#dc2626";
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("!", 0, 1);
    ctx.restore();
  }

  window.EquestrianScene = {
    init,
    resize,
    setOnJumpCallback,
    onCorrectKey,
    onMistake,
    onPhraseComplete
  };
})();
