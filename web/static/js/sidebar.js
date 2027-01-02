/** 300px metrics sidebar — layout matches openpilot/selfdrive/ui/layouts/sidebar.py */

import { tr } from "./i18n.js?v=3";
import { apiGet } from "./api.js";

const METRIC_KEYS = ["temp", "cpu", "mem", "vehicle"];

// Metric box geometry, mirrored from opui.css (.opui-metric / .opui-metric-text) and from
// the native spec (sidebar.py: METRIC_WIDTH 240, text inset 22 left / 8 right).
// The 2px border of .opui-metric is inside its 240px box, so the text area is 206px wide.
const METRIC_BOX_W = 240;
const METRIC_BOX_BORDER = 2;
const METRIC_TEXT_LEFT = 22;
const METRIC_TEXT_RIGHT = 8;
const METRIC_LINE_W = METRIC_BOX_W - 2 * METRIC_BOX_BORDER - METRIC_TEXT_LEFT - METRIC_TEXT_RIGHT;
const METRIC_FONT_SIZE = 35;      // .opui-metric-line font-size, same as native FONT_SIZE
const METRIC_MIN_FONT_SIZE = 24;  // keep the shrink readable

let measureCtx = null;

/**
 * Shrink a metric line until the whole string fits the text area.
 *
 * "SUNNYLINK" is the longest label and is not translated: 204px in Inter, but 229px in
 * DejaVu Sans Bold, which is what a browser without "Inter" uses. CSS text-align:center
 * pins an overflowing line to the start edge, which is what made the SUNNYLINK label hug
 * the left bar instead of staying centered. Measure with the font the element actually
 * resolved to, and only shrink when the string really does not fit.
 */
function fitMetricLine(el) {
  if (!el) return;
  const text = el.textContent || "";
  if (el._fitText === text) return;  // same string, already measured
  el._fitText = text;
  el.style.fontSize = "";
  if (!text) return;

  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return;

  const style = getComputedStyle(el);
  measureCtx.font = `${style.fontWeight} ${METRIC_FONT_SIZE}px ${style.fontFamily}`;
  if (!measureCtx.font.includes(`${METRIC_FONT_SIZE}px`)) {
    measureCtx.font = `600 ${METRIC_FONT_SIZE}px sans-serif`;  // shorthand did not parse
  }
  const width = measureCtx.measureText(text).width;
  // clientWidth is 0 while the sidebar is hidden; the text area width is fixed anyway.
  const avail = (el.parentElement && el.parentElement.clientWidth) || METRIC_LINE_W;
  if (!width || width <= avail) return;

  let size = Math.max(METRIC_MIN_FONT_SIZE, Math.floor(METRIC_FONT_SIZE * avail / width));
  el.style.fontSize = `${size}px`;
  // Canvas metrics can be a hair optimistic: step down until the layout agrees.
  let guard = 0;
  while (el.scrollWidth > avail && size > METRIC_MIN_FONT_SIZE && guard++ < 16) {
    size -= 1;
    el.style.fontSize = `${size}px`;
  }
}

const VALUE_KEYS = {
  GOOD: "GOOD",
  HIGH: "HIGH",
  ONLINE: "ONLINE",
  NO: "NO",
  PANDA: "PANDA",
};

function metricLabel(key) {
  const labels = {
    temp: tr("TEMP"),
    cpu: "CPU",
    mem: "MEM",
    vehicle: tr("VEHICLE"),
  };
  return labels[key] || key;
}

function displayValue(raw) {
  if (!raw) return "--";
  const key = String(raw).toUpperCase().replace(/\s+/g, "");
  const i18nKey = VALUE_KEYS[key];
  return i18nKey ? tr(i18nKey) : raw;
}

function ensureMetricsDom() {
  const metrics = document.getElementById("metrics");
  if (!metrics) return null;
  if (metrics.dataset.ready === "1") return metrics;
  metrics.innerHTML = METRIC_KEYS.map((key) => `
    <div class="opui-metric" data-metric="${key}">
      <div class="opui-metric-bar"></div>
      <div class="opui-metric-text">
        <span class="opui-metric-line opui-metric-label"></span>
        <span class="opui-metric-line opui-metric-value"></span>
      </div>
    </div>`).join("");
  metrics.dataset.ready = "1";
  return metrics;
}

