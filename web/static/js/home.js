/** Offroad home layout — Prime card, experimental banner, Firehose setup, UPDATE/ALERTS pills. */

import { tr, trn } from "./i18n.js?v=3";
import { apiGet, apiPost } from "./api.js";
import { runSoftwareInstallFlow, runAgnosUpdateFlow } from "./system_wait_overlay.js";
import { reopenOnboarding } from "./onboarding.js";

function assetUrl(rel) {
  return `/api/opui/assets/${rel.replace(/^\//, "")}`;
}

const PRIME_FEATURES = [
  "Remote access",
  "24/7 LTE connectivity",
  "1 year of drive storage",
  "Remote snapshots",
];

const HOME_SKELETON = `
  <div class="opui-home-skeleton">
    <div class="opui-home-skeleton-bar"></div>
    <div class="opui-home-skeleton-bar opui-home-skeleton-bar--short"></div>
  </div>`;

let homeView = "home";
let lastHome = null;
let prevUpdateVisible = false;
let prevAlertsPresent = false;

export function getLastHome() {
  return lastHome;
}

export function showHomeLoading() {
  const prime = document.getElementById("home-prime");
  const setup = document.getElementById("home-setup");
  if (prime && !prime.dataset.loaded) prime.innerHTML = HOME_SKELETON;
  if (setup && !setup.dataset.loaded) setup.innerHTML = HOME_SKELETON;
}

export function updateHomeScreen(home) {
  if (!home?.ok) return;
  lastHome = home;

  const descEl = document.getElementById("home-desc");
  if (descEl) descEl.textContent = home.version_text || "";

  const modelEl = document.getElementById("home-model-name");
  if (modelEl) {
    const model = home.home_model_name || "";
    modelEl.textContent = model;
    modelEl.hidden = !model;
  }

  applyAutoHomeView(home);
  renderHomePills(home);
  renderStartupBlockers(home);
  renderHomeView(home);

  // Native HomeLayoutSP has no experimental/chill banner; keep 1:1 parity.

  if (homeView === "home") {
    renderPrimeCard(home);
    renderSetupCard(home);
  }
}

export async function refreshHomeScreen() {
  showHomeLoading();
  try {
    const home = await apiGet("/api/opui/home");
    updateHomeScreen(home);
  } catch (_) { /* keep skeleton */ }
}

function renderStartupBlockers(home) {
  let el = document.getElementById("home-startup-blockers");
  const leftCol = document.querySelector(".opui-home-col--left");
  if (!el && leftCol) {
    el = document.createElement("div");
    el.id = "home-startup-blockers";
    el.className = "opui-home-blockers";
    leftCol.insertBefore(el, leftCol.firstChild);
  }
  if (!el) return;

  const blockers = home.startup_blockers || [];
  const mgrErr = home.manager_error;
  const agnosPending = !!home.agnos_update_required;
  if (!blockers.length && !mgrErr && !agnosPending) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }

  el.hidden = false;
  let html = "";
  if (agnosPending) {
    const fromVer = home.agnos_current_version || "?";
    const toVer = home.agnos_target_version || "?";
    const actionLabel = home.agnos_ready_to_reboot ? tr("REBOOT") : tr("INSTALL");
    html += `
      <div class="opui-setup-card opui-setup-card--warn" id="home-agnos-card">
        <h3 class="opui-setup-title">${escapeHtml(tr("AGNOS Update"))}</h3>
        <p class="opui-setup-desc">${escapeHtml(tr("Operating system update required (~1GB download)."))}</p>
        <p class="opui-setup-desc">${escapeHtml(`${fromVer} → ${toVer}`)}</p>
        <button type="button" class="opui-btn opui-btn--primary opui-setup-btn" id="home-agnos-action">${escapeHtml(actionLabel)}</button>
      </div>`;
  }
  if (mgrErr) {
    html += `
      <div class="opui-setup-card opui-setup-card--danger">
        <h3 class="opui-setup-title">${escapeHtml(tr("Manager failed to start"))}</h3>
        <pre class="opui-manager-error">${escapeHtml(mgrErr)}</pre>
      </div>`;
  }
  if (blockers.length) {
    const onboardingIds = new Set(["accepted_terms", "accepted_terms_sp", "completed_training"]);
    const needsOnboarding = blockers.some((b) => onboardingIds.has(b.id));
    html += `
      <div class="opui-setup-card opui-setup-card--warn">
        <h3 class="opui-setup-title">${escapeHtml(tr("Cannot start driving"))}</h3>
        <ul class="opui-blocker-list">
          ${blockers.map((b) => `<li>${escapeHtml(tr(b.message) || b.message)}</li>`).join("")}
        </ul>
        ${needsOnboarding ? `<button type="button" class="opui-btn opui-btn--primary opui-setup-btn" id="home-onboarding-action">${escapeHtml(tr("Continue setup"))}</button>` : ""}
      </div>`;
  }
  el.innerHTML = html;
  document.getElementById("home-onboarding-action")?.addEventListener("click", async () => {
    const blockers = home.startup_blockers || [];
    const phase = blockers.some((b) => b.id === "completed_training") && !blockers.some((b) => b.id === "accepted_terms" || b.id === "accepted_terms_sp")
      ? "training"
      : undefined;
    await reopenOnboarding(phase);
  });
  document.getElementById("home-agnos-action")?.addEventListener("click", async () => {
    const btn = document.getElementById("home-agnos-action");
    if (btn) btn.disabled = true;
    await runAgnosUpdateFlow({ readyToReboot: !!home.agnos_ready_to_reboot });
    if (btn) btn.disabled = false;
    await refreshHomeScreen();
  });
}

