"""Device panel extras: calibration summary, languages, regulatory HTML."""

from __future__ import annotations

import json
import math
import os
from pathlib import Path
from typing import Any

from webui.server.bridge.headless_util import is_headless_mode
from webui.server.bridge.qr_data_url import qr_data_url as _qr_data_url

# Chestnut expansion-board status snapshot, refreshed by the state hub loop.
_chestnut_cache: dict[str, Any] | None = None
_chestnut_lock = __import__("threading").Lock()


def set_chestnut_snapshot(sm: Any) -> None:
  """Stash a lightweight chestnutState summary from the live SubMaster."""
  global _chestnut_cache
  try:
    if not sm.valid.get("chestnutState"):
      return
    cs = sm["chestnutState"]
    snapshot = {
      "present": True,
      "temp_c": round(float(cs.tempC), 1),
      "power_draw_w": round(float(cs.powerDrawW), 1),
      "power_limit_w": round(float(cs.powerLimitW), 1),
      "gpu_usage_percent": int(cs.gpuUsagePercent),
      "fan_speed_rpm": int(cs.fanSpeedRpm),
      "supply_voltage_mv": int(cs.supplyVoltage),
      "supply_current_ma": int(cs.supplyCurrent),
      "supply_fault": bool(cs.supplyFault),
    }
  except Exception:
    return
  with _chestnut_lock:
    _chestnut_cache = snapshot


def chestnut_snapshot() -> dict[str, Any]:
  with _chestnut_lock:
    return dict(_chestnut_cache) if _chestnut_cache else {"present": False}

# Fallback when languages.json is unavailable (codes match openpilot GUI).
LANGUAGES = [
  ("en", "English"),
  ("zh-CHS", "中文（简体）"),
  ("de", "Deutsch"),
  ("es", "Español"),
  ("fr", "Français"),
  ("ja", "日本語"),
  ("ko", "한국어"),
  ("pt-BR", "Português"),
  ("th", "ไทย"),
  ("tr", "Türkçe"),
]


def _languages_json_path() -> Path | None:
  candidates = [
    Path(__file__).resolve().parents[3] / "openpilot" / "selfdrive" / "ui" / "translations" / "languages.json",
    Path(__file__).resolve().parents[4] / "openpilot" / "selfdrive" / "ui" / "translations" / "languages.json",
  ]
  for c in candidates:
    if c.is_file():
      return c
  return None


def _language_options() -> list[dict[str, str]]:
  path = _languages_json_path()
  if path:
    try:
      data = json.loads(path.read_text(encoding="utf-8"))
      return [{"id": code, "label": name} for name, code in data.items()]
    except Exception:
      pass
  return [{"id": k, "label": v} for k, v in LANGUAGES]


def _normalize_lang_id(lang: str) -> str:
  lang = (lang or "en").strip().removeprefix("main_")
  aliases = {
    "main": "en",
    "zh": "zh-CHS",
    "pt": "pt-BR",
  }
  return aliases.get(lang, lang)


def _fcc_path() -> Path | None:
  candidates = [
    Path(__file__).resolve().parents[3] / "openpilot" / "selfdrive" / "assets" / "offroad" / "fcc.html",
    Path(__file__).resolve().parents[4] / "openpilot" / "selfdrive" / "assets" / "offroad" / "fcc.html",
  ]
  for c in candidates:
    if c.is_file():
      return c
  return None


