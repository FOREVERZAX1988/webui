/** sunnypilot onroad HUD extensions — 1:1 with selfdrive/ui/sunnypilot/onroad/.
 *
 * Native alignment (2160x1080, content rect = (30,30,2100,1020), all CSS
 * positions below are relative to #hud whose origin is (30,30)):
 *   - sunnypilot/onroad/driver_state.py:19-39 + mici/onroad/driver_state.py
 *     dmoji 120x120 at local (30, 870) LHD / (1950, 870) RHD.
 *   - onroad/driver_preview.py + dm_preview.py:48-53 pearl eyes 210x175 at
 *     local (20, 830), gated by (enabled or always_on_dm) and no alert.
 *   - sunnypilot/onroad/speed_limit.py:231-380 Vienna/MUTCD sign at
 *     local (284, 39), 200x216 (172 wide imperial).
 *   - sunnypilot/onroad/road_name.py:44-67 top-centre pill at y=-4, 60 high.
 */

import { tr } from "./i18n.js?v=3";
import { AlertFadeAnimator } from "./fade_anim.js";
import { drawPearlEyes, hidePearlEyes } from "./dm_pearl_eyes.js";

const TURN_IMG = "/api/opui/assets/icons_mici/onroad/turn_signal_left.png";
const BSM_IMG = "/api/opui/assets/icons_mici/onroad/blind_spot_left.png";
const DM_ASSET_BASE = "/api/opui/assets/selfdrive/assets/icons_mici/onroad/driver_monitoring/";
const ARROW_UP = "/api/opui/assets/sunnypilot/selfdrive/assets/img_plus_arrow_up.png";
const ARROW_DOWN = "/api/opui/assets/sunnypilot/selfdrive/assets/img_minus_arrow_down.png";

// Native mici/onroad/driver_state.py:17-18, 46-47, 115-135.
const DM_CONE_ORANGE = [255, 115, 0];
const DM_CONE_GREEN = [0, 255, 64];
const DM_SIZE = 120;
const DM_ICON_SIZE = Math.round(52 / 60 * DM_SIZE);  // 104
const DM_FADE_RC = 0.1;
const NATURAL_YAW = 0.075;  // DRIVER_MONITOR_SETTINGS._YAW_NATURAL_OFFSET
const AWARENESS_UNFULL_PERCENT = 95;

const dmojiImages = {};
let dmojiCanvas = null;
let dmojiCtx = null;
let dmojiFade = 0;
let dmojiGreen = 1;
let dmojiWarning = 0;
let dmojiRotation = 0;
let dmojiLastTs = 0;
const coneTintCache = new Map();

const TURN_BLINK_PERIOD = 1 / (80 / 60);
const TURN_FILTER_RC = 0.3;
const TURN_TARGET_ON = 510;
const TURN_TARGET_OFF = 51;

let vcAccel = 0;
const turnBlink = {
  left: { timer: 0, alpha: TURN_TARGET_OFF, active: false },
  right: { timer: 0, alpha: TURN_TARGET_OFF, active: false },
};
let turnAnimId = 0;

const roadMarquee = {
  offset: 0,
  direction: 1,
  pause: 0,
  overflow: 0,
  speed: 40,
  animId: 0,
};

function loadImage(name) {
  if (dmojiImages[name]) return dmojiImages[name];
  const img = new Image();
  img.src = DM_ASSET_BASE + name;
  dmojiImages[name] = img;
  return img;
}

