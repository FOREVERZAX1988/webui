/** sunnypilot big UI confidence ball + longitudinal indicator + lane guide band.
 *
 * Native sources (2160x1080, content rect (30,30,2100,1020)):
 *   - sunnypilot/onroad/confidence_ball.py: ConfidenceBallTizi, RADIUS=48,
 *     FRAME_PAD=8 => 112x347 capsule from y=330 to y=677 on the driver's side.
 *   - sunnypilot/onroad/long_indicator.py + mici/onroad/long_indicator.py:
 *     LongIndicatorTizi, SCALE=2.0, stacked above driver_monitor_rect.
 *   - sunnypilot/onroad/lane_guide.py: 56px arrows, 10px gap, pad 22/14,
 *     anchored 8px below the TBT card.
 */

const RADIUS = 48;
const FRAME_PAD = 8;
const RC = 0.5;  // mici/onroad/confidence_ball.py:38 FirstOrderFilter(0.0, 0.5, ..)
const CAPSULE_TOP = 300;    // #hud local (screen 330)
const CAPSULE_BOTTOM = 647; // #hud local (screen 677)
const CAPSULE_HALF = RADIUS + FRAME_PAD;
const BALL_TRAVEL = CAPSULE_BOTTOM - CAPSULE_TOP - 2 * CAPSULE_HALF; // 235

const LONG_ASSET_BASE = "/api/opui/assets/selfdrive/assets/icons_mici/longitudinal/";
const NAV_ASSET_BASE = "/api/opui/assets/selfdrive/assets/navigation/";
const LANE_ICONS = {
  0: "direction_turn_straight.png",
  1: "direction_turn_left.png",
  2: "direction_turn_right.png",
  3: "direction_turn_straight.png",
  4: "direction_turn_slight_left.png",
  5: "direction_turn_slight_right.png",
  none: "direction_turn_straight.png",
  left: "direction_turn_left.png",
  right: "direction_turn_right.png",
  straight: "direction_turn_straight.png",
  slightLeft: "direction_turn_slight_left.png",
  slightRight: "direction_turn_slight_right.png",
};

// (name, mici width, mici height, mici y) -> Tizi uses SCALE=2.
const LONG_ICONS = [
  ["speed_dial", 56, 48, 120],
  ["car", 40, 31, 96],
  ["distance_1", 33, 8, 123],
  ["distance_2", 40, 9, 138],
  ["distance_3", 48, 10, 155],
];

let filtered = 0;
let alphaFiltered = 1;
let lastTs = 0;
let longImages = {};
let longCanvas = null;
let longCtx = null;
let longAlpha = [0, 0];  // [dial_alpha, icons_alpha]
let longLit = [0, 0, 0, 0];
let laneGuideEl = null;
let laneGuideKey = "";

function filterStep(current, target, dt, rc) {
  const alpha = 1 - Math.exp(-dt / rc);
  return current + (target - current) * alpha;
}

/** sunnypilot/onroad/confidence_ball.py:36-49. */
function ballColors(status, confidence) {
  if (status === "engaged") {
    if (confidence > 0.5) return { top: "#00ffcc", bottom: "#00ff26" };
    if (confidence > 0.2) return { top: "#ffc800", bottom: "#ff7300" };
    return { top: "#ff0015", bottom: "#ff0059" };
  }
  if (status === "lat_only") return { top: "#00c8c8", bottom: "#00c8c8" };
  if (status === "long_only") return { top: "#961ca8", bottom: "#961ca8" };
  if (status === "override") return { top: "#ffffff", bottom: "#525252" };
  return { top: "#323232", bottom: "#0d0d0d" };
}

function ensureCapsuleDot(el) {
  let dot = el.querySelector("#confidence-ball-dot");
  if (!dot) {
    dot = document.createElement("div");
    dot.id = "confidence-ball-dot";
    dot.className = "opui-confidence-ball-dot";
    el.appendChild(dot);
  }
  return dot;
}

function ensureLongCanvas() {
  if (longCanvas) return longCtx ? longCanvas : null;
  const hud = document.getElementById("hud");
  if (!hud) return null;
  longCanvas = document.createElement("canvas");
  longCanvas.id = "long-indicator-canvas";
  longCanvas.className = "opui-long-indicator";
  hud.appendChild(longCanvas);
  longCtx = longCanvas.getContext("2d");
  return longCtx ? longCanvas : null;
}

function longImage(name) {
  if (longImages[name]) return longImages[name];
  const img = new Image();
  img.src = LONG_ASSET_BASE + name + ".png";
  longImages[name] = img;
  return img;
}

/** Native LongIndicatorTizi._draw_centered: monitor center x, cy=548+2*y screen
 *  -> #hud local y = 518 + 2*y; canvas origin at local y=690. */
