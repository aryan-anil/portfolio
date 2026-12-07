import { Client, handle_file } from "https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js";

const SPACE = "aaryann/smol-world-model";
const INITIAL_FRAME = "https://huggingface.co/spaces/aaryann/smol-world-model/resolve/main/data/initial_frame.png";

const frameImage = document.querySelector("#game-frame");
const loading = document.querySelector("#loading");
const screenError = document.querySelector("#screen-error");
const status = document.querySelector("#status");
const batteryLed = document.querySelector("#battery-led");
const resetButton = document.querySelector("#reset");
const controls = [...document.querySelectorAll("[data-action]")];

let client;
let currentFrame = INITIAL_FRAME;
let busy = false;

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle("is-error", isError);
  screenError.classList.toggle("hidden", !isError);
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

function formatHfError(error) {
  if (!error) return "Unknown error";
  if (error instanceof Error) return error.message || String(error);
  if (typeof error === "object") {
    return error.message || error.title || error.detail || JSON.stringify(error);
  }
  return String(error);
}

function throwToConsole(context, error) {
  const detail = formatHfError(error);
  console.error(`[HF Space] ${context}:`, detail, error);
  const err = error instanceof Error ? error : new Error(`[HF Space] ${context}: ${detail}`);
  if (!(error instanceof Error)) {
    err.cause = error;
  }
  queueMicrotask(() => {
    throw err;
  });
  return detail;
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
      console.info("[HF Space status]", event);
      if (event?.stage === "error") {
        const detail = throwToConsole("Space status error", event);
        setStatus(`CONNECTION ERROR: ${detail}`, true);
        return;
      }
      if (event?.status) setStatus(`WAKING CONSOLE (${event.status.toUpperCase()})...`);
    },
  });
  batteryLed.classList.remove("is-loading");
  setStatus("READY");
}

async function advance(action) {
  if (busy) return;
  if (!client) {
    console.warn("[HF Space] Client not ready yet; ignoring action:", action);
    return;
  }
  setBusy(true, "THINKING...");
  setStatus("THINKING...");

  try {
    console.debug("[HF Space] predict /next_frame", { action, currentFrame });
    const result = await client.predict("/next_frame", [handle_file(currentFrame), action]);
    console.debug("[HF Space] result", result);
    const nextFrame = outputUrl(result.data?.[0]);
    if (!nextFrame) throw new Error("No frame returned.");
    currentFrame = nextFrame;
    frameImage.src = nextFrame;
    await frameImage.decode();
    setStatus("READY");
  } catch (error) {
    const detail = throwToConsole(`predict(/next_frame, ${action})`, error);
    setStatus(`CONNECTION ERROR: ${detail}`, true);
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
  const detail = throwToConsole("connect", error);
  batteryLed.classList.remove("is-loading");
  setStatus(`OFFLINE: ${detail}`, true);
});
