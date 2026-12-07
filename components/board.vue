<template>
  <section class="sdk" aria-labelledby="sdk-title">
    <header class="sdk-toolbar">
      <h1 id="sdk-title" class="sdk-title">Simple Sudoku</h1>
      <div class="sdk-toolbar__actions">
        <label class="sdk-hints">
          <span class="sdk-hints__label">Hints</span>
          <input v-model="hints" class="sdk-hints__input" type="checkbox" role="switch" />
          <span class="sdk-hints__track" aria-hidden="true"></span>
        </label>
        <button class="button is-primary sdk-new" type="button" aria-label="New game" title="New game"
          @click="requestNewGame()">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
      </div>
    </header>

    <fieldset class="sdk-levels">
      <legend class="sdk-levels__legend">Difficulty</legend>
      <div class="sdk-levels__options">
        <label v-for="option in levels" :key="option.value" class="sdk-levels__option">
          <input v-model="selectedLevel" class="sdk-levels__input" type="radio" name="level" :value="option.value"
            @change="changeLevel()" />
          <span>{{ option.label }}</span>
        </label>
      </div>
    </fieldset>

    <div class="sdk-grid" role="group" aria-label="Board" aria-describedby="sdk-status" @keydown="onGridKeydown"
      @mouseleave="hovered = null" @focusin="gridHasFocus = true" @focusout="gridHasFocus = false">
      <div v-for="box in boxes" :key="box.index" class="sdk-box">
        <button v-for="pos in box.cells" :key="pos.key" :ref="el => cellRefs[pos.key] = el as HTMLButtonElement"
          type="button" :class="[
            'sdk-cell',
            {
              'is-fixed': cell(pos).Visible,
              'is-highlighted': cell(pos).IsHighlighted && (hints || selected?.Value === -1),
              'is-related': isRelated(pos),
            }
          ]" :tabindex="pos.key === focused.key ? 0 : -1" :aria-label="cellLabel(pos)" @click="onCellClick(pos)"
          @focus="focused = pos" @mouseenter="hovered = pos">
          {{ cell(pos).Value }}
        </button>
      </div>
    </div>

    <div class="sdk-pad" role="group" aria-label="Numbers">
      <button v-for="number in buttons" :key="number.Value" class="button sdk-pad__button" type="button"
        :class="{ 'is-primary': number.Selected }" :aria-pressed="number.Selected"
        :aria-label="number.Value < 0 ? 'Eraser' : undefined" :title="number.Value < 0 ? 'Eraser' : undefined"
        @click="toggleNumber(number)">
        <svg v-if="number.Value < 0" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
          <path d="M22 21H7" />
          <path d="m5 11 9 9" />
        </svg>
        <span v-else>{{ number.Value }}</span>
        <span v-if="hints && number.Remaining > 0" class="sdk-pad__badge" aria-hidden="true">{{ number.Remaining }}</span>
      </button>
    </div>

    <p id="sdk-status" class="sdk-status" aria-live="polite">{{ status }}</p>

    <AppDialog ref="dialog" />
  </section>
</template>
<script lang="ts" setup>
import AppDialog from './AppDialog.vue';

const setStorage = (key: string, value: any) => {
  localStorage.setItem(key, JSON.stringify(value));
}
const getStorage = (key: string, defaultValue: any) => {
  const storedValue = localStorage.getItem(key);
  if (storedValue) {
    return JSON.parse(storedValue);
  }
  return defaultValue;
}

type Cell = {
  Value?: number;
  CellIndex: number;
  /** A given of the puzzle: shown from the start and not editable. */
  Visible: boolean;
  IsHighlighted: boolean;
};
type ButtonPicker = {
  /** 1-9, or -1 for the eraser. */
  Value: number;
  Selected: boolean;
  Remaining: number;
};
type Position = { row: number; col: number; key: number };

const position = (row: number, col: number): Position => ({ row, col, key: row * 9 + col });

// `value` times 9 is the number of cells hidden
const levels = [
  { label: 'Starter', value: 2 },
  { label: 'Easy', value: 3 },
  { label: 'Medium', value: 4 },
  { label: 'Hard', value: 5 },
  { label: 'Expert', value: 6 },
];
const levelStorageKey = 'sdk-level';
const gridStorageKey = 'sdk-grid';
const localLevel = parseInt(getStorage(levelStorageKey, '2'));
const level = ref(levels[localLevel]?.value ?? levels[2].value);
const selectedLevel = ref(level.value);
const mainGrid = ref<Cell[][]>([]);