function setMetric(key, { label, value, warn, danger, disabled, progress, visible }) {
  const metrics = ensureMetricsDom();
  if (!metrics) return;
  const row = metrics.querySelector(`[data-metric="${key}"]`);
  if (!row) return;
  row.hidden = visible === false;
  row.classList.toggle("opui-metric--danger", !!danger);
  row.classList.toggle("opui-metric--warn", !!warn && !danger && !disabled && !progress);
  row.classList.toggle("opui-metric--disabled", !!disabled);
  row.classList.toggle("opui-metric--progress", !!progress);
  const labelEl = row.querySelector(".opui-metric-label");
  const valueEl = row.querySelector(".opui-metric-value");
  if (labelEl) {
    labelEl.textContent = label;
    fitMetricLine(labelEl);
  }
  if (valueEl) {
    valueEl.textContent = value;
    fitMetricLine(valueEl);
  }
}

let lastNetType = "";
let lastNetStrength = -1;

function usageTone(pct) {
  if (pct == null || pct < 0) return { value: "--" };
  return {
    value: `${Math.round(pct)}%`,
    danger: pct >= 90,
    warn: pct >= 70 && pct < 90,
  };
}

export function updateSidebarMetrics(st) {
  if (!st?.ok) return;

  const d = st.device || {};
  const thermalOk = d.thermal === "ok";

  setMetric("temp", {
    label: metricLabel("temp"),
    value: d.cpu_temp != null ? `${Math.round(d.cpu_temp)}°C` : displayValue(thermalOk ? "GOOD" : "HIGH"),
    danger: !thermalOk,
    visible: true,
  });

  const cpu = usageTone(d.cpu_usage_percent);
  setMetric("cpu", { label: metricLabel("cpu"), value: cpu.value, warn: cpu.warn, danger: cpu.danger, visible: true });

  // memory usage instead of GPU: gpubusy counters never tick on this SoC
  // (always 0), while memory reflects real pressure (same source as the
  // lowMemory alert)
  const mem = usageTone(d.memory_usage_percent);
  setMetric("mem", { label: metricLabel("mem"), value: mem.value, warn: mem.warn, danger: mem.danger, visible: true });

  if (d.panda_unknown) {
    setMetric("vehicle", {
      label: displayValue("NO"),
      value: displayValue("PANDA"),
      danger: true,
      visible: true,
    });
  } else {
    setMetric("vehicle", {
      label: metricLabel("vehicle"),
      value: displayValue("ONLINE"),
      visible: true,
    });
  }

  updateNetworkIndicator(d);
  updateSidebarBluetooth(st);
}

function updateNetworkIndicator(d) {
  const wrap = document.getElementById("sidebar-network");
  if (!wrap) return;

  // state_api._network_strength already converts cereal raw to native dot count
  // (raw + 1 when raw > 0), matching layouts/sidebar.py:129.
  const strength = Math.max(0, Math.min(5, Number(d.network_strength) || 0));
  // Native NETWORK_TYPES[NetworkType.none] is "--"; never default to "Wi-Fi".
  const netType = d.network_type && d.network_type !== "--" ? d.network_type : "--";
  const typeEl = wrap.querySelector(".opui-net-type");
  const dotsEl = wrap.querySelector(".opui-net-dots");

  if (typeEl && netType !== lastNetType) {
    typeEl.textContent = tr(netType);
    lastNetType = netType;
  }

  if (!dotsEl) return;
  if (strength === lastNetStrength && dotsEl.childElementCount === 5) return;
  lastNetStrength = strength;

  if (dotsEl.childElementCount !== 5) {
    dotsEl.innerHTML = Array.from({ length: 5 }, (_, i) =>
      `<span class="opui-net-dot" data-dot="${i}"></span>`).join("");
  }
  dotsEl.querySelectorAll(".opui-net-dot").forEach((dot, i) => {
    dot.classList.toggle("opui-net-dot--on", i < strength);
  });
}

export function updateSidebarMode(started, carrotWebEnabled = false) {
  const bottomBtn = document.getElementById("btn-sidebar-bottom");
  if (!bottomBtn) return;
  // Native layouts/sidebar.py:171-176,190-198: CarrotWebEnabled takes priority
  // over started for both the icon and the click action.
  const showCarrotWeb = !!carrotWebEnabled;
  const showFlag = !!started && !showCarrotWeb;
  bottomBtn.classList.toggle("opui-sidebar-btn--flag", showFlag);
  bottomBtn.classList.toggle("opui-sidebar-btn--carrot-web", showCarrotWeb);
  bottomBtn.classList.toggle("opui-sidebar-btn--home", !started && !showCarrotWeb);
  bottomBtn.disabled = !(started || showCarrotWeb);
  const label = showCarrotWeb ? tr("Carrot Web") : (started ? tr("Bookmark route") : tr("Home"));
  bottomBtn.title = label;
  bottomBtn.setAttribute("aria-label", label);
}

