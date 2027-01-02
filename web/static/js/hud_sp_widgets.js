/**
 * sunnypilot big UI onroad widgets — 1:1 with selfdrive/ui/sunnypilot/onroad/.
 *
 *   - stopping_point.py: STOP octagon r=35, font 18, distance font 24,
 *     bottom fraction 0.08 + 0.47 * min(1, d/120), shown even at standstill.
 *   - signal_hud.py: concentric ring at top-centre (local 1050, 96), r=19/20/21,
 *     centre dot, PAUSED/BRAKE? captions (font 30), YOLO dot offset x+56.
 *   - speed_source_drawer.py + source_bubble_layout.py: 248px drawer to the
 *     right of the speed-limit sign, rows Dashboard/Map Data/Vision/Next/Carrot,
 *     empty-state "NO SOURCES AVAILABLE", 0.18s open animation.
 *   - personality_button.py: 192x192 at (right 30, top 234).
 *
 * CE badge (hud-ce-badge) and SCC tags (hud-scc-v/m) are WebUI-only
 * extras retained as headless exceptions; they do not change native geometry.
 */

import { apiPut } from "./api.js";
import { tr } from "./i18n.js?v=3";

const $ = (id) => document.getElementById(id);

async function putParam(key, value) {
  return apiPut(`/api/opui/params/${encodeURIComponent(key)}`, { value });
}

const CE_LABELS = { 1: "CEM·C", 2: "CEM·L", 3: "CEM·S", 4: "CEM·M" };

// cereal LongitudinalPersonality: aggressive @0, standard @1, relaxed @2
// (matches personality_button.py:59-61 and the Toggles panel button indices)
const PERSONALITY_VALUE = { aggressive: 0, standard: 1, relaxed: 2 };
const PERSONALITY_LABEL = { aggressive: "AGGR", standard: "STD", relaxed: "RELAX" };

// signal_status.py:16-32 — ring palette and suspended dim factor.
const SIGNAL_PALETTE = ["#a0a5aa", "#ff4b4b", "#3cff78", "#ffb928"];
const SIGNAL_DOT = { 1: "#ff4b4b", 2: "#ffb928", 3: "#3cff78" };
const SIGNAL_SUSPENDED_DIM = 0.55;

const SOURCE_ROWS = [
  ["speed_limit_dashboard", "Dashboard"],
  ["speed_limit_map", "Map Data"],
  ["speed_limit_vision", "Vision"],
];

let personalityBound = false;
let signalCaption = null;
let sourcesKey = "";

function ensureBound() {
  if (personalityBound) return;
  personalityBound = true;
  $("hud-personality")?.addEventListener("click", async () => {
    const btn = $("hud-personality");
    const current = btn?.dataset.personality || "standard";
    const order = ["aggressive", "standard", "relaxed"];
    const next = order[(order.indexOf(current) + 1) % order.length];
    const res = await putParam("LongitudinalPersonality", String(PERSONALITY_VALUE[next]));
    if (!res.ok) return;
    btn.dataset.personality = next;
    $("hud-personality-label").textContent = PERSONALITY_LABEL[next];
  });
}

export function updateSpWidgets(st) {
  ensureBound();
  const hud = document.getElementById("hud");
  if (!hud || !st?.ok || !st.started) {
    hideAll();
    return;
  }

  updateCeBadge(st);
  updateSignalRing(st);
  updateStopSign(st);
  updateSlSources(st);
  updatePersonalityButton(st);
}

function hideAll() {
  for (const id of ["hud-ce-badge", "hud-signal-ring", "hud-stop-sign", "hud-sl-sources", "hud-personality"]) {
    const el = $(id);
    if (el) el.hidden = true;
  }
}

function updateCeBadge(st) {
  const el = $("hud-ce-badge");
  if (!el) return;
  const ce = Number(st.sp_hud?.ce_status) || 0;
  const show = Boolean(st.conditional_experimental) && ce > 0;
  el.hidden = !show;
  if (!show) return;
  el.dataset.ce = String(ce);
  el.textContent = CE_LABELS[ce] || "CEM";
}

/** Native signal_hud.py:153-185 — ring + centre dot + PAUSED/BRAKE? captions. */
function updateSignalRing(st) {
  const el = $("hud-signal-ring");
  if (!el) return;
  const action = Number(st.sp_hud?.signal_assist_action) || 0;
  const suspended = !!st.sp_hud?.signal_suspended;
  const brakeCandidate = !!st.signal_brake_candidate;
  const hudEnabled = !!st.carrot_signal_hud_enabled;
  const visible = (action !== 0 || suspended) && hudEnabled;

  if (hudEnabled && (brakeCandidate || suspended || visible)) {
    if (!signalCaption) {
      signalCaption = document.createElement("div");
      signalCaption.id = "hud-signal-caption";
      signalCaption.className = "opui-signal-caption";
      // Sibling of the ring so the ring's suspended dim does not dim the caption.
      (document.getElementById("hud") || el.parentElement || el).appendChild(signalCaption);
    }
    // Native signal_hud.py:172,260-269: BRAKE? sits above the ring (y=38),
    // PAUSED sits below (y=124); BRAKE? has priority when both are present.
    signalCaption.hidden = !(brakeCandidate || suspended);
    signalCaption.classList.toggle("opui-signal-caption--brake", brakeCandidate);
    signalCaption.textContent = brakeCandidate ? "BRAKE?" : (suspended ? "PAUSED" : "");
  } else if (signalCaption) {
    signalCaption.hidden = true;
  }

  el.hidden = !visible;
  if (!visible) return;

  const ring = SIGNAL_PALETTE[action] || SIGNAL_PALETTE[0];
  el.dataset.signal = String(action);
  el.dataset.suspended = suspended ? "1" : "0";
  el.style.setProperty("--signal-ring", ring);
  el.style.setProperty("--signal-dot", SIGNAL_DOT[action] || "transparent");
  el.style.setProperty("--signal-dim", suspended ? String(SIGNAL_SUSPENDED_DIM) : "1");
}