function ensureDmojiCanvas() {
  if (dmojiCanvas) return dmojiCtx ? dmojiCanvas : null;
  const wrap = document.getElementById("dm-arc-wrap");
  if (!wrap) return null;
  dmojiCanvas = wrap.querySelector("#dm-dmoji-canvas");
  if (!dmojiCanvas) {
    dmojiCanvas = document.createElement("canvas");
    dmojiCanvas.id = "dm-dmoji-canvas";
    dmojiCanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
    wrap.appendChild(dmojiCanvas);
  }
  dmojiCtx = dmojiCanvas.getContext("2d");
  return dmojiCtx ? dmojiCanvas : null;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Pre-tint the monochrome dm_cone.png with the native orange->green lerp. */
function tintedCone(greenAmount) {
  const step = clamp(Math.round(greenAmount * 20), 0, 20);
  if (coneTintCache.has(step)) return coneTintCache.get(step);
  const src = loadImage("dm_cone.png");
  if (!src.complete || !src.naturalWidth) return null;
  const c = document.createElement("canvas");
  c.width = DM_ICON_SIZE;
  c.height = DM_ICON_SIZE;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, DM_ICON_SIZE, DM_ICON_SIZE);
  const k = step / 20;
  const color = `rgb(${Math.round(lerp(DM_CONE_ORANGE[0], DM_CONE_GREEN[0], k))},`
    + `${Math.round(lerp(DM_CONE_ORANGE[1], DM_CONE_GREEN[1], k))},`
    + `${Math.round(lerp(DM_CONE_ORANGE[2], DM_CONE_GREEN[2], k))})`;
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, DM_ICON_SIZE, DM_ICON_SIZE);
  coneTintCache.set(step, c);
  return c;
}

function resetDmoji() {
  dmojiFade = 0;
  dmojiGreen = 1;
  dmojiWarning = 0;
  dmojiRotation = 0;
}

