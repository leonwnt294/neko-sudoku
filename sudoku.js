/**
 * Arcade Sudoku - Core Sudoku Engine
 * Fast puzzle generation with guaranteed unique solutions, solver, and validator.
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

  // Shuffle array helper
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Generate a complete solved valid 9x9 board using randomized MRV backtracking
  generateFullBoard() {
    const grid = this.createEmptyGrid();

    const fill = () => {
      // Find empty cell with minimum candidates (MRV)
      let minCandidates = 10;
      let targetR = -1;
      let targetC = -1;
      let targetCandidates = null;

      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (grid[r][c] === 0) {
            const cand = this.getCandidates(grid, r, c);
            if (cand.length === 0) return false; // Dead end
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

      if (targetR === -1) return true; // All filled

      this.shuffle(targetCandidates);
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
            if (cand.length === 0) return; // No valid candidates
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
  generate(difficultyKey = 'medium') {
    const config = this.DIFFICULTIES[difficultyKey] || this.DIFFICULTIES.medium;
    const targetClues = config.clues;

    // 1. Generate full solved board
    const solution = this.generateFullBoard();
    const puzzle = this.cloneGrid(solution);

    // 2. Create list of cells to attempt removing
    const cells = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        cells.push({ r, c });
      }
    }
    this.shuffle(cells);

    let currentClues = 81;

    // 3. Remove digits one by one while keeping unique solution
    for (const { r, c } of cells) {
      if (currentClues <= targetClues) break;

      const backup = puzzle[r][c];
      puzzle[r][c] = 0;

      // Check if board still has exactly 1 solution
      if (this.countSolutions(puzzle, 2) === 1) {
        currentClues--;
      } else {
        // Not unique, restore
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

// Export for module/browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SudokuEngine;
}