def _read_calibration_extra(p) -> dict[str, Any]:
  """Mirror openpilot selfdrive/ui/layouts/settings/device.py _update_calib_description."""
  cal: dict[str, Any] = {
    "has_mount_angles": False,
    "lag_perc": None,
    "torque_applicable": False,
    "torque_perc": None,
  }
  try:
    from cereal import log
    import openpilot.cereal.messaging as messaging

    calib_bytes = p.get("CalibrationParams")
    if calib_bytes:
      try:
        calib = messaging.log_from_bytes(calib_bytes, log.Event).extrinsicsCalibration
        if calib.calStatus != log.ExtrinsicsCalibration.Status.uncalibrated:
          cal["has_mount_angles"] = True
          cal["pitch_deg"] = math.degrees(calib.rpyCalib[1])
          cal["yaw_deg"] = math.degrees(calib.rpyCalib[2])
      except Exception:
        pass

    lag_bytes = p.get("LiveDelay")
    if lag_bytes:
      try:
        cal["lag_perc"] = int(messaging.log_from_bytes(lag_bytes, log.Event).lateralDelay.calPerc)
      except Exception:
        pass

    torque_bytes = p.get("LiveTorqueParameters")
    if torque_bytes:
      try:
        torque = messaging.log_from_bytes(torque_bytes, log.Event).lateralTorqueParameters
        if torque.useParams:
          cal["torque_applicable"] = True
          cal["torque_perc"] = int(torque.calPerc)
      except Exception:
        pass
  except Exception:
    pass
  return cal


def regulatory_html() -> dict[str, Any]:
  path = _fcc_path()
  if not path:
    return {"ok": False, "error": "fcc.html not found"}
  try:
    import re
    raw = path.read_text(encoding="utf-8", errors="replace")
    match = re.search(r"<body[^>]*>(.*)</body>", raw, re.I | re.S)
    html = match.group(1).strip() if match else raw
    return {"ok": True, "html": html}
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def _param_text(p, key: str) -> str:
  try:
    value = p.get(key)
  except Exception:
    return ""
  if value is None:
    return ""
  if isinstance(value, (bytes, bytearray)):
    try:
      return bytes(value).decode("utf-8", errors="replace")
    except Exception:
      return ""
  return str(value)


def _always_offroad(p) -> bool:
  """Big UI ui_state.always_offroad: applied or pending request (hardwared applies it)."""
  try:
    return bool(p.get_bool("OffroadMode") or p.get_bool("OffroadModeRequested"))
  except Exception:
    return False


def safe_mode_snapshot(p, *, dev_pc: bool = False) -> tuple[bool, dict[str, Any]]:
  """Mirror Big UI safe_mode_runtime.safe_mode_status for the settings row.

  Returns (is_safe_mode, {active, reason, canEnter, canRestore}).  The reason is
  the same wording the guarded transition uses, so the row and the action
  cannot disagree about when Safe Mode may be toggled.
  """
  fallback = {"active": False, "reason": "", "canEnter": True, "canRestore": False}
  try:
    from openpilot.sunnypilot.common.safe_mode_runtime import is_safe_mode, safe_mode_status
  except Exception:
    try:
      active = bool(p.get_bool("SafeMode"))
    except Exception:
      active = False
    fallback.update({"active": active, "canEnter": not active, "canRestore": active})
    return active, fallback
  try:
    kwargs: dict[str, Any] = {}
    if dev_pc:
      try:
        from webui.dev.mock_runtime import SIM
        started = bool(SIM.get("started"))
        kwargs = {"is_onroad": started, "is_offroad": not started}
      except Exception:
        pass
    status = safe_mode_status(p, **kwargs)
    active = bool(status.get("active", is_safe_mode(p)))
    return active, {
      "active": active,
      "reason": status.get("reason") or "",
      "canEnter": bool(status.get("canEnter")),
      "canRestore": bool(status.get("canRestore")),
    }
  except Exception:
    try:
      active = bool(is_safe_mode(p))
    except Exception:
      active = False
    fallback.update({"active": active, "canEnter": not active, "canRestore": active})
    return active, fallback