// Native layouts/home.py:199-204: auto-switch to UPDATE or ALERTS when an
// update/alert appears from nothing, and return HOME once both clear. Manual
// pill selection is preserved because prev_* only changes on state transitions.
function applyAutoHomeView(home) {
  const updateAvailable = !!home.update_visible;
  const alertsPresent = (Number(home.alert_count) || 0) > 0;
  const prevUpdate = prevUpdateVisible;
  const prevAlerts = prevAlertsPresent;
  prevUpdateVisible = updateAvailable;
  prevAlertsPresent = alertsPresent;

  let next = homeView;
  if (!updateAvailable && !alertsPresent) {
    if (prevUpdate || prevAlerts) next = "home";
  } else if (updateAvailable && (!prevUpdate || (!alertsPresent && homeView === "alerts"))) {
    next = "update";
  } else if (alertsPresent && (!prevAlerts || (!updateAvailable && homeView === "update"))) {
    next = "alerts";
  }
  homeView = next;
}

function renderHomePills(home) {
  const wrap = document.getElementById("home-pills");
  const updateBtn = document.getElementById("home-pill-update");
  const alertsBtn = document.getElementById("home-pill-alerts");
  if (!wrap || !updateBtn || !alertsBtn) return;

  const showUpdate = !!home.update_visible;
  const alertCount = Number(home.alert_count) || 0;
  const showAlerts = alertCount > 0;

  wrap.hidden = !(showUpdate || showAlerts);
  updateBtn.hidden = !showUpdate;
  alertsBtn.hidden = !showAlerts;

  updateBtn.classList.toggle("is-active", homeView === "update");
  alertsBtn.classList.toggle("is-active", homeView === "alerts");
  updateBtn.textContent = tr("UPDATE");
  alertsBtn.textContent = trn("{} ALERT", "{} ALERTS", alertCount);
}