// Hints (row/column/box guide, highlight of the selected number and numbers
// left) start off on the two hardest levels. Turning them on or off is
// remembered for each level. The eraser still highlights the player's cells.
const hintsStorageKey = 'sdk-hints';
const hintsByDefault = (lvl: number) => levels.findIndex(l => l.value === lvl) < levels.length - 2;
const hintsByLevel = ref<Record<number, boolean>>(getStorage(hintsStorageKey, {}));
const hints = computed({
  get: () => hintsByLevel.value[level.value] ?? hintsByDefault(level.value),
  set: (on: boolean) => {
    hintsByLevel.value = { ...hintsByLevel.value, [level.value]: on };
    setStorage(hintsStorageKey, hintsByLevel.value);
  },
});
const buttons = ref<ButtonPicker[]>(
  Array.from({ length: 9 }, (_, i) => ({ Value: i + 1, Selected: false, Remaining: 0 }))
    .concat({ Value: -1, Selected: false, Remaining: 0 })
);
const dialog = ref<InstanceType<typeof AppDialog>>();

// Board rendered as nine 3x3 boxes, so the box lines come from the layout
const boxes = Array.from({ length: 9 }, (_, index) => ({
  index,
  cells: Array.from({ length: 9 }, (_, i) =>
    position(Math.floor(index / 3) * 3 + Math.floor(i / 3), (index % 3) * 3 + (i % 3))),
}));
const cell = (pos: Position) => mainGrid.value[pos.row][pos.col];

// Keyboard focus (roving tabindex) and the row/column/box guide
const cellRefs: Record<number, HTMLButtonElement> = {};
const focused = ref<Position>(position(0, 0));
const hovered = ref<Position | null>(null);
const gridHasFocus = ref(false);
const active = computed(() => hovered.value ?? (gridHasFocus.value ? focused.value : null));
const sameBox = (a: Position, b: Position) =>
  Math.floor(a.row / 3) === Math.floor(b.row / 3) && Math.floor(a.col / 3) === Math.floor(b.col / 3);
const isRelated = (pos: Position) => {
  const a = hints.value ? active.value : null;
  return !!a && (a.row === pos.row || a.col === pos.col || sameBox(a, pos));
};

const cellLabel = (pos: Position) => {
  const { Value, Visible } = cell(pos);
  return `Row ${pos.row + 1}, column ${pos.col + 1}: ${Value ?? 'empty'}${Visible ? ', given' : ''}`;
};

const selected = computed(() => buttons.value.find(num => num.Selected));
const status = computed(() => {
  const number = selected.value;
  if (!number) {
    return 'Choose a number, then select cells to place it. With a keyboard, use the arrow keys and type a number.';
  }
  if (number.Value < 0) {
    return 'Eraser: select your numbers to clear them.';
  }
  return number.Remaining > 0
    ? (hints.value ? `Placing ${number.Value}: ${number.Remaining} left.` : `Placing ${number.Value}.`)
    : `All nine ${number.Value}s are on the board.`;
});

const hasProgress = () => mainGrid.value.some(row => row.some(c => !c.Visible && c.Value !== undefined));

const saveGridToStorage = () => {
  setStorage(gridStorageKey, mainGrid.value);
}

/** Recomputes highlighted cells and the remaining count for the selected button. */
const applySelection = () => {
  const number = selected.value;
  let numberCounter = 0;
  for (const row of mainGrid.value) {
    for (const c of row) {
      const isSameNumber = !!number && number.Value > 0 && c.Value === number.Value;
      c.IsHighlighted = isSameNumber || (number?.Value === -1 && !c.Visible && c.Value !== undefined);
      if (isSameNumber) numberCounter++;
    }
  }
  buttons.value.forEach(num => {
    num.Remaining = num === number && num.Value > 0 ? 9 - numberCounter : 0;
  });
}

