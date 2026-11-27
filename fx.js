/**
 * Cute Candy Sudoku - Kawaii FX Engine
 * Floating hearts, sparkling pastel stars, soap bubbles,
 * rainbow wave clears, and celebratory candy confetti!
 */

class FXEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.shockwaves = [];
    this.lasers = [];
    this.floatingTexts = [];
    this.confetti = [];
    this.isRunning = false;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.start();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    let lastTime = performance.now();

    const loop = (time) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      this.update(dt);
      this.draw();

      if (this.isRunning) {
        requestAnimationFrame(loop);
      }
    };
    requestAnimationFrame(loop);
  }

  // 1. Cute Burst (Paws, Fish, Hearts, Stars)
  cellBurst(x, y, combo = 1) {
    const colors = combo >= 5
      ? ['#ff5277', '#ff7e67', '#ffd166', '#54a0ff', '#ffffff']
      : combo >= 3
      ? ['#ff6584', '#ffd166', '#54a0ff', '#4cd79b', '#ffffff']
      : ['#ff7e67', '#ffd166', '#ff99b3', '#54a0ff', '#ffffff'];

    const shapes = ['paw', 'fish', 'heart', 'star'];
    const count = Math.min(14 + combo * 4, 38);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * (100 + combo * 22) + 50;
      const size = Math.random() * 5 + 3.5;
      const color = colors[Math.floor(Math.random() * colors.length)];
      const life = Math.random() * 0.4 + 0.35;
      const shape = shapes[Math.floor(Math.random() * shapes.length)];

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
        color,
        life,
        maxLife: life,
        shape,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 8
      });
    }

    // Soft pastel ripple
    this.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius: 38 + combo * 6,
      color: colors[0],
      life: 0.35,
      maxLife: 0.35,
      lineWidth: 3.5
    });
  }

  // 2. Rainbow Ribbon Wave (Row or Column Clear)
  lineLaser(type, rect) {
    this.lasers.push({
      type,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      progress: 0,
      duration: 0.45,
      color: '#ff6584'
    });

    // Spawn floating stars and hearts along the wave
    const count = 18;
    for (let i = 0; i < count; i++) {
      const px = type === 'row' ? rect.x + (rect.width * i) / count : rect.x + rect.width / 2;
      const py = type === 'col' ? rect.y + (rect.height * i) / count : rect.y + rect.height / 2;
      this.particles.push({
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        size: Math.random() * 4 + 3,
        color: i % 2 === 0 ? '#ffd166' : '#ff6584',
        life: 0.45,
        maxLife: 0.45,
        shape: i % 2 === 0 ? 'star' : 'heart',
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 6
      });
    }
  }

  // 3. Cute 3x3 Box Pulse
  boxPulse(rect) {
    this.lasers.push({
      type: 'box',
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      progress: 0,
      duration: 0.45,
      color: '#ff7e67'
    });
  }

  // 4. Cute Bouncy Floating Text
  addFloatingText(x, y, text, color = '#ff5277', size = 20) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      vy: -55,
      life: 0.85,
      maxLife: 0.85,
      scale: 1.5
    });
  }

  // 5. Victory Sweet Candy Confetti
  launchVictoryConfetti() {
    const colors = ['#ff6584', '#ffd166', '#4cd79b', '#54a0ff', '#ff7e67', '#9b5de5'];
    const shapes = ['heart', 'star', 'ribbon'];
    const count = 160;

    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      const startX = fromLeft ? -10 : this.width + 10;
      const startY = this.height * 0.7 + (Math.random() - 0.5) * 100;

      const angle = fromLeft
        ? -Math.PI / 4 + (Math.random() - 0.5) * 0.5
        : -3 * Math.PI / 4 + (Math.random() - 0.5) * 0.5;

      const speed = Math.random() * 380 + 320;

      this.confetti.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 340,
        width: Math.random() * 8 + 6,
        height: Math.random() * 12 + 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 10,
        life: Math.random() * 1.5 + 2.5,
        maxLife: 4.0
      });
    }
  }

  // Cute squishy jelly wobble
  shake(element, intensity = 'sm') {
    if (!element) return;
    element.classList.remove('shake-sm', 'shake-md', 'shake-lg');
    void element.offsetWidth;
    element.classList.add(`shake-${intensity}`);
    setTimeout(() => {
      element.classList.remove(`shake-${intensity}`);
    }, 450);
  }

  update(dt) {
    // 1. Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.rotation += p.rotSpeed * dt;
    }

    // 2. Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      sw.currentRadius = sw.radius + (sw.maxRadius - sw.radius) * progress;
    }

    // 3. Lasers (Pastel Rainbow waves)
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.progress += dt / l.duration;
      if (l.progress >= 1) {
        this.lasers.splice(i, 1);
      }
    }

    // 4. Floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      if (ft.scale > 1) {
        ft.scale = Math.max(1, ft.scale - dt * 2.5);
      }
    }

    // 5. Confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      if (c.life <= 0 || c.y > this.height + 50) {
        this.confetti.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += c.gravity * dt;
      c.vx *= 0.98;
      c.rotation += c.rotSpeed * dt;
    }
  }

  // Draw Kitten Paw Print
  drawPaw(x, y, size, color, alpha, rotation = 0) {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.translate(x, y);
    this.ctx.rotate(rotation);
    this.ctx.fillStyle = color;

    // Main palm bean
    this.ctx.beginPath();
    this.ctx.ellipse(0, size * 0.2, size * 0.55, size * 0.42, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // 4 cute toe beans
    const toes = [
      { dx: -size * 0.42, dy: -size * 0.35, r: size * 0.18 },
      { dx: -size * 0.15, dy: -size * 0.55, r: size * 0.2 },
      { dx: size * 0.15, dy: -size * 0.55, r: size * 0.2 },
      { dx: size * 0.42, dy: -size * 0.35, r: size * 0.18 }
    ];

    toes.forEach(toe => {
      this.ctx.beginPath();
      this.ctx.arc(toe.dx, toe.dy, toe.r, 0, Math.PI * 2);
      this.ctx.fill();
    });

    this.ctx.restore();
  }

  // Draw Cute Little Fish Biscuit
  drawFish(x, y, size, color, alpha, rotation = 0) {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.translate(x, y);
    this.ctx.rotate(rotation);
    this.ctx.fillStyle = color;

    // Body
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, size * 0.7, size * 0.4, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Tail
    this.ctx.beginPath();
    this.ctx.moveTo(size * 0.6, 0);
    this.ctx.lineTo(size * 1.1, -size * 0.35);
    this.ctx.lineTo(size * 1.1, size * 0.35);
    this.ctx.closePath();
    this.ctx.fill();

    // Eye dot
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(-size * 0.35, -size * 0.1, size * 0.1, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  // Draw custom cute shapes
  drawHeart(x, y, size, color, alpha) {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.translate(x, y);
    this.ctx.beginPath();
    const s = size * 0.8;
    this.ctx.moveTo(0, s * 0.3);
    this.ctx.bezierCurveTo(0, 0, -s, 0, -s, s * 0.4);
    this.ctx.bezierCurveTo(-s, s * 0.8, 0, s * 1.1, 0, s * 1.3);
    this.ctx.bezierCurveTo(0, s * 1.1, s, s * 0.8, s, s * 0.4);
    this.ctx.bezierCurveTo(s, 0, 0, 0, 0, s * 0.3);
    this.ctx.fillStyle = color;
    this.ctx.fill();
    this.ctx.restore();
  }

  drawStar(x, y, size, color, alpha, rotation = 0) {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.translate(x, y);
    this.ctx.rotate(rotation);
    this.ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      this.ctx.lineTo(
        Math.cos(((18 + i * 72) * Math.PI) / 180) * size,
        -Math.sin(((18 + i * 72) * Math.PI) / 180) * size
      );
      this.ctx.lineTo(
        Math.cos(((54 + i * 72) * Math.PI) / 180) * (size * 0.45),
        -Math.sin(((54 + i * 72) * Math.PI) / 180) * (size * 0.45)
      );
    }
    this.ctx.closePath();
    this.ctx.fillStyle = color;
    this.ctx.fill();
    this.ctx.restore();
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    // Shockwaves (Soft Pastel Circles)
    for (const sw of this.shockwaves) {
      const alpha = (sw.life / sw.maxLife) * 0.75;
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.arc(sw.x, sw.y, sw.currentRadius, 0, Math.PI * 2);
      this.ctx.strokeStyle = sw.color;
      this.ctx.globalAlpha = alpha;
      this.ctx.lineWidth = sw.lineWidth;
      this.ctx.stroke();
      this.ctx.restore();
    }

    // Line clears (Rainbow pastel sweep)
    for (const l of this.lasers) {
      this.ctx.save();
      const alpha = Math.sin(l.progress * Math.PI) * 0.65;
      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = l.color;

      if (l.type === 'row') {
        const sweepW = l.width * Math.min(1, l.progress * 1.5);
        this.ctx.fillRect(l.x, l.y + 4, sweepW, l.height - 8);
      } else if (l.type === 'col') {
        const sweepH = l.height * Math.min(1, l.progress * 1.5);
        this.ctx.fillRect(l.x + 4, l.y, l.width - 8, sweepH);
      } else if (l.type === 'box') {
        const inset = Math.sin(l.progress * Math.PI) * 3;
        this.ctx.strokeStyle = l.color;
        this.ctx.lineWidth = 4;
        this.ctx.strokeRect(l.x - inset, l.y - inset, l.width + inset * 2, l.height + inset * 2);
      }
      this.ctx.restore();
    }

    // Particles (Paws, Fish, Hearts, Stars)
    for (const p of this.particles) {
      const alpha = p.life / p.maxLife;

      if (p.shape === 'paw') {
        this.drawPaw(p.x, p.y, p.size * 1.2, p.color, alpha, p.rotation);
      } else if (p.shape === 'fish') {
        this.drawFish(p.x, p.y, p.size * 1.1, p.color, alpha, p.rotation);
      } else if (p.shape === 'heart') {
        this.drawHeart(p.x, p.y, p.size, p.color, alpha);
      } else if (p.shape === 'star') {
        this.drawStar(p.x, p.y, p.size, p.color, alpha, p.rotation);
      } else {
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.fillStyle = p.color;
        this.ctx.fill();
        this.ctx.restore();
      }
    }

    // Floating text popups (Soft rounded cute font)
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, ft.life / (ft.maxLife * 0.4));
      this.ctx.save();
      this.ctx.globalAlpha = alpha;
      this.ctx.font = `900 ${Math.round(ft.size * ft.scale)}px "Quicksand", -apple-system, sans-serif`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';

      // Cute white text outline
      this.ctx.strokeStyle = '#ffffff';
      this.ctx.lineWidth = 5;
      this.ctx.lineJoin = 'round';
      this.ctx.strokeText(ft.text, ft.x, ft.y);

      this.ctx.fillStyle = ft.color;
      this.ctx.fillText(ft.text, ft.x, ft.y);
      this.ctx.restore();
    }

    // Confetti (Hearts & Stars)
    for (const c of this.confetti) {
      const alpha = Math.min(1, c.life / 0.8);
      if (c.shape === 'heart') {
        this.drawHeart(c.x, c.y, c.width * 0.9, c.color, alpha);
      } else if (c.shape === 'star') {
        this.drawStar(c.x, c.y, c.width * 0.8, c.color, alpha, c.rotation);
      } else {
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.translate(c.x, c.y);
        this.ctx.rotate(c.rotation);
        this.ctx.fillStyle = c.color;
        this.ctx.fillRect(-c.width / 2, -c.height / 2, c.width, c.height);
        this.ctx.restore();
      }
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = FXEngine;
}
