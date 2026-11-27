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
    this.lastKeypadTap = { num: 0, time: 0 };
    this.longPressTimer = null;
    this.longPressTriggered = false;

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = null;
    this.comboTimeLeft = 0;
    this.COMBO_DURATION = 4.5; // Seconds to chain combo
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
      bestCombo: 0,
      bestByDiff: {}
    };
    const saved = localStorage.getItem('neko_sudoku_stats');
    if (saved) {
      try {
        return { ...defaultStats, ...JSON.parse(saved) };
      } catch (e) {}
    }
    return defaultStats;
  }

  saveStats() {
    localStorage.setItem('neko_sudoku_stats', JSON.stringify(this.stats));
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

    // Bind Action Buttons
    document.getElementById('btn-undo').addEventListener('click', () => this.handleUndo());
    document.getElementById('btn-erase').addEventListener('click', () => this.handleErase());
    document.getElementById('btn-notes').addEventListener('click', () => this.toggleNotesMode());
    document.getElementById('btn-hint').addEventListener('click', () => this.handleHint());

    // Bind Number Keypad (1-9) with tap, double-tap & long-press lock
    for (let i = 1; i <= 9; i++) {
      const btn = document.getElementById(`num-btn-${i}`);
      if (btn) {
        btn.addEventListener('pointerdown', () => {
          this.longPressTriggered = false;
          if (this.longPressTimer) clearTimeout(this.longPressTimer);
          this.longPressTimer = setTimeout(() => {
            this.longPressTriggered = true;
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
          const now = Date.now();
          if (this.lockedNumber === i) {
            // Tapping already-locked number unlocks it
            this.setLockedNumber(null);
            this.sound.playTap();
            this.setNekoMood('normal', '已解除数字锁定喵~ 🐾');
            return;
          }
          if (this.lastKeypadTap.num === i && now - this.lastKeypadTap.time < 320) {
            // Double tap locks the number
            this.lastKeypadTap = { num: 0, time: 0 };
            this.toggleNumberLock(i);
            return;
          }
          this.lastKeypadTap = { num: i, time: now };
          this.handleNumberInput(i);
        });
      }
    }

    // Top Header Buttons
    document.getElementById('btn-new-game').addEventListener('click', () => this.openDifficultyModal());
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettingsModal());
    document.getElementById('btn-stats')?.addEventListener('click', () => this.openStatsModal());
    
    // Neko Cat Avatar Interaction
    const nekoBtn = document.getElementById('neko-avatar-btn');
    if (nekoBtn) {
      nekoBtn.addEventListener('click', () => this.handleNekoClick());
    }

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

    // Modals
    document.getElementById('close-diff-modal').addEventListener('click', () => this.closeModals());
    document.getElementById('close-settings-modal').addEventListener('click', () => this.closeModals());
    document.getElementById('close-stats-modal')?.addEventListener('click', () => this.closeModals());
    document.getElementById('btn-play-again').addEventListener('click', () => {
      this.closeModals();
      this.startNewGame(this.difficulty);
    });
    document.getElementById('btn-revive-game')?.addEventListener('click', () => this.handleReviveGame());
    document.getElementById('btn-restart-game')?.addEventListener('click', () => {
      this.closeModals();
      this.startNewGame(this.difficulty);
    });

    // Difficulty Options in Modal
    document.querySelectorAll('.diff-opt').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const diff = e.currentTarget.getAttribute('data-diff');
        this.closeModals();
        this.startNewGame(diff);
      });
    });

    // Keyboard controls support for desktop / tablets
    window.addEventListener('keydown', (e) => {
      if (this.isGameOver) return;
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
    this.renderBoardHighlights();
  }

  startNewGame(difficulty = 'medium') {
    // Clear previous saved progress on starting a fresh game
    localStorage.removeItem('arcade_sudoku_progress');

    this.difficulty = difficulty;
    localStorage.setItem('arcade_sudoku_diff', difficulty);

    // Update Difficulty Button Label
    const diffLabel = this.engine.DIFFICULTIES[difficulty]?.label || '中等';
    document.getElementById('current-diff-label').textContent = diffLabel;
    document.getElementById('timer-display').textContent = '00:00';

    // Generate puzzle
    const data = this.engine.generate(difficulty);
    this.initialBoard = data.puzzle;
    this.currentBoard = this.engine.cloneGrid(data.puzzle);
    this.solution = data.solution;

    // Reset Notes
    this.notes = Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set())
    );

    this.history = [];
    this.selectedCell = null;
    this.setLockedNumber(null);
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
    this.buildBoardDOM();
    this.updateKeypadCounts();
    this.updateUndoButton();

    // Auto-select first empty cell
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (this.currentBoard[r][c] === 0) {
          this.selectCell(r, c);
          return;
        }
      }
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
      initialBoard: this.initialBoard,
      currentBoard: this.currentBoard,
      solution: this.solution,
      notes: this.notes.map(row => row.map(s => Array.from(s))),
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      mistakes: this.mistakes,
      timer: this.timer,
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

      this.initialBoard = state.initialBoard;
      this.currentBoard = state.currentBoard;
      this.solution = state.solution;
      this.notes = (state.notes || []).map(row => row.map(arr => new Set(arr)));
      this.score = state.score || 0;
      this.combo = state.combo || 0;
      this.maxCombo = state.maxCombo || 0;
      this.mistakes = state.mistakes || 0;
      this.timer = state.timer || 0;
      this.isPaused = false;
      this.isGameOver = false;
      this.setLockedNumber(null);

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
      const diffLabel = this.engine.DIFFICULTIES[this.difficulty]?.label || '中等';
      document.getElementById('current-diff-label').textContent = diffLabel;
      document.getElementById('timer-display').textContent = this.formatTime(this.timer);

      this.startTimer();
      this.updateStatsUI();
      this.buildBoardDOM();
      this.updateKeypadCounts();
      this.updateUndoButton();
      this.updateComboUI();

      this.setNekoMood('happy', '喵~ 欢迎回来！银渐层喵酱已为你恢复进度喵~ 🐾');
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

  // 3. Silver Shaded Neko Cat Companion Controller
  handleNekoClick() {
    this.sound.playCatMeow();
    this.sound.playCatPurr();

    const quotes = [
      '喵呜~ 银渐层软乎乎的圆脸给你蹭蹭！🐾',
      '呼噜呼噜...最喜欢被摸发腮的大圆脸啦喵~ (ฅ\'ω\'ฅ)',
      '祖母绿大眼睛为你眨呀眨！今天手气最棒喵~ ✨',
      '给本银渐层多挣几条小鱼干吧~ 🐟',
      '喵呜！摸摸头好运爆棚，这盘稳过喵！🐾'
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

    const eyesContainer = document.getElementById('svg-neko-eyes');
    const mouthPath = document.getElementById('svg-neko-mouth');

    if (eyesContainer) {
      if (mood === 'happy') {
        // Smiling arch eyes: ^ ^
        eyesContainer.innerHTML = `
          <path d="M 28 60 Q 40 48 52 60" stroke="#1e293b" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M 68 60 Q 80 48 92 60" stroke="#1e293b" stroke-width="3" fill="none" stroke-linecap="round"/>
        `;
        if (mouthPath) mouthPath.setAttribute('d', 'M 53 74 Q 57 78 60 74 Q 63 78 67 74');
      } else if (mood === 'excited') {
        // Star sparkle eyes: ★ ★
        eyesContainer.innerHTML = `
          <g transform="translate(40, 58)">
            <path d="M 0,-11 L 3,-3 L 11,0 L 3,3 L 0,11 L -3,3 L -11,0 L -3,-3 Z" fill="#ffd166" stroke="#1e293b" stroke-width="1.5"/>
            <circle cx="-2" cy="-2" r="2" fill="#ffffff"/>
          </g>
          <g transform="translate(80, 58)">
            <path d="M 0,-11 L 3,-3 L 11,0 L 3,3 L 0,11 L -3,3 L -11,0 L -3,-3 Z" fill="#ffd166" stroke="#1e293b" stroke-width="1.5"/>
            <circle cx="-2" cy="-2" r="2" fill="#ffffff"/>
          </g>
        `;
        if (mouthPath) mouthPath.setAttribute('d', 'M 55 73 Q 60 82 65 73 Z');
      } else if (mood === 'sad') {
        // Teary anime eyes: T T
        eyesContainer.innerHTML = `
          <g transform="translate(40, 58)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#1e293b"/>
            <ellipse cx="0" cy="0" rx="8" ry="9" fill="#047857"/>
            <circle cx="-3" cy="-3" r="3.5" fill="#ffffff"/>
            <path d="M -5 10 Q -4 16 -8 18 Q -2 15 -2 10 Z" fill="#60a5fa" opacity="0.8"/>
          </g>
          <g transform="translate(80, 58)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#1e293b"/>
            <ellipse cx="0" cy="0" rx="8" ry="9" fill="#047857"/>
            <circle cx="-3" cy="-3" r="3.5" fill="#ffffff"/>
            <path d="M 5 10 Q 4 16 8 18 Q 2 15 2 10 Z" fill="#60a5fa" opacity="0.8"/>
          </g>
        `;
        if (mouthPath) mouthPath.setAttribute('d', 'M 54 77 Q 60 72 66 77');
      } else {
        // Normal large emerald jewel eyes
        eyesContainer.innerHTML = `
          <g id="left-eye-group">
            <ellipse cx="40" cy="58" rx="12" ry="13" fill="#1e293b"/>
            <ellipse cx="40" cy="58" rx="10.5" ry="11.5" fill="url(#emeraldEye)"/>
            <ellipse cx="40" cy="58" rx="4.5" ry="7.5" fill="#064e3b"/>
            <circle cx="36" cy="53" r="4.2" fill="#ffffff"/>
            <circle cx="44" cy="63" r="2" fill="#ffffff"/>
          </g>
          <g id="right-eye-group">
            <ellipse cx="80" cy="58" rx="12" ry="13" fill="#1e293b"/>
            <ellipse cx="80" cy="58" rx="10.5" ry="11.5" fill="url(#emeraldEye)"/>
            <ellipse cx="80" cy="58" rx="4.5" ry="7.5" fill="#064e3b"/>
            <circle cx="76" cy="53" r="4.2" fill="#ffffff"/>
            <circle cx="84" cy="63" r="2" fill="#ffffff"/>
          </g>
        `;
        if (mouthPath) mouthPath.setAttribute('d', 'M 53 74 Q 57 77 60 74 Q 63 77 67 74');
      }

      if (mood !== 'normal') {
        if (this.nekoTimer) clearTimeout(this.nekoTimer);
        this.nekoTimer = setTimeout(() => {
          this.setNekoMood('normal');
        }, 3500);
      }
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
            this.setNekoMood('excited', `喵~ 发现${reasonText}！自动填充 +100 🐟✨`);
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

  // Highlights based on selected cell & locked number
  renderBoardHighlights() {
    const cells = document.querySelectorAll('.cell');
    cells.forEach(el => {
      el.classList.remove('selected', 'highlight-peer', 'highlight-same');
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

      // Auto remove this number from notes in same row/col/box
      let removedPeers = [];
      if (this.settings.autoRemoveNotes) {
        removedPeers = this.removeCandidateFromPeers(r, c, num);
      }

      // Combo & Fever
      this.incrementCombo();

      // Score Calculation
      const basePoints = 100;
      const comboMult = Math.max(1, this.combo);
      const feverMult = this.isFever ? 2 : 1;
      const points = basePoints * comboMult * feverMult;
      this.score += points;

      // Juice: Sound
      this.sound.playCorrect(this.combo);

      // Juice: Visual FX (relative to full-container canvas)
      const pos = this.getCanvasPos(cellEl);
      this.fx.cellBurst(pos.x, pos.y, this.combo);
      this.fx.addFloatingText(pos.x, pos.y - 20, `+${points} ✨`, this.isFever ? '#ff5277' : '#ff7e67');

      if (this.combo >= 2) {
        this.fx.addFloatingText(pos.x, pos.y - 44, `⭐ Combo x${this.combo}!`, '#ff6584', 16);
      }

      // Cat reaction
      if (this.combo >= 5) {
        this.setNekoMood('excited', '⚡ 喵霸天下！狂暴连击中喵~！(☆ω☆)');
        this.sound.playCatMeow();
      } else if (this.combo >= 2) {
        this.setNekoMood('happy', `连击 ${this.combo} 段！好帅气喵~ 🐾`);
      } else {
        this.setNekoMood('happy', `好棒的一步！小鱼干 +${points} 🐟`);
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

  // Celebrate completing all 9 instances of a digit
  celebrateDigitCompletion(num) {
    if (this.lockedNumber === num) {
      this.setLockedNumber(null);
    }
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

  // Check Row / Col / Box completions
  checkLineCompletions(r, c) {
    const comp = this.engine.checkCompletions(this.currentBoard, r, c);
    const boardEl = document.getElementById('board-container');
    const cRect = this.fx.canvas.getBoundingClientRect();

    let clearsCount = 0;

    if (comp.row) {
      clearsCount++;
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
      const bonus = clearsCount * 500 * (this.isFever ? 2 : 1);
      this.score += bonus;
      this.sound.playLineClear(clearsCount > 1);
      this.sound.playCatMeow();
      this.setNekoMood('excited', `整行消除！大丰收小鱼干 +${bonus} 🐟✨`);
      this.fx.shake(boardEl, 'sm');

      const boardCenter = this.getCanvasPos(boardEl);
      const label = clearsCount > 1 ? `🌈 MULTI CLEAR! +${bonus} 🌈` : `✨ CLEAR! +${bonus} ✨`;
      this.fx.addFloatingText(boardCenter.x, boardCenter.y, label, '#ff5277', 24);
    }
  }

  // Combo system
  incrementCombo() {
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // Check Fever Mode
    if (this.combo >= 5 && !this.isFever) {
      this.isFever = true;
      this.sound.playFeverMode();
      document.getElementById('game-container').classList.add('fever-active');
      this.fx.addFloatingText(
        this.fx.width / 2,
        this.fx.height * 0.35,
        '💖 FEVER TIME 💖',
        '#ff5277',
        26
      );
    }

    // Reset decay timer
    this.comboTimeLeft = this.COMBO_DURATION;
    if (this.comboTimer) clearInterval(this.comboTimer);

    const updateInterval = 50; // ms
    this.comboTimer = setInterval(() => {
      this.comboTimeLeft -= updateInterval / 1000;
      const fillPct = Math.max(0, (this.comboTimeLeft / this.COMBO_DURATION) * 100);
      document.getElementById('combo-meter-fill').style.width = `${fillPct}%`;

      if (this.comboTimeLeft <= 0) {
        this.breakCombo();
      }
    }, updateInterval);

    this.updateComboUI();
  }

  breakCombo() {
    if (this.comboTimer) clearInterval(this.comboTimer);
    this.combo = 0;
    this.isFever = false;
    document.getElementById('game-container').classList.remove('fever-active');
    document.getElementById('combo-meter-fill').style.width = '0%';
    this.updateComboUI();
  }

  resetCombo() {
    this.breakCombo();
  }

  updateComboUI() {
    const textEl = document.getElementById('combo-text');
    if (this.combo <= 0) {
      textEl.textContent = '⭐ COMBO x0';
      textEl.classList.remove('fever');
    } else if (this.isFever) {
      textEl.textContent = `💖 FEVER x${this.combo} 💖`;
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

  // Action: Hint
  handleHint() {
    if (this.isGameOver) return;

    let targetR = -1;
    let targetC = -1;

    // Use selected cell if empty
    if (this.selectedCell && this.currentBoard[this.selectedCell.r][this.selectedCell.c] === 0) {
      targetR = this.selectedCell.r;
      targetC = this.selectedCell.c;
    } else {
      // Find cell with fewest candidates
      let minCandidates = 10;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (this.currentBoard[r][c] === 0) {
            const cand = this.engine.getCandidates(this.currentBoard, r, c);
            if (cand.length < minCandidates) {
              minCandidates = cand.length;
              targetR = r;
              targetC = c;
            }
          }
        }
      }
    }

    if (targetR !== -1) {
      this.selectCell(targetR, targetC);
      const answer = this.solution[targetR][targetC];
      this.placeNumber(targetR, targetC, answer);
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

  // Stats UI
  updateStatsUI() {
    document.getElementById('score-display').textContent = this.score.toLocaleString();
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
    this.stats.totalScore = (this.stats.totalScore || 0) + this.score;
    this.stats.bestCombo = Math.max(this.stats.bestCombo || 0, this.maxCombo);

    if (!this.stats.bestByDiff) this.stats.bestByDiff = {};
    const prev = this.stats.bestByDiff[this.difficulty] || { wins: 0, bestTime: null, bestScore: 0 };

    const isNewRecord = prev.bestTime === null || this.timer < prev.bestTime || this.score > prev.bestScore;
    this.stats.bestByDiff[this.difficulty] = {
      wins: prev.wins + 1,
      bestTime: prev.bestTime === null ? this.timer : Math.min(prev.bestTime, this.timer),
      bestScore: Math.max(prev.bestScore, this.score)
    };
    this.saveStats();
    return isNewRecord;
  }

  // Game Victory
  handleGameVictory() {
    this.isGameOver = true;
    this.setLockedNumber(null);
    localStorage.removeItem('arcade_sudoku_progress');
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (this.comboTimer) clearInterval(this.comboTimer);

    const isNewRecord = this.recordVictory();

    // Audio & Full-Screen Confetti
    this.sound.playVictory();
    this.sound.playCatMeow();
    this.setNekoMood('excited', '哇啊啊！全部解开啦！你是最棒的数独大师喵！🎉(ฅ^ω^ฅ)');
    this.fx.launchVictoryConfetti();

    // Populate Victory Modal
    document.getElementById('v-score').textContent = this.score.toLocaleString();
    document.getElementById('v-time').textContent = document.getElementById('timer-display').textContent;
    document.getElementById('v-combo').textContent = `x${this.maxCombo}`;
    document.getElementById('v-diff').textContent = this.engine.DIFFICULTIES[this.difficulty].label;

    const recordBadge = document.getElementById('v-new-record');
    if (recordBadge) {
      recordBadge.style.display = isNewRecord ? 'inline-block' : 'none';
    }

    setTimeout(() => {
      document.getElementById('modal-victory').classList.add('open');
    }, 800);
  }

  // Game Over (Cute Kawaii Modal instead of native alert!)
  handleGameOver() {
    this.isGameOver = true;
    this.isPaused = true;
    if (this.comboTimer) clearInterval(this.comboTimer);
    localStorage.removeItem('arcade_sudoku_progress');
    document.getElementById('modal-gameover').classList.add('open');
  }

  handleReviveGame() {
    this.mistakes = 0;
    this.isGameOver = false;
    this.isPaused = false;
    this.updateMistakesDisplay();
    this.saveProgress();
    this.closeModals();
    this.sound.playCatMeow();
    this.setNekoMood('happy', '💖 满血复活！银渐层喵酱帮你恢复了 3 颗红心喵~');
  }

  // Modals management (auto-pauses timer while open!)
  openStatsModal() {
    this.isPaused = true;
    document.getElementById('s-total-wins').textContent = this.stats.totalWins || 0;
    document.getElementById('s-total-score').textContent = (this.stats.totalScore || 0).toLocaleString();
    document.getElementById('s-best-combo').textContent = `x${this.stats.bestCombo || 0}`;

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
    document.getElementById('modal-difficulty').classList.add('open');
  }

  openSettingsModal() {
    this.isPaused = true;
    document.getElementById('modal-settings').classList.add('open');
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
