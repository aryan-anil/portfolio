import { Client, handle_file } from "https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js";

const SPACE = "aaryann/smol-world-model";
const INITIAL_FRAME = "https://huggingface.co/spaces/aaryann/smol-world-model/resolve/main/data/initial_frame.png";

const frameImage = document.querySelector("#game-frame");
const loading = document.querySelector("#loading");
const status = document.querySelector("#status");
const resetButton = document.querySelector("#reset");
const controls = [...document.querySelectorAll("[data-action]")];

let client;
let currentFrame = INITIAL_FRAME;
let busy = false;

function setStatus(message) {
  status.textContent = message;
}

function setBusy(value) {
  busy = value;
  controls.forEach((button) => { button.disabled = value; });
  resetButton.disabled = value;
  loading.classList.toggle("hidden", !value && Boolean(frameImage.src));
}

function outputUrl(value) {
  if (typeof value === "string") return value;
  return value?.url || value?.path || null;
}

async function loadInitialFrame() {
  frameImage.src = INITIAL_FRAME;
  await frameImage.decode();
  loading.classList.add("hidden");
  setStatus("Ready · press a control");
}

async function connect() {
  setStatus("Connecting to Hugging Face…");
  client = await Client.connect(SPACE, {
    status_callback: (event) => {
      if (event?.status) setStatus(`Model ${event.status.toLowerCase()}…`);
    },
  });
  setStatus("Ready · press a control");
}

async function advance(action) {
  if (busy || !client) return;
  setBusy(true);
  setStatus(`${action === "NOOP" ? "Waiting" : `Moving ${action.toLowerCase()}`}…`);
  loading.classList.remove("hidden");

  try {
    const result = await client.predict("/next_frame", [handle_file(currentFrame), action]);
    const nextFrame = outputUrl(result.data?.[0]);
    if (!nextFrame) throw new Error("The Space returned no frame.");
    currentFrame = nextFrame;
    frameImage.src = nextFrame;
    await frameImage.decode();
    setStatus(`Action: ${action} · next frame ready`);
  } catch (error) {
    console.error(error);
    const detail = error instanceof Error ? error.message : String(error);
    setStatus(`Could not advance: ${detail}`);
  } finally {
    loading.classList.add("hidden");
    setBusy(false);
  }
}

async function reset() {
  currentFrame = INITIAL_FRAME;
  frameImage.src = INITIAL_FRAME;
  await frameImage.decode();
  setStatus("Reset · press a control");
}

controls.forEach((button) => button.addEventListener("click", () => advance(button.dataset.action)));
resetButton.addEventListener("click", reset);
window.addEventListener("keydown", (event) => {
  if (event.target.matches("input, textarea, select")) return;
  const keys = { ArrowUp: "UP", w: "UP", ArrowDown: "DOWN", s: "DOWN", ArrowLeft: "LEFT", a: "LEFT", ArrowRight: "RIGHT", d: "RIGHT", " ": "NOOP" };
  const action = keys[event.key] || keys[event.key.toLowerCase()];
  if (!action) return;
  event.preventDefault();
  advance(action);
});

await loadInitialFrame();
connect().catch((error) => {
  console.error(error);
  setStatus("Could not connect to the Space. Open the full demo to check it.");
});
