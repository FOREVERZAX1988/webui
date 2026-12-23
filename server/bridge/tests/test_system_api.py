"""Tests for system_api.run_action('reset_calibration')."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from webui.server.bridge import system_api


class FakeParams:
  """Strict Params stand-in matching openpilot.common.params signatures."""

  def __init__(self, *, enabled: bool = False, missing: tuple[str, ...] = ()):
    self.enabled = enabled
    self.missing = set(missing)
    self.removed: list[str] = []
    self.get_bool_calls: list[tuple[str, bool]] = []
    self.put_bool_calls: list[tuple[str, bool, bool]] = []

  def remove(self, key: str) -> None:
    self.removed.append(key)
    if key in self.missing:
      raise KeyError(key)

  def get_bool(self, key: str, block: bool = False) -> bool:
    self.get_bool_calls.append((key, block))
    if key != "ImuCalibrationEnabled" or block:
      raise AssertionError(f"unexpected get_bool call: {key!r}, block={block!r}")
    return self.enabled

  def put_bool(self, key: str, val: bool, block: bool = False) -> None:
    self.put_bool_calls.append((key, val, block))


class TestResetCalibration(unittest.TestCase):
  def _run(self, fake: FakeParams, *, offroad_blocked=None, disengaged_blocked=None):
    with (
      patch.object(system_api, "_params", return_value=fake),
      patch("webui.server.bridge.offroad_guard.require_offroad", return_value=offroad_blocked),
      patch("webui.server.bridge.offroad_guard.require_disengaged", return_value=disengaged_blocked),
    ):
      return system_api.run_action("reset_calibration")

  def test_imu_enabled_clears_state_and_requests_recalibration(self):
    fake = FakeParams(enabled=True, missing=("ImuCalibrationStatus",))
    res = self._run(fake)

    self.assertEqual(res, {"ok": True, "action": "reset_calibration"})
    self.assertEqual(fake.get_bool_calls, [("ImuCalibrationEnabled", False)])
    for key in ("CalibrationParams", "LiveTorqueParameters", "LiveParametersV2", "LiveDelay",
                "ImuCalibrationMatrix", "ImuCalibrationStatus"):
      self.assertIn(key, fake.removed)
    self.assertEqual(fake.put_bool_calls, [
      ("ImuCalibrationRequested", True, True),
      ("OnroadCycleRequested", True, True),
    ])

  def test_imu_disabled_clears_state_without_request(self):
    fake = FakeParams(enabled=False)
    res = self._run(fake)

    self.assertEqual(res, {"ok": True, "action": "reset_calibration"})
    self.assertIn("ImuCalibrationMatrix", fake.removed)
    self.assertIn("ImuCalibrationStatus", fake.removed)
    self.assertEqual(fake.put_bool_calls, [("OnroadCycleRequested", True, True)])

  def test_guard_blocks_reset(self):
    fake = FakeParams(enabled=True)
    blocked = {"ok": False, "error": "offroad required"}
    res = self._run(fake, offroad_blocked=blocked)

    self.assertEqual(res, blocked)
    self.assertEqual(fake.removed, [])
    self.assertEqual(fake.get_bool_calls, [])
    self.assertEqual(fake.put_bool_calls, [])


if __name__ == "__main__":
  unittest.main()
