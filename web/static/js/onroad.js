import { apiPut } from "./api.js";
import { tr } from "./i18n.js?v=3";
import { updateSpHud } from "./hud_sp.js";
import { updateSpWidgets } from "./hud_sp_widgets.js";
import { updateNavCard } from "./hud_navcard.js";
import { updateCarrotNav, updateAmapBars, updateCarrotCrossroad, updateCarrotMedia } from "./hud_carrot_nav.js";
import { updateDevUi, updateDeveloperSidebar } from "./hud_dev.js";
import { updateCircularAlert } from "./hud_circular.js";
import { updateConfidenceBall } from "./hud_confidence.js";
import { updateTorqueBar } from "./hud_torque.js";
import {
  startRoadStream as startRoadWebrtc,
  stopRoadStream as stopRoadWebrtc,
  updateRoadCameraForState,
  prewarmWebrtc,
  isRoadStreaming,
  isCameraPlaying,
  switchCamera,
  CAM,
  getCurrentCamera,
  setManualCamera,
} from "./webrtc_stream.js?v=99";

/** ICBM cluster speed display hold — 3s wall clock (matches hud_renderer SP). */
let icbmHoldUntil = 0;
const ICBM_HOLD_MS = 3000;

let bottomFadeFiltered = 0;

let saHeldMode = null;
let saHoldUntil = 0;
let lastOnroadState = null;
let lastHudDigest = "";
let hudAnimRafId = null;

function updateAnimatedOnroadHud(st) {
  applyCruiseStyle(st);
  applySpeedAssistButton(st);
  updateSpHud(st);
  updateSpWidgets(st);
  updateNavCard(st);
  updateDevUi(st);
  updateDeveloperSidebar(st);
  updateNaviChip(st);
  updateIndicatorBadge(st);
  updateCircularAlert(st);
  updateConfidenceBall(st);
}

function tickOnroadHudAnim() {
  hudAnimRafId = null;
  const app = document.getElementById("app");
  const st = lastOnroadState;
  if (!st?.ok || !st.started || app?.dataset.screen !== "onroad") {
    return;
  }
  updateAnimatedOnroadHud(st);
  hudAnimRafId = requestAnimationFrame(tickOnroadHudAnim);
}

function ensureOnroadHudAnimLoop() {
  if (hudAnimRafId != null) return;
  tickOnroadHudAnim();
}

export function stopOnroadHudAnimLoop() {
  if (hudAnimRafId != null) {
    cancelAnimationFrame(hudAnimRafId);
    hudAnimRafId = null;
  }
}

export async function startRoadStream() {
  const video = document.getElementById("road-video");
  const wrap = document.getElementById("camera-wrap");
  const fb = document.getElementById("camera-fallback");
  try {
    if (fb) fb.hidden = false;
    await startRoadWebrtc(video, wrap);
    if (lastOnroadState) updateRoadCameraForState(lastOnroadState);
  } catch (err) {
    console.error("WebRTC:", err);
    if (fb) {
      const p = document.getElementById("camera-status-text") || fb.querySelector("p");
      if (p) p.textContent = `${tr("Camera unavailable")}: ${err.message}`;
      fb.hidden = false;
    }
    throw err;
  }
}

export async function stopRoadStream() {
  const video = document.getElementById("road-video");
  const wrap = document.getElementById("camera-wrap");
  await stopRoadWebrtc(video, wrap);
}

function hudDigest(st) {
  const alert = st.alert || {};
  const sp = st.sp_hud || {};
  return [
    st.started,
    st.ui_status,
    st.speed,
    st.hide_v_ego_ui,
    st.is_metric,
    st.unit,
    st.is_cruise_available,
    st.is_cruise_set,
    st.set_speed,
    st.experimental_mode,
    st.experimental_mode_confirmed,
    st.has_longitudinal_control,
    st.engageable,
    st.engaged,
    st.car_control_enabled,
    sp.speed_limit_assist_active,
    sp.long_override,
    sp.pcm_cruise_speed,
    sp.cluster_speed,
    alert.text1,
    alert.text2,
    alert.size,
    alert.status,
    alert.height_px,
    st.developer_ui,
    st.torque_bar ? 1 : 0,
  ].join("|");
}

