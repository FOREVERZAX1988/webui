"""System actions: reboot, updater, sunnylink, calibration."""

from __future__ import annotations

import subprocess
import os
from typing import Any


def _params():
  from openpilot.common.params import Params
  return Params()


def run_action(action: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
  payload = payload or {}
  try:
    p = _params()

    if action == "reboot":
      p.put_bool("DoReboot", True, block=True)
      return {"ok": True, "action": action}

    if action == "shutdown":
      p.put_bool("DoShutdown", True, block=True)
      return {"ok": True, "action": action}

    if action == "uninstall":
      p.put_bool("DoUninstall", True, block=True)
      return {"ok": True, "action": action}

    if action == "reset_calibration":
      from webui.server.bridge.offroad_guard import require_offroad, require_disengaged
      blocked = require_offroad() or require_disengaged()
      if blocked:
        return blocked
      for key in ("CalibrationParams", "LiveTorqueParameters", "LiveParametersV2", "LiveDelay",
                  "ImuCalibrationMatrix", "ImuCalibrationStatus"):
        try:
          p.remove(key)
        except Exception:
          pass
      if p.get_bool("ImuCalibrationEnabled"):
        p.put_bool("ImuCalibrationRequested", True, block=True)
      p.put_bool("OnroadCycleRequested", True, block=True)
      return {"ok": True, "action": action}

    if action == "carrot_tuning_reset":
      from webui.server.bridge.carrot_tuning_api import carrot_reset_all
      return carrot_reset_all()

    if action == "flm_analysis_request":
      from webui.server.bridge.carrot_tuning_api import flm_request_analysis
      return flm_request_analysis()

    if action == "agent_password_reset":
      from webui.server.bridge.developer_api import agent_password_reset
      return agent_password_reset()

    if action == "imu_calibration_start":
      from webui.server.bridge.imu_calibration_api import start_imu_calibration
      return start_imu_calibration()

    if action == "imu_calibration_reset":
      from webui.server.bridge.imu_calibration_api import reset_imu_calibration
      return reset_imu_calibration()

    if action == "reset_all_params":
      try:
        from openpilot.common.hardware import HARDWARE
        p.clear_all()
        HARDWARE.reboot()
      except Exception:
        p.clear_all()
      return {"ok": True, "action": action}

    if action == "pair_device":
      from webui.server.bridge.device_api import device_pair_url
      return device_pair_url()

    if action == "updater_check":
      subprocess.run("pkill -SIGUSR1 -f openpilot.system.updated.updated", shell=True, check=False)
      return {"ok": True, "action": action}

    if action == "updater_download":
      subprocess.run("pkill -SIGHUP -f openpilot.system.updated.updated", shell=True, check=False)
      return {"ok": True, "action": action}

    if action == "updater_install":
      p.put_bool("DoReboot", True, block=True)
      return {"ok": True, "action": action}

    if action == "agnos_install":
      from webui.server.bridge.agnos_api import start_agnos_install
      return start_agnos_install()

    if action == "agnos_reboot":
      from webui.server.bridge.agnos_api import agnos_reboot
      return agnos_reboot()

    if action == "sunnylink_backup":
      p.put_bool("BackupManager_CreateBackup", True, block=True)
      return {"ok": True, "action": action}

    if action == "sunnylink_restore":
      p.put("BackupManager_RestoreVersion", "latest", block=True)
      return {"ok": True, "action": action}

    if action == "models_sync":
      p.put("ModelManager_LastSyncTime", 0, block=True)
      p.put("ModelManager_LastSyncTime_Chestnut", 0, block=True)
      return {"ok": True, "action": action}

    if action == "models_clear_cache":
      p.put_bool("ModelManager_ClearCache", True, block=True)
      return {"ok": True, "action": action}

    if action == "osm_check_updates":
      p.put_bool("OsmDbUpdatesCheck", True, block=True)
      return {"ok": True, "action": action}

    if action == "osm_delete_maps":
      p.put_bool("Mapd_ClearCache", True, block=True)
      return {"ok": True, "action": action}

    if action == "network_set_apn":
      apn = str(payload.get("apn", "")).strip()
      if apn:
        p.put("GsmApn", apn, block=True)
      else:
        p.remove("GsmApn")
      return {"ok": True, "action": action, "apn": apn}

    if action == "models_cancel_download":
      p.remove("ModelManager_DownloadRef")
      return {"ok": True, "action": action}

    if action == "developer_delete_error_log":
      from webui.server.bridge.developer_api import developer_delete_error_log
      return developer_delete_error_log()

    if action == "webrtc_enable":
      p.put_bool("IsLiveStreaming", True, block=True)
      # webrtcd needs manager to spawn it and aiortc to import (~10-15 s).
      # Block here until the stream service actually listens, so the client's
      # first /schema poll succeeds instead of racing the startup window and
      # falling into the wake/retry loop.
      import time as _time
      from webui.server.bridge.stream_health_api import _port_open
      for _ in range(60):
        if _port_open("127.0.0.1", 5001):
          break
        _time.sleep(0.5)
      else:
        return {"ok": False, "action": action, "error": "webrtcd did not start within 30 s"}
      return {"ok": True, "action": action}

    if action == "webrtc_disable":
      p.put_bool("IsLiveStreaming", False, block=True)
      return {"ok": True, "action": action}

    if action == "preview_close":
      # Idempotent close-out for the preview modal's X button: whichever
      # preview the modal showed must land back OFF, and the stream stack is
      # reclaimed right away instead of idling out. Unlike the "onroad_preview"
      # toggle this can never re-enable anything, so modal-close and the
      # device-panel button can both fire it safely.
      kind = str(payload.get("kind", "road"))
      # Reset ONLY the preview params. IsLiveStreaming is shared with sunnylink
      # remote streaming (athenad.py sets it when a remote session starts) --
      # clearing it here would kill a live remote stream mid-session. webrtcd
      # reclaims itself via its own idle teardown (300 s) instead.
      p.put_bool("IsDriverViewEnabled", False, block=True)
      p.put_bool("IsOnroadPreview", False, block=True)
      return {"ok": True, "action": action, "kind": kind}

    if action in ("driver_view_enable", "driver_view_disable"):
      from webui.server.bridge.offroad_guard import require_offroad
      blocked = require_offroad()
      if blocked:
        return blocked
      p.put_bool("IsDriverViewEnabled", action == "driver_view_enable", block=True)
      return {"ok": True, "action": action}

    if action == "onroad_preview":
      is_preview = p.get_bool("IsOnroadPreview")
      # Gate only the transition INTO preview; exiting must stay possible
      # while the preview is active (mirrors the BIG GUI enabled condition).
      if not is_preview:
        from webui.server.bridge.offroad_guard import require_offroad, require_disengaged
        blocked = require_offroad() or require_disengaged()
        if blocked:
          return blocked
      p.put_bool("IsOnroadPreview", not is_preview)
      return {"ok": True, "action": action, "is_preview": not is_preview}

    if action == "bookmark":
      try:
        import openpilot.cereal.messaging as messaging
        pm = messaging.PubMaster(["bookmarkButton"])
        msg = messaging.new_message("bookmarkButton")
        msg.valid = True
        pm.send("bookmarkButton", msg)
        return {"ok": True, "action": action}
      except Exception as exc:
        if os.environ.get("WEBUI_DEV_PC") == "1":
          return {"ok": True, "action": action, "dev_pc": True}
        return {"ok": False, "error": str(exc)}

    if action == "safe_mode":
      from webui.server.bridge.offroad_guard import require_offroad
      blocked = require_offroad()
      if blocked:
        return blocked
      enable = bool(payload.get("enable", False))
      try:
        from openpilot.sunnypilot.common.safe_mode_runtime import SafeModeError, set_safe_mode
      except ImportError:
        # No silent fallback: Safe Mode is a guarded transition, not a bare
        # param write — a direct store write would bypass the safety gate.
        return {"ok": False, "error": "safe mode runtime not available"}
      kwargs: dict[str, Any] = {}
      if os.environ.get("WEBUI_DEV_PC") == "1":
        try:
          from webui.dev.mock_runtime import SIM
          started = bool(SIM.get("started"))
          kwargs = {"is_onroad": started, "is_offroad": not started}
        except Exception:
          pass
      try:
        new_status = set_safe_mode(p, enable, **kwargs)
      except SafeModeError as exc:
        return {"ok": False, "error": str(exc), "reason": str(exc)}
      except Exception as exc:
        return {"ok": False, "error": str(exc)}
      return {
        "ok": True,
        "action": action,
        "safe_mode": bool(new_status.get("active")),
        "safe_mode_status": {
          "active": bool(new_status.get("active")),
          "reason": new_status.get("reason") or "",
          "canEnter": bool(new_status.get("canEnter")),
          "canRestore": bool(new_status.get("canRestore")),
        },
      }

    if action == "dismiss_offroad_alert":
      key = str(payload.get("key", "")).strip()
      if not key:
        return {"ok": False, "error": "key required"}
      try:
        p.remove(key)
      except Exception:
        pass
      return {"ok": True, "action": action, "key": key}

    if action == "set_branch":
      branch = str(payload.get("branch", "")).strip()
      if not branch:
        return {"ok": False, "error": "branch required"}
      p.put("UpdaterTargetBranch", branch, block=True)
      subprocess.run("pkill -SIGUSR1 -f openpilot.system.updated.updated", shell=True, check=False)
      return {"ok": True, "action": action, "branch": branch}

    return {"ok": False, "error": f"unknown action: {action}"}
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def _sort_branches(branches: list[str], git_branch: str) -> list[str]:
  """Match openpilot selfdrive/ui/layouts/settings/software.py branch picker order."""
  ordered = list(branches)
  for b in [git_branch, "devel-staging", "devel", "nightly", "nightly-dev", "master"]:
    if b in ordered:
      ordered.remove(b)
      ordered.insert(0, b)
  return ordered


def software_status(*, started: bool | None = None) -> dict[str, Any]:
  try:
    p = _params()

    def _text(key: str) -> str:
      raw = p.get(key)
      if isinstance(raw, bytes):
        return raw.decode("utf-8", errors="replace")
      return raw or ""

    is_onroad = False
    is_offroad = True
    if started is None:
      try:
        from webui.server.bridge.state_hub import get_started
        hub_started = get_started()
        if hub_started is not None:
          started = hub_started
      except Exception:
        pass
    if started is not None:
      is_onroad = bool(started)
      is_offroad = not is_onroad
    else:
      try:
        import openpilot.cereal.messaging as messaging
        sm = messaging.SubMaster(["deviceState"], poll="deviceState")
        sm.update(300)
        if sm.valid.get("deviceState"):
          is_onroad = bool(sm["deviceState"].started)
          is_offroad = not is_onroad
      except Exception:
        pass

    updater_state = p.get("UpdaterState") or "idle"
    fetch_available = p.get_bool("UpdaterFetchAvailable")
    update_available = p.get_bool("UpdateAvailable")
    failed_count = int(p.get("UpdateFailedCount") or 0)

    download_label = "CHECK"
    download_value = ""
    download_enabled = is_offroad and updater_state == "idle"

    def _epoch_from_param(raw: Any) -> int | None:
      # Params stores naive UTC datetimes; interpreting them with .timestamp()
      # alone would apply the device's local zone (CST here) and skew every
      # "last checked" display by the UTC offset (8 hours on this device).
      if raw is None:
        return None
      try:
        if hasattr(raw, "timestamp"):
          dt = raw
          if dt.tzinfo is None:
            import datetime
            dt = dt.replace(tzinfo=datetime.UTC)
          return int(dt.timestamp())
        if hasattr(raw, "isoformat"):
          import datetime
          dt = raw
          if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.UTC)
          return int(dt.timestamp())
      except Exception:
        return None
      return None

    state_labels = {
      "checking...": "checking...",
      "downloading...": "downloading...",
      "finalizing update...": "finalizing update...",
    }
    if updater_state != "idle":
      download_value = state_labels.get(updater_state, updater_state)
      download_enabled = False
    elif failed_count > 0:
      download_value = "failed to check for update"
      download_label = "CHECK"
    elif fetch_available:
      download_value = "update available"
      download_label = "DOWNLOAD"
    else:
      last_update_epoch = _epoch_from_param(p.get("LastUpdateTime"))
      if not last_update_epoch:
        download_value = "up to date, last checked never"
      else:
        download_value = "up to date, last checked {}"  # formatted client-side
      download_label = "CHECK"

    last_update_raw = p.get("LastUpdateTime")
    if hasattr(last_update_raw, "isoformat"):
      last_update_raw = last_update_raw.isoformat()
    last_update_epoch_out = _epoch_from_param(p.get("LastUpdateTime"))
    if updater_state == "idle" and failed_count == 0 and not fetch_available and last_update_epoch_out:
      download_value = "up to date, last checked {}"

    download_status = "idle"
    if updater_state != "idle":
      download_status = "busy"
    elif failed_count > 0:
      download_status = "failed"
    elif fetch_available:
      download_status = "fetch_available"
    elif last_update_raw:
      download_status = "up_to_date"

    return {
      "ok": True,
      "current": p.get("UpdaterCurrentDescription") or "",
      "current_release_notes": _text("UpdaterCurrentReleaseNotes"),
      "updater_state": updater_state,
      "fetch_available": fetch_available,
      "update_available": update_available,
      "new_description": p.get("UpdaterNewDescription") or "",
      "new_release_notes": _text("UpdaterNewReleaseNotes"),
      "target_branch": p.get("UpdaterTargetBranch") or "",
      "git_branch": p.get("GitBranch") or "",
      "branches": _sort_branches(
        [b for b in (p.get("UpdaterAvailableBranches") or "").split(",") if b],
        p.get("GitBranch") or "",
      ),
      "failed_count": failed_count,
      "last_update_time": last_update_raw or "",
      "last_update_epoch": last_update_epoch_out,
      "download_status": download_status,
      "download_state": updater_state if updater_state != "idle" else "",
      "disable_updates": p.get_bool("DisableUpdates"),
      "is_onroad": is_onroad,
      "is_offroad": is_offroad,
      "download_label": download_label,
      "download_value": download_value,
      "download_enabled": download_enabled,
      "install_visible": is_offroad and update_available,
    }
  except Exception as exc:
    return {"ok": False, "error": str(exc)}


def manager_last_error() -> dict[str, Any]:
  path = "/tmp/manager_last_error.txt"
  try:
    if os.path.isfile(path):
      with open(path, encoding="utf-8", errors="replace") as f:
        text = f.read(12000)
      return {"ok": True, "text": text, "has_error": bool(text.strip())}
  except Exception as exc:
    return {"ok": False, "error": str(exc)}
  return {"ok": True, "text": "", "has_error": False}