/** Native stopping_point.py:96-176 — red octagon r=35, shown at standstill too. */
function updateStopSign(st) {
  const el = $("hud-stop-sign");
  if (!el) return;
  const show = Boolean(st.show_stopping_point)
    && Number(st.sp_hud?.signal_assist_action) === 1;
  el.hidden = !show;
  if (!show) return;

  // Native _approx_stopping_distance_m uses vEgo (m/s) and -aEgo, min 0.6 m/s².
  let speedMs = Number(st.speed_ms);
  if (!Number.isFinite(speedMs) || speedMs < 0) {
    speedMs = Number(st.speed) > 0
      ? Number(st.speed) / (st.is_metric ? 3.6 : 2.23694)
      : 0;
  }
  const decel = Math.max(0.6, -(Number(st.a_ego) || 0));
  const distance = st.standstill ? 0 : speedMs > 0 ? (speedMs * speedMs) / (2 * decel) : 0;

  const distEl = $("hud-stop-distance");
  const showMetrics = Boolean(st.show_stopping_point_metrics);
  distEl.hidden = !showMetrics;
  if (showMetrics) {
    distEl.textContent = st.is_metric
      ? `${Math.round(distance)} m`
      : `${Math.round(distance * 3.28084)} ft`;
  }

  // Native fraction = 0.08 + 0.47 * min(1, d/120) of content height (1020).
  const fraction = 0.08 + 0.47 * Math.min(1, distance / 120);
  el.style.bottom = `${(fraction * 100).toFixed(2)}%`;
}

function toDisplaySpeed(kph, isMetric) {
  const v = Number(kph) || 0;
  return v > 0 ? Math.round(isMetric ? v : v * 0.621371) : 0;
}

/** Native speed_source_drawer.py:109-180 + source_bubble_layout.py. */
function updateSlSources(st) {
  const el = $("hud-sl-sources");
  if (!el) return;
  const show = Boolean(st.show_speed_limit_sources) && Number(st.speed_limit_mode) > 0;
  el.hidden = !show;
  if (!show) return;

  const sp = st.sp_hud || {};
  const isMetric = st.is_metric !== false;
  const activeTitle = { car: "Dashboard", Dashboard: "Dashboard", map: "Map Data", "Map Data": "Map Data" }[sp.speed_limit_source] || "";
  // Native source_bubble_layout.enabled_source_titles filters by SLCPriority1/2,
  // VisionSpeedLimitEnabled and dashboard availability; state_api exports the
  // exact enabled title tuple as slc_enabled_sources.
  const enabled = Array.isArray(st.slc_enabled_sources) ? new Set(st.slc_enabled_sources) : null;
  const allowed = (label) => !enabled || enabled.has(label === "Next" ? "Upcoming" : label);
  const rows = [];
  for (const [key, label] of SOURCE_ROWS) {
    const value = Number(sp[key]) || 0;
    if (allowed(label) && value > 0 && Math.round(value) > 0) {
      rows.push({ label, value: Math.round(value), active: activeTitle === label });
    }
  }
  const ahead = Number(sp.speed_limit_ahead) || 0;
  if (allowed("Next") && sp.speed_limit_ahead_valid && ahead > 0 && Math.round(ahead) > 0) {
    rows.push({ label: "Next", value: Math.round(ahead), active: false, divider: true });
  }
  const carrotKph = Number(sp.carrot_nav?.desired_speed) || 0;
  if (carrotKph > 0) {
    const mode = Number(sp.carrot_nav?.desired_source_color) || 0;
    const color = mode === 3 ? "#6eb4ff" : mode === 4 ? "#a060e6" : "#ffb432";
    rows.push({
      label: sp.carrot_nav?.desired_source_label || "Carrot",
      value: toDisplaySpeed(carrotKph, isMetric),
      active: !!sp.carrot_nav?.desired_source,
      color,
    });
  }

  const key = rows.map((r) => `${r.label}:${r.value}:${r.active ? 1 : 0}:${r.color || ""}`).join("|");
  if (key !== sourcesKey) {
    sourcesKey = key;
    if (!rows.length) {
      el.innerHTML = `<div class="opui-sl-source-empty">NO<br/>SOURCES<br/>AVAILABLE</div>`;
    } else {
      el.innerHTML = rows.map((r) => {
        const color = r.active ? (r.color || "#ffffff") : "#aab3ae";
        const style = `color:${color}`;
        return `<div class="opui-sl-source${r.active ? " is-active" : ""}${r.divider ? " has-divider" : ""}" style="${style}">`
          + `<span class="opui-sl-source-name">${escapeHtml(String(r.label))}</span>`
          + `<span>${r.value}</span></div>`;
      }).join("");
    }
  }
  el.classList.add("is-open");
}

function updatePersonalityButton(st) {
  const el = $("hud-personality");
  if (!el) return;
  const show = Boolean(st.show_personality_button);
  el.hidden = !show;
  if (!show) return;
  const personality = PERSONALITY_LABEL[st.personality] ? st.personality : "standard";
  el.dataset.personality = personality;
  $("hud-personality-label").textContent = PERSONALITY_LABEL[personality];
}

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