function applyCruiseStyle(st) {
  const cruise = document.getElementById("hud-set-speed");
  const cruiseMax = document.querySelector(".opui-hud-cruise-max");
  if (!cruise) return;

  const status = st.ui_status || "disengaged";
  const sp = st.sp_hud || {};
  const assistActive = !!sp.speed_limit_assist_active;
  const hasSet = st.set_speed != null && st.started;
  const pcmCruise = sp.pcm_cruise_speed !== false;
  const cluster = sp.cluster_speed;
  const clusterMismatch = hasSet && cluster != null
    && Math.round(st.set_speed) !== Math.round(cluster);

  if (!pcmCruise && clusterMismatch && st.car_control_enabled) {
    icbmHoldUntil = performance.now() + ICBM_HOLD_MS;
  }

  const showIcbm = performance.now() < icbmHoldUntil;

  cruise.className = "opui-hud-cruise";
  if (hasSet) cruise.classList.add("is-set");
  if (assistActive) {
    cruise.classList.add("opui-hud-cruise--sla");
    if (sp.long_override) cruise.classList.add("is-override");
  } else if (hasSet) {
    cruise.classList.add(`opui-hud-cruise--${status}`);
  }

  if (cruiseMax) {
    cruiseMax.classList.toggle("is-icbm", showIcbm);
    cruiseMax.textContent = showIcbm ? String(Math.round(cluster)) : tr("MAX");
  }
}

function applyCruiseRadius() {
  const cruise = document.getElementById("hud-set-speed");
  if (!cruise || cruise.hidden) return;
  const w = cruise.offsetWidth;
  const h = cruise.offsetHeight;
  if (w > 0 && h > 0) {
    // Native hud_renderer.py:115 roundness=0.35 -> radius = 0.35 * min(w,h) / 2.
    cruise.style.borderRadius = `${Math.round(Math.min(w, h) * 0.35 / 2)}px`;
  }
}

// Native SP/hud_renderer.py:190-193 draws ONE 192x192 SpeedAssistButton at
// (right-30-192, 30) gated by ui_state.long_ready. Its gauge is dim when off
// and green-ringed when on; tapping flips ExperimentalModeSetSpeed with no
// confirmation gate (speed_assist_button.py).
function applySpeedAssistButton(st) {
  const btn = document.getElementById("btn-experimental");
  if (!btn) return;
  const show = !!st.started && !!st.has_longitudinal_control;
  btn.hidden = !show;
  const now = performance.now();
  let on = !!st.experimental_mode_set_speed;
  if (saHoldUntil > now && saHeldMode !== null) {
    on = saHeldMode;
  } else if (saHoldUntil) {
    saHeldMode = null;
    saHoldUntil = 0;
  }
  btn.classList.toggle("is-on", on);
  btn.classList.toggle("is-disabled", !show);
  btn.disabled = !show;
}

// Native SP/hud_renderer.py:159-182 draws a 24pt "NAVI" badge at top-center
// y+62 whenever carrotManSP.activeCarrot > 0.
function updateNaviChip(st) {
  const chip = document.getElementById("hud-navi-chip");
  if (!chip) return;
  const show = !!st.started && Number(st.sp_hud?.carrot_nav?.active) > 0;
  chip.hidden = !show;
}

// Native SP/hud_renderer.py:228-233 draws common/indicator_display.draw at
// top-left, width min(500, 62%), 26pt. Degrade gracefully when absent.
function updateIndicatorBadge(st) {
  const badge = document.getElementById("hud-indicator-badge");
  if (!badge) return;
  const data = st.indicator_display;
  let lines = [];
  let state = "";
  if (typeof data === "string" && data.trim()) {
    lines = [data.trim()];
  } else if (data && typeof data === "object") {
    state = String(data.state || "");
    lines = Array.isArray(data.lines)
      ? data.lines
      : [data.text || data.line1 || "", data.line2 || ""];
  }
  lines = lines.map((s) => String(s || "").trim()).filter(Boolean);
  badge.hidden = !st.started || lines.length === 0;
  badge.dataset.state = state;
  const line1 = document.getElementById("hud-indicator-line1");
  const line2 = document.getElementById("hud-indicator-line2");
  if (line1) line1.textContent = lines[0] || "";
  if (line2) line2.textContent = lines[1] || "";
}

function updateCameraBottomFade(st) {
  const fade = document.getElementById("camera-bottom-fade");
  if (!fade) return;
  const engaged = !!st.started && st.ui_status !== "disengaged";
  const target = engaged && !!st.torque_bar ? 1 : 0;
  const k = 1 - Math.exp(-1 / (20 * 0.1));
  bottomFadeFiltered += (target - bottomFadeFiltered) * k;
  fade.style.opacity = String(Math.max(0, Math.min(1, bottomFadeFiltered)));
}

