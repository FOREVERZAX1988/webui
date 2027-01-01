/** Offroad onboarding — terms, sunnylink consent, training. */

import { tr } from "./i18n.js?v=4";
import { apiGet, apiPut } from "./api.js";
import { TRAINING_STEPS } from "./training_steps.js";

let bound = false;
let sunnylinkWarnStep = false;

const SUNNYLINK_STEP0_DESC = (
  "sunnylink enables secured remote access to your comma device from anywhere, "
  + "including settings management, remote monitoring, real-time dashboard, etc."
);

const SUNNYLINK_STEP1_DESC = (
  "sunnylink is designed to be enabled as part of sunnypilot's core functionality. "
  + "If sunnylink is disabled, features such as settings management, remote monitoring, "
  + "real-time dashboards will be unavailable."
);

function syncOnboardingI18n() {
  const welcome = document.getElementById("onboarding-welcome-title");
  const termsDesc = document.getElementById("onboarding-terms-desc");
  const declineText = document.getElementById("onboarding-decline-text");
  const sunnyTitle = document.getElementById("onboarding-sunnylink-title");
  const sunnyDesc = document.getElementById("onboarding-sunnylink-desc");
  const sunnyWarn = document.getElementById("onboarding-sunnylink-warn-desc");
  if (welcome) welcome.textContent = tr("Welcome to sunnypilot");
  if (termsDesc) {
    termsDesc.textContent = tr(
      "You must accept the Terms of Service to use sunnypilot. Read the latest terms at https://sunnypilot.ai/terms before continuing.",
    );
  }
  if (declineText) {
    declineText.textContent = tr("You must accept the Terms of Service in order to use sunnypilot.");
  }
  if (sunnyTitle) sunnyTitle.textContent = tr("sunnylink");
  if (sunnyDesc) sunnyDesc.textContent = tr(SUNNYLINK_STEP0_DESC);
  if (sunnyWarn) sunnyWarn.textContent = tr(SUNNYLINK_STEP1_DESC);
  const map = [
    ["onboarding-decline-btn", "Decline"],
    ["onboarding-accept", "Agree"],
    ["onboarding-sunnylink-decline", "Disable"],
    ["onboarding-sunnylink-accept", "Enable"],
    ["onboarding-sunnylink-back", "Back"],
    ["onboarding-sunnylink-disable-confirm", "Disable"],
    ["onboarding-training-skip", "Skip"],
    ["onboarding-training-back", "Back"],
    ["onboarding-training-restart", "Restart"],
    ["onboarding-decline-back", "Back"],
    ["onboarding-uninstall", "Decline, uninstall sunnypilot"],
  ];
  for (const [id, key] of map) {
    const el = document.getElementById(id);
    if (el) el.textContent = tr(key);
  }
}

function showSunnylinkOnboardingStep(step) {
  sunnylinkWarnStep = step === 1;
  const step0 = document.getElementById("onboarding-sunnylink-step0");
  const step1 = document.getElementById("onboarding-sunnylink-step1");
  if (step0) step0.hidden = sunnylinkWarnStep;
  if (step1) step1.hidden = !sunnylinkWarnStep;
}

export async function fetchOnboardingStatus() {
  try {
    const data = await apiGet("/api/opui/onboarding");
    if (data?.ok) return data;
  } catch (_) { /* fall through */ }
  return {
    ok: true,
    completed: true,
    terms_accepted: true,
    sunnylink_consent_done: true,
    training_completed: true,
  };
}

export async function reopenOnboarding(phase) {
  const dlg = document.getElementById("onboarding-dialog");
  if (!dlg) return false;

  syncOnboardingI18n();
  const status = await fetchOnboardingStatus();
  const step = phase || status.phase || "terms";
  if (step === "done" && status.completed) return false;

  showOnboardingStep(step === "done" ? (status.phase || "terms") : step);
  // A <dialog hidden> opened with showModal() enters the top layer and its
  // backdrop swallows every pointer event while display:none makes it invisible.
  // Always clear hidden before showing, and restore it on close.
  dlg.hidden = false;
  if (!dlg.open) dlg.showModal();
  return true;
}

function closeOnboardingDialog() {
  const dlg = document.getElementById("onboarding-dialog");
  if (!dlg) return;
  if (dlg.open) dlg.close();
  dlg.hidden = true;
}