const getGrid = () => {
  mainGrid.value = generatePuzzle(level.value * 9).map(row => row.map<Cell>((value, cellIndex) => ({
    Value: value || undefined,
    CellIndex: cellIndex,
    Visible: value > 0,
    IsHighlighted: false,
  })));
  buttons.value.forEach(num => {
    num.Selected = false;
    num.Remaining = 0;
  });
  saveGridToStorage();
}

const toggleNumber = (number: ButtonPicker) => {
  const select = !number.Selected;
  buttons.value.forEach(num => num.Selected = num === number && select);
  applySelection();
}

const selectNumber = (value: number) => {
  const number = buttons.value.find(num => num.Value === value)!;
  if (!number.Selected) toggleNumber(number);
}

const checkSolved = async () => {
  if (!isSolved(mainGrid.value.map(row => row.map(c => c.Value ?? 0)))) return;
  await dialog.value!.ask({
    title: 'Puzzle solved!',
    message: 'Well done: every row, column and box is complete.',
    confirmText: 'New game',
  });
  getGrid();
}

const setNumber = (target: Cell) => {
  const number = selected.value;
  if (target.Visible || !number) {
    return;
  }
  if (number.Value < 0) {
    if (target.Value === undefined) return;
    target.Value = undefined;
  } else {
    if (number.Remaining <= 0 || target.Value === number.Value) return;
    target.Value = number.Value;
  }
  applySelection();
  saveGridToStorage();
  if (number.Value > 0) checkSolved();
}

const onCellClick = (pos: Position) => {
  focused.value = pos;
  setNumber(cell(pos));
}

const moveFocus = (row: number, col: number) => {
  const pos = position(Math.min(8, Math.max(0, row)), Math.min(8, Math.max(0, col)));
  focused.value = pos;
  cellRefs[pos.key]?.focus();
}

const onGridKeydown = (event: KeyboardEvent) => {
  const { row, col } = focused.value;
  const moves: Record<string, [number, number]> = {
    ArrowUp: [row - 1, col],
    ArrowDown: [row + 1, col],
    ArrowLeft: [row, col - 1],
    ArrowRight: [row, col + 1],
    Home: [row, 0],
    End: [row, 8],
  };
  if (event.key in moves) {
    event.preventDefault();
    moveFocus(...moves[event.key]);
  } else if (/^[1-9]$/.test(event.key)) {
    event.preventDefault();
    selectNumber(Number(event.key));
    setNumber(cell(focused.value));
  } else if (['Backspace', 'Delete', '0'].includes(event.key)) {
    event.preventDefault();
    selectNumber(-1);
    setNumber(cell(focused.value));
  }
}

const confirmDiscard = () => !hasProgress() || dialog.value!.ask({
  title: 'Start a new game?',
  message: 'Your current progress will be lost.',
  confirmText: 'New game',
  cancelText: 'Keep playing',
});

const requestNewGame = async () => {
  if (await confirmDiscard()) getGrid();
}

const changeLevel = async () => {
  if (!await confirmDiscard()) {
    selectedLevel.value = level.value;
    return;
  }
  level.value = selectedLevel.value;
  setStorage(levelStorageKey, levels.findIndex(lvl => lvl.value === level.value).toString());
  getGrid();
}

const savedGrid = getStorage(gridStorageKey, null);
if (savedGrid) {
  mainGrid.value = savedGrid;
  applySelection(); // clears highlights saved with a previous selection
} else {
  getGrid();
}
</script>
<style lang="scss" scoped>
// 9 cells plus 18px of lines (3px frame and box gaps, 1px cell gaps) must fit
// the viewport minus the page padding.
$lines: 18px;