/** Native DriverStateRendererSP.render + mici/onroad/driver_state.py._render. */
function renderDmoji(st, dm, hideDm) {
  const wrap = document.getElementById("dm-arc-wrap");
  if (!wrap) return;
  const show = !!st?.started && !!dm?.visible
    && (st.ui_status !== "disengaged" || !!st.always_on_dm)
    && !hideDm;
  if (!show) {
    wrap.hidden = true;
    wrap.classList.remove("is-dmoji", "is-clickable");
    resetDmoji();
    return;
  }
  const canvas = ensureDmojiCanvas();
  if (!canvas || !dmojiCtx) return;

  wrap.hidden = false;
  wrap.classList.add("is-dmoji", "is-clickable");
  wrap.classList.toggle("opui-dm-wrap--rhd", !!st.is_rhd || !!dm.rhd);
  wrap.classList.toggle("opui-dm-wrap--dev-bottom", Number(st.developer_ui) === 1 || Number(st.developer_ui) === 3);
  wrap.classList.toggle("is-dm-active", !!dm.active);

  const now = performance.now() / 1000;
  const dt = dmojiLastTs ? Math.min(0.1, now - dmojiLastTs) : 0;
  dmojiLastTs = now;
  const alpha = 1 - Math.exp(-dt / DM_FADE_RC);

  const active = !!dm.active;
  const fadeTarget = active ? 1.0 : 0.35;
  dmojiFade += (fadeTarget - dmojiFade) * alpha;
  // Native mici/onroad/driver_state.py:26,144: awarenessPercent < 95 turns the cone orange.
  const awareness = st.awareness_percent ?? st.dm_state?.awarenessPercent;
  const awarenessUnfull = awareness != null ? Number(awareness) < 95 : !!st.dm_state?.isDistracted;
  const warningTarget = awarenessUnfull ? 1 : 0;
  dmojiWarning += (warningTarget - dmojiWarning) * alpha;
  const greenTarget = awarenessUnfull ? 0 : 1;
  dmojiGreen += (greenTarget - dmojiGreen) * alpha;

  // Native _update_state: rotation = degrees(atan2(pitch*2, yaw)), wrapped +/-180.
  const pose = dm.pose || [0, 0, 0];
  const pitch = (Number(pose[0]) || 0) + Math.PI / 18;  // +10 deg bias
  const yaw = ((Number(pose[1]) || 0) - NATURAL_YAW) * ((st.is_rhd || dm.rhd) ? 1 : -1);
  const rotDeg = Math.atan2(pitch * 2, yaw) * 180 / Math.PI;
  let diff = rotDeg - dmojiRotation;
  diff = ((diff + 180) % 360 + 360) % 360 - 180;
  dmojiRotation += diff * alpha;

  const dpr = window.devicePixelRatio || 1;
  const px = Math.round(DM_SIZE * dpr);
  if (canvas.width !== px || canvas.height !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  const ctx = dmojiCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, DM_SIZE, DM_SIZE);

  const bg = loadImage("dm_background.png");
  if (bg.complete && bg.naturalWidth) {
    ctx.globalAlpha = dmojiFade;
    ctx.drawImage(bg, 0, 0, DM_SIZE, DM_SIZE);
  }
  const person = loadImage("dm_person.png");
  if (person.complete && person.naturalWidth) {
    const p = (DM_SIZE - DM_ICON_SIZE) / 2;
    ctx.globalAlpha = 0.9 * dmojiFade;
    ctx.drawImage(person, p, p, DM_ICON_SIZE, DM_ICON_SIZE);
  }
  if (active) {
    const cone = tintedCone(dmojiGreen);
    if (cone) {
      ctx.save();
      ctx.translate(DM_SIZE / 2, DM_SIZE / 2);
      ctx.rotate((dmojiRotation - 90) * Math.PI / 180);
      ctx.globalAlpha = dmojiFade;
      ctx.drawImage(cone, -DM_ICON_SIZE / 2, -DM_ICON_SIZE / 2, DM_ICON_SIZE, DM_ICON_SIZE);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

export function updateSpHud(st) {
  const hud = document.getElementById("hud");
  if (!hud) return;

  if (!st?.started) {
    clearSpHud();
    vcAccel = 0;
    return;
  }

  const sp = st.sp_hud || {};
  const alertSize = (st.alert?.size || "none").toLowerCase();
  const hideDm = alertSize && alertSize !== "none";

  updateSpeedLimit(sp, st);
  updateSccTags(sp);
  updateRocketFuel(st);
  updateTurnSignals(st, sp);

  // Native road_name.py:45 prefers carrotManSP.szPosRoadName (already merged
  // into st.sp_hud.road_name by state_api.py) and gates on road_name_toggle.
  updateRoadName(st.road_name_toggle ? sp.road_name : "");

  const pearlEyes = !!st.pearl_eyes || !!(st.driver_face && st.driver_face.pearl_eyes);
  if (pearlEyes) {
    // Native augmented_road_view.py:120-126: pearl eyes replace the dmoji
    // entirely, gated by (enabled or always_on_dm) and no alert.
    const wrap = document.getElementById("dm-arc-wrap");
    if (wrap) wrap.hidden = true;
    drawPearlEyes(st.dm_state, st.driver_state,
      st.engaged || st.ui_status === "engaged", hideDm);
  } else {
    hidePearlEyes();
    renderDmoji(st, st.dm_arc, hideDm);
  }
}

function measureRoadText(text, fontSize = 46) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return text.length * fontSize * 0.55;
  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  return ctx.measureText(text).width;
}

function stopRoadMarquee() {
  if (roadMarquee.animId) {
    cancelAnimationFrame(roadMarquee.animId);
    roadMarquee.animId = 0;
  }
}

/** Native road_name.py:44-67: centred pill, y=-4, height 60, font 46,
 * padding 40, truncated with "..." instead of scrolling. */
function updateRoadName(text) {
  const wrap = document.getElementById("hud-road-name");
  const label = wrap?.querySelector(".opui-hud-road__text");
  if (!wrap || !label) return;

  if (!text) {
    wrap.hidden = true;
    label.textContent = "";
    stopRoadMarquee();
    return;
  }

  wrap.hidden = false;
  const hud = document.getElementById("hud");
  const availW = (hud?.clientWidth || 2100) - 40;
  const padding = 40;
  const fontSize = 46;
  const boxW = Math.max(200, Math.min(measureRoadText(text, fontSize) + padding, availW));
  wrap.style.width = `${Math.round(boxW)}px`;
  wrap.style.maxWidth = `${Math.round(boxW)}px`;
  label.style.fontSize = `${fontSize}px`;

  const maxTextW = boxW - 20;
  let shown = String(text);
  if (measureRoadText(shown, fontSize) > maxTextW) {
    while (shown.length > 3 && measureRoadText(shown + "...", fontSize) > maxTextW) {
      shown = shown.slice(0, -1);
    }
    shown += "...";
  }
  if (label.textContent !== shown) label.textContent = shown;
  stopRoadMarquee();
}

function stopTurnAnimLoop() {
  if (!turnAnimId) return;
  cancelAnimationFrame(turnAnimId);
  turnAnimId = 0;
}

function ensureTurnAnimLoop() {
  if (turnAnimId) return;
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt / TURN_FILTER_RC);
    for (const side of ["left", "right"]) {
      const state = turnBlink[side];
      const target = state.active ? TURN_TARGET_ON : TURN_TARGET_OFF;
      if (state.active && now / 1000 - state.timer > TURN_BLINK_PERIOD) {
        state.timer = now / 1000;
        state.alpha = TURN_TARGET_ON;
      }
      state.alpha += (target - state.alpha) * k;
      const el = document.getElementById(side === "left" ? "hud-blinker-l" : "hud-blinker-r");
      if (el && !el.hidden && !el.classList.contains("is-bsm")) {
        el.style.opacity = String(Math.min(1, Math.max(0, state.alpha / 255)));
      }
    }
    if (!turnSignalsNeedAnim()) {
      stopTurnAnimLoop();
      return;
    }
    turnAnimId = requestAnimationFrame(tick);
  };
  turnAnimId = requestAnimationFrame(tick);
}