export async function initOnboarding() {
  if (bound) return;
  bound = true;

  const dlg = document.getElementById("onboarding-dialog");
  if (!dlg) return;

  const status = await fetchOnboardingStatus();
  if (status.completed) return;

  await reopenOnboarding(status.phase || "terms");
}

function showOnboardingStep(phase) {
  const terms = document.getElementById("onboarding-terms");
  const sunnylink = document.getElementById("onboarding-sunnylink");
  const training = document.getElementById("onboarding-training");
  const decline = document.getElementById("onboarding-decline");
  if (!terms || !training || !decline) return;

  terms.hidden = phase !== "terms";
  if (sunnylink) sunnylink.hidden = phase !== "sunnylink";
  training.hidden = phase !== "training";
  decline.hidden = phase !== "decline";

  if (phase === "sunnylink") {
    showSunnylinkOnboardingStep(0);
  }
  if (phase === "training") {
    // Replays always start at step 1, matching BIG UI TrainingGuide._restart.
    // bindTrainingNav() is one-shot (event listeners), so reset here on every
    // entry, not inside it.
    trainingStep = 0;
    recordFrontChoice = null;
    bindTrainingNav();
    renderTrainingStep();
  }
}

// Mirrors sunnypilot BIG UI training_guide.py: interactive 20-step guide. The
// driver-camera data-sharing choice is made inline at the "Improve Driver
// Monitoring" step (step 10), matching the native Yes/No buttons, instead of a
// post-hoc prompt.
let trainingStep = 0;
let recordFrontChoice = null;

async function finishTraining() {
  // Honour the inline Yes/No choice when the user made one, else keep the
  // current param untouched (skip path).
  if (recordFrontChoice !== null) {
    await apiPut("/api/opui/params/RecordFront", {
      value: recordFrontChoice ? "1" : "0",
      needs_cycle: true,
    });
  }
  await apiPut("/api/opui/onboarding/complete", { phase: "training" });
  closeOnboardingDialog();
}

function assetUrl(path) {
  return `/api/opui/assets/${String(path).replace(/^\/+/, "")}`;
}

function renderTrainingStep() {
  const data = TRAINING_STEPS[trainingStep];
  if (!data) return;

  const img = document.getElementById("onboarding-training-img");
  const bar = document.getElementById("onboarding-training-progress");
  const stepEl = document.getElementById("onboarding-training-step");
  const titleEl = document.getElementById("onboarding-training-title");
  const bodyEl = document.getElementById("onboarding-training-body");
  const copyEl = document.getElementById("onboarding-training-copy");
  const actions = document.getElementById("onboarding-training-actions");
  const backBtn = document.getElementById("onboarding-training-back");
  const restartBtn = document.getElementById("onboarding-training-restart");
  const skipBtn = document.getElementById("onboarding-training-skip");

  // image: hero uses its background, section/checklist use an icon (hide image),
  // photo/record show the photo.
  if (img) {
    if (data.kind === "mads") {
      img.hidden = true;
    } else if (data.photo) {
      img.src = assetUrl(data.photo);
      img.hidden = false;
    } else if (data.icon) {
      img.src = assetUrl(data.icon);
      img.hidden = false;
    } else {
      img.hidden = true;
    }
  }
  if (titleEl) titleEl.textContent = tr(data.title);
  if (bodyEl) {
    bodyEl.replaceChildren();
    if (data.statusCards?.length) {
      const cards = document.createElement("div");
      cards.className = "opui-onboarding-mads-cards";
      cards.addEventListener("click", () => onTrainingAction("next"));
      for (const card of data.statusCards) {
        const el = document.createElement("div");
        el.className = "opui-onboarding-mads-card";
        el.style.setProperty("--mads-color", card.color || "#fff");
        el.textContent = tr(card.label);
        cards.appendChild(el);
      }
      bodyEl.appendChild(cards);
    }
    const lines = data.items || data.body || [];
    for (const line of lines) {
      const p = document.createElement("p");
      p.textContent = tr(line);
      bodyEl.appendChild(p);
    }
    if (data.prompt) {
      const p = document.createElement("p");
      p.className = "opui-onboarding-prompt";
      p.textContent = tr(data.prompt);
      bodyEl.appendChild(p);
    }
  }
  if (copyEl) copyEl.hidden = data.kind === "hero";
  if (bar) bar.style.width = `${Math.round((trainingStep / (TRAINING_STEPS.length - 1)) * 100)}%`;
  if (stepEl) stepEl.textContent = `${trainingStep + 1} / ${TRAINING_STEPS.length}`;
  if (backBtn) backBtn.hidden = trainingStep === 0;
  if (skipBtn) skipBtn.hidden = trainingStep === TRAINING_STEPS.length - 1;
  if (restartBtn) restartBtn.hidden = data.kind !== "hero" || data.buttons?.every((b) => b.action !== "restart");

  if (actions) {
    actions.replaceChildren();
    for (const btn of data.buttons || []) {
      if (btn.action === "restart") continue;  // dedicated Restart button
      const el = document.createElement("button");
      el.type = "button";
      el.className = "opui-btn opui-btn--primary";
      el.textContent = tr(btn.label);
      el.addEventListener("click", () => onTrainingAction(btn.action));
      actions.appendChild(el);
    }
  }
}