// Native sunnypilot/layouts/sidebar.py:22-26,57-65 draws a 30px Bluetooth
// indicator at (250, 195) with 0.35 opacity while waiting/connecting and full
// opacity when connected; hidden when the radio is off or status is absent.
const BT_STATUS_PARAM = "SunnylinkLocalBluetoothStatus";
const BT_POLL_MS = 1000;
let btLastPollAt = 0;
let btPending = false;

function phoneIndicator(status) {
  if (!status || !status.enabled) return "hidden";
  return Number(status.connected) >= 1 ? "connected" : "waiting";
}

function applyBluetoothIndicator(state) {
  const el = document.getElementById("sidebar-bluetooth");
  if (!el) return;
  const valid = state === "connected" || state === "waiting";
  el.hidden = !valid;
  el.dataset.state = valid ? state : "hidden";
  el.style.opacity = state === "connected" ? "1" : "0.35";
}

async function pollBluetoothStatus() {
  if (btPending) return;
  btPending = true;
  try {
    const res = await apiGet(`/api/opui/params/${BT_STATUS_PARAM}`);
    let status = null;
    const raw = res?.value ?? res?.status;
    if (typeof raw === "string" && raw.trim()) {
      try { status = JSON.parse(raw); } catch (_) { status = null; }
    } else if (raw && typeof raw === "object") {
      status = raw;
    }
    applyBluetoothIndicator(phoneIndicator(status));
  } catch (_) {
    applyBluetoothIndicator("hidden");
  } finally {
    btPending = false;
  }
}

export function updateSidebarBluetooth(st) {
  // Prefer a state field if the backend supplies one; otherwise poll the native
  // status param once per second (same cadence as SP SidebarSP).
  const d = st?.device || {};
  const direct = st?.bluetooth_indicator || d.bluetooth_indicator
    || st?.bluetooth_status || d.bluetooth_status;
  if (direct) {
    applyBluetoothIndicator(direct);
    return;
  }
  const now = Date.now();
  if (now - btLastPollAt < BT_POLL_MS) return;
  btLastPollAt = now;
  pollBluetoothStatus();
}

export function updateSidebarRecording(st) {
  const mic = document.getElementById("sidebar-mic");
  if (!mic) return;
  mic.hidden = !st?.recording_audio;
}

// Native sunnypilot/layouts/sidebar.py:20-21,50-52,67-87: chestnut icons
// 180×133 centered inside HOME_BTN(60,860,180,180); no egpu*.png exists.
const CHESTNUT_ASSETS = {
  loading: "icons_mici/chestnut.png",
  orange: "icons_mici/chestnut_orange.png",
  green: "icons_mici/chestnut_green.png",
};

function assetUrl(rel) {
  return `/api/opui/assets/${rel.replace(/^\//, "")}`;
}

export function updateSidebarEgpu(st, carrotWebEnabled = false) {
  const btn = document.getElementById("btn-sidebar-bottom");
  if (!btn) return;
  const state = st?.device?.egpu_state?.state;
  // Native base sidebar.py:197-198 only swaps the home icon when
  // sunnypilot_ui() and not carrot_web_enabled.
  const map = {
    loading: { icon: CHESTNUT_ASSETS.loading, opacity: "", pulse: true },
    waiting: { icon: CHESTNUT_ASSETS.green, opacity: "0.5", pulse: false },
    uncompiled: { icon: CHESTNUT_ASSETS.orange, opacity: "1", pulse: false },
    failed: { icon: CHESTNUT_ASSETS.orange, opacity: "1", pulse: false },
    ready: { icon: CHESTNUT_ASSETS.green, opacity: "1", pulse: false },
    active: { icon: CHESTNUT_ASSETS.green, opacity: "1", pulse: false },
  };
  const spec = carrotWebEnabled ? null : map[state];
  if (!spec) {
    btn.classList.remove("opui-sidebar-btn--egpu", "opui-sidebar-btn--egpu-loading");
    btn.style.removeProperty("--opui-egpu-img");
    btn.style.removeProperty("opacity");
    return;
  }
  btn.classList.add("opui-sidebar-btn--egpu");
  btn.classList.toggle("opui-sidebar-btn--egpu-loading", !!spec.pulse);
  btn.style.opacity = spec.opacity || "";
  btn.style.setProperty("--opui-egpu-img", `url("${assetUrl(spec.icon)}")`);
}