function turnSignalsNeedAnim() {
  const l = document.getElementById("hud-blinker-l");
  const r = document.getElementById("hud-blinker-r");
  return (l && !l.hidden) || (r && !r.hidden);
}

function updateTurnSignals(st, sp) {
  const allowTurn = !!st.turn_signals;
  const allowBsm = !!st.blindspot;
  if (!allowTurn && !allowBsm) {
    hideEl("hud-blinker-l");
    hideEl("hud-blinker-r");
    hideEl("hud-bsl");
    hideEl("hud-bsr");
    stopTurnAnimLoop();
    return;
  }

  hideEl("hud-bsl");
  hideEl("hud-bsr");
  updateTurnSide("hud-blinker-l", allowBsm && sp.blindspot_left, allowTurn && sp.turn_signal_left);
  updateTurnSide("hud-blinker-r", allowBsm && sp.blindspot_right, allowTurn && sp.turn_signal_right, true);
  ensureTurnAnimLoop();
}

function updateTurnSide(id, bsm, blinker, flip = false) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!bsm && !blinker) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.classList.toggle("is-bsm", bsm);
  el.classList.remove("is-blink");
  const img = bsm ? BSM_IMG : TURN_IMG;
  el.style.backgroundImage = `url("${img}")`;
  const baseTransform = flip ? "scaleX(-1)" : "";
  if (bsm) {
    el.style.opacity = "1";
    el.style.transform = baseTransform;
    return;
  }
  const side = id.includes("r") ? "right" : "left";
  turnBlink[side].active = !!blinker;
  if (!blinker) {
    el.style.opacity = "0.2";
    el.style.transform = baseTransform;
    return;
  }
  el.style.transform = baseTransform;
}

