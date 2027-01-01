/** Developer UI overlay — bottom bar + right column (developer_ui/__init__.py). */

import { tr } from "./i18n.js?v=3";

export function updateDevUi(st) {
  const bottom = document.getElementById("dev-ui-bottom");
  const right = document.getElementById("dev-ui-right");
  const data = st?.dev_ui;

  if (!data || !st?.started) {
    if (bottom) bottom.hidden = true;
    if (right) right.hidden = true;
    return;
  }

  const mode = Number(data.mode) || 0;
  const showBottom = mode === 1 || mode === 3;
  const showRight = mode === 2 || mode === 3;
  const adj = showRight ? 180 : 100;
  document.documentElement.style.setProperty("--dev-ui-adj", `${adj}px`);

  if (bottom) {
    bottom.hidden = !showBottom;
    if (showBottom) renderBar(bottom, data.bottom || []);
  }
  if (right) {
    right.hidden = !showRight;
    if (showRight) renderColumn(right, data.right || []);
  }
}

function itemHtml(el) {
  return `<span class="opui-dev-ui-item">
    <span class="opui-dev-ui-label">${escapeHtml(tr(el.label))}</span>
    <span class="opui-dev-ui-value" style="color:${el.color || "#fff"}">${escapeHtml(el.value)}</span>
    ${el.unit ? `<span class="opui-dev-ui-unit">${escapeHtml(tr(el.unit))}</span>` : ""}
  </span>`;
}

function renderBar(container, items) {
  if (!items.length) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = items.map((el) => itemHtml(el)).join("");
  layoutBottomBar(container);
}

function layoutBottomBar(container) {
  const children = [...container.querySelectorAll(".opui-dev-ui-item")];
  if (!children.length) return;

  children.forEach((el) => {
    el.style.position = "absolute";
    el.style.left = "0";
    el.style.top = "50%";
    el.style.transform = "translateY(-50%)";
  });

  const widths = children.map((el) => el.getBoundingClientRect().width);
  const total = widths.reduce((sum, w) => sum + w, 0);
  const gap = Math.max(0, (container.clientWidth - total) / (children.length + 1));
  let x = gap;
  children.forEach((el, i) => {
    el.style.left = `${x}px`;
    x += widths[i] + gap;
  });
}

function renderColumn(container, items) {
  container.innerHTML = items.map((el) => `
    <div class="opui-dev-ui-col">
      <div class="opui-dev-ui-col-label">${escapeHtml(tr(el.label))}</div>
      <div class="opui-dev-ui-col-row">
        <span class="opui-dev-ui-col-value" style="color:${el.color || "#fff"}">${escapeHtml(el.value)}</span>
        ${el.unit ? `<span class="opui-dev-ui-col-unit">${escapeHtml(tr(el.unit))}</span>` : ""}
      </div>
    </div>`).join("");
}

// Native sunnypilot/onroad/developer_sidebar.py: up to 7 stacked 275x126
// diagnostic cards on a 300px right-edge panel; metric IDs 1..17.
const DEV_SIDEBAR_STATS = {
  total: 0,
  lat: 0,
  long: 0,
  maxAccel: 0,
  maxSteerAngle: 0,
  maxTorque: 0,
  torqueTimer: 0,
  wasStarted: false,
};

// Native developer_sidebar.py:39-42, 319-340 accent bar colours for metrics
// 3..7: locked green, live auto-tune blue, FLM override red.
const ACCENT_COLORS = { green: "#22c55e", blue: "#3b82f6", red: "#ef4444", white: "#ffffff" };

function devSidebarMetric(id, st, stats, unit, conv) {
  const opt = (name) => (st[name] != null ? Number(st[name]) : NaN);
  const fmt = (v, digits = 5) => (Number.isFinite(v) ? v.toFixed(digits) : "N/A");
  const accel = (Number(st.a_ego) || 0) * conv;
  const angle = st.steering_angle_deg != null ? Math.round(Math.abs(Number(st.steering_angle_deg))) : null;
  const torque = st.torque_utilization != null ? Math.round(Math.abs(Number(st.torque_utilization)) * 100) : null;
  const model = String(st.home_model_name || st.sp_hud?.home_model_name || "")
    .replace(/\(.*\)/, "")
    .replace(/[^a-zA-Z0-9 \-\.:]/g, "")
    .trim() || "N/A";

  switch (id) {
    case 1: return ["ACCEL", `${accel.toFixed(2)}${unit}`];
    case 2: return ["MAX ACCEL", `${stats.maxAccel.toFixed(2)}${unit}`];
    case 3: return ["STEER DELAY", fmt(opt("steer_actuator_delay"))];
    case 4: return ["FRICTION", fmt(opt("friction_coefficient"))];
    case 5: return ["LAT ACCEL", fmt(opt("lat_accel_factor"))];
    case 6: return ["STEER RATIO", fmt(opt("steer_ratio"))];
    case 7: return ["STEER STIFF", fmt(opt("stiffness_factor"))];
    case 8: return ["LATERAL %", stats.total ? `${((stats.lat / stats.total) * 100).toFixed(2)}%` : "0.00%"];
    case 9: return ["LONG %", stats.total ? `${((stats.long / stats.total) * 100).toFixed(2)}%` : "0.00%"];
    case 10: return ["STEER ANGLE", angle == null ? "N/A"
      : (stats.maxSteerAngle > 0 || stats.torqueTimer > 0 ? `${angle}° - (${Math.max(stats.maxSteerAngle, angle)}°)` : `${angle}°`)];
    case 11: return ["TORQUE %", torque == null ? "N/A"
      : (stats.maxTorque > 0 || stats.torqueTimer > 0 ? `${torque}% - (${Math.max(stats.maxTorque, torque)}%)` : `${torque}%`)];
    case 12: return ["ACT ACCEL", Number.isFinite(opt("act_accel")) ? `${(opt("act_accel") * conv).toFixed(2)}${unit}` : "N/A"];
    case 13: return ["DANGER %", opt("danger_factor") != null ? `${(opt("danger_factor") * 100).toFixed(2)}%` : "N/A"];
    case 14: return ["ACCEL JERK", fmt(opt("accel_jerk"), 2)];
    case 15: return ["DANGER JERK", fmt(opt("danger_jerk"), 2)];
    case 16: return ["SPEED JERK", fmt(opt("speed_jerk"), 2)];
    case 17: return [model, ""];
    default: return null;
  }
}