async function onTrainingAction(action) {
  if (action === "next") {
    if (trainingStep < TRAINING_STEPS.length - 1) {
      trainingStep += 1;
      renderTrainingStep();
    }
    return;
  }
  if (action === "record_yes" || action === "record_no") {
    recordFrontChoice = action === "record_yes";
    if (trainingStep < TRAINING_STEPS.length - 1) {
      trainingStep += 1;
      renderTrainingStep();
    }
    return;
  }
  if (action === "restart") {
    trainingStep = 0;
    recordFrontChoice = null;
    renderTrainingStep();
    return;
  }
  if (action === "finish") {
    await finishTraining();
  }
}

function bindTrainingNav() {
  const region = document.getElementById("onboarding-training");
  const img = document.getElementById("onboarding-training-img");
  if (!region || !img || region.dataset.bound) return;
  region.dataset.bound = "1";

  // A tap on the photo advances (Big UI's tap targets: path/SET/driver/alert/
  // max-speed/wheel/pedal). The explicit button row covers all steps too.
  img.addEventListener("click", () => {
    const data = TRAINING_STEPS[trainingStep];
    if (data && (data.kind === "photo" || data.kind === "hero")) onTrainingAction("next");
  });

  document.getElementById("onboarding-training-back")?.addEventListener("click", () => {
    if (trainingStep > 0) {
      trainingStep -= 1;
      renderTrainingStep();
    }
  });
  document.getElementById("onboarding-training-restart")?.addEventListener("click", () => onTrainingAction("restart"));
  document.getElementById("onboarding-training-skip")?.addEventListener("click", async () => {
    await finishTraining();
  });
}

async function afterOnboardingStep(res) {
  if (res?.completed) {
    closeOnboardingDialog();
    return;
  }
  showOnboardingStep(res?.phase || "training");
}

export function bindOnboardingDialog() {
  window.addEventListener("opui:language-changed", syncOnboardingI18n);

  document.getElementById("onboarding-accept")?.addEventListener("click", async () => {
    const res = await apiPut("/api/opui/onboarding/accept_terms", {});
    await afterOnboardingStep(res);
  });

  document.getElementById("onboarding-sunnylink-accept")?.addEventListener("click", async () => {
    const res = await apiPut("/api/opui/onboarding/sunnylink", { accept: true });
    await afterOnboardingStep(res);
  });

  document.getElementById("onboarding-sunnylink-decline")?.addEventListener("click", () => {
    showSunnylinkOnboardingStep(1);
  });

  document.getElementById("onboarding-sunnylink-back")?.addEventListener("click", () => {
    showSunnylinkOnboardingStep(0);
  });

  document.getElementById("onboarding-sunnylink-disable-confirm")?.addEventListener("click", async () => {
    const res = await apiPut("/api/opui/onboarding/sunnylink", { accept: false });
    await afterOnboardingStep(res);
  });

  document.getElementById("onboarding-decline-btn")?.addEventListener("click", () => {
    showOnboardingStep("decline");
  });

  document.getElementById("onboarding-decline-back")?.addEventListener("click", () => {
    showOnboardingStep("terms");
  });

  document.getElementById("onboarding-uninstall")?.addEventListener("click", async () => {
    await apiPut("/api/opui/params/DoUninstall", { value: "1" });
  });
}
