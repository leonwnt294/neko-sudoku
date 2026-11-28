/**
 * Arcade Sudoku - Main Game Controller
 * Integrates SudokuEngine, SoundEngine, and FXEngine for extreme juice and feedback.
 */

class ArcadeSudokuGame {
  constructor() {
    this.engine = new SudokuEngine();
    this.sound = new SoundEngine();
    this.fx = null; // Initialized after DOM canvas is ready

    // Game State
    this.difficulty = localStorage.getItem('arcade_sudoku_diff') || 'medium';
    this.initialBoard = [];
    this.currentBoard = [];
    this.solution = [];
    this.notes = []; // 9x9 of Set<number>
    this.history = [];

    this.selectedCell = null; // { r, c }
    this.isNotesMode = false;
    this.lockedNumber = null; // Rapid-fill locked digit (1-9)
    this.lastTappedDigit = 1;
    this.longPressTimer = null;
    this.longPressTriggered = false;
    this.rewardedCells = new Set();
    this.rewardedUnits = new Set();

    this.equippedCat = 'silver';
    this.shopTab = 'cats';
    this.hintsUsedThisGame = 0;
    this.pendingHint = null;
    this.isDailyGame = false;
    this.dailyDate = null;

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = null;
    this.comboTimeLeft = 0;
    this.COMBO_DURATION = 10; // 10s soft decay window
    this.isFever = false;

    this.mistakes = 0;
    this.maxMistakes = 3;

    this.timer = 0;
    this.timerInterval = null;
    this.isPaused = false;
    this.isGameOver = false;

    // Settings
    this.settings = {
      highlightSame: true,
      highlightCross: true,
      autoRemoveNotes: true,
      mistakeLimit: false // Default to relaxing arcade mode (unlimited tries)
    };

    this.stats = this.loadStats();
    this.equippedCat = this.stats.equippedCat || 'silver';
    this.loadSettings();
    this.initDOM();

    // Auto-restore previous progress if available, otherwise start new game
    if (!this.loadSavedProgress()) {
      this.startNewGame(this.difficulty);
    }

    // Auto-save progress & pause timer when switching tabs/apps
    window.addEventListener('beforeunload', () => this.saveProgress());
    window.addEventListener('pagehide', () => this.saveProgress());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.isPaused = true;
        this.saveProgress();
      } else {
        this.isPaused = this.hasOpenModal();
      }
    });
  }

  hasOpenModal() {
    return document.querySelectorAll('.modal-backdrop.open').length > 0;
  }

  loadStats() {
    const defaultStats = {
      totalWins: 0,
      totalScore: 0,
      fishBalance: 0,
      bestCombo: 0,
      bestByDiff: {},
      unlockedCats: ['silver'],
      equippedCat: 'silver',
      unlockedToys: [],
      equippedToy: null,
      dailyCompletedDates: []
    };
    const saved = localStorage.getItem('neko_sudoku_stats');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const merged = { ...defaultStats, ...parsed };
        // Backwards compatibility with legacy neko_sudoku_stats lacking fishBalance/shop fields
        if (parsed.fishBalance === undefined) {
          merged.fishBalance = typeof parsed.totalScore === 'number' ? parsed.totalScore : 0;
        }
        if (!Array.isArray(merged.unlockedCats) || !merged.unlockedCats.includes('silver')) {
          merged.unlockedCats = ['silver', ...(Array.isArray(merged.unlockedCats) ? merged.unlockedCats : [])];
        }
        if (!merged.unlockedCats.includes(merged.equippedCat)) {
          merged.equippedCat = 'silver';
        }
        if (!Array.isArray(merged.unlockedToys)) {
          merged.unlockedToys = [];
        }
        if (merged.equippedToy && !merged.unlockedToys.includes(merged.equippedToy)) {
          merged.equippedToy = null;
        }
        if (!Array.isArray(merged.dailyCompletedDates)) {
          merged.dailyCompletedDates = [];
        }
        return merged;
      } catch (e) {}
    }
    return defaultStats;
  }

  saveStats() {
    localStorage.setItem('neko_sudoku_stats', JSON.stringify(this.stats));
  }

  earnFish(amount) {
    if (!amount || amount <= 0) return;
    this.score += amount;
    this.stats.fishBalance = (this.stats.fishBalance || 0) + amount;
    this.stats.totalScore = (this.stats.totalScore || 0) + amount;
    this.saveStats();
  }

  spendFish(amount) {
    if (amount <= 0) return true;
    if ((this.stats.fishBalance || 0) < amount) return false;
    this.stats.fishBalance -= amount;
    this.saveStats();
    this.updateStatsUI();
    return true;
  }

  formatTime(secs) {
    const mins = String(Math.floor(secs / 60)).padStart(2, '0');
    const rem = String(secs % 60).padStart(2, '0');
    return `${mins}:${rem}`;
  }

  loadSettings() {
    const saved = localStorage.getItem('arcade_sudoku_settings');
    if (saved) {
      try {
        this.settings = { ...this.settings, ...JSON.parse(saved) };
      } catch (e) {}
    }
  }

  saveSettings() {
    localStorage.setItem('arcade_sudoku_settings', JSON.stringify(this.settings));
  }

  initDOM() {
    // FX Canvas
    const canvas = document.getElementById('fx-canvas');
    if (canvas) {
      this.fx = new FXEngine(canvas);
    }

    // Apply equipped cat theme, avatar SVG, cozy nest toy & daily indicator
    this.applyCatTheme(this.equippedCat);
    this.renderToySlot();
    this.updateDailyIndicators();

    // Bind Action Buttons
    document.getElementById('btn-undo').addEventListener('click', () => this.handleUndo());
    document.getElementById('btn-erase').addEventListener('click', () => this.handleErase());
    document.getElementById('num-btn-erase')?.addEventListener('click', () => this.handleErase());
    document.getElementById('btn-notes').addEventListener('click', () => this.toggleNotesMode());
    document.getElementById('btn-hint').addEventListener('click', () => this.handleHint());
    document.getElementById('btn-fast-lock')?.addEventListener('click', () => this.toggleFastLockButton());

    // Bind Number Keypad (1-9) with single-tap & 380ms long-press lock
    for (let i = 1; i <= 9; i++) {
      const btn = document.getElementById(`num-btn-${i}`);
      if (btn) {
        btn.addEventListener('contextmenu', (e) => e.preventDefault());

        btn.addEventListener('pointerdown', (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          this.longPressTriggered = false;
          if (this.longPressTimer) clearTimeout(this.longPressTimer);
          this.longPressTimer = setTimeout(() => {
            this.longPressTimer = null;
            this.longPressTriggered = true;
            this.sound.vibrate(14);
            this.toggleNumberLock(i);
          }, 380);
        });

        const clearPress = () => {
          if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
          }
        };
        btn.addEventListener('pointerup', clearPress);
        btn.addEventListener('pointercancel', clearPress);
        btn.addEventListener('pointerleave', clearPress);

        btn.addEventListener('click', () => {
          if (this.longPressTriggered) {
            this.longPressTriggered = false;
            return;
          }
          if (this.lockedNumber === i) {
            // Tapping already-locked number unlocks it
            this.setLockedNumber(null);
            this.sound.playTap();
            this.setNekoMood('normal', '已解除数字锁定喵~ 🐾');
            return;
          }
          this.lastTappedDigit = i;
          this.handleNumberInput(i);
        });
      }
    }

    // Top Header Buttons
    document.getElementById('btn-new-game').addEventListener('click', () => this.openDifficultyModal());
    document.getElementById('btn-daily')?.addEventListener('click', () => {
      this.sound.playTap();
      this.startDailyGame();
    });
    document.getElementById('btn-shop')?.addEventListener('click', () => this.openShopModal('cats'));
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettingsModal());
    document.getElementById('btn-stats')?.addEventListener('click', () => this.openStatsModal());
    
    // Neko Cat Avatar & Cozy Toy Interaction
    const nekoBtn = document.getElementById('neko-avatar-btn');
    if (nekoBtn) {
      nekoBtn.addEventListener('click', () => this.handleNekoClick());
    }
    document.getElementById('neko-toy-slot')?.addEventListener('click', () => this.handleToyClick());

    const qrBtn = document.getElementById('btn-qr');
    if (qrBtn) {
      qrBtn.addEventListener('click', () => {
        const urlEl = document.getElementById('qr-url-text');
        const descEl = document.getElementById('qr-url-desc');
        const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        if (urlEl && !isLocal) {
          urlEl.textContent = new URL('./', window.location.href).href;
          if (descEl) descEl.textContent = '在任意手机浏览器中直接打开以下专属网址：';
        }
        this.isPaused = true;
        document.getElementById('modal-qr').classList.add('open');
      });
    }

    const closeQrBtn = document.getElementById('close-qr-modal');
    if (closeQrBtn) {
      closeQrBtn.addEventListener('click', () => this.closeModals());
    }

    const copyUrlBtn = document.getElementById('btn-copy-url');
    if (copyUrlBtn) {
      copyUrlBtn.addEventListener('click', () => {
        const text = document.getElementById('qr-url-text').textContent;
        const onCopied = () => {
          copyUrlBtn.textContent = '✅ 已复制到剪贴板！';
          setTimeout(() => { copyUrlBtn.textContent = '📋 复制手机网址'; }, 2000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(onCopied).catch(() => this.fallbackCopy(text, onCopied));
        } else {
          this.fallbackCopy(text, onCopied);
        }
      });
    }

    const soundBtn = document.getElementById('btn-toggle-sound');
    soundBtn.addEventListener('click', () => {
      const enabled = this.sound.toggleSound();
      soundBtn.classList.toggle('active', enabled);
      soundBtn.innerHTML = enabled ? '🎵' : '🔇';
    });
    soundBtn.classList.toggle('active', this.sound.soundEnabled);
    soundBtn.innerHTML = this.sound.soundEnabled ? '🎵' : '🔇';

    // Modals (bottom buttons + top-right X buttons + backdrop click-to-close)
    document.getElementById('close-diff-modal').addEventListener('click', () => this.closeModals());
    document.getElementById('close-shop-modal')?.addEventListener('click', () => this.closeModals());
    document.getElementById('shop-tab-cats')?.addEventListener('click', () => this.switchShopTab('cats'));
    document.getElementById('shop-tab-toys')?.addEventListener('click', () => this.switchShopTab('toys'));
    document.getElementById('close-settings-modal').addEventListener('click', () => this.closeModals());
    document.getElementById('close-stats-modal')?.addEventListener('click', () => this.closeModals());
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sound.playTap();
        this.closeModals();
      });
    });

    const nonDismissibleModals = new Set(['modal-gameover', 'modal-victory']);
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop && !nonDismissibleModals.has(backdrop.id)) {
          this.sound.playTap();
          this.closeModals();
        }
      });
    });

    document.getElementById('btn-play-again').addEventListener('click', () => {
      this.closeModals();
      this.startNewGame(this.difficulty);
    });
    document.getElementById('btn-revive-game')?.addEventListener('click', () => this.handleReviveGame());
    document.getElementById('btn-restart-game')?.addEventListener('click', () => {
      this.closeModals();
      if (this.isDailyGame) {
        this.startDailyGame();
      } else {
        this.startNewGame(this.difficulty);
      }
    });
    document.getElementById('btn-daily-entry')?.addEventListener('click', () => {
      this.closeModals();
      this.startDailyGame();
    });

    // Difficulty Options in Modal
    document.querySelectorAll('.diff-opt').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const diff = e.currentTarget.getAttribute('data-diff');
        this.closeModals();
        this.startNewGame(diff);
      });
    });

    // Keyboard controls support for desktop / tablets (including Esc to close modals)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeDismissibleModals();
        return;
      }
      if (this.isGameOver || this.hasOpenModal()) return;
      if (e.key >= '1' && e.key <= '9') {
        this.handleNumberInput(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        this.handleErase();
      } else if (e.key === 'n' || e.key === 'N') {
        this.toggleNotesMode();
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
        this.handleUndo();
      } else if (e.key.startsWith('Arrow') && this.selectedCell) {
        let { r, c } = this.selectedCell;
        if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
        if (e.key === 'ArrowDown') r = Math.min(8, r + 1);
        if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
        if (e.key === 'ArrowRight') c = Math.min(8, c + 1);
        this.selectCell(r, c);
      }
    });

    // Sync settings toggles
    this.initSettingsUI();
  }

  initSettingsUI() {
    const crossToggle = document.getElementById('set-crosshair');
    if (crossToggle) {
      crossToggle.checked = this.settings.highlightCross;
      crossToggle.addEventListener('change', (e) => {
        this.settings.highlightCross = e.target.checked;
        this.saveSettings();
        this.renderBoardHighlights();
      });
    }

    const sameToggle = document.getElementById('set-same');
    if (sameToggle) {
      sameToggle.checked = this.settings.highlightSame;
      sameToggle.addEventListener('change', (e) => {
        this.settings.highlightSame = e.target.checked;
        this.saveSettings();
        this.renderBoardHighlights();
      });
    }

    const hapticToggle = document.getElementById('set-haptic');
    if (hapticToggle) {
      hapticToggle.checked = this.sound.hapticEnabled;
      hapticToggle.addEventListener('change', (e) => {
        this.sound.hapticEnabled = e.target.checked;
        localStorage.setItem('arcade_sudoku_haptic', e.target.checked);
      });
    }

    const mistakeToggle = document.getElementById('set-mistake-limit');
    if (mistakeToggle) {
      mistakeToggle.checked = this.settings.mistakeLimit;
      mistakeToggle.addEventListener('change', (e) => {
        this.settings.mistakeLimit = e.target.checked;
        this.saveSettings();
        this.updateMistakesDisplay();
      });
    }
  }

  fallbackCopy(text, onCopied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onCopied();
    } catch (e) {}
  }

  getCanvasPos(el) {
    if (!el || !this.fx || !this.fx.canvas) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const canvasRect = this.fx.canvas.getBoundingClientRect();
    return {
      x: rect.left - canvasRect.left + rect.width / 2,
      y: rect.top - canvasRect.top + rect.height / 2
    };
  }

  toggleFastLockButton() {
    if (this.isGameOver) return;
    if (this.lockedNumber !== null) {
      this.setLockedNumber(null);
      this.sound.playTap();
      this.setNekoMood('normal', '已解除数字锁定喵~ 🐾');
      return;
    }

    // Prefer selected cell's digit if uncompleted, otherwise lastTappedDigit or first incomplete digit
    let candidate = null;
    if (this.selectedCell) {
      const selVal = this.currentBoard[this.selectedCell.r][this.selectedCell.c];
      if (selVal >= 1 && selVal <= 9) {
        const btn = document.getElementById(`num-btn-${selVal}`);
        if (btn && !btn.classList.contains('completed')) candidate = selVal;
      }
    }
    if (!candidate && this.lastTappedDigit) {
      const btn = document.getElementById(`num-btn-${this.lastTappedDigit}`);
      if (btn && !btn.classList.contains('completed')) candidate = this.lastTappedDigit;
    }
    if (!candidate) {
      for (let i = 1; i <= 9; i++) {
        const btn = document.getElementById(`num-btn-${i}`);
        if (btn && !btn.classList.contains('completed')) {
          candidate = i;
          break;
        }
      }
    }
    if (candidate) {
      this.toggleNumberLock(candidate);
    }
  }

  toggleNumberLock(num) {
    const btn = document.getElementById(`num-btn-${num}`);
    if (btn && btn.classList.contains('completed')) return;
    if (this.lockedNumber === num) {
      this.setLockedNumber(null);
      this.sound.playTap();
      this.setNekoMood('normal', '已解除数字锁定喵~ 🐾');
    } else {
      this.setLockedNumber(num);
      this.sound.playNotePlaced();
      this.setNekoMood('happy', `🔒 已锁定数字 ${num}！连点空格即可快填喵~ ✨`);
    }
  }

  setLockedNumber(num) {
    this.lockedNumber = num;
    for (let i = 1; i <= 9; i++) {
      const btn = document.getElementById(`num-btn-${i}`);
      if (btn) btn.classList.toggle('locked', i === num);
    }
    const pill = document.getElementById('btn-fast-lock');
    if (pill) {
      pill.classList.toggle('active', num !== null);
      pill.textContent = num !== null ? `🔒 连填: ${num}` : '🔓 连填: 关';
    }
    this.renderBoardHighlights();
  }

  getLocalDateStr(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  isDailyCompleted(dateStr = this.getLocalDateStr()) {
    return (this.stats.dailyCompletedDates || []).includes(dateStr);
  }

  calculateDailyStreak() {
    const completedSet = new Set(this.stats.dailyCompletedDates || []);
    if (completedSet.size === 0) return 0;

    const now = new Date();
    let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!completedSet.has(this.getLocalDateStr(cursor))) {
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
      if (!completedSet.has(this.getLocalDateStr(cursor))) {
        return 0;
      }
    }

    let streak = 0;
    while (completedSet.has(this.getLocalDateStr(cursor))) {
      streak++;
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    }
    return streak;
  }

  updateDailyIndicators() {
    const doneToday = this.isDailyCompleted();
    const dotEl = document.getElementById('daily-dot');
    if (dotEl) {
      dotEl.style.display = doneToday ? 'none' : 'block';
    }
    const entryStatus = document.getElementById('daily-entry-status');
    if (entryStatus) {
      entryStatus.textContent = doneToday ? '今日已打卡 🐾' : '首通 +100 🐟';
    }
  }

  initPuzzleSession(data, { isDaily = false, dailyDate = null, label = '中等' } = {}) {
    localStorage.removeItem('arcade_sudoku_progress');

    this.isDailyGame = isDaily;
    this.dailyDate = dailyDate;

    document.getElementById('current-diff-label').textContent = label;
    document.getElementById('timer-display').textContent = '00:00';

    this.initialBoard = data.puzzle;
    this.currentBoard = this.engine.cloneGrid(data.puzzle);
    this.solution = data.solution;

    this.notes = Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set())
    );

    this.history = [];
    this.rewardedCells = new Set();
    this.rewardedUnits = new Set();
    this.selectedCell = null;
    this.setLockedNumber(null);
    this.clearPendingHint();
    this.hintsUsedThisGame = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.isFever = false;
    this.mistakes = 0;
    this.timer = 0;
    this.isPaused = false;
    this.isGameOver = false;

    this.resetCombo();
    this.startTimer();
    this.updateStatsUI();
    this.updateHintBadge();
    this.buildBoardDOM();
    this.updateKeypadCounts();
    this.updateUndoButton();

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (this.currentBoard[r][c] === 0) {
          this.selectCell(r, c);
          return;
        }
      }
    }
  }

  startNewGame(difficulty = 'medium') {
    this.difficulty = difficulty;
    localStorage.setItem('arcade_sudoku_diff', difficulty);
    const diffLabel = this.engine.DIFFICULTIES[difficulty]?.label || '中等';
    const data = this.engine.generate(difficulty);
    this.initPuzzleSession(data, { isDaily: false, dailyDate: null, label: diffLabel });
  }

  startDailyGame() {
    const todayStr = this.getLocalDateStr();
    const data = this.engine.generateDaily(todayStr);
    this.initPuzzleSession(data, { isDaily: true, dailyDate: todayStr, label: '每日喵题' });

    if (this.isDailyCompleted(todayStr)) {
      this.setNekoMood('happy', `📅 再次挑战今日喵题 (${todayStr})！练练手也很棒喵~ 🐾`);
    } else {
      this.setNekoMood('happy', `📅 今日喵题 (${todayStr}) 开启！首通奖励 +100 🐟 与猫爪打卡喵~`);
    }
  }

  // 1. Progress Persistence (Save & Load)
  saveProgress() {
    if (this.isGameOver || !this.currentBoard || this.currentBoard.length === 0) return;

    if (this.engine.isSolved(this.currentBoard, this.solution)) {
      localStorage.removeItem('arcade_sudoku_progress');
      return;
    }

    const state = {
      difficulty: this.difficulty,
      isDailyGame: this.isDailyGame,
      dailyDate: this.dailyDate,
      initialBoard: this.initialBoard,
      currentBoard: this.currentBoard,
      solution: this.solution,
      notes: this.notes.map(row => row.map(s => Array.from(s))),
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      mistakes: this.mistakes,
      hintsUsedThisGame: this.hintsUsedThisGame,
      timer: this.timer,
      rewardedCells: Array.from(this.rewardedCells),
      rewardedUnits: Array.from(this.rewardedUnits),
      history: (this.history || []).map(item => ({
        type: item.type,
        r: item.r,
        c: item.c,
        prevVal: item.prevVal,
        newVal: item.newVal,
        prevNotes: item.prevNotes ? Array.from(item.prevNotes) : [],
        newNotes: item.newNotes ? Array.from(item.newNotes) : [],
        removedPeers: item.removedPeers || []
      })),
      timestamp: Date.now()
    };

    localStorage.setItem('arcade_sudoku_progress', JSON.stringify(state));
  }

  loadSavedProgress() {
    const raw = localStorage.getItem('arcade_sudoku_progress');
    if (!raw) return false;

    try {
      const state = JSON.parse(raw);
      if (!state.initialBoard || !state.currentBoard || !state.solution) return false;

      if (this.engine.isSolved(state.currentBoard, state.solution)) {
        localStorage.removeItem('arcade_sudoku_progress');
        return false;
      }

      if (this.settings.mistakeLimit && (state.mistakes || 0) >= this.maxMistakes) {
        localStorage.removeItem('arcade_sudoku_progress');
        return false;
      }

      this.difficulty = state.difficulty || 'medium';
      localStorage.setItem('arcade_sudoku_diff', this.difficulty);
      this.isDailyGame = Boolean(state.isDailyGame);
      this.dailyDate = state.dailyDate || null;

      this.initialBoard = state.initialBoard;
      this.currentBoard = state.currentBoard;
      this.solution = state.solution;
      this.notes = (state.notes || []).map(row => row.map(arr => new Set(arr)));
      this.score = state.score || 0;
      this.combo = state.combo || 0;
      this.maxCombo = state.maxCombo || 0;
      this.isFever = this.combo >= 8;
      this.mistakes = state.mistakes || 0;
      this.hintsUsedThisGame = state.hintsUsedThisGame || 0;
      this.timer = state.timer || 0;
      this.isPaused = false;
      this.isGameOver = false;
      this.clearPendingHint();
      this.setLockedNumber(null);

      if (Array.isArray(state.rewardedCells)) {
        this.rewardedCells = new Set(state.rewardedCells);
      } else {
        this.rewardedCells = new Set();
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            if (this.initialBoard[r][c] === 0 && this.currentBoard[r][c] !== 0) {
              this.rewardedCells.add(`${r},${c}`);
            }
          }
        }
      }
      this.rewardedUnits = new Set(Array.isArray(state.rewardedUnits) ? state.rewardedUnits : []);

      this.history = (state.history || []).map(item => ({
        type: item.type,
        r: item.r,
        c: item.c,
        prevVal: item.prevVal,
        newVal: item.newVal,
        prevNotes: new Set(item.prevNotes || []),
        newNotes: new Set(item.newNotes || []),
        removedPeers: item.removedPeers || []
      }));

      // Update UI Labels
      const diffLabel = this.isDailyGame
        ? '每日喵题'
        : (this.engine.DIFFICULTIES[this.difficulty]?.label || '中等');
      document.getElementById('current-diff-label').textContent = diffLabel;
      document.getElementById('timer-display').textContent = this.formatTime(this.timer);

      this.startTimer();
      this.updateStatsUI();
      this.updateHintBadge();
      this.buildBoardDOM();
      this.updateKeypadCounts();
      this.updateUndoButton();
      this.updateComboUI();
      if (this.combo > 0) {
        this.comboTimeLeft = this.COMBO_DURATION;
        this.startComboDecay();
      }

      const catName = (typeof CAT_CATALOG !== 'undefined' && CAT_CATALOG[this.equippedCat]?.name) || '银渐层喵酱';
      this.setNekoMood('happy', `喵~ 欢迎回来！${catName}已为你恢复进度喵~ 🐾`);
      return true;
    } catch (e) {
      console.error('Failed to load progress', e);
      return false;
    }
  }

  // 2. Check if cell is the sole remaining empty cell in its row, col, or box
  checkSoleRemainingCandidate(r, c) {
    if (this.currentBoard[r][c] !== 0) return null;

    // Check Row
    let emptyInRow = [];
    let presentInRow = new Set();
    for (let col = 0; col < 9; col++) {
      const val = this.currentBoard[r][col];
      if (val === 0) emptyInRow.push(col);
      else presentInRow.add(val);
    }
    if (emptyInRow.length === 1 && emptyInRow[0] === c) {
      for (let num = 1; num <= 9; num++) {
        if (!presentInRow.has(num)) return { num, reason: 'row' };
      }
    }

    // Check Column
    let emptyInCol = [];
    let presentInCol = new Set();
    for (let row = 0; row < 9; row++) {
      const val = this.currentBoard[row][c];
      if (val === 0) emptyInCol.push(row);
      else presentInCol.add(val);
    }
    if (emptyInCol.length === 1 && emptyInCol[0] === r) {
      for (let num = 1; num <= 9; num++) {
        if (!presentInCol.has(num)) return { num, reason: 'col' };
      }
    }

    // Check 3x3 Box
    const boxR = Math.floor(r / 3) * 3;
    const boxC = Math.floor(c / 3) * 3;
    let emptyInBox = [];
    let presentInBox = new Set();
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const row = boxR + i;
        const col = boxC + j;
        const val = this.currentBoard[row][col];
        if (val === 0) emptyInBox.push({ row, col });
        else presentInBox.add(val);
      }
    }
    if (emptyInBox.length === 1 && emptyInBox[0].row === r && emptyInBox[0].col === c) {
      for (let num = 1; num <= 9; num++) {
        if (!presentInBox.has(num)) return { num, reason: 'box' };
      }
    }

    return null;
  }

  // 3. Neko Cat Companion Controller
  renderCatAvatar(mood = 'normal') {
    const wrapper = document.getElementById('neko-avatar-btn');
    if (!wrapper) return;
    if (typeof renderCatAvatarSVG === 'function') {
      wrapper.innerHTML = renderCatAvatarSVG(this.equippedCat, mood);
    }
  }

  handleNekoClick() {
    this.sound.playCatMeow();
    this.sound.playCatPurr();

    const catCfg = (typeof CAT_CATALOG !== 'undefined' && CAT_CATALOG[this.equippedCat]) ? CAT_CATALOG[this.equippedCat] : null;
    const quotes = catCfg && catCfg.quotes ? catCfg.quotes : [
      '喵呜~ 银渐层软乎乎的圆脸给你蹭蹭！🐾',
      '呼噜呼噜...最喜欢被摸发腮的大圆脸啦喵~ (ฅ\'ω\'ฅ)',
      '祖母绿大眼睛为你眨呀眨！今天手气最棒喵~ ✨',
      '给本银渐层多挣几条小鱼干吧~ 🐟'
    ];
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    this.setNekoMood('happy', quote);

    // Particle burst at cat head (full-container canvas!)
    const nekoEl = document.getElementById('neko-avatar-btn');
    if (nekoEl && this.fx) {
      const pos = this.getCanvasPos(nekoEl);
      this.fx.cellBurst(pos.x, pos.y, 4);
    }
  }

  setNekoMood(mood, text) {
    const dialogueEl = document.getElementById('neko-dialogue');
    if (dialogueEl && text) {
      dialogueEl.textContent = text;
    }

    this.renderCatAvatar(mood);

    if (mood !== 'normal') {
      if (this.nekoTimer) clearTimeout(this.nekoTimer);
      this.nekoTimer = setTimeout(() => {
        this.renderCatAvatar('normal');
      }, 3500);
    }
  }

  // Timer
  startTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      if (!this.isPaused && !this.isGameOver) {
        this.timer++;
        const mins = String(Math.floor(this.timer / 60)).padStart(2, '0');
        const secs = String(this.timer % 60).padStart(2, '0');
        document.getElementById('timer-display').textContent = `${mins}:${secs}`;
        if (this.timer % 5 === 0) {
          this.saveProgress();
        }
      }
    }, 1000);
  }

  // Build grid HTML
  buildBoardDOM() {
    const grid = document.getElementById('sudoku-grid');
    grid.innerHTML = '';

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.id = `cell-${r}-${c}`;
        cell.setAttribute('data-row', r);
        cell.setAttribute('data-col', c);

        const val = this.currentBoard[r][c];
        if (val !== 0 && this.initialBoard[r][c] !== 0) {
          cell.classList.add('clue');
        }

        // Click / Touch
        cell.addEventListener('click', () => {
          if (this.isGameOver) return;

          // If a number is locked for rapid-fill & clicked cell is empty
          if (this.lockedNumber && this.currentBoard[r][c] === 0 && this.initialBoard[r][c] === 0) {
            this.selectCell(r, c);
            if (this.isNotesMode) {
              this.toggleNote(r, c, this.lockedNumber);
            } else {
              this.placeNumber(r, c, this.lockedNumber);
            }
            return;
          }

          this.sound.playTap();

          // Check if this empty cell is the sole remaining in row / column / box
          const autoNum = this.checkSoleRemainingCandidate(r, c);
          this.selectCell(r, c);

          if (autoNum && !this.isGameOver) {
            this.placeNumber(r, c, autoNum.num);
            const reasonText = autoNum.reason === 'row' ? '整行收官' : (autoNum.reason === 'col' ? '整列收官' : '九宫格收官');
            this.setNekoMood('excited', `喵~ 发现${reasonText}！自动填充喵~ ✨`);
          }
        });

        grid.appendChild(cell);
        // Always render content so restored notes appear immediately!
        this.renderCellContent(r, c);
      }
    }
  }

  // Select Cell
  selectCell(r, c) {
    this.selectedCell = { r, c };
    this.renderBoardHighlights();
  }

  // Highlights based on selected cell, locked number & pending hint clue
  renderBoardHighlights() {
    const cells = document.querySelectorAll('.cell');
    cells.forEach(el => {
      el.classList.remove('selected', 'highlight-peer', 'highlight-same', 'hint-scope', 'hint-target');
    });

    for (let i = 1; i <= 9; i++) {
      document.getElementById(`num-btn-${i}`)?.classList.remove('key-highlight');
    }

    const selR = this.selectedCell ? this.selectedCell.r : -1;
    const selC = this.selectedCell ? this.selectedCell.c : -1;
    const selVal = (selR !== -1) ? this.currentBoard[selR][selC] : 0;
    const matchDigit = selVal !== 0 ? selVal : (this.lockedNumber || 0);

    if (matchDigit !== 0) {
      document.getElementById(`num-btn-${matchDigit}`)?.classList.add('key-highlight');
    }

    const boxR = selR !== -1 ? Math.floor(selR / 3) * 3 : -1;
    const boxC = selC !== -1 ? Math.floor(selC / 3) * 3 : -1;

    const hint = this.pendingHint;
    const hintBoxR = hint ? Math.floor(hint.r / 3) * 3 : -1;
    const hintBoxC = hint ? Math.floor(hint.c / 3) * 3 : -1;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cellEl = document.getElementById(`cell-${r}-${c}`);
        if (!cellEl) continue;

        if (r === selR && c === selC) {
          cellEl.classList.add('selected');
        } else if (selR !== -1) {
          if (this.settings.highlightCross) {
            const inSameBox = (r >= boxR && r < boxR + 3 && c >= boxC && c < boxC + 3);
            if (r === selR || c === selC || inSameBox) {
              cellEl.classList.add('highlight-peer');
            }
          }
        }

        // Two-stage hint clue highlights
        if (hint) {
          let inScope = false;
          if (hint.scopeType === 'box') {
            inScope = (r >= hint.boxR && r < hint.boxR + 3 && c >= hint.boxC && c < hint.boxC + 3);
          } else if (hint.scopeType === 'row') {
            inScope = (r === hint.row);
          } else if (hint.scopeType === 'col') {
            inScope = (c === hint.col);
          } else if (hint.scopeType === 'peers') {
            const inHintBox = (r >= hintBoxR && r < hintBoxR + 3 && c >= hintBoxC && c < hintBoxC + 3);
            inScope = (r === hint.r || c === hint.c || inHintBox);
          }
          if (r === hint.r && c === hint.c) {
            cellEl.classList.add('hint-target');
          } else if (inScope) {
            cellEl.classList.add('hint-scope');
          }
        }

        // Same Number Match Highlight (Board digits + candidate notes!)
        if (this.settings.highlightSame && matchDigit !== 0) {
          if (this.currentBoard[r][c] === matchDigit && !(r === selR && c === selC)) {
            cellEl.classList.add('highlight-same');
          } else if (this.currentBoard[r][c] === 0) {
            const noteItems = cellEl.querySelectorAll('.note-item');
            noteItems.forEach((ni, idx) => {
              ni.classList.toggle('note-match', (idx + 1) === matchDigit && ni.textContent !== '');
            });
          }
        } else if (this.currentBoard[r][c] === 0) {
          cellEl.querySelectorAll('.note-item.note-match').forEach(ni => ni.classList.remove('note-match'));
        }
      }
    }
  }

  // Handle Number Input
  handleNumberInput(num) {
    if (this.isGameOver || !this.selectedCell) return;

    const { r, c } = this.selectedCell;

    // Clue cells cannot be modified
    if (this.initialBoard[r][c] !== 0) {
      // Audio tap only
      this.sound.playTap();
      return;
    }

    if (this.isNotesMode) {
      this.toggleNote(r, c, num);
    } else {
      this.placeNumber(r, c, num);
    }
  }

  // Toggle draft note
  toggleNote(r, c, num) {
    const cellNotes = this.notes[r][c];
    const prevNotes = new Set(cellNotes);

    if (cellNotes.has(num)) {
      cellNotes.delete(num);
    } else {
      cellNotes.add(num);
    }

    this.sound.playNotePlaced();
    this.renderCellContent(r, c);

    // Save history
    this.history.push({
      type: 'note',
      r,
      c,
      prevNotes,
      newNotes: new Set(cellNotes)
    });
    this.updateUndoButton();
    this.saveProgress();
  }

  // Place number into cell
  placeNumber(r, c, num) {
    const currentVal = this.currentBoard[r][c];
    if (currentVal === num) return; // Same number, ignore

    const cellEl = document.getElementById(`cell-${r}-${c}`);
    const correctVal = this.solution[r][c];

    // Check if move is correct
    if (num === correctVal) {
      // 1. Correct placement
      const prevVal = currentVal;
      const prevNotes = new Set(this.notes[r][c]);

      this.currentBoard[r][c] = num;
      this.notes[r][c].clear(); // Clear notes for this cell

      // Clear pending hint if the hinted target cell was just solved
      if (this.pendingHint && this.pendingHint.r === r && this.pendingHint.c === c) {
        this.clearPendingHint();
      }

      // Auto remove this number from notes in same row/col/box
      let removedPeers = [];
      if (this.settings.autoRemoveNotes) {
        removedPeers = this.removeCandidateFromPeers(r, c, num);
      }

      const cellKey = `${r},${c}`;
      const isFirstReward = !this.rewardedCells.has(cellKey);

      if (isFirstReward) {
        this.rewardedCells.add(cellKey);

        // Combo & Fever
        this.incrementCombo();

        // Fish Score Calculation (Doubled in Catnip Fever!)
        const baseFish = 2;
        const comboBonus = this.combo >= 4 ? 1 : 0;
        const feverMult = this.isFever ? 2 : 1;
        const points = (baseFish + comboBonus) * feverMult;
        this.earnFish(points);

        // Juice: Sound
        this.sound.playCorrect(this.combo);

        // Juice: Visual FX (relative to full-container canvas)
        const pos = this.getCanvasPos(cellEl);
        this.fx.cellBurst(pos.x, pos.y, this.combo);
        this.fx.addFloatingText(pos.x, pos.y - 20, `+${points} 🐟`, this.isFever ? '#f59e0b' : '#ff7e67');

        if (this.combo >= 2) {
          this.fx.addFloatingText(pos.x, pos.y - 44, `⭐ Combo x${this.combo}!`, '#ff6584', 16);
        }

        // Cat reaction
        if (this.combo >= 8) {
          const feverQuote = (typeof CAT_CATALOG !== 'undefined' && CAT_CATALOG[this.equippedCat]?.feverQuote)
            || '🌿 吸到猫薄荷啦！！小鱼干 ×2 冲呀喵~ (☆ω☆)';
          this.setNekoMood('excited', feverQuote);
          if (this.combo === 8) this.sound.playCatMeow();
        } else if (this.combo >= 2) {
          this.setNekoMood('happy', `连击 ${this.combo} 段！小鱼干 +${points} 🐟`);
        } else {
          this.setNekoMood('happy', `好棒的一步！小鱼干 +${points} 🐟`);
        }
      } else {
        // Re-filling an already rewarded cell after undo: basic placement sound only
        this.sound.playNotePlaced();
      }

      // Pop Animation
      cellEl.classList.remove('pop-anim');
      void cellEl.offsetWidth;
      cellEl.classList.add('pop-anim');

      // Check completions (Row, Col, Box)
      this.checkLineCompletions(r, c);

      // Update UI
      this.renderCellContent(r, c);
      this.updateStatsUI();
      const counts = this.updateKeypadCounts();
      if (counts[num] === 9) {
        this.celebrateDigitCompletion(num);
      }
      this.renderBoardHighlights();

      // Save History (including removed peer notes for lossless undo)
      this.history.push({
        type: 'place',
        r,
        c,
        prevVal,
        newVal: num,
        prevNotes,
        removedPeers
      });
      this.updateUndoButton();
      this.saveProgress();

      // Check if board solved
      if (this.engine.isSolved(this.currentBoard, this.solution)) {
        this.handleGameVictory();
      }
    } else {
      // 2. Incorrect placement
      this.mistakes++;
      this.breakCombo();
      this.sound.playError();

      // Only local cell wobble + highlight conflicting existing peer cells
      cellEl.classList.add('error');
      setTimeout(() => cellEl.classList.remove('error'), 400);
      this.flashConflicts(r, c, num);

      this.setNekoMood('sad', '呜喵... 这一行/列/宫里有重复啦？再看看喵~ (=TェT=)');

      const pos = this.getCanvasPos(cellEl);
      this.fx.addFloatingText(pos.x, pos.y - 20, 'Oops! 🐾', '#ff6584', 18);

      this.updateMistakesDisplay();
      this.saveProgress();

      // Check mistake limit
      if (this.settings.mistakeLimit && this.mistakes >= this.maxMistakes) {
        this.handleGameOver();
      }
    }
  }

  // Highlight conflicting cells containing the mistaken number
  flashConflicts(r, c, num) {
    const conflicts = new Set();
    for (let i = 0; i < 9; i++) {
      if (i !== c && this.currentBoard[r][i] === num) conflicts.add(`cell-${r}-${i}`);
      if (i !== r && this.currentBoard[i][c] === num) conflicts.add(`cell-${i}-${c}`);
    }
    const boxR = Math.floor(r / 3) * 3;
    const boxC = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const rr = boxR + i;
        const cc = boxC + j;
        if ((rr !== r || cc !== c) && this.currentBoard[rr][cc] === num) {
          conflicts.add(`cell-${rr}-${cc}`);
        }
      }
    }
    conflicts.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('conflict-flash');
        void el.offsetWidth;
        el.classList.add('conflict-flash');
        setTimeout(() => el.classList.remove('conflict-flash'), 680);
      }
    });
  }

  // Celebrate completing all 9 instances of a digit (only rewards/celebrates once per digit)
  celebrateDigitCompletion(num) {
    if (this.lockedNumber === num) {
      this.setLockedNumber(null);
    }
    const digitKey = `digit-${num}`;
    if (this.rewardedUnits.has(digitKey)) return;
    this.rewardedUnits.add(digitKey);

    const btn = document.getElementById(`num-btn-${num}`);
    if (btn) {
      btn.classList.remove('just-completed');
      void btn.offsetWidth;
      btn.classList.add('just-completed');
      setTimeout(() => btn.classList.remove('just-completed'), 600);

      if (this.fx) {
        const pos = this.getCanvasPos(btn);
        this.fx.cellBurst(pos.x, pos.y, 4);
        this.fx.addFloatingText(pos.x, pos.y - 26, `数字 ${num} 集齐! ✨`, '#4cd79b', 16);
      }
    }
    this.sound.playDigitComplete();
    this.setNekoMood('excited', `哇！全部 9 个数字 ${num} 都集齐啦喵~ 🎉`);
  }

  // Remove candidate notes in peers and return removed cell coords
  removeCandidateFromPeers(r, c, num) {
    const removed = [];
    const seen = new Set();
    const tryDelete = (rr, cc) => {
      const key = `${rr}-${cc}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (this.notes[rr][cc].delete(num)) {
        this.renderCellContent(rr, cc);
        removed.push({ r: rr, c: cc });
      }
    };

    const boxR = Math.floor(r / 3) * 3;
    const boxC = Math.floor(c / 3) * 3;

    for (let i = 0; i < 9; i++) {
      tryDelete(r, i);
      tryDelete(i, c);
    }

    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        tryDelete(boxR + i, boxC + j);
      }
    }
    return removed;
  }

  // Check Row / Col / Box completions (deduplicated against rewardedUnits)
  checkLineCompletions(r, c) {
    const comp = this.engine.checkCompletions(this.currentBoard, r, c);
    const boardEl = document.getElementById('board-container');
    const cRect = this.fx.canvas.getBoundingClientRect();

    let clearsCount = 0;
    let rewardedClears = 0;

    if (comp.row) {
      clearsCount++;
      const rowKey = `row-${r}`;
      if (!this.rewardedUnits.has(rowKey)) {
        this.rewardedUnits.add(rowKey);
        rewardedClears++;
      }
      const firstCell = document.getElementById(`cell-${r}-0`).getBoundingClientRect();
      const lastCell = document.getElementById(`cell-${r}-8`).getBoundingClientRect();
      this.fx.lineLaser('row', {
        x: firstCell.left - cRect.left,
        y: firstCell.top - cRect.top,
        width: lastCell.right - firstCell.left,
        height: firstCell.height
      });
    }

    if (comp.col) {
      clearsCount++;
      const colKey = `col-${c}`;
      if (!this.rewardedUnits.has(colKey)) {
        this.rewardedUnits.add(colKey);
        rewardedClears++;
      }
      const firstCell = document.getElementById(`cell-0-${c}`).getBoundingClientRect();
      const lastCell = document.getElementById(`cell-8-${c}`).getBoundingClientRect();
      this.fx.lineLaser('col', {
        x: firstCell.left - cRect.left,
        y: firstCell.top - cRect.top,
        width: firstCell.width,
        height: lastCell.bottom - firstCell.top
      });
    }

    if (comp.box) {
      clearsCount++;
      const boxIdx = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const boxKey = `box-${boxIdx}`;
      if (!this.rewardedUnits.has(boxKey)) {
        this.rewardedUnits.add(boxKey);
        rewardedClears++;
      }
      const bR = comp.boxR;
      const bC = comp.boxC;
      const tl = document.getElementById(`cell-${bR}-${bC}`).getBoundingClientRect();
      const br = document.getElementById(`cell-${bR + 2}-${bC + 2}`).getBoundingClientRect();
      this.fx.boxPulse({
        x: tl.left - cRect.left,
        y: tl.top - cRect.top,
        width: br.right - tl.left,
        height: br.bottom - tl.top
      });
    }

    if (clearsCount > 0) {
      // 30ms staggered wave-clear sweep animation across completed cells
      const seenWave = new Set();
      const waveCells = [];
      for (const cellCoord of comp.cells) {
        const key = `${cellCoord.r}-${cellCoord.c}`;
        if (!seenWave.has(key)) {
          seenWave.add(key);
          waveCells.push(cellCoord);
        }
      }
      waveCells.forEach((cellCoord, idx) => {
        const el = document.getElementById(`cell-${cellCoord.r}-${cellCoord.c}`);
        if (!el) return;
        el.classList.remove('wave-clear');
        void el.offsetWidth;
        el.style.animationDelay = `${idx * 30}ms`;
        el.classList.add('wave-clear');
        setTimeout(() => {
          el.classList.remove('wave-clear');
          el.style.animationDelay = '';
        }, 520 + idx * 30);
      });
    }

    if (rewardedClears > 0) {
      const bonus = rewardedClears * 15 * (this.isFever ? 2 : 1);
      this.earnFish(bonus);
      this.sound.playLineClear(rewardedClears > 1);
      this.sound.playCatMeow();
      this.setNekoMood('excited', `整组消除！小鱼干 +${bonus} 🐟✨`);
      this.fx.shake(boardEl, 'sm');

      const boardCenter = this.getCanvasPos(boardEl);
      const label = rewardedClears > 1 ? `🌈 连消 +${bonus} 🐟` : `✨ +${bonus} 🐟`;
      this.fx.addFloatingText(boardCenter.x, boardCenter.y, label, '#ff5277', 24);
    }
  }

  // Combo system (10s soft decay; resetting combo never deducts hearts)
  incrementCombo() {
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // Check Catnip Fever Mode at 8 combo
    if (this.combo >= 8 && !this.isFever) {
      this.isFever = true;
      this.sound.playFeverMode();
      document.getElementById('game-container')?.classList.add('fever-active');
      this.fx.addFloatingText(
        this.fx.width / 2,
        this.fx.height * 0.35,
        '🌿 猫薄荷 FEVER ×2 🐟',
        '#f59e0b',
        24
      );
      const feverQuote = (typeof CAT_CATALOG !== 'undefined' && CAT_CATALOG[this.equippedCat]?.feverQuote)
        || '🌿 吸到猫薄荷啦！！小鱼干 ×2 冲呀喵~ (☆ω☆)';
      this.setNekoMood('excited', feverQuote);
    }

    this.comboTimeLeft = this.COMBO_DURATION;
    this.startComboDecay();
    this.updateComboUI();
  }

  startComboDecay() {
    if (this.comboTimer) clearInterval(this.comboTimer);
    if (this.combo <= 0) return;

    const meterBg = document.getElementById('combo-meter-bg');
    const meterFill = document.getElementById('combo-meter-fill');
    if (meterBg) meterBg.classList.add('visible');
    if (meterFill) {
      const pct = Math.max(0, (this.comboTimeLeft / this.COMBO_DURATION) * 100);
      meterFill.style.width = `${pct}%`;
    }

    const updateInterval = 50; // ms
    this.comboTimer = setInterval(() => {
      if (this.isPaused || this.isGameOver) return;
      this.comboTimeLeft -= updateInterval / 1000;
      const fillPct = Math.max(0, (this.comboTimeLeft / this.COMBO_DURATION) * 100);
      if (meterFill) meterFill.style.width = `${fillPct}%`;

      if (this.comboTimeLeft <= 0) {
        this.breakCombo();
      }
    }, updateInterval);
  }

  breakCombo() {
    if (this.comboTimer) {
      clearInterval(this.comboTimer);
      this.comboTimer = null;
    }
    this.combo = 0;
    this.comboTimeLeft = 0;
    this.isFever = false;
    document.getElementById('game-container')?.classList.remove('fever-active');
    document.getElementById('combo-meter-bg')?.classList.remove('visible');
    const meterFill = document.getElementById('combo-meter-fill');
    if (meterFill) meterFill.style.width = '0%';
    this.updateComboUI();
  }

  resetCombo() {
    this.breakCombo();
  }

  updateComboUI() {
    const textEl = document.getElementById('combo-text');
    const containerEl = document.getElementById('game-container');
    const meterBg = document.getElementById('combo-meter-bg');

    if (containerEl) containerEl.classList.toggle('fever-active', this.isFever);
    if (meterBg) meterBg.classList.toggle('visible', this.combo > 0);

    if (!textEl) return;
    if (this.combo <= 0) {
      textEl.textContent = '⭐ COMBO x0';
      textEl.classList.remove('fever');
    } else if (this.isFever) {
      textEl.textContent = `🌿 FEVER x${this.combo} 🌿`;
      textEl.classList.add('fever');
    } else {
      textEl.textContent = `⭐ COMBO x${this.combo}`;
      textEl.classList.remove('fever');
    }
  }

  // Render Cell content (Value or 3x3 notes)
  renderCellContent(r, c) {
    const cellEl = document.getElementById(`cell-${r}-${c}`);
    if (!cellEl) return;

    const val = this.currentBoard[r][c];
    if (val !== 0) {
      cellEl.innerHTML = '';
      cellEl.textContent = val;
    } else {
      const cellNotes = this.notes[r][c];
      if (cellNotes && cellNotes.size > 0) {
        let html = '<div class="notes-grid">';
        for (let i = 1; i <= 9; i++) {
          html += `<div class="note-item">${cellNotes.has(i) ? i : ''}</div>`;
        }
        html += '</div>';
        cellEl.innerHTML = html;
      } else {
        cellEl.innerHTML = '';
      }
    }
  }

  // Action: Erase
  handleErase() {
    if (!this.selectedCell || this.isGameOver) return;
    const { r, c } = this.selectedCell;

    if (this.initialBoard[r][c] !== 0) return;

    const prevVal = this.currentBoard[r][c];
    const prevNotes = new Set(this.notes[r][c]);

    if (prevVal === 0 && prevNotes.size === 0) return;

    this.currentBoard[r][c] = 0;
    this.notes[r][c].clear();

    this.sound.playErase();
    this.renderCellContent(r, c);
    this.renderBoardHighlights();
    this.updateKeypadCounts();

    this.history.push({
      type: 'erase',
      r,
      c,
      prevVal,
      newVal: 0,
      prevNotes
    });
    this.updateUndoButton();
    this.saveProgress();
  }

  // Action: Undo
  handleUndo() {
    if (this.history.length === 0 || this.isGameOver) return;

    const last = this.history.pop();
    const { r, c } = last;

    if (last.type === 'place' || last.type === 'erase') {
      this.currentBoard[r][c] = last.prevVal;
      this.notes[r][c] = new Set(last.prevNotes);
      // Restore peer notes that were auto-removed when placing
      if (last.type === 'place' && Array.isArray(last.removedPeers)) {
        last.removedPeers.forEach(({ r: pr, c: pc }) => {
          if (this.currentBoard[pr][pc] === 0) {
            this.notes[pr][pc].add(last.newVal);
            this.renderCellContent(pr, pc);
          }
        });
      }
    } else if (last.type === 'note') {
      this.notes[r][c] = new Set(last.prevNotes);
    }

    this.sound.playTap();
    this.selectCell(r, c);
    this.renderCellContent(r, c);
    this.renderBoardHighlights();
    this.updateKeypadCounts();
    this.updateUndoButton();
    this.saveProgress();
  }

  updateUndoButton() {
    const badge = document.getElementById('undo-badge');
    badge.textContent = this.history.length;
    badge.style.display = this.history.length > 0 ? 'block' : 'none';
  }

  // Action: Toggle Notes Mode
  toggleNotesMode() {
    this.isNotesMode = !this.isNotesMode;
    const btn = document.getElementById('btn-notes');
    btn.classList.toggle('active', this.isNotesMode);
    this.sound.playTap();
  }

  clearPendingHint() {
    this.pendingHint = null;
    const label = document.getElementById('hint-label');
    if (label) label.textContent = '魔法';
    this.updateHintBadge();
    document.querySelectorAll('.cell.hint-scope, .cell.hint-target').forEach(el => {
      el.classList.remove('hint-scope', 'hint-target');
    });
  }

  updateHintBadge() {
    const badge = document.getElementById('hint-badge');
    const label = document.getElementById('hint-label');
    if (this.pendingHint) {
      if (label) label.textContent = '揭晓';
      if (badge) {
        badge.textContent = '再点';
        badge.classList.add('free');
      }
      return;
    }
    if (label) label.textContent = '魔法';
    if (!badge) return;
    if (this.hintsUsedThisGame === 0) {
      badge.textContent = '免费';
      badge.classList.add('free');
    } else {
      badge.textContent = '30🐟';
      badge.classList.remove('free');
    }
  }

  // Action: Two-Stage Heuristic Hint (Stage 1: logical clue & region; Stage 2: reveal answer)
  handleHint() {
    if (this.isGameOver) return;

    // Stage 2: Reveal pending hint answer
    if (this.pendingHint) {
      const { r, c, num } = this.pendingHint;
      this.clearPendingHint();
      if (this.currentBoard[r][c] === 0) {
        this.selectCell(r, c);
        this.placeNumber(r, c, num);
        return;
      }
    }

    // Stage 1: Find logical clue
    const hint = this.engine.findLogicalHint(this.currentBoard, this.solution);
    if (!hint) return;

    if (this.hintsUsedThisGame > 0) {
      if (!this.spendFish(30)) {
        this.sound.playError();
        this.setNekoMood('sad', '喵呜~ 使用魔法提示需要 30 🐟，先多填几个数字攒小鱼干吧！');
        return;
      }
    }

    this.hintsUsedThisGame++;
    this.pendingHint = hint;
    this.updateHintBadge();
    this.selectCell(hint.r, hint.c);
    this.sound.playHintClue();
    this.setNekoMood('happy', hint.reason);

    const targetEl = document.getElementById(`cell-${hint.r}-${hint.c}`);
    if (targetEl && this.fx) {
      const pos = this.getCanvasPos(targetEl);
      this.fx.cellBurst(pos.x, pos.y, 2);
    }
  }

  // Keypad Remaining Counts (returns counts array)
  updateKeypadCounts() {
    const counts = new Uint8Array(10);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        counts[this.currentBoard[r][c]]++;
      }
    }

    for (let num = 1; num <= 9; num++) {
      const remaining = 9 - counts[num];
      const countEl = document.getElementById(`num-count-${num}`);
      const btnEl = document.getElementById(`num-btn-${num}`);
      if (countEl) countEl.textContent = remaining > 0 ? remaining : '✓';
      if (btnEl) btnEl.classList.toggle('completed', remaining === 0);
    }
    return counts;
  }

  // Stats UI (#score-display shows live fish wallet balance)
  updateStatsUI() {
    const scoreEl = document.getElementById('score-display');
    if (scoreEl) {
      scoreEl.textContent = (this.stats.fishBalance || 0).toLocaleString();
    }
    this.updateMistakesDisplay();
  }

  updateMistakesDisplay() {
    const el = document.getElementById('mistakes-display');
    if (!el) return;

    if (!this.settings.mistakeLimit) {
      if (this.mistakes === 0) {
        el.textContent = '❤️❤️❤️';
      } else {
        el.textContent = `💔 ${this.mistakes}`;
      }
    } else {
      const remaining = Math.max(0, this.maxMistakes - this.mistakes);
      const broken = this.maxMistakes - remaining;
      el.textContent = '❤️'.repeat(remaining) + '💔'.repeat(broken);
    }
  }

  recordVictory() {
    this.stats.totalWins = (this.stats.totalWins || 0) + 1;
    this.stats.bestCombo = Math.max(this.stats.bestCombo || 0, this.maxCombo);

    let isFirstDailyWin = false;
    if (this.isDailyGame) {
      const dateStr = this.dailyDate || this.getLocalDateStr();
      if (!Array.isArray(this.stats.dailyCompletedDates)) {
        this.stats.dailyCompletedDates = [];
      }
      if (!this.stats.dailyCompletedDates.includes(dateStr)) {
        this.stats.dailyCompletedDates.push(dateStr);
        this.stats.dailyCompletedDates.sort();
        isFirstDailyWin = true;
        this.earnFish(100);
        this.updateStatsUI();
      }
    }

    const recordKey = this.isDailyGame ? 'daily' : this.difficulty;
    if (!this.stats.bestByDiff) this.stats.bestByDiff = {};
    const prev = this.stats.bestByDiff[recordKey] || { wins: 0, bestTime: null, bestScore: 0 };

    const isNewRecord = prev.bestTime === null || this.timer < prev.bestTime || this.score > prev.bestScore;
    this.stats.bestByDiff[recordKey] = {
      wins: prev.wins + 1,
      bestTime: prev.bestTime === null ? this.timer : Math.min(prev.bestTime, this.timer),
      bestScore: Math.max(prev.bestScore, this.score)
    };
    this.saveStats();
    this.updateDailyIndicators();
    return { isNewRecord, isFirstDailyWin };
  }

  // Game Victory
  handleGameVictory() {
    this.isGameOver = true;
    this.clearPendingHint();
    this.setLockedNumber(null);
    localStorage.removeItem('arcade_sudoku_progress');
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (this.comboTimer) clearInterval(this.comboTimer);

    const { isNewRecord, isFirstDailyWin } = this.recordVictory();

    // Audio & Full-Screen Confetti
    this.sound.playVictory();
    this.sound.playCatMeow();
    if (isFirstDailyWin) {
      this.setNekoMood('excited', '📅 每日喵题首通打卡成功！奖励 +100 🐟 与小爪印章喵~ 🐾');
    } else {
      this.setNekoMood('excited', '哇啊啊！全部解开啦！你是最棒的数独大师喵！🎉(ฅ^ω^ฅ)');
    }
    this.fx.launchVictoryConfetti();

    // Populate Victory Modal
    document.getElementById('v-score').textContent = this.score.toLocaleString();
    document.getElementById('v-time').textContent = document.getElementById('timer-display').textContent;
    document.getElementById('v-combo').textContent = `x${this.maxCombo}`;
    document.getElementById('v-diff').textContent = this.isDailyGame
      ? '每日喵题'
      : (this.engine.DIFFICULTIES[this.difficulty]?.label || '中等');

    const subtitleEl = document.getElementById('v-subtitle');
    if (subtitleEl) {
      if (this.isDailyGame && isFirstDailyWin) {
        subtitleEl.textContent = '📅 每日喵题首通打卡成功！额外奖励 +100 🐟 🐾';
      } else if (this.isDailyGame) {
        subtitleEl.textContent = '📅 今日喵题再次通关！猫爪印已记录在荣誉殿堂喵~ 🐾';
      } else {
        subtitleEl.textContent = '完美解开谜题，智慧值 +100 ✨';
      }
    }

    const recordBadge = document.getElementById('v-new-record');
    if (recordBadge) {
      recordBadge.style.display = isNewRecord ? 'inline-block' : 'none';
    }

    setTimeout(() => {
      document.getElementById('modal-victory').classList.add('open');
    }, 800);
  }

  // Game Over (Cute Kawaii Modal with 50 fish revive check)
  handleGameOver() {
    this.isGameOver = true;
    this.isPaused = true;
    if (this.comboTimer) clearInterval(this.comboTimer);
    localStorage.removeItem('arcade_sudoku_progress');

    const balance = this.stats.fishBalance || 0;
    const canRevive = balance >= 50;
    const reviveBtn = document.getElementById('btn-revive-game');
    const descEl = document.getElementById('gameover-desc');
    const catName = (typeof CAT_CATALOG !== 'undefined' && CAT_CATALOG[this.equippedCat]?.name) || '银渐层喵酱';

    if (reviveBtn) {
      reviveBtn.disabled = !canRevive;
      reviveBtn.textContent = canRevive
        ? '💖 满血复活继续玩 (50 🐟)'
        : '💖 小鱼干不足 (需要 50 🐟)';
    }
    if (descEl) {
      descEl.textContent = canRevive
        ? `${catName}抱抱你！当前余额 ${balance.toLocaleString()} 🐟，花费 50 条小鱼干即可满血复活继续本局哦~`
        : `${catName}抱抱你！当前小鱼干余额仅 ${balance.toLocaleString()} 🐟（复活需 50 🐟），先重新开一局攒点小鱼干吧~`;
    }

    document.getElementById('modal-gameover').classList.add('open');
  }

  handleReviveGame() {
    if (!this.spendFish(50)) {
      this.sound.playError();
      return;
    }
    this.mistakes = 0;
    this.isGameOver = false;
    this.isPaused = false;
    this.updateMistakesDisplay();
    this.saveProgress();
    this.closeModals();
    this.sound.playShopPurchase();
    const catName = (typeof CAT_CATALOG !== 'undefined' && CAT_CATALOG[this.equippedCat]?.name) || '银渐层喵酱';
    this.setNekoMood('happy', `💖 花费 50 🐟 满血复活！${catName}帮你恢复了 3 颗红心喵~`);
  }

  // Neko Shop, Themes & Cozy Nest Toys
  applyCatTheme(catId = 'silver') {
    const hasCatalog = typeof CAT_CATALOG !== 'undefined';
    const cat = hasCatalog ? (CAT_CATALOG[catId] || CAT_CATALOG.silver) : null;
    const resolvedId = cat ? cat.id : 'silver';
    this.equippedCat = resolvedId;

    if (cat) {
      document.documentElement.setAttribute('data-theme', cat.theme);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', cat.themeColor);
      }
    }
    this.renderCatAvatar('normal');
  }

  renderToySlot() {
    const slotEl = document.getElementById('neko-toy-slot');
    if (!slotEl) return;
    const toyId = this.stats.equippedToy;
    const toy = (typeof TOY_CATALOG !== 'undefined' && toyId) ? TOY_CATALOG[toyId] : null;
    if (toy) {
      slotEl.classList.remove('empty');
      slotEl.textContent = toy.icon;
      slotEl.title = `${toy.name}（点击互动）`;
    } else {
      slotEl.classList.add('empty');
      slotEl.textContent = '➕';
      slotEl.title = '猫窝小摆件（点击前往小铺挑选）';
    }
  }

  handleToyClick() {
    const toyId = this.stats.equippedToy;
    const toy = (typeof TOY_CATALOG !== 'undefined' && toyId) ? TOY_CATALOG[toyId] : null;
    if (!toy) {
      this.sound.playTap();
      this.openShopModal('toys');
      return;
    }

    const slotEl = document.getElementById('neko-toy-slot');
    if (slotEl) {
      slotEl.classList.remove('bounce');
      void slotEl.offsetWidth;
      slotEl.classList.add('bounce');
      setTimeout(() => slotEl.classList.remove('bounce'), 460);
      if (this.fx) {
        const pos = this.getCanvasPos(slotEl);
        this.fx.cellBurst(pos.x, pos.y, 3);
      }
    }
    this.sound.playCatPurr();
    this.setNekoMood('happy', toy.quote);
  }

  openShopModal(defaultTab = 'cats') {
    this.isPaused = true;
    this.shopTab = defaultTab === 'toys' ? 'toys' : 'cats';
    document.getElementById('shop-tab-cats')?.classList.toggle('active', this.shopTab === 'cats');
    document.getElementById('shop-tab-toys')?.classList.toggle('active', this.shopTab === 'toys');
    this.renderShopList();
    document.getElementById('modal-shop')?.classList.add('open');
  }

  switchShopTab(tab) {
    this.sound.playTap();
    this.shopTab = tab === 'toys' ? 'toys' : 'cats';
    document.getElementById('shop-tab-cats')?.classList.toggle('active', this.shopTab === 'cats');
    document.getElementById('shop-tab-toys')?.classList.toggle('active', this.shopTab === 'toys');
    this.renderShopList();
  }

  renderShopList() {
    const balanceEl = document.getElementById('shop-fish-balance');
    const listEl = document.getElementById('shop-list');
    if (!listEl) return;

    const balance = this.stats.fishBalance || 0;
    if (balanceEl) {
      balanceEl.textContent = `${balance.toLocaleString()} 🐟`;
    }

    listEl.innerHTML = '';

    if (this.shopTab === 'cats' && typeof CAT_CATALOG !== 'undefined') {
      Object.values(CAT_CATALOG).forEach((cat) => {
        const isUnlocked = (this.stats.unlockedCats || ['silver']).includes(cat.id);
        const isEquipped = this.stats.equippedCat === cat.id;

        const item = document.createElement('div');
        item.className = `shop-item${isEquipped ? ' equipped' : ''}`;

        const svgMarkup = typeof renderCatAvatarSVG === 'function'
          ? renderCatAvatarSVG(cat.id, isEquipped ? 'happy' : 'normal')
          : '🐱';

        let btnClass = 'buy';
        let btnText = `解锁 ${cat.price} 🐟`;
        if (isEquipped) {
          btnClass = 'equipped';
          btnText = '已换上 ✓';
        } else if (isUnlocked) {
          btnClass = 'equip';
          btnText = '换上';
        }

        item.innerHTML = `
          <div class="shop-item-left">
            <div class="shop-item-icon">${svgMarkup}</div>
            <div>
              <div class="shop-item-title">${cat.name}</div>
              <div class="shop-item-desc">${cat.desc}</div>
            </div>
          </div>
          <button class="shop-action-btn ${btnClass}" ${isEquipped ? 'disabled' : ''}>${btnText}</button>
        `;

        const actionBtn = item.querySelector('.shop-action-btn');
        actionBtn.addEventListener('click', () => {
          if (isEquipped) return;
          if (isUnlocked) {
            this.stats.equippedCat = cat.id;
            this.saveStats();
            this.applyCatTheme(cat.id);
            this.sound.playTap();
            this.setNekoMood('happy', cat.quotes?.[0] || `${cat.name}闪亮登场喵~ ✨`);
            this.renderShopList();
          } else if (this.spendFish(cat.price)) {
            if (!this.stats.unlockedCats) this.stats.unlockedCats = ['silver'];
            this.stats.unlockedCats.push(cat.id);
            this.stats.equippedCat = cat.id;
            this.saveStats();
            this.applyCatTheme(cat.id);
            this.sound.playShopPurchase();
            this.setNekoMood('excited', `🎉 欢迎新伙伴「${cat.name}」加入猫窝！主题已切换喵~`);
            const nekoEl = document.getElementById('neko-avatar-btn');
            if (nekoEl && this.fx) {
              const pos = this.getCanvasPos(nekoEl);
              this.fx.cellBurst(pos.x, pos.y, 6);
            }
            this.renderShopList();
          } else {
            this.sound.playError();
            if (balanceEl) {
              balanceEl.textContent = `差 ${(cat.price - balance).toLocaleString()} 🐟！当前 ${balance.toLocaleString()} 🐟`;
              setTimeout(() => {
                if (document.getElementById('modal-shop')?.classList.contains('open')) {
                  balanceEl.textContent = `${(this.stats.fishBalance || 0).toLocaleString()} 🐟`;
                }
              }, 1400);
            }
          }
        });

        listEl.appendChild(item);
      });
    } else if (this.shopTab === 'toys' && typeof TOY_CATALOG !== 'undefined') {
      Object.values(TOY_CATALOG).forEach((toy) => {
        const isUnlocked = (this.stats.unlockedToys || []).includes(toy.id);
        const isEquipped = this.stats.equippedToy === toy.id;

        const item = document.createElement('div');
        item.className = `shop-item${isEquipped ? ' equipped' : ''}`;

        let btnClass = 'buy';
        let btnText = `购买 ${toy.price} 🐟`;
        if (isEquipped) {
          btnClass = 'equipped';
          btnText = '摆放中 ✓';
        } else if (isUnlocked) {
          btnClass = 'equip';
          btnText = '摆进猫窝';
        }

        item.innerHTML = `
          <div class="shop-item-left">
            <div class="shop-item-icon">${toy.icon}</div>
            <div>
              <div class="shop-item-title">${toy.name}</div>
              <div class="shop-item-desc">${toy.desc}</div>
            </div>
          </div>
          <button class="shop-action-btn ${btnClass}" ${isEquipped ? 'disabled' : ''}>${btnText}</button>
        `;

        const actionBtn = item.querySelector('.shop-action-btn');
        actionBtn.addEventListener('click', () => {
          if (isEquipped) return;
          if (isUnlocked) {
            this.stats.equippedToy = toy.id;
            this.saveStats();
            this.renderToySlot();
            this.sound.playTap();
            this.setNekoMood('happy', toy.quote);
            this.renderShopList();
          } else if (this.spendFish(toy.price)) {
            if (!this.stats.unlockedToys) this.stats.unlockedToys = [];
            this.stats.unlockedToys.push(toy.id);
            this.stats.equippedToy = toy.id;
            this.saveStats();
            this.renderToySlot();
            this.sound.playShopPurchase();
            this.setNekoMood('excited', `🛍️ 买到「${toy.name}」啦！快点右上角小摆件逗猫吧~`);
            this.renderShopList();
          } else {
            this.sound.playError();
            if (balanceEl) {
              balanceEl.textContent = `差 ${(toy.price - balance).toLocaleString()} 🐟！当前 ${balance.toLocaleString()} 🐟`;
              setTimeout(() => {
                if (document.getElementById('modal-shop')?.classList.contains('open')) {
                  balanceEl.textContent = `${(this.stats.fishBalance || 0).toLocaleString()} 🐟`;
                }
              }, 1400);
            }
          }
        });

        listEl.appendChild(item);
      });
    }
  }

  // Modals management (auto-pauses timer while open!)
  renderDailyCalendar() {
    const gridEl = document.getElementById('stats-calendar-grid');
    if (!gridEl) return;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDay = now.getDate();

    const monthLabel = document.getElementById('calendar-month-label');
    if (monthLabel) {
      monthLabel.textContent = `📅 ${year}年${month + 1}月打卡`;
    }

    const streakLabel = document.getElementById('calendar-streak-label');
    if (streakLabel) {
      streakLabel.textContent = `🔥 连续打卡: ${this.calculateDailyStreak()} 天`;
    }

    const completedSet = new Set(this.stats.dailyCompletedDates || []);
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    gridEl.innerHTML = '';

    for (let i = 0; i < firstWeekday; i++) {
      const blank = document.createElement('div');
      blank.className = 'calendar-day';
      gridEl.appendChild(blank);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isChecked = completedSet.has(dateStr);
      const isToday = d === todayDay;

      const cell = document.createElement('div');
      cell.className = `calendar-day${isToday ? ' today' : ''}${isChecked ? ' checked' : ''}`;
      cell.title = isChecked ? `${dateStr} 已打卡` : dateStr;
      cell.textContent = isChecked ? '🐾' : String(d);
      gridEl.appendChild(cell);
    }
  }

  openStatsModal() {
    this.isPaused = true;
    document.getElementById('s-total-wins').textContent = this.stats.totalWins || 0;
    document.getElementById('s-total-score').textContent = (this.stats.totalScore || 0).toLocaleString();
    document.getElementById('s-best-combo').textContent = `x${this.stats.bestCombo || 0}`;

    this.renderDailyCalendar();

    const listEl = document.getElementById('stats-diff-list');
    if (listEl) {
      listEl.innerHTML = '';
      Object.entries(this.engine.DIFFICULTIES).forEach(([key, cfg]) => {
        const rec = this.stats.bestByDiff?.[key];
        const timeStr = rec && rec.bestTime !== null ? `⏱ ${this.formatTime(rec.bestTime)}` : '⏱ --:--';
        const scoreStr = rec && rec.bestScore ? `🐟 ${rec.bestScore.toLocaleString()}` : '🐟 0';
        const row = document.createElement('div');
        row.className = 'stats-diff-row';
        row.innerHTML = `
          <span class="stats-diff-name">${cfg.label}</span>
          <span class="stats-diff-metric">${timeStr}</span>
          <span class="stats-diff-metric">${scoreStr}</span>
        `;
        listEl.appendChild(row);
      });
    }
    document.getElementById('modal-stats').classList.add('open');
  }

  openDifficultyModal() {
    this.isPaused = true;
    this.updateDailyIndicators();
    document.getElementById('modal-difficulty').classList.add('open');
  }

  openSettingsModal() {
    this.isPaused = true;
    document.getElementById('modal-settings').classList.add('open');
  }

  closeDismissibleModals() {
    const openModals = Array.from(document.querySelectorAll('.modal-backdrop.open'));
    const hasNonDismissible = openModals.some(m => m.id === 'modal-gameover' || m.id === 'modal-victory');
    if (openModals.length === 0 || hasNonDismissible) return;
    this.sound.playTap();
    this.closeModals();
  }

  closeModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
    if (!this.isGameOver) {
      this.isPaused = false;
    }
  }
}

// Initialize on DOMContentLoaded
window.addEventListener('DOMContentLoaded', () => {
  window.game = new ArcadeSudokuGame();
});
