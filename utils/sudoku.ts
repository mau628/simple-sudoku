// 0 marks an empty cell
export type Grid = number[][];

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const shuffle = <T>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const column = (grid: Grid, col: number) => grid.map(row => row[col]);

const box = (grid: Grid, row: number, col: number) => {
  const top = row - (row % 3);
  const left = col - (col % 3);
  return grid.slice(top, top + 3).flatMap(cells => cells.slice(left, left + 3));
};

const cells = (grid: Grid) => grid.flatMap((row, r) => row.map((_, c) => [r, c]));

const emptyCells = (grid: Grid) => cells(grid).filter(([row, col]) => !grid[row][col]);

const candidates = (grid: Grid, row: number, col: number) => {
  const used = new Set([...grid[row], ...column(grid, col), ...box(grid, row, col)]);
  return DIGITS.filter(digit => !used.has(digit));
};

const fill = (grid: Grid): boolean => {
  const [cell] = emptyCells(grid);
  if (!cell) return true;
  const [row, col] = cell;
  for (const value of shuffle(candidates(grid, row, col))) {
    grid[row][col] = value;
    if (fill(grid)) return true;
  }
  grid[row][col] = 0;
  return false;
};

const countSolutions = (grid: Grid, limit = 2): number => {
  // Branching on the most constrained cell keeps the search small
  let best: { row: number; col: number; values: number[] } | undefined;
  for (const [row, col] of emptyCells(grid)) {
    const values = candidates(grid, row, col);
    if (!best || values.length < best.values.length) best = { row, col, values };
    if (values.length < 2) break;
  }
  if (!best) return 1;
  const { row, col, values } = best;
  let count = 0;
  for (const value of values) {
    grid[row][col] = value;
    count += countSolutions(grid, limit - count);
    if (count >= limit) break;
  }
  grid[row][col] = 0;
  return count;
};

export const generatePuzzle = (cellsToHide: number): Grid => {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
  fill(grid);
  let hidden = 0;
  for (const [row, col] of shuffle(cells(grid))) {
    if (hidden === cellsToHide) break;
    const value = grid[row][col];
    grid[row][col] = 0;
    if (countSolutions(grid) === 1) hidden++;
    else grid[row][col] = value;
  }
  // Rarely no further cell can be hidden without losing uniqueness, so start over
  return hidden === cellsToHide ? grid : generatePuzzle(cellsToHide);
};

export const isSolved = (grid: Grid) =>
  // Box i starts at row i - i % 3 and column (i % 3) * 3
  grid.every((row, i) => [row, column(grid, i), box(grid, i - (i % 3), (i % 3) * 3)]
    .every(group => DIGITS.every(digit => group.includes(digit))));