export function updateDeveloperSidebar(st) {
  const el = document.getElementById("dev-sidebar");
  if (!el) return;
  const show = !!st?.started && !!st.developer_sidebar;
  el.hidden = !show;
  if (!show) {
    DEV_SIDEBAR_STATS.wasStarted = false;
    return;
  }

  const isMetric = st.is_metric !== false;
  const unit = isMetric ? " m/s²" : " ft/s²";
  const conv = isMetric ? 1.0 : 3.28084;
  const accel = (Number(st.a_ego) || 0) * conv;
  if (!DEV_SIDEBAR_STATS.wasStarted) {
    DEV_SIDEBAR_STATS.total = 0;
    DEV_SIDEBAR_STATS.lat = 0;
    DEV_SIDEBAR_STATS.long = 0;
    DEV_SIDEBAR_STATS.maxAccel = 0;
    DEV_SIDEBAR_STATS.maxSteerAngle = 0;
    DEV_SIDEBAR_STATS.maxTorque = 0;
    DEV_SIDEBAR_STATS.torqueTimer = 0;
    DEV_SIDEBAR_STATS.wasStarted = true;
  }
  if (!st.gas_pressed && !st.gasPressed) DEV_SIDEBAR_STATS.maxAccel = Math.max(DEV_SIDEBAR_STATS.maxAccel, accel);
  // Native developer_sidebar.py:230-247: max-hold for 10s after torque >= 50%.
  const currAngle = st.steering_angle_deg != null ? Math.round(Math.abs(Number(st.steering_angle_deg))) : 0;
  const torqueSource = st.controls?.act_torque != null ? Math.abs(Number(st.controls.act_torque)) * 100
    : (st.torque_utilization != null ? Math.abs(Number(st.torque_utilization)) * 100 : 0);
  const currTorque = Math.round(torqueSource);
  const now = performance.now() / 1000;
  if (currTorque >= 50) {
    DEV_SIDEBAR_STATS.maxSteerAngle = Math.max(DEV_SIDEBAR_STATS.maxSteerAngle, currAngle);
    DEV_SIDEBAR_STATS.maxTorque = Math.max(DEV_SIDEBAR_STATS.maxTorque, currTorque);
    DEV_SIDEBAR_STATS.torqueTimer = now;
  } else if (DEV_SIDEBAR_STATS.torqueTimer > 0 && now - DEV_SIDEBAR_STATS.torqueTimer >= 10) {
    DEV_SIDEBAR_STATS.maxTorque = 0;
    DEV_SIDEBAR_STATS.maxSteerAngle = 0;
    DEV_SIDEBAR_STATS.torqueTimer = 0;
  }
  const standstill = !!st.standstill;
  const reverse = String(st.gear_shifter || st.gearShifter || "").toLowerCase() === "reverse";
  if (!standstill && !reverse) {
    DEV_SIDEBAR_STATS.total += 1;
    if (st.controls?.lat_active) DEV_SIDEBAR_STATS.lat += 1;
    if (st.controls?.long_active) DEV_SIDEBAR_STATS.long += 1;
  }

  const ids = (st.developer_sidebar_metrics || []).map(Number).filter((id) => id > 0);
  const cards = ids.map((id) => {
    const metric = devSidebarMetric(id, st, DEV_SIDEBAR_STATS, unit, conv);
    if (!metric) return "";
    const [label, value] = metric;
    // Native accent bar is white for metrics 1/2/8..17 and green/blue/red
    // for tuning metrics 3..7, computed from live/FLM params by state_api.py.
    const accent = st.dev_sidebar_accents?.[id]
      || (id >= 3 && id <= 7 ? ACCENT_COLORS.green : ACCENT_COLORS.white);
    return `<div class="opui-dev-sidebar-card" data-metric="${id}" data-accent="${accent}">
      <div class="opui-dev-sidebar-card-text">
        <span class="opui-dev-sidebar-label">${escapeHtml(tr(label))}</span>
        ${value ? `<span class="opui-dev-sidebar-value">${escapeHtml(tr(value))}</span>` : ""}
      </div>
    </div>`;
  }).join("");
  if (el.innerHTML !== cards) el.innerHTML = cards;
  el.style.setProperty("--dev-sidebar-count", String(ids.length));
}

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