/** Native sunnypilot/onroad/speed_limit.py:231-380. */
function updateSpeedLimit(sp, st) {
  const slaWrap = document.getElementById("hud-speed-limit-wrap");
  if (!slaWrap) return;

  if (Number(st.speed_limit_mode) === 0) {
    slaWrap.hidden = true;
    hideEl("hud-speed-limit-ahead");
    hideEl("hud-speed-limit-arrow");
    return;
  }

  slaWrap.hidden = false;
  const isMutcd = st.is_metric === false;
  slaWrap.classList.toggle("opui-hud-sla--mutcd", isMutcd);
  if (isMutcd) {
    const w = slaWrap.offsetWidth || 200;
    const h = slaWrap.offsetHeight || 216;
    // Native roundness=0.35 -> radius = 0.35 * min(w, h) / 2.
    slaWrap.style.borderRadius = `${Math.round(Math.min(w, h) * 0.35 / 2)}px`;
  } else {
    slaWrap.style.borderRadius = "";
  }

  const mutcdLabels = slaWrap.querySelector(".opui-hud-sla-mutcd-labels");
  if (mutcdLabels) {
    mutcdLabels.hidden = !isMutcd;
    if (isMutcd) {
      const speedLbl = mutcdLabels.querySelector(".opui-hud-sla-mutcd-speed");
      const limitLbl = mutcdLabels.querySelector(".opui-hud-sla-mutcd-limit");
      if (speedLbl) speedLbl.textContent = tr("SPEED");
      if (limitLbl) limitLbl.textContent = tr("LIMIT");
    }
  }

  const hasLimit = !!(sp.speed_limit_valid || sp.speed_limit_last_valid);
  const limitVal = hasLimit
    ? Math.round(sp.speed_limit_last ?? sp.speed_limit_resolver ?? 0)
    : null;
  const limitText = limitVal != null ? String(limitVal) : "---";

  const el = document.getElementById("hud-speed-limit");
  if (el) el.textContent = limitText;
  slaWrap.classList.toggle("is-three-digit", limitText.length >= 3);

  const warningMode = Number(st.speed_limit_mode) >= 2;
  const isOverspeed = hasLimit
    && Math.round(sp.speed_limit_final_last ?? limitVal ?? 0) < Math.round(st.speed ?? 0);
  slaWrap.classList.toggle("is-overspeed", warningMode && isOverspeed);
  slaWrap.classList.toggle("is-invalid", hasLimit && !sp.speed_limit_valid);

  const offset = Number(sp.speed_limit_offset) || 0;
  let offsetEl = document.getElementById("hud-speed-limit-offset");
  if (!offsetEl && slaWrap) {
    offsetEl = document.createElement("span");
    offsetEl.id = "hud-speed-limit-offset";
    offsetEl.className = "opui-hud-sla-offset";
    slaWrap.appendChild(offsetEl);
  }
  if (offsetEl) {
    if (offset !== 0 && hasLimit) {
      const sign = offset > 0 ? "" : "-";
      offsetEl.textContent = `${sign}${Math.round(Math.abs(offset))}`;
      offsetEl.hidden = false;
    } else {
      offsetEl.hidden = true;
    }
  }

  const assistState = sp.speed_limit_assist_state || sp.speed_limit_assist || "";
  const preActive = assistState === "preActive" || sp.speed_limit_assist === "preActive";
  const assist = preActive || sp.speed_limit_assist_active;
  slaWrap.classList.toggle("opui-hud-sla--assist", assist);
  slaWrap.classList.toggle("opui-hud-sla--preactive", preActive);

  let arrowEl = document.getElementById("hud-speed-limit-arrow");
  if (!arrowEl && slaWrap.parentElement) {
    arrowEl = document.createElement("img");
    arrowEl.id = "hud-speed-limit-arrow";
    arrowEl.className = "opui-hud-sla-arrow";
    arrowEl.alt = "";
    slaWrap.parentElement.appendChild(arrowEl);
  }
  if (arrowEl) {
    slaArrowFade.update(preActive);
    if (preActive && sp.pre_active_arrow) {
      arrowEl.hidden = false;
      arrowEl.src = sp.pre_active_arrow === "down" ? ARROW_DOWN : ARROW_UP;
      arrowEl.style.opacity = String(Math.max(0, Math.min(1, slaArrowFade.alpha)));
    } else {
      arrowEl.hidden = true;
      arrowEl.style.opacity = "0";
    }
  }

  // Native _draw_ahead_info: only when the active resolver source is map.
  let ahead = document.getElementById("hud-speed-limit-ahead");
  if (!ahead && slaWrap.parentElement) {
    ahead = document.createElement("div");
    ahead.id = "hud-speed-limit-ahead";
    ahead.className = "opui-hud-sla-ahead";
    ahead.hidden = true;
    slaWrap.parentElement.appendChild(ahead);
  }
  if (ahead) {
    const sourceIsMap = ["map", "Map Data"].includes(String(sp.speed_limit_source || ""));
    const currentLimit = sp.speed_limit_resolver ?? limitVal;
    const aheadVal = Math.round(Number(sp.speed_limit_ahead) || 0);
    const showAhead = sourceIsMap
      && !!sp.speed_limit_ahead_valid
      && aheadVal > 0
      && currentLimit != null
      && aheadVal !== Math.round(currentLimit);
    if (showAhead) {
      ahead.hidden = false;
      const dist = formatAheadDist(sp.speed_limit_ahead_dist, st.is_metric !== false);
      ahead.innerHTML = `<span class="opui-hud-sla-ahead__label">${tr("AHEAD")}</span>`
        + `<span class="opui-hud-sla-ahead__val">${aheadVal}</span>`
        + `<span class="opui-hud-sla-ahead__dist">${dist}</span>`;
    } else {
      ahead.hidden = true;
    }
  }
}

