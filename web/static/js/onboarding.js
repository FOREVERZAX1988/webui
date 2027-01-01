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
    ["onboarding-training-back", "Back"],
    ["onboarding-decline-back", "Back"],
    ["onboarding-uninstall", "Decline, uninstall sunnypilot"],
  ];
  for (const [id, key] of map) {
    const el = document.getElementById(id);
    if (el) el.textContent = tr(key);
  }
  const training = document.getElementById("onboarding-training");
  if (training && !training.hidden) renderTrainingStep();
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
  // Honour the inline Yes/No choice when the user made one; the Skip path was
  // removed to match native TrainingGuideSP (no skip button).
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

function setRect(el, rect) {
  if (!el || !rect) return;
  el.style.left = `${rect[0]}px`;
  el.style.top = `${rect[1]}px`;
  el.style.width = `${rect[2]}px`;
  if (rect[3]) el.style.height = `${rect[3]}px`;
}

// Native layouts/training_guide.py:129-166 draw_distracted_screen() redraws the
// device screen inside photo_alert.png as a live onroad distracted alert.
// Canvas is positioned at x=1350, so native x coordinates are offset by -1350.
function drawDistractedOverlay(canvas, photoImg) {
  if (!canvas || !photoImg?.complete || !photoImg.naturalWidth) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const OX = 1350;
  const screen = [1542 - OX, 388, 465, 235];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(screen[0], screen[1]);
  ctx.scale(screen[2] / 2160, screen[3] / 1080);

  // Engaged green border + road crop from the photo.
  ctx.fillStyle = "#167f40";
  ctx.fillRect(0, 0, 2160, 1080);
  const content = [30, 30, 2100, 1020];
  ctx.drawImage(photoImg, 80, 720, 650, 325, content[0], content[1], content[2], content[3]);

  // Set-speed box (hud_renderer.py:112-150).
  const box = [content[0] + 60, content[1] + 45, 172, 204];
  ctx.beginPath();
  ctx.roundRect(box[0], box[1], box[2], box[3], 30);
  ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.294)";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#80d8a6";
  ctx.font = "600 40px Inter, "OpFont", "NotoSansThai", sans-serif";
  ctx.fillText(tr("MAX"), box[0] + box[2] / 2, box[1] + 27 + 40);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 90px Inter, "OpFont", "NotoSansThai", sans-serif";
  ctx.fillText("70", box[0] + box[2] / 2, box[1] + 77 + 90);

  // Current speed + unit (hud_renderer.py:156-163).
  ctx.textBaseline = "middle";
  ctx.font = "700 176px Inter, "OpFont", "NotoSansThai", sans-serif";
  ctx.fillText("70", content[0] + content[2] / 2, 180);
  ctx.fillStyle = "rgba(255, 255, 255, 0.784)";
  ctx.font = "500 66px Inter, "OpFont", "NotoSansThai", sans-serif";
  ctx.fillText(tr("mph"), content[0] + content[2] / 2, 290);

  // Mid-size userPrompt alert (alert_renderer.py:17-29,180-200).
  const alertH = 420;
  const alert = [content[0] + 40, content[1] + content[3] - alertH + 40,
    content[2] - 80, alertH - 80];
  ctx.beginPath();
  ctx.roundRect(alert[0], alert[1], alert[2], alert[3], 30);
  ctx.fillStyle = "rgba(218, 111, 37, 0.945)";
  ctx.fill();
  let y = alert[1] + 60;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 88px Inter, "OpFont", "NotoSansThai", sans-serif";
  ctx.fillText(tr("Pay Attention"), alert[0] + alert[2] / 2, y + 88);
  y += 88 + 45;
  ctx.font = "400 66px Inter, "OpFont", "NotoSansThai", sans-serif";
  ctx.fillText(tr("Driver Distracted"), alert[0] + alert[2] / 2, y + 66);
  ctx.restore();
}

// Native sunnypilot/layouts/training_guide.py:55-89 MadsStatusStep cards.
function renderMadsCards(container, cards) {
  container.replaceChildren();
  const panel = document.createElement("div");
  panel.className = "opui-onboarding-mads-panel";
  for (const [idx, card] of (cards || []).entries()) {
    const el = document.createElement("div");
    el.className = "opui-onboarding-mads-card";
    el.style.setProperty("--mads-color", card.color || "#fff");
    el.style.top = `${80 + idx * 320}px`;
    el.addEventListener("click", () => onTrainingAction("next"));
    const photo = document.createElement("div");
    photo.className = "opui-onboarding-mads-photo";
    photo.style.backgroundImage = `url("${assetUrl("selfdrive/assets/training/photo_path.png")}")`;
    const banner = document.createElement("div");
    banner.className = "opui-onboarding-mads-banner";
    banner.textContent = tr(card.label);
    el.append(photo, banner);
    panel.appendChild(el);
  }
  container.appendChild(panel);
}