function renderHomeView(home) {
  const content = document.querySelector(".opui-home-content");
  const overlay = document.getElementById("home-overlay");
  const body = document.getElementById("home-overlay-body");
  const actions = document.getElementById("home-overlay-actions");
  if (!content || !overlay || !body || !actions) return;

  if (homeView === "home") {
    overlay.hidden = true;
    content.hidden = false;
    return;
  }

  content.hidden = true;
  overlay.hidden = false;
  actions.innerHTML = "";

  if (homeView === "update") {
    body.innerHTML = `
      <h2 class="opui-home-overlay-title">${escapeHtml(home.new_description || tr("Update available"))}</h2>
      <div class="opui-home-overlay-html">${home.new_release_notes || `<p>${escapeHtml(tr("No release notes available."))}</p>`}</div>`;
    const close = actionBtn(tr("Close"), () => setHomeView("home"));
    actions.appendChild(close);
    if (home.update_available) {
      actions.appendChild(actionBtn(tr("Reboot and Update"), async () => {
        await runSoftwareInstallFlow();
      }, "primary"));
    } else {
      actions.appendChild(actionBtn(tr("CHECK"), async () => {
        await apiPost("/api/opui/action/updater_check");
        await refreshHomeScreen();
      }));
    }
    if (home.fetch_available || home.update_available) {
      actions.appendChild(actionBtn(tr("Snooze Update"), async () => {
        const { apiPut } = await import("./api.js");
        await apiPut("/api/opui/params/SnoozeUpdate", { value: "1" });
        setHomeView("home");
        await refreshHomeScreen();
      }, "dark"));
    }
    return;
  }

  if (homeView === "alerts") {
    const alerts = home.offroad_alerts || [];
    body.innerHTML = alerts.length
      ? alerts.map((a) => `
        <div class="opui-offroad-alert ${a.severity > 0 ? "opui-offroad-alert--high" : ""}">
          ${escapeHtml(a.text)}
        </div>`).join("")
      : `<p class="opui-muted">${escapeHtml(tr("No alerts"))}</p>`;
    actions.appendChild(actionBtn(tr("Close"), () => setHomeView("home")));
    const hasConnectivity = alerts.some((a) => a.key === "Offroad_ConnectivityNeeded");
    const hasActuation = alerts.some((a) => a.key === "Offroad_ExcessiveActuation");
    if (hasActuation) {
      actions.appendChild(actionBtn(tr("Acknowledge Excessive Actuation"), async () => {
        await apiPost("/api/opui/action/dismiss_offroad_alert", { key: "Offroad_ExcessiveActuation" });
        setHomeView("home");
        await refreshHomeScreen();
      }, "dark"));
    } else if (hasConnectivity) {
      actions.appendChild(actionBtn(tr("Snooze Update"), async () => {
        const { apiPut } = await import("./api.js");
        await apiPut("/api/opui/params/SnoozeUpdate", { value: "1" });
        setHomeView("home");
        await refreshHomeScreen();
      }, "dark"));
    }
  }
}

