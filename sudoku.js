/**
 * Arcade Sudoku - Core Sudoku Engine
 * Fast puzzle generation with guaranteed unique solutions, deterministic daily challenge,
 * logical heuristic hint deduction, solver, and validator.
 */

class SudokuEngine {
  constructor() {
    this.DIFFICULTIES = {
      beginner: { clues: 48, label: '新手' },
      easy: { clues: 40, label: '简单' },
      medium: { clues: 33, label: '中等' },
      hard: { clues: 28, label: '困难' },
      expert: { clues: 24, label: '大师' }
    };
  }

  // Deterministic 32-bit hash + Mulberry32 PRNG for Daily Challenge
  hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  createSeededRng(seedStr) {
    let a = this.hashSeed(seedStr);
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Create an empty 9x9 grid
  createEmptyGrid() {
    return Array.from({ length: 9 }, () => Array(9).fill(0));
  }

  // Deep clone a 9x9 grid
  cloneGrid(grid) {
    return grid.map(row => [...row]);
  }

  // Check if placing num at (r, c) is valid
  isValid(grid, r, c, num) {
    for (let i = 0; i < 9; i++) {
      if (grid[r][i] === num && i !== c) return false;
      if (grid[i][c] === num && i !== r) return false;
    }
    const boxR = Math.floor(r / 3) * 3;
    const boxC = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const currR = boxR + i;
        const currC = boxC + j;
        if (grid[currR][currC] === num && (currR !== r || currC !== c)) {
          return false;
        }
      }
    }
    return true;
  }

  // Get available candidates for cell (r, c)
  getCandidates(grid, r, c) {
    if (grid[r][c] !== 0) return [];
    const used = new Uint8Array(10);
    for (let i = 0; i < 9; i++) {
      used[grid[r][i]] = 1;
      used[grid[i][c]] = 1;
    }
    const boxR = Math.floor(r / 3) * 3;
    const boxC = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        used[grid[boxR + i][boxC + j]] = 1;
      }
    }
    const candidates = [];
    for (let num = 1; num <= 9; num++) {
      if (!used[num]) candidates.push(num);
    }
    return candidates;
  }

  // Shuffle array helper with pluggable RNG
  shuffle(arr, rng = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Generate a complete solved valid 9x9 board using randomized MRV backtracking
  generateFullBoard(rng = Math.random) {
    const grid = this.createEmptyGrid();

    const fill = () => {
      let minCandidates = 10;
      let targetR = -1;
      let targetC = -1;
      let targetCandidates = null;

      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (grid[r][c] === 0) {
            const cand = this.getCandidates(grid, r, c);
            if (cand.length === 0) return false;
            if (cand.length < minCandidates) {
              minCandidates = cand.length;
              targetR = r;
              targetC = c;
              targetCandidates = cand;
              if (minCandidates === 1) break;
            }
          }
        }
        if (minCandidates === 1) break;
      }

      if (targetR === -1) return true;

      this.shuffle(targetCandidates, rng);
      for (const num of targetCandidates) {
        grid[targetR][targetC] = num;
        if (fill()) return true;
        grid[targetR][targetC] = 0;
      }
      return false;
    };

    fill();
    return grid;
  }

  // Count the number of solutions for a grid (stops early at limit)
  countSolutions(grid, limit = 2) {
    let count = 0;

    const solve = (tempGrid) => {
      let minCandidates = 10;
      let targetR = -1;
      let targetC = -1;
      let targetCandidates = null;

      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (tempGrid[r][c] === 0) {
            const cand = this.getCandidates(tempGrid, r, c);
            if (cand.length === 0) return;
            if (cand.length < minCandidates) {
              minCandidates = cand.length;
              targetR = r;
              targetC = c;
              targetCandidates = cand;
              if (minCandidates === 1) break;
            }
          }
        }
        if (minCandidates === 1) break;
      }

      if (targetR === -1) {
        count++;
        return;
      }

      for (const num of targetCandidates) {
        tempGrid[targetR][targetC] = num;
        solve(tempGrid);
        tempGrid[targetR][targetC] = 0;
        if (count >= limit) return;
      }
    };

    solve(this.cloneGrid(grid));
    return count;
  }

  // Generate puzzle of specified difficulty with guaranteed unique solution
  generate(difficultyKey = 'medium', customClues = null, rng = Math.random) {
    const config = this.DIFFICULTIES[difficultyKey] || this.DIFFICULTIES.medium;
    const targetClues = customClues !== null ? customClues : config.clues;

    const solution = this.generateFullBoard(rng);
    const puzzle = this.cloneGrid(solution);

    const cells = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        cells.push({ r, c });
      }
    }
    this.shuffle(cells, rng);

    let currentClues = 81;

    for (const { r, c } of cells) {
      if (currentClues <= targetClues) break;

      const backup = puzzle[r][c];
      puzzle[r][c] = 0;

      if (this.countSolutions(puzzle, 2) === 1) {
        currentClues--;
      } else {
        puzzle[r][c] = backup;
      }
    }

    return {
      puzzle,
      solution,
      difficulty: difficultyKey,
      clues: currentClues
    };
  }

  // Deterministic Daily Challenge (medium-hard ~30 clues)
  generateDaily(dateStr) {
    const rng = this.createSeededRng(`neko-daily-${dateStr}`);
    const data = this.generate('medium', 30, rng);
    return {
      ...data,
      date: dateStr,
      isDaily: true
    };
  }

  // Logical Heuristic Hint Deduction for Two-Stage Hint
  findLogicalHint(board, solution) {
    // 1. Naked Single (唯一余数法)
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) {
          const cand = this.getCandidates(board, r, c);
          if (cand.length === 1) {
            return {
              r,
              c,
              num: cand[0],
              strategy: 'naked_single',
              scopeType: 'peers',
              reason: `喵~ 看看第 ${r + 1} 行、第 ${c + 1} 列和同宫里的数字，这个高亮格子里只剩唯一一个可能啦！`
            };
          }
        }
      }
    }

    // 2. Hidden Single in 3x3 Box (宫摒除法)
    for (let br = 0; br < 3; br++) {
      for (let bc = 0; bc < 3; bc++) {
        const boxR = br * 3;
        const boxC = bc * 3;
        const boxNum = br * 3 + bc + 1;

        for (let num = 1; num <= 9; num++) {
          let alreadyInBox = false;
          const spots = [];
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
              const rr = boxR + i;
              const cc = boxC + j;
              if (board[rr][cc] === num) {
                alreadyInBox = true;
                break;
              }
              if (board[rr][cc] === 0 && this.isValid(board, rr, cc, num)) {
                spots.push({ r: rr, c: cc });
              }
            }
            if (alreadyInBox) break;
          }
          if (!alreadyInBox && spots.length === 1) {
            return {
              r: spots[0].r,
              c: spots[0].c,
              num,
              strategy: 'hidden_box',
              scopeType: 'box',
              boxR,
              boxC,
              reason: `喵~ 看看第 ${boxNum} 宫，数字 ${num} 好像只能藏在这个高亮格子里哦！`
            };
          }
        }
      }
    }

    // 3. Hidden Single in Row (行摒除法)
    for (let r = 0; r < 9; r++) {
      for (let num = 1; num <= 9; num++) {
        let alreadyInRow = false;
        const spots = [];
        for (let c = 0; c < 9; c++) {
          if (board[r][c] === num) {
            alreadyInRow = true;
            break;
          }
          if (board[r][c] === 0 && this.isValid(board, r, c, num)) {
            spots.push(c);
          }
        }
        if (!alreadyInRow && spots.length === 1) {
          return {
            r,
            c: spots[0],
            num,
            strategy: 'hidden_row',
            scopeType: 'row',
            row: r,
            reason: `喵~ 横着看第 ${r + 1} 行，数字 ${num} 在这一行只能放在这个高亮格里喵！`
          };
        }
      }
    }

    // 4. Hidden Single in Column (列摒除法)
    for (let c = 0; c < 9; c++) {
      for (let num = 1; num <= 9; num++) {
        let alreadyInCol = false;
        const spots = [];
        for (let r = 0; r < 9; r++) {
          if (board[r][c] === num) {
            alreadyInCol = true;
            break;
          }
          if (board[r][c] === 0 && this.isValid(board, r, c, num)) {
            spots.push(r);
          }
        }
        if (!alreadyInCol && spots.length === 1) {
          return {
            r: spots[0],
            c,
            num,
            strategy: 'hidden_col',
            scopeType: 'col',
            col: c,
            reason: `喵~ 顺着第 ${c + 1} 列往下看，数字 ${num} 只能藏在这个高亮格里喵！`
          };
        }
      }
    }

    // 5. Fallback: cell with fewest candidates
    let minCand = 10;
    let fallbackR = -1;
    let fallbackC = -1;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) {
          const cand = this.getCandidates(board, r, c);
          if (cand.length < minCand) {
            minCand = cand.length;
            fallbackR = r;
            fallbackC = c;
          }
        }
      }
    }

    if (fallbackR !== -1) {
      const boxR = Math.floor(fallbackR / 3) * 3;
      const boxC = Math.floor(fallbackC / 3) * 3;
      const boxNum = Math.floor(fallbackR / 3) * 3 + Math.floor(fallbackC / 3) + 1;
      return {
        r: fallbackR,
        c: fallbackC,
        num: solution[fallbackR][fallbackC],
        strategy: 'fallback',
        scopeType: 'box',
        boxR,
        boxC,
        reason: `喵~ 这步需要一点小灵感，观察第 ${boxNum} 宫的高亮格（再点一次「魔法」可直接揭晓喵~）`
      };
    }

    return null;
  }

  // Check if board is completely and correctly solved
  isSolved(currentBoard, solution) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (currentBoard[r][c] === 0 || currentBoard[r][c] !== solution[r][c]) {
          return false;
        }
      }
    }
    return true;
  }

  // Check newly completed lines (row, column, 3x3 box)
  checkCompletions(currentBoard, lastR, lastC) {
    const completed = {
      row: false,
      col: false,
      box: false,
      rowIdx: lastR,
      colIdx: lastC,
      boxR: Math.floor(lastR / 3) * 3,
      boxC: Math.floor(lastC / 3) * 3,
      cells: []
    };

    // Check Row
    let rowFilled = true;
    const rowCells = [];
    for (let c = 0; c < 9; c++) {
      if (currentBoard[lastR][c] === 0) {
        rowFilled = false;
        break;
      }
      rowCells.push({ r: lastR, c });
    }
    if (rowFilled) {
      completed.row = true;
      completed.cells.push(...rowCells);
    }

    // Check Column
    let colFilled = true;
    const colCells = [];
    for (let r = 0; r < 9; r++) {
      if (currentBoard[r][lastC] === 0) {
        colFilled = false;
        break;
      }
      colCells.push({ r, c: lastC });
    }
    if (colFilled) {
      completed.col = true;
      completed.cells.push(...colCells);
    }

    // Check 3x3 Box
    let boxFilled = true;
    const boxCells = [];
    const bR = completed.boxR;
    const bC = completed.boxC;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const r = bR + i;
        const c = bC + j;
        if (currentBoard[r][c] === 0) {
          boxFilled = false;
          break;
        }
        boxCells.push({ r, c });
      }
      if (!boxFilled) break;
    }
    if (boxFilled) {
      completed.box = true;
      completed.cells.push(...boxCells);
    }

    return completed;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SudokuEngine;
}