def device_extras() -> dict[str, Any]:
  dev_pc = os.environ.get("WEBUI_DEV_PC") == "1"
  try:
    from openpilot.common.params import Params
    p = Params()
    lang = _normalize_lang_id(str(p.get("LanguageSetting") or "en"))
    offroad_mode = p.get_bool("OffroadMode")
    offroad_requested = p.get_bool("OffroadModeRequested")
    always_offroad = bool(offroad_mode or offroad_requested)
    safe_mode, safe_status = safe_mode_snapshot(p, dev_pc=dev_pc)
    pairing_code_set = bool(_param_text(p, "SunnyconfPairingCode").strip())
  except Exception:
    p = None
    lang = "en"
    offroad_mode = False
    offroad_requested = False
    always_offroad = False
    safe_mode = False
    safe_status = {"active": False, "reason": "", "canEnter": True, "canRestore": False}
    pairing_code_set = False

  if dev_pc:
    try:
      driver_view_enabled = p.get_bool("IsDriverViewEnabled") if p is not None else False
      onroad_preview = p.get_bool("IsOnroadPreview") if p is not None else False
    except Exception:
      driver_view_enabled = False
      onroad_preview = False
    return {
      "ok": True,
      "calibration": {
        "has_mount_angles": True,
        "pitch_deg": 1.2,
        "yaw_deg": -0.5,
        "lag_perc": 100,
        "torque_applicable": True,
        "torque_perc": 85,
      },
      "languages": _language_options(),
      "current_language": _normalize_lang_id(lang),
      "driver_camera_available": True,
      "offroad_mode": offroad_mode,
      "offroad_requested": offroad_requested,
      "always_offroad": always_offroad,
      "dev_pc": True,
      "headless": is_headless_mode(),
      "driver_view_enabled": driver_view_enabled,
      "onroad_preview": onroad_preview,
      "chestnut": chestnut_snapshot(),
      "safe_mode": safe_mode,
      "safe_mode_status": safe_status,
      "pairing_code_set": pairing_code_set,
    }
  try:
    from openpilot.common.params import Params

    p = Params()
    cal = _read_calibration_extra(p)
    lang = _normalize_lang_id(str(p.get("LanguageSetting") or "en"))
    return {
      "ok": True,
      "calibration": cal,
      "languages": _language_options(),
      "current_language": lang,
      "driver_camera_available": True,
      "offroad_mode": p.get_bool("OffroadMode"),
      "offroad_requested": p.get_bool("OffroadModeRequested"),
      "always_offroad": _always_offroad(p),
      "headless": is_headless_mode(),
      "driver_view_enabled": p.get_bool("IsDriverViewEnabled"),
      "onroad_preview": p.get_bool("IsOnroadPreview"),
      "chestnut": chestnut_snapshot(),
      "safe_mode": safe_mode,
      "safe_mode_status": safe_status,
      "pairing_code_set": pairing_code_set,
    }
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def set_language(lang_id: str) -> dict[str, Any]:
  lang_id = _normalize_lang_id(lang_id)
  valid = {opt["id"] for opt in _language_options()}
  if lang_id not in valid:
    return {"ok": False, "error": f"unsupported language: {lang_id}"}
  try:
    from openpilot.common.params import Params
    Params().put("LanguageSetting", lang_id, block=True)
    return {"ok": True, "language": lang_id}
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def driver_view_status() -> dict[str, Any]:
  try:
    from openpilot.common.params import Params
    p = Params()
    return {
      "ok": True,
      "driver_view_enabled": p.get_bool("IsDriverViewEnabled"),
      "headless": is_headless_mode(),
    }
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def set_driver_view(enabled: bool) -> dict[str, Any]:
  try:
    from webui.server.bridge.offroad_guard import require_offroad
    blocked = require_offroad()
    if blocked:
      return blocked
    from openpilot.common.params import Params
    p = Params()
    p.put_bool("IsDriverViewEnabled", bool(enabled), block=True)
    return {
      "ok": True,
      "driver_view_enabled": p.get_bool("IsDriverViewEnabled"),
      "headless": is_headless_mode(),
    }
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def device_pair_url() -> dict[str, Any]:
  """Mirror PairingDialog QR URL (connect.comma.ai)."""
  try:
    if os.environ.get("WEBUI_DEV_PC") == "1":
      url = "https://connect.comma.ai/?pair=dev-preview"
      return {"ok": True, "url": url, "qr_data_url": _qr_data_url(url), "dev_pc": True}

    from openpilot.common.api import Api
    from openpilot.common.params import Params

    dongle_id = Params().get("DongleId") or ""
    token = Api(dongle_id).get_token({"pair": True})
    url = f"https://connect.comma.ai/?pair={token}"
    return {"ok": True, "url": url, "qr_data_url": _qr_data_url(url)}
  except Exception as exc:
    return {"ok": False, "error": str(exc)}