function actionBtn(label, onClick, variant = "") {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `opui-btn opui-home-overlay-btn${variant ? ` opui-btn--${variant}` : ""}`;
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function setHomeView(view) {
  homeView = view;
  if (lastHome) updateHomeScreen(lastHome);
}

export function bindHomeHeader() {
  document.getElementById("home-pill-update")?.addEventListener("click", () => {
    setHomeView(homeView === "update" ? "home" : "update");
  });
  document.getElementById("home-pill-alerts")?.addEventListener("click", () => {
    setHomeView(homeView === "alerts" ? "home" : "alerts");
  });
}

export function applyLiveStartupBlockers(st) {
  if (!lastHome || !st || st.started) return;
  updateHomeScreen({
    ...lastHome,
    startup_blockers: st.startup_blockers || [],
    ignition: st.ignition,
    can_start: st.can_start,
  });
}

function renderPrimeCard(home) {
  const el = document.getElementById("home-prime");
  if (!el) return;
  el.dataset.loaded = "1";

  // Native layouts/home.py:183-187 shows Notifications[0]["image"] full-width
  // in the left column in place of PrimeWidget.
  if (home.notifications_image) {
    el.innerHTML = `<img class="opui-home-notification-img" src="${escapeHtml(assetUrl(home.notifications_image))}" alt="" />`;
    const img = el.querySelector("img");
    if (img) {
      img.onerror = () => {
        if (lastHome?.notifications_image) renderPrimeCard({ ...lastHome, notifications_image: null });
      };
    }
    return;
  }

  if (home.prime) {
    // Native selfdrive/ui/widgets/prime.py:28-38 uses "✓ SUBSCRIBED" 41 BOLD
    // in #86ff4e and "comma prime" 75 BOLD.
    el.innerHTML = `
      <div class="opui-prime opui-prime--subscribed">
        <div class="opui-prime-check">${escapeHtml(tr("✓ SUBSCRIBED"))}</div>
        <div class="opui-prime-brand">${escapeHtml(tr("comma prime"))}</div>
      </div>`;
    return;
  }

  // Native selfdrive/ui/widgets/prime.py:41-63 uses a "✓" glyph (50px #465bea),
  // "Upgrade Now" 75 BOLD, "PRIME FEATURES:" 41 BOLD.
  el.innerHTML = `
    <div class="opui-prime opui-prime--upsell">
      <h3 class="opui-prime-title">${escapeHtml(tr("Upgrade Now"))}</h3>
      <p class="opui-prime-desc">${escapeHtml(tr("Become a comma prime member at connect.comma.ai"))}</p>
      <div class="opui-prime-features-title">${escapeHtml(tr("PRIME FEATURES:"))}</div>
      <ul class="opui-prime-features">
        ${PRIME_FEATURES.map((f) => `<li><span class="opui-prime-tick">✓</span>${escapeHtml(tr(f))}</li>`).join("")}
      </ul>
    </div>`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Native selfdrive/ui/widgets/setup.py:91-98 and common/time_helpers.py:9-10,41-42.
const MIN_SYSTEM_DATE = Date.parse("2025-02-21T00:00:00Z");
const MAX_SYSTEM_DATE = Date.parse("2035-01-01T00:00:00Z");
let pairRefreshTimer = null;
let pairPollTimer = null;

function systemTimeValid(deviceNow) {
  return deviceNow > MIN_SYSTEM_DATE && deviceNow < MAX_SYSTEM_DATE;
}

function ensurePairingDialog() {
  let dlg = document.getElementById("opui-pairing-dialog");
  if (dlg) return dlg;
  dlg = document.createElement("dialog");
  dlg.id = "opui-pairing-dialog";
  dlg.className = "opui-dialog opui-pairing-dialog";
  dlg.innerHTML = `
    <div id="opui-pairing-content"></div>
    <button type="button" id="opui-pairing-close" class="opui-pairing-close" aria-label="Close"></button>`;
  (document.getElementById("app") || document.body).appendChild(dlg);
  dlg.querySelector("#opui-pairing-close").addEventListener("click", closePairingDialog);
  return dlg;
}

function closePairingDialog() {
  const dlg = document.getElementById("opui-pairing-dialog");
  if (dlg) {
    if (dlg.open) dlg.close();
    dlg.hidden = true;
  }
  if (pairRefreshTimer) { clearInterval(pairRefreshTimer); pairRefreshTimer = null; }
  if (pairPollTimer) { clearInterval(pairPollTimer); pairPollTimer = null; }
}

function showPairingAlert(message) {
  const dlg = ensurePairingDialog();
  dlg.classList.add("opui-pairing-dialog--alert");
  dlg.querySelector("#opui-pairing-close").hidden = true;
  dlg.querySelector("#opui-pairing-content").innerHTML = `
    <p class="opui-pairing-alert-text">${escapeHtml(message)}</p>
    <div class="opui-pairing-alert-actions">
      <button type="button" id="opui-pairing-ok" class="opui-btn opui-btn--primary">${escapeHtml(tr("OK"))}</button>
    </div>`;
  dlg.querySelector("#opui-pairing-ok").addEventListener("click", closePairingDialog, { once: true });
  dlg.hidden = false;
  if (!dlg.open) dlg.showModal();
}

function renderPairingDialog(data) {
  // Native selfdrive/ui/widgets/pairing_dialog.py:46-115.
  const dlg = ensurePairingDialog();
  dlg.classList.remove("opui-pairing-dialog--alert");
  dlg.querySelector("#opui-pairing-close").hidden = false;
  dlg.querySelector("#opui-pairing-content").innerHTML = `
    <h2 class="opui-pairing-title">${escapeHtml(tr("Pair your device to your comma account"))}</h2>
    <div class="opui-pairing-body">
      <ol class="opui-pairing-instructions">
        <li>${escapeHtml(tr("Go to https://connect.comma.ai on your phone"))}</li>
        <li>${escapeHtml(tr('Click "add new device" and scan the QR code on the right'))}</li>
        <li>${escapeHtml(tr("Bookmark connect.comma.ai to your home screen to use it like an app"))}</li>
      </ol>
      <div class="opui-pairing-qr">
        ${data.qr_data_url
          ? `<img src="${escapeHtml(data.qr_data_url)}" alt="Pairing QR code" />`
          : `<p class="opui-pairing-url">${escapeHtml(data.url || "")}</p>`}
      </div>
    </div>`;
  dlg.hidden = false;
  if (!dlg.open) dlg.showModal();
}

async function startPairDevice() {
  try {
    // Read the device's HTTP Date header so the clock check mirrors
    // system_time_valid() even when WebUI is viewed from a remote browser.
    const resp = await fetch("/api/opui/device/pair");
    const deviceNow = Date.parse(resp.headers.get("Date") || "") || Date.now();
    if (!systemTimeValid(deviceNow)) {
      showPairingAlert(tr("Please connect to Wi-Fi to complete initial pairing"));
      return;
    }
    const data = await resp.json();
    if (!data?.ok) {
      showPairingAlert(data?.error || tr("Please connect to Wi-Fi to complete initial pairing"));
      return;
    }
    renderPairingDialog(data);
    if (pairRefreshTimer) clearInterval(pairRefreshTimer);
    if (pairPollTimer) clearInterval(pairPollTimer);
    // Native PairingDialog.QR_REFRESH_INTERVAL = 300s.
    pairRefreshTimer = setInterval(async () => {
      try {
        const r = await apiGet("/api/opui/device/pair");
        if (r?.ok && document.getElementById("opui-pairing-dialog")?.open) renderPairingDialog(r);
      } catch (_) { /* keep previous QR */ }
    }, 300000);
    // Native PairingDialog._update_state: close once Paired.
    pairPollTimer = setInterval(async () => {
      try {
        const h = await apiGet("/api/opui/home");
        if (h?.paired) {
          closePairingDialog();
          refreshHomeScreen();
        }
      } catch (_) { /* retry */ }
    }, 5000);
  } catch (_) {
    showPairingAlert(tr("Please connect to Wi-Fi to complete initial pairing"));
  }
}

function renderSetupCard(home) {
  const el = document.getElementById("home-setup");
  if (!el) return;
  el.dataset.loaded = "1";

  // Native selfdrive/ui/widgets/setup.py:27-31: pairing takes priority over
  // HideFirehosePrompt; a hidden firehose prompt must never blank an unpaired card.
  if (!home.paired) {
    el.innerHTML = `
      <div class="opui-setup-card">
        <h3 class="opui-setup-title">${escapeHtml(tr("Finish Setup"))}</h3>
        <p class="opui-setup-desc">${escapeHtml(tr("Pair your device with comma connect (connect.comma.ai) and claim your comma prime offer."))}</p>
        <button type="button" class="opui-btn opui-btn--primary opui-setup-btn" id="btn-pair-device">${escapeHtml(tr("Pair device"))}</button>
      </div>`;
    // Native selfdrive/ui/widgets/setup.py:91-98: check system time validity
    // before opening PairingDialog, otherwise show the Wi-Fi alert_dialog.
    document.getElementById("btn-pair-device")?.addEventListener("click", startPairDevice);
    return;
  }

  if (home.hide_firehose_prompt) {
    el.innerHTML = "";
    return;
  }

  // Native selfdrive/ui/widgets/setup.py:58-89: "Firehose Mode" MEDIUM 64
  // flanked by two 64x64 icons/fire.png, desc 40, Open button 112 high.
  const fireIcon = assetUrl("icons/fire.png");
  el.innerHTML = `
    <div class="opui-setup-card opui-setup-card--firehose">
      <h3 class="opui-setup-title opui-setup-title--firehose">
        <img class="opui-setup-firehose-icon" src="${fireIcon}" alt="" />
        ${escapeHtml(tr("Firehose Mode"))}
        <img class="opui-setup-firehose-icon" src="${fireIcon}" alt="" />
      </h3>
      <p class="opui-setup-desc">${escapeHtml(tr("Maximize your training data uploads to improve openpilot's driving models."))}</p>
      <button type="button" class="opui-btn opui-btn--primary opui-setup-btn" id="btn-open-firehose">${escapeHtml(tr("Open"))}</button>
    </div>`;
  // Native main.py:106 -> PanelType.FIREHOSE opens the Cloud panel on its
  // "firehose" page (sunnypilot/layouts/settings/settings.py:176-181).
  document.getElementById("btn-open-firehose")?.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("opui:open-settings", {
      detail: { panel: "sunnylink", page: "firehose" },
    }));
  }, { once: true });
}