.sdk {
  --cell: clamp(2rem, calc((100vw - 2rem - #{$lines}) / 9), 3.25rem);
  width: calc(var(--cell) * 9 + #{$lines});
  margin: 0 auto;
}

// Title and main action
.sdk-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.sdk-toolbar__actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

// Icon-only, square like the number pad buttons
.sdk-new {
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
}

.sdk-title {
  color: var(--bulma-text-strong);
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.2;
}

// Difficulty: native radios styled as a segmented control
.sdk-levels {
  margin: 0 0 1rem;
  padding: 0;
  border: 0;
  min-width: 0;
}

.sdk-levels__legend {
  margin-bottom: 0.375rem;
  color: var(--bulma-text-weak);
  font-size: 0.8125rem;
  font-weight: 600;
}

.sdk-levels__options {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  border: 1px solid var(--bulma-border);
  border-radius: var(--bulma-radius);
  overflow: hidden;
}

.sdk-levels__option {
  display: flex;
  cursor: pointer;

  & + & {
    border-left: 1px solid var(--bulma-border);
  }

  span {
    flex: 1;
    padding: 0.5rem 0.125rem;
    text-align: center;
    font-size: 0.8125rem;
    transition: background-color 0.15s, color 0.15s;
  }

  &:hover span {
    background-color: var(--bulma-background);
  }
}

.sdk-levels__input {
  position: absolute;
  opacity: 0;
  pointer-events: none;

  &:checked + span {
    background-color: var(--bulma-primary);
    color: var(--bulma-primary-invert);
    font-weight: 600;
  }

  &:focus-visible + span {
    outline: 2px solid var(--bulma-link);
    outline-offset: -2px;
  }
}

// Hints switch: a native checkbox with role="switch", drawn as a track and thumb
.sdk-hints {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}

.sdk-hints__input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.sdk-hints__track {
  position: relative;
  flex: none;
  width: 2.5rem;
  height: 1.375rem;
  border-radius: 999px;
  // Border keeps the off state visible against the page (WCAG 1.4.11)
  border: 1px solid var(--bulma-text-weak);
  background-color: var(--bulma-background);
  transition: background-color 0.15s, border-color 0.15s;

  &::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: calc(1.375rem - 6px);
    height: calc(1.375rem - 6px);
    border-radius: 50%;
    background-color: var(--bulma-text-weak);
    transition: transform 0.15s, background-color 0.15s;
  }
}

.sdk-hints__input:checked + .sdk-hints__track {
  border-color: var(--bulma-primary);
  background-color: var(--bulma-primary);

  &::after {
    background-color: var(--bulma-primary-invert);
    transform: translateX(calc(2.5rem - 1.375rem));
  }
}

.sdk-hints__input:focus-visible + .sdk-hints__track {
  outline: 2px solid var(--bulma-link);
  outline-offset: 2px;
}

.sdk-hints__label {
  color: var(--bulma-text-strong);
  font-size: 0.875rem;
  font-weight: 600;
}

// Board: the backgrounds showing through the gaps draw the lines
.sdk-grid {
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 3px;
  padding: 3px;
  background-color: var(--sdk-line-strong);
  border-radius: 4px;
}

.sdk-box {
  display: grid;
  grid-template-columns: repeat(3, var(--cell));
  gap: 1px;
  background-color: var(--sdk-line);
}

.sdk-cell {
  width: var(--cell);
  height: var(--cell);
  padding: 0;
  border: 0;
  background-color: var(--bulma-scheme-main);
  color: var(--sdk-digit);
  font: inherit;
  font-size: calc(var(--cell) * 0.5);
  line-height: 1;
  cursor: pointer;

  &:focus-visible {
    position: relative;
    z-index: 1;
    outline: 3px solid var(--bulma-link);
    outline-offset: -3px;
  }
}

.is-fixed {
  background-color: var(--sdk-fixed-bg);
  color: var(--sdk-digit-fixed);
  font-weight: 600;
  cursor: default;
}

.is-highlighted {
  background-color: var(--sdk-highlight);
}

// Row, column and box of the cell under the pointer or keyboard focus
.is-related {
  background-image: linear-gradient(var(--sdk-related), var(--sdk-related));
}

.sdk-status {
  min-height: 3em;
  margin: 1rem 0 0;
  color: var(--bulma-text-weak);
  font-size: 0.875rem;
  text-align: center;
}

// Number pad
.sdk-pad {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.5rem;
  // Room for the count badges, which overhang the buttons
  margin-top: 1rem;
}

.sdk-pad__button {
  position: relative;
  width: 100%;
  height: 2.75rem;
  font-size: 1.125rem;
}

.sdk-pad__badge {
  position: absolute;
  top: -8px;
  right: -8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: var(--bulma-danger);
  color: var(--bulma-danger-invert);
  font-size: 0.75rem;
  font-weight: 700;
}

@media (prefers-reduced-motion: reduce) {
  .sdk-levels__option span,
  .sdk-hints__track,
  .sdk-hints__track::after {
    transition: none;
  }
}
</style>