function updateLongIndicator(st) {
  const canvas = ensureLongCanvas();
  if (!canvas || !longCtx) return;
  const show = !!st?.started;
  if (!show) {
    canvas.hidden = true;
    return;
  }

  const now = performance.now() / 1000;
  const dt = lastTs ? Math.min(0.2, now - lastTs) : 0;
  const isRhd = !!st.is_rhd;
  const cx = isRhd ? 2010 : 90;  // #hud local: 2040-30 / 120-30
  canvas.classList.toggle("opui-long-indicator--rhd", isRhd);
  canvas.hidden = false;

  const longReady = !!st.has_longitudinal_control;
  longAlpha[0] = filterStep(longAlpha[0], longReady ? 0 : 1, dt, 0.05);
  longAlpha[1] = filterStep(longAlpha[1], longReady ? 1 : 0, dt, 0.05);

  const disengaged = st.ui_status === "disengaged" || st.ui_status === "lat_only" ? 1 : 0;
  const stockCruise = !!st.is_cruise_set;
  const dialDimmed = disengaged * (1 - (stockCruise ? 1 : 0));
  const litAlpha = 0.9 + (0.63 - 0.9) * disengaged;
  const personality = { aggressive: 0, standard: 1, relaxed: 2 }[st.personality] ?? 1;
  const hasLead = Number(st.lead_d_rel) > 0;

  const dpr = window.devicePixelRatio || 1;
  const pxW = Math.round(200 * dpr);
  const pxH = Math.round(300 * dpr);
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
  const ctx = longCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, 200, 300);

  LONG_ICONS.forEach(([name, mW, mH, mY], idx) => {
    const img = longImage(name);
    if (!img.complete || !img.naturalWidth) return;
    const w = mW * 2;
    const h = mH * 2;
    const cyLocal = 518 + 2 * mY;
    let alpha;
    if (idx === 0) {
      alpha = (0.9 - (0.9 - 0.35) * dialDimmed) * longAlpha[0];
    } else {
      const target = idx === 1 ? (hasLead ? 1 : 0) : ((idx - 2) <= personality + 1 ? 1 : 0);
      longLit[idx] = filterStep(longLit[idx], target, dt, 0.1);
      alpha = (0.35 + (litAlpha - 0.35) * longLit[idx]) * longAlpha[1];
    }
    const localX = cx - (isRhd ? 1910 : -10) - w / 2;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(img, localX, cyLocal - 690 - h / 2, w, h);
  });
  ctx.globalAlpha = 1;
}

function directionIcon(lane, active) {
  const code = active ? (lane.active_direction ?? lane.activeDirection ?? "none") : null;
  const dirs = Array.isArray(lane.directions) ? lane.directions : [];
  const pick = (d) => LANE_ICONS[d] || LANE_ICONS[Number(d)] || LANE_ICONS[0];
  if (active && code != null && code !== "" && code !== 0 && code !== "none") return pick(code);
  for (const d of dirs) {
    if (d != null && d !== 0 && d !== "none") return pick(d);
  }
  return LANE_ICONS[0];
}

/** Native sunnypilot/onroad/lane_guide.py:127-173. */
function updateLaneGuide(st) {
  const lanes = st?.sp_hud?.carrot_instruction?.lanes || [];
  const show = !!st?.started && !!st.nav_lane_guide_enabled && lanes.length > 0;
  if (!show) {
    if (laneGuideEl) laneGuideEl.hidden = true;
    laneGuideKey = "";
    return;
  }
  if (!laneGuideEl) {
    const hud = document.getElementById("hud");
    if (!hud) return;
    laneGuideEl = document.createElement("div");
    laneGuideEl.id = "hud-lane-guide";
    laneGuideEl.className = "opui-hud-lane-guide";
    hud.appendChild(laneGuideEl);
  }
  const key = lanes.map((ln) => `${directionIcon(ln, !!ln.active)}:${ln.active ? 1 : 0}`).join("|");
  if (key !== laneGuideKey) {
    laneGuideKey = key;
    laneGuideEl.innerHTML = lanes.map((ln) => {
      const active = !!ln.active;
      return `<img class="opui-hud-lane-guide-icon${active ? " is-active" : ""}"`
        + ` src="${NAV_ASSET_BASE}${directionIcon(ln, active)}" alt="" />`;
    }).join("");
  }
  laneGuideEl.hidden = false;
}

export function updateConfidenceBall(st) {
  const el = document.getElementById("confidence-ball");
  if (!el) return;

  const cb = st?.confidence_ball;
  // Native hud_renderer.py:195 gates on ui_state.confidence_ball (ConfidenceBall param).
  const show = !!st?.started && !!cb && st.confidence_ball_enabled !== false;
  if (!show) {
    el.hidden = true;
    filtered = 0;
    alphaFiltered = 1;
    lastTs = 0;
    updateLongIndicator(st);
    updateLaneGuide(st);
    return;
  }

  const now = performance.now();
  const dt = lastTs ? Math.min(0.2, (now - lastTs) / 1000) : 0;
  lastTs = now;
  filtered = filterStep(filtered, Number(cb.target ?? -0.5), dt, RC);
  // Native alpha = 1 - status.weight(DISENGAGED), smoothed by StatusFade(0.1).
  alphaFiltered = filterStep(alphaFiltered, st.ui_status === "disengaged" ? 0 : 1, dt, 0.1);

  const isRhd = !!st.is_rhd;
  const { top, bottom } = ballColors(st.ui_status || "disengaged", filtered);
  el.classList.toggle("opui-confidence-ball--rhd", isRhd);
  el.hidden = false;
  el.style.left = isRhd ? "" : "34px";
  el.style.right = isRhd ? "34px" : "";
  el.style.top = `${CAPSULE_TOP}px`;
  el.style.width = `${CAPSULE_HALF * 2}px`;
  el.style.height = `${CAPSULE_BOTTOM - CAPSULE_TOP}px`;

  const dot = ensureCapsuleDot(el);
  const dotTop = CAPSULE_HALF + (1 - Math.max(filtered * alphaFiltered, 0)) * BALL_TRAVEL - RADIUS;
  dot.style.top = `${dotTop.toFixed(1)}px`;
  dot.style.background = `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;
  dot.style.opacity = alphaFiltered.toFixed(3);

  updateLongIndicator(st);
  updateLaneGuide(st);
}
