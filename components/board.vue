<template>
  <section>
    <div class="control levels-picker">
      <span class="subtitle is-6 has-text-weight-bold">Level</span>
      <label class="radio" v-for="value in levels" :key="value.value">
        <input type="radio" name="level" :value="value.value" v-model="level" />
        <span v-html="value.label"></span>
      </label>
    </div>
    <button class="button is-primary" @click.prevent="newGame(true)">
      <span>
        New
      </span>
    </button>
    <div class="sdk-grid">
      <template v-for="(row, rowIndex) in mainGrid" :key="rowIndex">
        <div v-for="(cell, cellIndex) in row" :key="cellIndex" :class="[
          'sdk-cell',
          { 'is-fixed': cell.Visible, 'is-highlighted': cell.IsHighlighted }
        ]" @click="setNumber(cell)">
          <span>
            {{ cell.Value }}
          </span>
        </div>
      </template>
    </div>
    <div class="buttons buttons-picker">
      <button class="button" v-for="number in buttons" :key="number.Value" :class="{ 'is-primary': number.Selected }"
        @click="toggleNumber(number)">
        <span v-html="`${number.Label}`"></span>
        <span v-if="number.Remaining > 0" class="notification-badge">
          {{ number.Remaining }}
        </span>
      </button>
    </div>
  </section>
</template>
<script lang="ts" setup>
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
  Visible: boolean;
  IsHighlighted: boolean;
};
type ButtonPicker = {
  Value: number;
  Selected: boolean;
  Remaining: number;
  Label: string;
};
const levels = ref([
  { label: '1', value: 2 },
  { label: '2', value: 3 },
  { label: '3', value: 4 },
  { label: '4', value: 5 },
  { label: '5', value: 6 },
]);
const levelStorageKey = 'sdk-level';
const gridStorageKey = 'sdk-grid';
const localLevel = parseInt(getStorage(levelStorageKey, '2'));
const level = ref(levels.value[localLevel].value);
const mainGrid = ref<Cell[][]>([]);
const buttons = ref<ButtonPicker[]>(
  Array.from({ length: 9 }, (_, i) => ({
    Value: i + 1,
    Selected: false,
    Remaining: 0,
    Label: `&#x${(0x0030 + i + 1).toString(16)};`
  })).concat({ Value: -1, Selected: false, Remaining: 0, Label: '&#x274C;' })
);

const saveGridToStorage = () => {
  setStorage(gridStorageKey, mainGrid.value);
}

const getGrid = () => {
  mainGrid.value = generatePuzzle(level.value * 9).map(row => row.map<Cell>((value, cellIndex) => ({
    Value: value || undefined,
    CellIndex: cellIndex,
    Visible: value > 0,
    IsHighlighted: false,
  })));
  saveGridToStorage();

  // Reset all buttons and cells in single pass
  buttons.value.forEach(num => {
    num.Selected = false;
    num.Remaining = 0;
  });
}

const toggleNumber = (number: ButtonPicker) => {
  // Reset all buttons and cells in single pass
  buttons.value.forEach(num => {
    num.Selected = (num === number && !number.Selected);
    num.Remaining = 0;
  });

  if (!number.Selected) {
    // Just deselected - clear highlights
    mainGrid.value.forEach(row => row.forEach(cell => cell.IsHighlighted = false));
    return;
  }

  // Single pass to highlight and count
  let numberCounter = 0;
  for (const row of mainGrid.value) {
    for (const cell of row) {
      const isSameNumber = cell.Value === number.Value && number.Value > 0;
      cell.IsHighlighted = isSameNumber || (number.Value < 0 && !cell.Visible && cell.Value !== undefined);
      if (isSameNumber) numberCounter++;
    }
  }

  if (number.Value > 0) {
    number.Remaining = 9 - numberCounter;
  }
}

const setNumber = (cell: Cell) => {
  if (cell.Visible) {
    return;
  }
  const selectedNumber = buttons.value.find(num => num.Selected);
  if (selectedNumber) {
    if (selectedNumber.Value < 0) {
      cell.Value = undefined;
      cell.IsHighlighted = false;
      return;
    }
    if (selectedNumber.Remaining <= 0 || cell.Value === selectedNumber.Value) {
      return;
    }

    cell.Value = selectedNumber.Value;
    selectedNumber.Remaining--;
    cell.IsHighlighted = true;

    if (isSolved(mainGrid.value.map(row => row.map(cell => cell.Value ?? 0)))) {
      nextTick().then(() => {
        setTimeout(() => {
          alert('Congratulations! You have completed the puzzle correctly.');
          getGrid();
        }, 100);
      });
      return;
    }
    saveGridToStorage();
  }
}

const newGame = (requiresConfirmation: boolean) => {
  let confirmNewGame = true;
  if (requiresConfirmation) {
    confirmNewGame = confirm('Are you sure you want to start a new game? Your current progress will be lost.');
  }
  if (confirmNewGame) {
    getGrid();
  }
}

watch(level, () => {
  newGame(false);
  setStorage(levelStorageKey, levels.value.findIndex(lvl => lvl.value === level.value).toString());
});

const savedGrid = getStorage(gridStorageKey, null);
if (savedGrid) {
  mainGrid.value = savedGrid;
} else {
  getGrid();
}

</script>
<style lang="scss" scoped>
// Variables
$col-size: min(3em, 10vw);
$cell-size: $col-size;
$quadrant-border: 4px solid $text;
$cell-border: 1px solid $text;

// Level picker section
.levels-picker {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.5em;
}

.radio {
  margin-right: 0.7em;

  span {
    margin-left: 0.2em;
  }
}

// Sudoku grid
.sdk-grid {
  margin: 1em 0;
  grid-template-columns: repeat(9, $cell-size);
  display: grid;
  gap: 0;
  max-width: 100%;
  width: fit-content;
}

.sdk-cell {
  align-items: center;
  align-content: center;
  justify-content: center;
  text-align: center;
  z-index: 1;
  border: $cell-border;
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  margin: 0;

  // Thicker borders for 3x3 quadrants
  &:nth-child(9n+3),
  &:nth-child(9n+6) {
    border-right: $quadrant-border;
  }

  &:nth-child(n+19):nth-child(-n+27),
  &:nth-child(n+46):nth-child(-n+54) {
    border-bottom: $quadrant-border;
  }

  span {
    font-size: clamp(1rem, 4vw, 1.5rem);
  }
}

// Cell states
.is-fixed {
  background-color: rgba($text, 0.2);
}

.is-highlighted {
  background-color: rgba($link, 0.3);
}

// Hover effects for rows and columns
@for $i from 0 through 8 {

  .sdk-grid:has([data-row="#{$i}"]:hover) [data-row="#{$i}"],
  .sdk-grid:has([data-col="#{$i}"]:hover) [data-col="#{$i}"] {
    background-color: rgba($primary, 0.15);
  }
}

// Number picker buttons
.buttons-picker {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(3em, 1fr));
  max-width: 100%;
  gap: 0.5em;
  margin: 0 auto;
  justify-items: center;
  width: fit-content;

  @media (min-width: 768px) {
    grid-template-columns: repeat(5, auto);
    gap: 1em;
  }
}

.button {
  width: 100%;
  min-width: 3em;
  max-width: 5em;
  position: relative;
}

.notification-badge {
  position: absolute;
  top: -8px;
  right: -8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  background-color: $danger;
  color: white;
  border-radius: 50%;
  font-size: 0.75em;
  font-weight: bold;
}
</style>