export function updateOnroadHud(st) {
  if (!st?.ok) return;
  lastOnroadState = st;
  // WebUI-only Carrot glass overlays (no counterpart in the BIG UI onroad
  // renderers). Kept intentionally as browser/headless exceptions: they occupy
  // the lower-centre road area and do not overlap the 1:1 native HUD widgets
  // aligned in onroad_hud.css / hud_sp.js / hud_confidence.js.
  updateCarrotNav(st);
  updateAmapBars(st);
  updateCarrotCrossroad(st);
  updateCarrotMedia(st);
  updateRoadCameraForState(st);
  updateCameraSwitcherButtons();

  const digest = hudDigest(st);
  const staticChanged = digest !== lastHudDigest;
  if (staticChanged) lastHudDigest = digest;

  const hud = document.getElementById("hud");
  const speedEl = document.getElementById("hud-speed");
  const unitEl = document.getElementById("hud-unit");
  const setSpeedWrap = document.getElementById("hud-set-speed");
  const setSpeedVal = document.getElementById("set-speed-val");
  const alertBar = document.getElementById("alert-bar");
  const alertT1 = document.getElementById("alert-text1");
  const alertT2 = document.getElementById("alert-text2");
  const border = document.getElementById("border");
  const cameraWrap = document.getElementById("camera-wrap");
  const app = document.getElementById("app");

  if (staticChanged) {
    if (app) app.dataset.metric = st.is_metric === false ? "0" : "1";
    const activeDrive = ["engaged", "lat_only", "long_only"].includes(st.ui_status);
    if (hud) {
      hud.classList.toggle("is-engaged", activeDrive);
      hud.classList.toggle("is-torque-fade", activeDrive && !!st.torque_bar);
    }
    cameraWrap?.classList.toggle("is-onroad", !!st.started);

    const hideSpeed = !!st.hide_v_ego_ui;
    if (speedEl) {
      if (hideSpeed || st.speed == null) {
        speedEl.textContent = "";
        speedEl.hidden = true;
      } else {
        speedEl.hidden = false;
        speedEl.textContent = String(st.speed);
      }
    }
    if (unitEl) {
      if (hideSpeed) {
        unitEl.hidden = true;
      } else {
        unitEl.hidden = false;
        unitEl.textContent = st.unit || (st.is_metric === false ? "mph" : "km/h");
      }
    }

    const cruiseAvailable = st.is_cruise_available !== false;
    if (st.started && setSpeedWrap && setSpeedVal && cruiseAvailable) {
      setSpeedWrap.hidden = false;
      setSpeedVal.textContent = st.is_cruise_set && st.set_speed != null
        ? String(st.set_speed) : "–";
    } else if (setSpeedWrap) {
      setSpeedWrap.hidden = true;
    }

    applyCruiseRadius();

    if (border) {
      const inner = border.querySelector(".opui-border__inner");
      if (inner) {
        inner.className = `opui-border__inner opui-border--${st.ui_status || "disengaged"}`;
      }
    }

    if (alertBar && alertT1) {
      const t1 = st.alert?.text1 || "";
      const t2 = st.alert?.text2 || "";
      const size = (st.alert?.size || "").toLowerCase();
      if (t1 && st.started && size !== "none") {
        alertBar.hidden = false;
        alertT1.textContent = tr(t1);
        if (alertT2) {
          alertT2.textContent = tr(t2);
          alertT2.hidden = !t2 || size === "small";
        }
        alertBar.classList.remove("opui-alert--small", "opui-alert--mid", "opui-alert--full");
        if (size === "full") alertBar.classList.add("opui-alert--full");
        else if (size === "small") alertBar.classList.add("opui-alert--small");
        else alertBar.classList.add("opui-alert--mid");
        // Native alert_renderer.py:17-29,176-182: height h includes
        // ALERT_MARGIN=40 on top and bottom, so the visible bar is h-80.
        const heightPx = Number(st.alert?.height_px) - 80;
        alertBar.classList.toggle("opui-alert--dynamic", heightPx > 0);
        if (heightPx > 0) {
          alertBar.style.minHeight = `${heightPx}px`;
        } else {
          alertBar.style.minHeight = "";
        }
        if (size === "full") {
          const t1Len = (t1 || "").length;
          const titleLong = t1Len > 15;
          const topLong = titleLong || (t1 || "").includes("\n");
          alertBar.style.setProperty("--alert-title-size", titleLong ? "132px" : "177px");
          alertBar.style.setProperty("--alert-title-top", topLong ? "200px" : "270px");
          alertBar.style.setProperty("--alert-subtitle-bottom", titleLong ? "361px" : "420px");
        } else {
          alertBar.style.removeProperty("--alert-title-size");
          alertBar.style.removeProperty("--alert-title-top");
          alertBar.style.removeProperty("--alert-subtitle-bottom");
        }
        alertBar.style.background = "";
        const status = (st.alert?.status || "normal").toLowerCase();
        if (status.includes("critical")) alertBar.dataset.status = "critical";
        else if (status.includes("user")) alertBar.dataset.status = "user";
        else alertBar.dataset.status = "normal";
      } else {
        alertBar.hidden = true;
        alertBar.classList.remove("opui-alert--small", "opui-alert--mid", "opui-alert--full");
        delete alertBar.dataset.status;
      }
      const devMode = Number(st.developer_ui) || 0;
      const isFull = size === "full";
      if (!isFull && devMode) {
        alertBar.style.right = (devMode === 2 || devMode === 3)
          ? "calc(var(--border-w) + var(--alert-margin) + 230px)" : "";
        alertBar.style.bottom = (devMode === 1 || devMode === 3)
          ? "calc(var(--border-w) + var(--alert-margin) + 40px)" : "";
      } else {
        alertBar.style.right = "";
        alertBar.style.bottom = "";
      }
    }
  }

  if (st.started) {
    updateAnimatedOnroadHud(st);
    ensureOnroadHudAnimLoop();
  } else {
    stopOnroadHudAnimLoop();
    updateAnimatedOnroadHud(st);
  }

  updateTorqueBar(st, Number(st.developer_ui) || 0);
  updateCameraBottomFade(st);
}

