/**
 * Page wiring: reads the control widgets and drives SpirographStudio.
 * Loaded by index.html as <script type="module" src="dist/main.js">.
 */

import { SpirographStudio } from "./spirograph.js";
import type { SpiroLayer } from "./spirograph.js";

/** Look up an element by id and fail loudly instead of silently doing nothing. */
function elementById(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing required element #${id} in index.html`);
  return element;
}

/** Same lookup for form widgets, where `.value` / `.checked` are needed. */
function inputById(id: string): HTMLInputElement {
  return elementById(id) as HTMLInputElement;
}

const stage = elementById("stage");
const studio = new SpirographStudio(stage);

const controls = {
  R: inputById("ctrl-R"),
  r: inputById("ctrl-r"),
  d: inputById("ctrl-d"),
  stroke: inputById("ctrl-color"),
  epitrochoid: inputById("ctrl-epi"),
};

const addLayerButton = elementById("btn-add-layer");
const animateButton = elementById("btn-animate");
const downloadButton = elementById("btn-download");

// The widgets edit one layer at a time; "+ Add New Layer" starts a fresh id.
let activeId = "layer-1";

function getFormState(): SpiroLayer {
  return {
    id: activeId,
    R: Number(controls.R.value),
    r: Number(controls.r.value),
    d: Number(controls.d.value),
    stroke: controls.stroke.value,
    epitrochoid: controls.epitrochoid.checked,
    strokeWidth: 0.6,
  };
}

// Update immediately without re-triggering animation while dragging sliders
for (const control of Object.values(controls)) {
  control.addEventListener("input", () => {
    studio.upsertLayer(getFormState(), false);
  });
}

// Add a stacked second/third layer with a new ID
addLayerButton.addEventListener("click", () => {
  activeId = `layer-${Date.now()}`;
  studio.upsertLayer(getFormState(), true);
});

animateButton.addEventListener("click", () => {
  studio.upsertLayer(getFormState(), true);
});

downloadButton.addEventListener("click", () => {
  studio.downloadSVG("my-spirograph.svg");
});

// Initial draw with animation
studio.upsertLayer(getFormState(), true);