function renderTrainingStep() {
  const data = TRAINING_STEPS[trainingStep];
  if (!data) return;

  const region = document.getElementById("onboarding-training");
  const stage = document.getElementById("onboarding-training-stage");
  const copy = document.getElementById("onboarding-training-copy");
  const badge = document.getElementById("onboarding-training-badge");
  const icon = document.getElementById("onboarding-training-icon");
  const titleEl = document.getElementById("onboarding-training-title");
  const bodyEl = document.getElementById("onboarding-training-body");
  const promptEl = document.getElementById("onboarding-training-prompt");
  const img = document.getElementById("onboarding-training-img");
  const mads = document.getElementById("onboarding-training-mads");
  const overlay = document.getElementById("onboarding-training-overlay");
  const nextBtn = document.getElementById("onboarding-training-next");
  const tap = document.getElementById("onboarding-training-tap");
  const guides = document.getElementById("onboarding-training-guides");
  const backBtn = document.getElementById("onboarding-training-back");
  const bar = document.getElementById("onboarding-training-progress");
  const progressWrap = document.getElementById("onboarding-training-progress-wrap");

  region.className = `opui-training-step--${data.kind}`;
  if (stage) stage.style.background = data.bg || "#000000";
  if (copy) copy.hidden = false;

  // Title / body / badge / icon / prompt — native coordinates from
  // layouts/training_guide.py:284-296,307-359,375-378 and
  // sunnypilot/layouts/training_guide.py:94-104.
  if (badge) {
    badge.hidden = true;
    badge.textContent = "";
    badge.style.cssText = "";
  }
  if (icon) {
    icon.hidden = true;
    icon.removeAttribute("src");
    icon.style.cssText = "";
  }
  if (titleEl) {
    titleEl.textContent = tr(data.title);
    titleEl.style.cssText = "";
  }
  if (promptEl) {
    promptEl.hidden = !data.prompt;
    promptEl.textContent = data.prompt ? tr(data.prompt) : "";
  }
  if (bodyEl) {
    bodyEl.replaceChildren();
    bodyEl.classList.remove("opui-training-checklist");
    bodyEl.style.cssText = "";
    const lines = data.items || data.body || [];
    for (const [idx, line] of lines.entries()) {
      const p = document.createElement("p");
      p.textContent = tr(line);
      // Native training_guide.py:149 underlines the second body line of step 1.
      if (idx === data.underlineLine) p.classList.add("opui-onboarding-underline");
      // Native training_guide.py:169 marks "Tap the lead car indicator" bold.
      if (idx === data.boldLine) p.classList.add("opui-onboarding-bold");
      if (data.kind === "section") p.style.marginBottom = `${data.paragraphGap || 0}px`;
      bodyEl.appendChild(p);
    }
  }

  if (data.kind === "hero") {
    if (titleEl) setRect(titleEl, [112, 112, 1180, 0]);
    const titleH = titleEl?.offsetHeight || 98;
    if (bodyEl) {
      bodyEl.style.left = "112px";
      bodyEl.style.top = `${112 + titleH + 52}px`;
      bodyEl.style.width = "1440px";
    }
    if (promptEl) promptEl.hidden = true;
  } else if (data.kind === "section") {
    if (typeof data.badge === "string" && /^\d+$/.test(data.badge)) {
      if (badge) {
        badge.hidden = false;
        badge.textContent = data.badge;
        badge.style.left = "112px";
        badge.style.top = "112px";
      }
    } else if (data.icon) {
      if (icon) {
        icon.hidden = false;
        icon.src = assetUrl(data.icon);
        icon.style.left = "112px";
        icon.style.top = "112px";
      }
    }
    if (titleEl) setRect(titleEl, [288, 127, 1440, 0]);
    if (bodyEl) {
      bodyEl.style.left = "112px";
      bodyEl.style.top = "294px";
      bodyEl.style.width = "1640px";
    }
    if (promptEl) promptEl.hidden = true;
  } else if (data.kind === "checklist") {
    if (titleEl) setRect(titleEl, [112, 112, 1440, 0]);
    const titleH = titleEl?.offsetHeight || 98;
    if (bodyEl) {
      bodyEl.replaceChildren();
      bodyEl.classList.add("opui-training-checklist");
      bodyEl.style.left = "112px";
      bodyEl.style.top = `${112 + titleH + 99}px`;
      bodyEl.style.width = "1440px";
      for (const [idx, line] of lines.entries()) {
        const row = document.createElement("div");
        row.className = "opui-training-check-row";
        const mark = document.createElement("img");
        mark.className = "opui-training-check-mark";
        mark.src = assetUrl(data.mark);
        const span = document.createElement("span");
        span.textContent = tr(line);
        row.append(mark, span);
        bodyEl.appendChild(row);
      }
    }
    if (promptEl) promptEl.hidden = true;
  } else {
    // photo / mads / record
    const titleLines = Math.max(1, Math.round((titleEl?.offsetHeight || 98) / 98));
    if (icon && data.icon) {
      icon.hidden = false;
      icon.src = assetUrl(data.icon);
      icon.style.left = "112px";
      icon.style.top = `${112 + (titleLines - 1) * 25}px`;
    }
    if (titleEl) setRect(titleEl, [308, 136 - (titleLines - 1) * 23, 930, 0]);
    if (bodyEl) {
      bodyEl.style.left = "112px";
      bodyEl.style.top = `${307 + (titleLines - 1) * 50}px`;
      bodyEl.style.width = "1126px";
    }
    if (promptEl) {
      promptEl.style.left = "112px";
      promptEl.style.top = "894px";
      promptEl.style.width = "1126px";
    }
  }

  // Image placement: hero fills the full 2160x1080; photo/record fill the
  // 810x1080 right column; section/checklist/mads hide it (mads has its own panel).
  if (img) {
    img.classList.toggle("opui-onboarding-training-img--hero", data.kind === "hero");
    if (data.kind === "hero" || data.kind === "photo" || data.kind === "record") {
      img.hidden = false;
      img.src = assetUrl(data.photo);
    } else {
      img.hidden = true;
      img.removeAttribute("src");
    }
  }
  if (mads) {
    mads.hidden = data.kind !== "mads";
    if (data.kind === "mads") renderMadsCards(mads, data.statusCards);
  }
  if (overlay) {
    overlay.hidden = !data.distractedOverlay;
    if (data.distractedOverlay) {
      const draw = () => drawDistractedOverlay(overlay, img);
      if (img?.complete) draw();
      else if (img) img.onload = draw;
    }
  }

  // Right chevron column (NEXT_RECT) and exact native TapArea rectangles.
  if (nextBtn) {
    nextBtn.hidden = !data.nextColor;
    if (data.nextColor) {
      setRect(nextBtn, [1840, 0, 320, 1080]);
      nextBtn.style.background = data.nextColor;
    }
  }
  if (tap) {
    const showTap = data.tapRect && data.tapRect[0] !== 1840;
    tap.hidden = !showTap;
    if (showTap) setRect(tap, data.tapRect);
  }

  // Native GuideButtons (Begin Training / No / Yes / Restart / Finish Training).
  if (guides) {
    guides.replaceChildren();
    for (const btn of data.buttons || []) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "opui-training-guide-btn";
      el.textContent = tr(btn.label);
      setRect(el, btn.rect);
      el.style.background = btn.color || "#ffffff";
      el.style.color = btn.textColor || "#000000";
      el.addEventListener("click", () => onTrainingAction(btn.action));
      guides.appendChild(el);
    }
  }

  // Native BackButton at BACK_RECT (0,980,220,80), visible when step > 0.
  if (backBtn) {
    backBtn.hidden = trainingStep === 0;
    if (trainingStep > 0) backBtn.textContent = tr("Back");
  }

  // Native training_guide.py:542-546: progress bar only for 0 < step < last,
  // width = step/(len-1) * 2160, height 20, color (70,91,234).
  const showProgress = trainingStep > 0 && trainingStep < TRAINING_STEPS.length - 1;
  if (progressWrap) progressWrap.hidden = !showProgress;
  if (bar) bar.style.width = `${Math.round((trainingStep / (TRAINING_STEPS.length - 1)) * 2160)}px`;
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
  if (!region || region.dataset.bound) return;
  region.dataset.bound = "1";

  document.getElementById("onboarding-training-next")?.addEventListener("click", () => onTrainingAction("next"));
  const tap = document.getElementById("onboarding-training-tap");
  tap?.addEventListener("click", () => {
    const data = TRAINING_STEPS[trainingStep];
    if (data?.tapRect && data.tapRect[0] !== 1840) onTrainingAction("next");
  });
  document.getElementById("onboarding-training-back")?.addEventListener("click", () => {
    if (trainingStep > 0) {
      trainingStep -= 1;
      renderTrainingStep();
    }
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
    // Native layouts/onboarding.py:73-75 also calls gui_app.request_close().
    closeOnboardingDialog();
  });
}