function formatAheadDist(d, metric) {
  const dist = Number(d) || 0;
  if (metric) {
    if (dist < 50) return tr("Near");
    if (dist >= 1000) return `${(dist / 1000).toFixed(1)} ${tr("km")}`;
    const rounded = dist < 200 ? Math.round(dist / 10) * 10 : Math.round(dist / 100) * 100;
    return `${rounded} ${tr("m")}`;
  }
  const dFt = dist * 3.28084;
  if (dFt < 100) return tr("Near");
  if (dFt >= 900) return `${(dist * 0.000621371).toFixed(1)} ${tr("mi")}`;
  const rounded = dFt < 500 ? Math.round(dFt / 50) * 50 : Math.round(dFt / 100) * 100;
  return `${rounded} ${tr("ft")}`;
}

function updateRocketFuel(st) {
  const rocket = document.getElementById("hud-rocket");
  if (!rocket) return;

  if (!st.rocket_fuel_enabled) {
    rocket.hidden = true;
    return;
  }

  const aEgo = Number(st.a_ego) || 0;
  vcAccel += (aEgo - vcAccel) / 5;

  let hha = 0;
  let isBrake = false;
  if (vcAccel > 0) {
    hha = Math.max(0, 0.85 - 0.1 / vcAccel);
  } else if (vcAccel < 0) {
    hha = Math.max(0, 0.85 + 0.1 / vcAccel);
    isBrake = true;
  }

  if (hha <= 0) {
    rocket.hidden = true;
    return;
  }

  rocket.hidden = false;
  const barPct = (hha / 2) * 100;
  rocket.style.setProperty("--rocket-up", isBrake ? "0%" : `${barPct}%`);
  rocket.style.setProperty("--rocket-down", isBrake ? `${barPct}%` : "0%");
}

function clearSpHud() {
  stopRoadMarquee();
  turnBlink.left.active = false;
  turnBlink.right.active = false;
  resetDmoji();
  ["hud-speed-limit-wrap", "hud-blinker-l", "hud-blinker-r", "hud-bsl", "hud-bsr",
    "hud-rocket", "hud-road-name", "hud-scc-v", "hud-scc-m", "dm-arc-wrap"].forEach((id) => {
    hideEl(id);
  });
  hideEl("hud-speed-limit-ahead");
  hideEl("hud-speed-limit-arrow");
  hidePearlEyes();
}

function hideEl(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = true;
}

function updateSccTags(sp) {
  const vision = document.getElementById("hud-scc-v");
  const map = document.getElementById("hud-scc-m");
  const override = !!sp.long_override;

  sccVisionActive = !!sp.scc_vision_active;
  sccMapActive = !!sp.scc_map_active;
  sccVisionFade.update(sccVisionActive);
  sccMapFade.update(sccMapActive);

  if (vision) {
    vision.hidden = !sp.scc_vision_enabled;
    vision.classList.toggle("is-override", override);
    vision.classList.remove("is-dim");
    const alpha = sccVisionActive ? sccVisionFade.alpha : 1;
    vision.style.opacity = String(Math.max(0, Math.min(1, alpha)));
  }
  if (map) {
    map.hidden = !sp.scc_map_enabled;
    map.classList.toggle("is-override", override);
    map.classList.remove("is-dim");
    const alpha = sccMapActive ? sccMapFade.alpha : 1;
    map.style.opacity = String(Math.max(0, Math.min(1, alpha)));
  }
}

const slaArrowFade = new AlertFadeAnimator({ durationOn: 0.75, rc: 0.05 });
const sccVisionFade = new AlertFadeAnimator();
const sccMapFade = new AlertFadeAnimator();
let sccVisionActive = false;
let sccMapActive = false;