function updateCameraSwitcherButtons() {
  const roadBtn = document.getElementById("btn-cam-road");
  const wideBtn = document.getElementById("btn-cam-wide");
  if (!roadBtn || !wideBtn) return;
  const current = getCurrentCamera();
  roadBtn.classList.toggle("is-active", current === CAM.ROAD);
  wideBtn.classList.toggle("is-active", current === CAM.WIDE);
}

export function bindCameraSwitcher() {
  const roadBtn = document.getElementById("btn-cam-road");
  const wideBtn = document.getElementById("btn-cam-wide");
  const exitBtn = document.getElementById("btn-cam-exit");
  if (!roadBtn || !wideBtn || !exitBtn) return;

  wideBtn.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    setManualCamera(CAM.WIDE);
    await switchCamera(CAM.WIDE).catch(() => {});
    updateCameraSwitcherButtons();
  });
  roadBtn.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    setManualCamera(CAM.ROAD);
    await switchCamera(CAM.ROAD).catch(() => {});
    updateCameraSwitcherButtons();
  });
  exitBtn.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    await apiPut("/api/opui/params/IsOnroadPreview", { value: "0" }).catch(() => {});
    window.dispatchEvent(new CustomEvent("opui:exit-onroad-preview"));
  });
}

export function bindExperimentalButton() {
  // Single 192x192 top-right SpeedAssistButton; ExperimentalMode itself is
  // toggled from the settings toggles panel (components.js).
  document.getElementById("btn-experimental")?.addEventListener("click", async () => {
    const st = lastOnroadState || {};
    if (!st.started || !st.has_longitudinal_control) return;
    const next = !st.experimental_mode_set_speed;
    await apiPut("/api/opui/params/ExperimentalModeSetSpeed", { value: next ? "1" : "0" });
    saHeldMode = next;
    saHoldUntil = performance.now() + 2000;
    applySpeedAssistButton({ ...st, experimental_mode_set_speed: next });
  });
}

export { prewarmWebrtc, isRoadStreaming, isCameraPlaying, applyPreviewOffUi } from "./webrtc_stream.js?v=99";
export {
  applyStreamQuality,
  getQualityPreference,
  getEffectiveQuality,
  getOverlayFpsHint,
  isOverlayAllowed,
  isPreviewStreamEnabled,
  shouldDrawModelOverlay,
  onDocumentVisibilityChange,
  setQualityPreference,
  updateStreamDeviceState,
} from "./webrtc_stream.js?v=99";
