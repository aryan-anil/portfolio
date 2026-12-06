import { Client, handle_file } from "https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js";

const SPACE = "aaryann/smol-world-model";
const INITIAL_FRAME = "https://huggingface.co/spaces/aaryann/smol-world-model/resolve/main/data/initial_frame.png";

const frameImage = document.querySelector("#game-frame");
const loading = document.querySelector("#loading");
const status = document.querySelector("#status");
const batteryLed = document.querySelector("#battery-led");
const resetButton = document.querySelector("#reset");
const controls = [...document.querySelectorAll("[data-action]")];

let client;
let currentFrame = INITIAL_FRAME;
let busy = false;

function setStatus(message) {
  status.textContent = message;
}

function setBusy(value, label = "THINKING...") {
  busy = value;
  controls.forEach((button) => { button.disabled = value; });
  resetButton.disabled = value;
  batteryLed.classList.toggle("is-loading", value);
  loading.textContent = label;
  loading.classList.toggle("hidden", !value && Boolean(frameImage.src));
}

function outputUrl(value) {
  if (typeof value === "string") return value;
  return value?.url || value?.path || null;
}

function flashPressed(button) {
  if (!button) return;
  button.classList.add("is-pressed");
  window.setTimeout(() => button.classList.remove("is-pressed"), 120);
}

async function loadInitialFrame() {
  frameImage.src = INITIAL_FRAME;
  await frameImage.decode();
  loading.classList.add("hidden");
}

async function connect() {
  batteryLed.classList.add("is-loading");
  setStatus("CONNECTING...");
  client = await Client.connect(SPACE, {
    status_callback: (event) => {
      if (event?.status) setStatus(`WAKING CONSOLE (${event.status.toUpperCase()})...`);
    },
  });
  batteryLed.classList.remove("is-loading");
  setStatus("READY");
}

async function advance(action) {
  if (busy || !client) return;
  setBusy(true, "THINKING...");
  setStatus("THINKING...");

  try {
    const result = await client.predict("/next_frame", [handle_file(currentFrame), action]);
    const nextFrame = outputUrl(result.data?.[0]);
    if (!nextFrame) throw new Error("No frame returned.");
    currentFrame = nextFrame;
    frameImage.src = nextFrame;
    await frameImage.decode();
    setStatus("READY");
  } catch (error) {
    console.error(error);
    setStatus("CONNECTION ERROR — TRY AGAIN");
  } finally {
    setBusy(false);
  }
}

async function reset() {
  if (busy) return;
  currentFrame = INITIAL_FRAME;
  frameImage.src = INITIAL_FRAME;
  await frameImage.decode();
  setStatus(client ? "READY" : "RESET · CONNECTING...");
}

controls.forEach((button) => button.addEventListener("click", () => advance(button.dataset.action)));
resetButton.addEventListener("click", reset);

window.addEventListener("keydown", (event) => {
  if (event.target.matches("input, textarea, select")) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const keyMap = {
    ArrowUp: { action: "UP", selector: "#gb-up" },
    w: { action: "UP", selector: "#gb-up" },
    ArrowDown: { action: "DOWN", selector: "#gb-down" },
    s: { action: "DOWN", selector: "#gb-down" },
    ArrowLeft: { action: "LEFT", selector: "#gb-left" },
    a: { action: "LEFT", selector: "#gb-left" },
    ArrowRight: { action: "RIGHT", selector: "#gb-right" },
    d: { action: "RIGHT", selector: "#gb-right" },
    " ": { action: "NOOP", selector: "#gb-btn-a" },
    r: { action: "RESET", selector: "#reset" },
    Enter: { action: "RESET", selector: "#reset" },
  };
  const binding = keyMap[key];
  if (!binding) return;
  event.preventDefault();
  flashPressed(document.querySelector(binding.selector));
  if (binding.action === "RESET") {
    reset();
  } else {
    advance(binding.action);
  }
});

await loadInitialFrame();
connect().catch((error) => {
  console.error(error);
  batteryLed.classList.remove("is-loading");
  setStatus("OFFLINE — RELOAD TO RETRY");
});
