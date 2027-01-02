"""Declarative settings panels mirroring sunnypilot BIG UI (20 top-level panels;
40 definitions incl. subpanels)."""

from __future__ import annotations

from typing import Any

# Carrot tuning params that stay registered (params_keys.h + carrot/config.py +
# carrot_tuning_api.py) but are deliberately NOT rendered as UI widgets, because no
# code in this tree reads them. Hiding them keeps the settings page honest; keeping
# them registered keeps profile/backup/restore working and lets a future port
# re-expose them without a migration.
#
# Grouped by why they are inert:
#   - the subsystem they configure was never ported (lateral control, ONNX lane
#     lines, cluster HUD, path renderer, YouTube/sound, radar tracks)
#   - the behaviour is already owned by a sunnypilot module with its own params
#     (torque override, lagd, camera offset, longitudinal MPC tuning, lane change)
#   - CarrotPilot has no equivalent at all
CARROT_TUNING_UNAVAILABLE: frozenset[str] = frozenset({
  # Cluster Map / Cluster HUD: only part of CarrotPilot's external-cluster
  # subsystem was ported. ClusterNaviMap* is already read by carrot_navi's
  # ClusterNaviMapParamReader; the CruiseMaxVals* cluster-HUD tiers drive a
  # renderer that was never ported, so they are hidden below (no code reads them).
  # They stay registered so profile/backup/restore keeps working.
  "CruiseMaxVals6",
  "CruiseMaxVals5",
  "CruiseMaxVals4",
  "CruiseMaxVals3",
  "CruiseMaxVals2",
  "CruiseMaxVals1",
  "CruiseMaxVals0",
  # AlwaysLateral / LateralTorqueCustom used to be listed here, but both have
  # live readers (selfdrive/car/card.py:502 turn-hold context, and
  # selfdrive/controls/lib/latcontrol_torque.py:77 torque controller) -- a
  # hidden param with a reader is a bug, not a dead param.
  "AutoTurnInNotRoadEdge",
  "BsdDelayTime",
  "CameraYawTrimDeg",
  "CarrotYouTubeLive",
  "CarrotYouTubeQuality",
  "CarrotYouTubeTimestamp",
  "ContinuousLaneChange",
  "LaneChangeDelay",
  "LaneLineCheck",
  "LatMpcAccelCost",
  "LatMpcJerkCost",
  "LatMpcMotionCost",
  "LatMpcPathCost",
  "LatMpcSteeringRateCost",
  "LatSmoothSec",
  "LateralTorqueAccelFactor",
  "LateralTorqueFriction",
  "LateralTorqueKd",
  "LateralTorqueKf",
  "LateralTorqueKiV",
  "LateralTorqueKpV",
  "LeadAccelResponseTF1",
  "LeadAccelResponseTF2",
  "LeadAccelResponseTF3",
  "LeadAccelResponseTF4",
  "LongActuatorDelay",
  "LongTuningKf",
  "LongTuningKiV",
  "LongTuningKpV",
  "MapboxStyle",
  "NewLaneWidthDiff",
  "PathOffset",
  "RecordRoadCam",
  "ShareData",
  "ShowCameraWithCluster",
  "ShowCustomBrightness",
  "ShowDebugUI",
  "ShowDeviceState",
  "ShowLaneInfo",
  "ShowModelView",
  "ShowPathColor",
  "ShowPathColorCruiseOff",
  "ShowPathColorLane",
  "ShowPathEnd",
  "ShowPathMode",
  "ShowPathModeLane",
  "ShowPlotMode",
  "ShowRouteInfo",
  "ShowTpms",
  "SideRadarMinDist",
  "SoftwareMenu",
  "SteerActuatorDelay",
  "StockBlinkerCtrl",
})


# Params hidden from this catalogue even though shipped code does read them. Each entry has
# to say why: "no reader" is no longer the reason, and hiding a control that works is its
# own bug. The dead-param test fails on any hidden key whose reader is not listed here, so
# this cannot grow by accident.
CARROT_TUNING_HIDDEN_WITH_READERS: dict[str, str] = {
  # Read as a language code picking one of sounds/, sounds_chs/, sounds_eng/; "auto" derives
  # it from LanguageSetting. This catalogue has no free-text or option widget type, so a
  # control would have to invent one - add it back once the vocabulary has a select.
  "SoundLanguageSetting": "no widget type for a language code; 'auto' follows LanguageSetting",
  # Read by system/manager/camera_config.py and selfdrived (wide-camera streaming),
  # but the big UI exposes no control for it either - big UI parity keeps it hidden.
  "UseWideCamera": "read by camera_config/selfdrived; no control in big UI either",
  # Read by sunnypilot lane_planner_2 (library-only lateral MPC stack).
  "LatMpcInputOffset": "read by lane_planner_2; no control in big UI either",
  # Read by the external-cluster renderer (sunnypilot/carrot/cluster/main.py).
  "ShowDateTime": "read by cluster/main.py; no control in big UI either",
  # CarrotPilot semantics read by selfdrive/controls/lib/desire_helper.py
  # (negative disables signal-gated lane changes), but big UI has no control.
  "LaneChangeNeedTorque": "read by desire_helper cp semantics; no control in big UI either",
}


# Widget types: bool, int, choice, readonly, action, section, html, subpanel_ref

PANELS: list[dict[str, Any]] = [
  {
    "id": "device",
    "title": "Device",
    "custom": "device",
    "widgets": [
      {"type": "readonly", "param": "DongleId", "label": "Dongle ID"},
      {"type": "separator"},
      {"type": "readonly", "param": "HardwareSerial", "label": "Serial"},
      {"type": "separator"},
      {"type": "action", "action": "pair_device", "label": "Pair Device", "button": "PAIR",
       "desc": "Pair your device with comma connect (connect.comma.ai) and claim your comma prime offer.",
       "hide_when_paired": True},
      {"type": "separator"},
      {"type": "action", "action": "reset_calibration", "label": "Reset Calibration", "button": "RESET",
       "desc": "sunnypilot requires the device to be mounted within 4° left or right and within 5° up or 9° down.",
       "dynamic_desc": "calibration",
       "confirm": "Are you sure you want to reset calibration?"},
      {"type": "separator"},
      {"type": "custom", "custom": "device_language"},
      {"type": "separator"},
      # sunnyconf pairing code — mirrors big UI device.py button_item_sp
      {"type": "custom", "custom": "device_pairing_code"},
      {"type": "separator"},
      # [WebUI-only] eGPU/chestnut status card; native device.py has no such row.
      {"type": "custom", "custom": "chestnut_status"},
      {"type": "multiple_button", "param": "DeviceBootMode", "label": "Wake Up Behavior",
       "buttons": ["Default", "Offroad"], "layout": "inline",
       "desc": "Controls state of the device after boot/sleep.\n\nDefault: Device will boot/wake-up normally & will be ready to engage.\nOffroad: Device will be in Always Offroad mode after boot/wake-up."},
      {"type": "separator"},
      {"type": "option", "param": "MaxTimeOffroad", "label": "Max Time Offroad",
       "desc": "Device will automatically shutdown after set time once the engine is turned off.\n(30h is the default)",
       "min": 0, "max": 11, "step": 1, "layout": "inline",
       "value_map": {"0": 0, "1": 5, "2": 10, "3": 15, "4": 30, "5": 60, "6": 120, "7": 180, "8": 300, "9": 600, "10": 1440, "11": 1800}},
      {"type": "separator"},
      {"type": "custom", "custom": "safe_mode"},
      {"type": "separator"},
      {"type": "dual_button",
       "left": {"label": "Quiet Mode", "param": "QuietMode", "toggle": True},
       "right": {"label": "Driver Camera Preview", "action": "driver_view", "offroad_only": True}},
      {"type": "dual_button",
       "left": {"label": "", "hidden": True},
       "right": {"label": "Onroad Preview", "action": "onroad_preview", "offroad_only": True}},
      {"type": "dual_button",
       "left": {"label": "Regulatory", "action": "open_regulatory", "offroad_only": True},
       "right": {"label": "Training Guide", "action": "open_training", "offroad_only": True}},
      {"type": "dual_button",
       "left": {"label": "Onroad Uploads", "param": "OnroadUploads", "toggle": True},
       "right": {"label": "Reset Settings", "action": "reset_all_params", "offroad_only": True, "confirm_twice": True}},
      {"type": "separator"},
      {"type": "custom", "custom": "always_offroad"},
      {"type": "dual_button",
       "left": {"label": "Reboot", "action": "reboot"},
       "right": {"label": "Power Off", "action": "shutdown", "offroad_only": True, "hide_when_onroad": True}},
    ],
  },
  {
    "id": "network",
    "title": "Network",
    "custom": "network",
    "widgets": [
      {"type": "subpanel", "target": "network__advanced", "label": "Advanced Network", "button": "ADVANCED"},
    ],
  },
  {
    "id": "bluetooth",
    "title": "Bluetooth",
    "custom": "bluetooth",
    "icon": "sunnypilot/selfdrive/assets/offroad/icon_bluetooth.png",
    "widgets": [
      {"type": "bool", "param": "BluetoothAllowed", "label": "Bluetooth",
       "desc": "Allow phones to connect to this device over Bluetooth."},
    ],
  },
  {
    "id": "sunnylink",
    "title": "Cloud",
    # Native SP/layouts/settings/cloud.py:77-93: Cloud is a 4-row landing page;
    # Send a Drive, sunnylink and Firehose open as pages inside it with a Back button.
    "widgets": [
      {"type": "action", "action": "cloud_send_drive", "label": "Send a Drive", "button": "SELECT"},
      {"type": "action", "action": "cloud_open_sunnylink", "label": "sunnylink", "button": "OPEN"},
      {"type": "action", "action": "cloud_open_firehose", "label": "Firehose", "button": "OPEN",
       "desc": "Maximize your training data uploads to improve openpilot's driving models."},
      {"type": "readonly", "param": "SupportName", "label": "Support Name",
       "desc": "Give this name on Discord when you ask for help."},
    ],
  },
  {
    "id": "toggles",
    "title": "Toggles",
    # Native order: SP/layouts/settings/toggles.py:77-247 + SP/settings/toggles.py:14
    # (Driving Personality moved to Cruise); WebUI-only rows follow the native rows.
    "widgets": [
      {"type": "bool", "param": "OpenpilotEnabledToggle", "label": "Enable sunnypilot", "needs_cycle": True,
       "icon": "selfdrive/assets/icons/chffr_wheel.png",
       "desc": "Use the sunnypilot system for adaptive cruise control and lane keep driver assistance. Your attention is required at all times to use this feature."},
      # No ExperimentalMode toggle row since the chill rework: entry points are the
      # onroad wheel buttons and the server-side mode-state machine, which run the
      # confirmation/acknowledgement flow (big UI alpha_longitudinal_toggles.py).
      {"type": "bool", "param": "DisengageOnAccelerator", "label": "Disengage on Accelerator Pedal",
       "icon": "selfdrive/assets/icons/disengage_on_accelerator.png",
       "desc": "When enabled, pressing the accelerator pedal will disengage sunnypilot."},
      {"type": "bool", "param": "AccelPersonalityEnabled", "label": "Enable Accel Controller",
       "layout": "stacked", "capability": "longitudinal", "icon": "selfdrive/assets/icons/speed_limit.png",
       "desc": "Lets you choose how sunnypilot starts, catches up, and settles at the cruise speed. Emergency braking and stopping are unchanged."},
      {"type": "multiple_button", "param": "AccelPersonality", "label": "Acceleration Profile",
       "layout": "stacked", "capability": "longitudinal", "icon": "selfdrive/assets/icons/speed_limit.png",
       "buttons": ["Eco", "Normal", "Sport"],
       "desc": "Eco is gentlest, Normal balances a prompt start with smooth catch-up, and Sport is more responsive."},
      {"type": "option", "param": "InitialCruiseSpeedKph", "label": "Initial Max Speed",
       "min": 0, "max": 255, "step": 5, "layout": "inline",
       "desc": "Initial cruise speed when engaging openpilot longitudinal control.",
       "visible_if": {"param": "AlphaLongitudinalEnabled", "eq": "1"}},
      {"type": "bool", "param": "IsLdwEnabled", "label": "Enable Lane Departure Warnings",
       "icon": "selfdrive/assets/icons/warning.png",
       "desc": "Receive alerts to steer back into the lane when your vehicle drifts over a detected lane line without a turn signal activated while driving over 31 mph (50 km/h)."},
      {"type": "bool", "param": "AlwaysOnDM", "label": "Always-On Driver Monitoring",
       "icon": "selfdrive/assets/icons/monitoring.png",
       "hide_if": {"param": "DisableDM", "eq": "1"},
       "desc": "The driver monitoring system can be toggled on/off, but long-term activation is recommended"},
      {"type": "multiple_button", "param": "DistractionDetectionLevel", "label": "Distraction Detection Level",
       "layout": "stacked",
       "icon": "selfdrive/assets/icons/monitoring.png",
       "buttons": ["Strict", "Moderate", "Lenient", "Extra Lenient"],
       "visible_if": {"param": "AlwaysOnDM", "eq": "1"},
       "hide_if": {"param": "DisableDM", "eq": "1"},
       "desc": "Set how sensitive the driver distraction detection should be. Strict: Very sensitive, warns on minor distractions. Moderate: Balanced between sensitivity and false positives. Lenient: Only alerts on clear distractions. Extra Lenient: Alerts only on sustained, obvious distractions (longest grace period)."},
      {"type": "bool", "param": "CarrotDMPearlEyes", "label": "DM Pearl Eyes Display",
       "icon": "selfdrive/assets/icons/monitoring.png",
       "desc": "Use pearl eyes animation for driver monitoring instead of the stock face icon."},
      {"type": "bool", "param": "DisableDM", "label": "Disable Driver Monitoring", "needs_cycle": True,
       "icon": "selfdrive/assets/icons/monitoring.png",
       "desc": "Disable driver monitoring (no cabin camera required). Similar to LITE mode."},
      {"type": "multiple_button", "param": "RecordingMode", "label": "Recording",
       "layout": "stacked",
       "icon": "selfdrive/assets/icons/monitoring.png",
       "buttons": ["Disable All", "Logs Only", "Full Recording"], "default": "2",
       "desc": "Choose what gets recorded on each route. Full Recording: logs plus all camera video (default, uses the most storage). Logs Only: keeps the route log files for later analysis but records no video. Disable All: no logs and no video. A change applies to the next route after openpilot restarts."},
      {"type": "bool", "param": "RecordFront", "label": "Record and Upload Driver Camera", "needs_cycle": True,
       "icon": "selfdrive/assets/icons/monitoring.png",
       "hide_if": {"param": "DisableDM", "eq": "1"},
       "visible_if": {"param": "RecordingMode", "gte": "2"},
       "desc": "Upload data from the driver facing camera and help improve the driver monitoring algorithm."},
      {"type": "bool", "param": "RecordAudio", "label": "Record and Upload Microphone Audio", "needs_cycle": True,
       "icon": "selfdrive/assets/icons/microphone.png",
       "visible_if": {"param": "RecordingMode", "gte": "2"},
       "desc": "Record and store microphone audio while driving. The audio will be included in the dashcam video in comma connect."},
      {"type": "bool", "param": "IsMetric", "label": "Use Metric System",
       "icon": "selfdrive/assets/icons/metric.png",
       "desc": "Display speed in km/h instead of mph."},
      # WebUI-only controls kept at the end so no WebUI functionality is lost.
      {"type": "bool", "param": "LivestreamOnroadEnabled", "label": "Allow Live Stream While Driving",
       "icon": "selfdrive/assets/icons/wifi_uploading.png",
       "desc": "Remote live streaming normally pauses while the car is on so the video encoder stays free for dashcam recording and driving processes. Enable to keep streaming during driving (adds system load)."},
      {"type": "bool", "param": "CarrotVisionEnabled", "label": "Carrot Vision Road Camera",
       "icon": "selfdrive/assets/icons/wifi_uploading.png",
       "desc": "Serves the road camera over WebRTC (port 5001) to the stream page and Carrot-style apps, including while driving. Only encodes while someone is actually watching. On by default to match the carrot app experience; note it opens a LAN listener on port 5001."},
      {"type": "bool", "param": "SpDevBeep", "label": "Beeper Feedback", "lite_only": True, "needs_cycle": True,
       "icon": "selfdrive/assets/icons/warning.png",
       "desc": "Use the GPIO beeper for engage/disengage sounds on Lite hardware without a speaker."},
    ],
  },
  {
    "id": "software",
    "title": "Software",
    "custom": "software",
    "widgets": [
      {"type": "action", "action": "uninstall", "label": "Uninstall", "button": "UNINSTALL",
       "confirm": "Are you sure you want to uninstall?", "offroad_only": True},
      {"type": "custom", "custom": "webui_update"},
      {"type": "bool", "param": "DisableUpdates", "label": "Disable Updates",
       "visible_if": {"param": "ShowAdvancedControls", "eq": "1"}, "offroad_only": True},
    ],
  },
  {
    "id": "models",
    "title": "Models",
    "custom": "models",
    "widgets": [
      {"type": "action", "action": "models_sync", "label": "Refresh Model List", "button": "REFRESH"},
      {"type": "action", "action": "models_clear_cache", "label": "Clear Model Cache", "button": "CLEAR",
       "confirm": "This will delete ALL downloaded models from the cache except the currently active model. Are you sure?",
       "confirm_button": "Clear Cache"},
      {"type": "custom", "custom": "jetlink_link", "label": "Jetlink",
       "desc": "Connect an Android phone or Jetson as an accelerator for model inference."},
      {"type": "multiple_button", "param": "BigModelSmoothing", "label": "smooth big model",
       "buttons": ["Off", "On"],
       "desc": "Gives big models the small models' steering smoothing. Can calm small side-to-side wiggles on straight roads."},
      {"type": "bool", "param": "LaneTurnDesire", "label": "Use Lane Turn Desires",
       "desc": "If you're driving at 20 mph (32 km/h) or below and have your blinker on, the car will plan a turn in that direction at the nearest drivable path. This prevents situations (like at red lights) where the car might plan the wrong turn direction."},
      {"type": "option", "param": "LaneTurnValue", "label": "Adjust Lane Turn Speed",
       "min": 500, "max": 2000, "step": 100, "label_format": "lane_turn_speed",
       "desc": "Set the maximum speed for lane turn desires. Default is 19 mph.",
       "visible_if": {"param": "LaneTurnDesire", "eq": "1"},
       "advanced_if": {"param": "ShowAdvancedControls", "eq": "1"}},
      {"type": "bool", "param": "LagdToggle", "label": "Live Learning Steer Delay",
       "desc": "Enable this for the car to learn and adapt its steering response time. Disable to use a fixed steering response time. Keeping this on provides the stock openpilot experience."},
      {"type": "option", "param": "LagdToggleDelay", "label": "Adjust Software Delay",
       "min": 5, "max": 50, "step": 1, "label_format": "lagd_delay",
       "desc": "Adjust the software delay when Live Learning Steer Delay is toggled off. The default software delay value is 0.2",
       "visible_if": {"param": "LagdToggle", "eq": "0"},
       "advanced_if": {"param": "ShowAdvancedControls", "eq": "1"}},
      {"type": "bool", "param": "Blendful", "label": "Lane Center Assist (Alpha)",
       "desc": "Adds a gentle nudge toward lane center on top of the model's own steering, stronger when lane lines are clear. Yields around obstacles. Not available with the Default model.",
       "visible_if": {"state": "tinygrad_runner_active"}},
      {"type": "option", "param": "CameraOffset", "label": "Adjust Camera Offset",
       "min": -35, "max": 35, "step": 1, "label_format": "camera_offset",
       "desc": "Virtually shift camera's perspective to move model's center to Left(+ values) or Right (- values)",
       "visible_if": {"state": "custom_model_active"}},
    ],
  },
  {
    "id": "steering",
    "title": "Steering",
    "widgets": [
      {"type": "bool", "param": "Mads", "label": "Steer Without Cruise", "offroad_only": True,
       "desc": "Lets sunnypilot steer while cruise control is off. When off, steering and cruise engage and disengage together."},
      {"type": "subpanel", "target": "steering__mads", "label": "When to Steer", "button": "CUSTOMIZE",
       "requires": {"param": "Mads", "eq": "1"}, "offroad_only": True},
      {"type": "separator"},
      {"type": "subpanel", "target": "steering__lane_change", "label": "Customize Lane Change", "button": "CUSTOMIZE"},
      {"type": "separator"},
      {"type": "option", "param": "BlinkerMinLateralControlSpeed", "label": "Pause Lateral Control with Blinker",
       "min": 5, "max": 255, "step": 5, "label_format": "blinker_min_speed", "layout": "inline",
       "desc": "Pause lateral control with blinker when traveling below the desired speed selected.",
       "switch": {"param": "BlinkerPauseLateralControl", "off_label": "Off"}},
      {"type": "option", "param": "BlinkerLateralReengageDelay", "label": "Post-Blinker Delay",
       "min": 0, "max": 10, "step": 1, "label_format": "blinker_delay", "layout": "stacked",
       "desc": "Delay before lateral control resumes after the turn signal ends.",
       "visible_if": {"param": "BlinkerPauseLateralControl", "eq": "1"}},
      {"type": "separator"},
      # Native steering.py:110-118 / 131-148: Mazda angle EPS toggle, disabled while engaged.
      {"type": "bool", "param": "MazdaEpsAngleMode", "label": "Steer by Angle",
       "offroad_only": True, "disabled_if_engaged": True,
       "desc": "Off steers by torque, like stock firmware. Changes only while disengaged. Onroad, steering restarts to switch."},
      {"type": "bool", "param": "EnforceTorqueControl", "label": "Enforce Torque Lateral Control",
       "offroad_only": True, "capability": "torque_allowed",
       "desc": "Enable this to enforce sunnypilot to steer with Torque lateral control."},
      {"type": "subpanel", "target": "steering__torque", "label": "Customize Torque Params", "button": "CUSTOMIZE",
       "requires": {"param": "EnforceTorqueControl", "eq": "1"}},
      {"type": "separator"},
      {"type": "bool", "param": "NeuralNetworkLateralControl", "label": "Neural Network Lateral Control (NNLC)",
       "offroad_only": True, "capability": "torque_allowed"},
      {"type": "separator"},
      # Steer-ratio resolution knobs consumed by controlsd via
      # steer_ratio.resolve_vehicle_model_steer_ratio (big UI steering.py:100-117).
      {"type": "option", "param": "SteerRatioRate", "label": "Steer Ratio Rate",
       "min": 30, "max": 200, "step": 5, "label_format": "percent", "layout": "inline",
       "desc": "Scales the live steering ratio, in percent. 100 keeps the vehicle's ratio."},
      {"type": "option", "param": "CustomSR", "label": "Custom Steer Ratio",
       "min": 0, "max": 300, "step": 5, "label_format": "custom_sr", "layout": "inline",
       "desc": "Fixed steering ratio in 0.1 units (e.g. 130 = 13.0). Overrides the live ratio when above 10. 0 uses the vehicle's ratio."},
    ],
  },
  {
    "id": "cruise",
    "title": "Cruise",
    "widgets": [
      # Native alpha_longitudinal_toggles.py:46-98: stock-cruise switch on Mazda
      # radar-race platforms, alpha switch, radar method, then Set Speed Assist.
      {"type": "bool", "param": "MazdaStockCruise", "label": "Use Mazda Cruise (MRCC)",
       "offroad_only": True, "visible_if": {"param": "MazdaStockCruise", "ne": ""},
       "desc": "Mazda's radar cruise controls the gas and brakes. sunnypilot steers. Turn this off to let sunnypilot control them. The radar and the car's emergency braking stay on. Changes only while disengaged."},
      {"type": "bool", "param": "AlphaLongitudinalEnabled", "label": "Alpha Longitudinal",
       "needs_cycle": True, "offroad_only": True, "capability": "alpha_longitudinal",
       "confirm_enable_rich": True,
       "desc": "WARNING: sunnypilot longitudinal control is in alpha for this car and may disable Automatic Emergency Braking (AEB).\n\nOn this car, sunnypilot defaults to the car's built-in ACC instead of sunnypilot's longitudinal control. Enable this to switch to sunnypilot longitudinal control. Changing this setting will restart sunnypilot if the car is powered on."},
      {"type": "multiple_button", "param": "MazdaRadarMode", "label": "Radar Method",
       "buttons": ["Radar Disabled", "Radar Active"], "layout": "stacked",
       "visible_if": {"param": "MazdaRadarMode", "ne": ""},
       "desc": "Radar Disabled: the default, tested method. Vision only.\nRadar Active: keeps the radar on for leads.\nChanges only while disengaged."},
      {"type": "bool", "param": "ExperimentalModeSetSpeed", "label": "Set Speed Assist",
       "capability": "longitudinal",
       "desc": "Drive toward your set speed and following distance whenever the driving model holds back. The model still makes every slowdown. The onroad button and a long press of the distance button switch it too."},
      # Native SP/layouts/settings/cruise_zp.py:16 puts Driving Personality here;
      # SP/layouts/settings/toggles.py:14 removes it from Toggles.
      {"type": "multiple_button", "param": "LongitudinalPersonality", "label": "Driving Personality",
       "layout": "stacked", "capability": "longitudinal",
       "icon": "selfdrive/assets/icons/speed_limit.png",
       "buttons": ["Aggressive", "Standard", "Relaxed"],
       "desc": "In aggressive mode, sunnypilot will follow lead cars closer and more confidently accelerate towards the max speed. Relaxed lets the driving model decide your speed, regardless of max speed. Relaxed is recommended. On supported cars, you can cycle through these personalities with your steering wheel distance button."},
      # Native following_profile_toggles.py:78-82: inline section in Cruise, not a subpage.
      {"type": "section", "label": "Following Profile"},
      {"type": "bool", "param": "LongitudinalFollowingProfileEnabled", "label": "Custom Following Profiles",
       "capability": "longitudinal",
       "desc": "Replace the single following distance per personality with a speed-dependent profile. The follow time is interpolated over speed, so the gap can be shorter in town and longer on the highway."},
      # [WebUI-only widget] Renders the three native personality preset pickers via
      # the /api/opui/following-profile endpoint (native stores a JSON param).
      {"type": "custom", "custom": "following_profile_inline"},
      {"type": "bool", "param": "IntelligentCruiseButtonManagement", "label": "Intelligent Cruise Button Management (ICBM) (Alpha)",
       "offroad_only": True, "dynamic_desc": "icbm",
       "desc": "When enabled, sunnypilot will attempt to manage the built-in cruise control buttons by emulating button presses for limited longitudinal control."},
      {"type": "bool", "param": "SmartCruiseControlVision", "label": "Slow for Curves: Vision",
       "desc": "Use vision path predictions to estimate the appropriate speed to drive through turns ahead.",
       "capability": "scc"},
      {"type": "bool", "param": "SmartCruiseControlMap", "label": "Slow for Curves: Map",
       "desc": "Use map data to estimate the appropriate speed to drive through turns ahead.",
       "capability": "scc"},
      {"type": "multiple_button", "param": "CurveSpeedProfile", "label": "Curve Speed",
       "desc": "How fast Slow for Curves takes turns. Gentle slows more, Sporty slows less.",
       "buttons": ["Gentle", "Normal", "Sporty"], "capability": "scc"},
      {"type": "subpanel", "target": "cruise__sla", "label": "Speed Limit", "button": "CUSTOMIZE"},
      {"type": "bool", "param": "ConditionalExperimental", "label": "Conditional Chill Exit",
       "desc": "Automatically switch experimental mode on demanding curves, slow leads and low-speed turns. A manual switch keeps priority for a minute."},
      {"type": "bool", "param": "CECurves", "label": "  CEM: Curves",
       "desc": "Experimental mode follows lateral acceleration while cornering.",
       "visible_if": {"param": "ConditionalExperimental", "eq": "1"}},
      {"type": "bool", "param": "CECurvesLead", "label": "  CEM: Curves While Following",
       "desc": "Allow the curve trigger while following a lead car.",
       "visible_if": {"param": "ConditionalExperimental", "eq": "1"}},
      {"type": "bool", "param": "CELead", "label": "  CEM: Slow Leads",
       "desc": "Experimental mode follows when closing on a slower lead.",
       "visible_if": {"param": "ConditionalExperimental", "eq": "1"}},
      {"type": "bool", "param": "AccelBoostSP", "label": "Acceleration Boost",
       "desc": "Adds a small push on top of sunnypilot's own acceleration, stronger in Aggressive and gentler in Relaxed. Eases off in curves and when sunnypilot slows or stops. Never goes past your set speed, and lead-car following still comes first.",
       "capability": "longitudinal"},
      {"type": "bool", "param": "CustomAccIncrementsEnabled", "label": "Custom ACC Speed Increments",
       "offroad_only": True, "dynamic_desc": "custom_acc",
       "desc": "Enable custom Short & Long press increments for cruise speed increase/decrease.",
       "capability": "custom_acc"},
      {"type": "int", "param": "CustomAccShortPressIncrement", "label": "Short Press Increment", "min": 1, "max": 10, "step": 1,
       "visible_if": {"param": "CustomAccIncrementsEnabled", "eq": "1"}, "capability": "custom_acc"},
      {"type": "option", "param": "CustomAccLongPressIncrement", "label": "Long Press Increment",
       "min": 1, "max": 3, "step": 1, "label_format": "acc_long_press",
       "value_map": {"1": 1, "2": 5, "3": 10},
       "visible_if": {"param": "CustomAccIncrementsEnabled", "eq": "1"}, "capability": "custom_acc"},
      {"type": "subpanel", "target": "cruise__longitudinal_mpc_tuning", "label": "Longitudinal MPC Tuning", "button": "CUSTOMIZE",
       "capability": "longitudinal"},
    ],
  },
  {
    "id": "navigation",
    "title": "Navigation",
    "widgets": [
      {"type": "bool", "param": "OsmMapDataEnabled", "label": "Enable OSM Map Data", "offroad_only": True,
       "desc": "Use offline OSM map data for speed limits and road names. Turn off to ignore the offline map entirely, which matters when navigation is the source you trust - the offline data can be years out of date."},
      {"type": "bool", "param": "CarrotEnabled", "label": "Enable Carrot Navigation", "offroad_only": True,
       "desc": "Use Carrot navigation data for map-based features."},
      {"type": "bool", "param": "CarrotNaviV2Enabled", "label": "Enable Carrot Navi v2 (7714)", "offroad_only": True,
       "visible_if": {"param": "CarrotEnabled", "eq": "1"},
       "desc": "Use the 7714 WebSocket v2 rich navigation stream (traffic, lanes, crossroad images)."},
      # Native navigation.py:96-106,109-122: CarrotAmapBlindSpotEnabled and
      # CarrotAtcBlinkerEnabled are always visible; only v2/nav-speed/haptic are
      # gated on CarrotEnabled.
      {"type": "bool", "param": "CarrotAtcBlinkerEnabled", "label": "Carrot ATC Turn Signal",
       "desc": "Let the Carrot app's turn instruction act as a turn signal. This reaches the car's real turn signal, so it is off by default."},
      {"type": "bool", "param": "CarrotNavCruiseSpeedEnabled", "label": "Navigation Cruise Speed", "default": True,
       "visible_if": {"param": "CarrotEnabled", "eq": "1"},
       "desc": "Use navigation desired speed to limit cruise set speed."},
      {"type": "bool", "param": "NavLaneGuideEnabled", "label": "Show Lane Guidance",
       "desc": "Display the per-lane turn arrow band below the navigation card while navigation is active."},
      {"type": "int", "param": "HapticFeedbackWhenSpeedCamera", "label": "Haptic Feedback (Speed Camera)", "default": 0,
       "min": 0, "max": 2, "step": 1,
       "visible_if": {"param": "CarrotEnabled", "eq": "1"},
       "desc": "Steering-wheel nudge when carrot decelerates for a speed camera. 0=off, 1/2 = lane-warning styles."},
      {"type": "bool", "param": "CarrotAmapBlindSpotEnabled", "label": "Enable Carrot Blind Spot Data", "offroad_only": True,
       "desc": "Parse blind-spot / LiDAR / extBlinker fields from the 7706 UDP stream."},
      {"type": "custom", "custom": "carrot_navi_debug", "label": "Carrot Navi Debug",
       "desc": "View the last navigation event summary handled by CarrotManager."},
      # [WebUI-only] Carrot navigation HUD card placement knobs.
      {"type": "int", "param": "CarrotPanelSide", "label": "Carrot Panel Side", "default": 0,
       "min": 0, "max": 1, "step": 1,
       "visible_if": {"param": "CarrotEnabled", "eq": "1"},
       "desc": "Which screen edge the Carrot navigation HUD card is drawn on. 0=left, 1=right."},
      {"type": "int", "param": "CarrotPanelOpacity", "label": "Carrot Panel Opacity", "default": 100,
       "min": 10, "max": 100, "step": 1,
       "visible_if": {"param": "CarrotEnabled", "eq": "1"},
       "desc": "Opacity of the Carrot navigation HUD card, in percent (10-100). Lower values let the road image show through."},
    ],
  },
  {
    "id": "carrot",
    "title": "Carrot",
    "widgets": [
      {"type": "bool", "param": "CarrotWebEnabled", "label": "Carrot Web Panel", "offroad_only": True,
       "desc": "Serve the carrot tuning page (/nav_params) and four-corner radar visualisation (/radar) on port 8088."},
      {"type": "separator"},
      # Native carrot_tuning.py:71-117,176-191: nine group rows, button "OPEN".
      {"type": "subpanel", "target": "navigation__carrot_tuning__start", "label": "Start / Engage",
       "desc": "How openpilot engages cruise and which steering wheel buttons control it.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__cruise", "label": "Cruise & Following",
       "desc": "Following distance, longitudinal gains, acceleration limits and cruise behavior.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__navi", "label": "Navigation",
       "desc": "Navigation-based speed control, speed cameras, road limits and speed bumps.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__speed", "label": "Turns & Curves",
       "desc": "Automatic turn, fork / merge and curve speed control.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__tuning", "label": "Lateral Tuning",
       "desc": "Steering geometry, MPC costs, torque tuning, lane change and blind spot.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__display", "label": "Display & Sound",
       "desc": "Cluster HUD, on-screen overlays, sound, YouTube and map style.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__vehicle", "label": "Vehicle",
       "desc": "Vehicle-specific overrides and convenience options.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__developer", "label": "Developer",
       "desc": "Debug and diagnostic toggles. Use with caution.", "button": "OPEN"},
      {"type": "separator"},
      {"type": "subpanel", "target": "carrot__egpu", "label": "eGPU",
       "desc": "eGPU / big model status and configuration.", "button": "OPEN"},
    ],
  },
  {
    "id": "visuals",
    "title": "Visuals",
    "widgets": [
      {"type": "bool", "param": "BlindSpot", "label": "Show Blind Spot Warnings",
       "desc": "Enabling this will display warnings when a vehicle is detected in your blind spot as long as your car has BSM supported."},
      {"type": "bool", "param": "TorqueBar", "label": "Steering Arc",
       "desc": "Display steering arc on the driving screen when lateral control is enabled."},
      {"type": "bool", "param": "LaneCenterUI", "label": "Lane Center Gauge",
       "desc": "Shows lane center assist's nudge as a gauge under the steering arc.",
       "desc_disabled": "This feature requires Lane Center Assist, in Models, to be on."},
      {"type": "bool", "param": "ConfidenceBall", "label": "Confidence Ball",
       "desc": "Shows the model's confidence as a ball on your side of the screen, as on the comma 4: higher is more confident, and while engaged it is green, then yellow, then red as confidence drops."},
      {"type": "bool", "param": "RainbowMode", "label": "Enable Tesla Rainbow Mode",
       "desc": "A beautiful rainbow effect on the path the model wants to take. It does not affect driving in any way."},
      {"type": "bool", "param": "StandstillTimer", "label": "Enable Standstill Timer",
       "desc": "Show a timer on the HUD when the car is at a standstill."},
      {"type": "bool", "param": "RoadNameToggle", "label": "Display Road Name",
       "desc": "Displays the name of the road the car is traveling on. The OpenStreetMap database of the location must be downloaded from the OSM panel to fetch the road name."},
      {"type": "bool", "param": "E2EAlertsWhenEngaged", "label": "Chime Alerts While Engaged (Beta)",
       "desc": "Play the green traffic light and lead departure alerts even when cruise is engaged and holding the car at a standstill.<br>Without this, those alerts only chime while cruise is disengaged. ACC holding at a light never starts moving by itself.<br>Note: This chime is only designed as a notification. It is the driver's responsibility to observe their environment and make decisions accordingly."},
      {"type": "bool", "param": "GreenLightAlert", "label": "Green Traffic Light Alert (Beta)",
       "desc": "A chime and on-screen alert will play when the traffic light you are waiting for turns green and you have no vehicle in front of you. Note: This chime is only designed as a notification. It is the driver's responsibility to observe their environment and make decisions accordingly."},
      {"type": "bool", "param": "LeadDepartAlert", "label": "Lead Departure Alert (Beta)",
       "desc": "A chime and on-screen alert will play when you are stopped, and the vehicle in front of you start moving. Note: This chime is only designed as a notification. It is the driver's responsibility to observe their environment and make decisions accordingly."},
      {"type": "bool", "param": "TrueVEgoUI", "label": "Speedometer: Always Display True Speed",
       "desc": "For applicable vehicles, always display the true vehicle current speed from wheel speed sensors."},
      {"type": "bool", "param": "HideVEgoUI", "label": "Speedometer: Hide from Onroad Screen",
       "desc": "When enabled, the speedometer on the onroad screen is not displayed."},
      {"type": "bool", "param": "ShowTurnSignals", "label": "Display Turn Signals",
       "desc": "When enabled, visual turn indicators are drawn on the HUD."},
      {"type": "bool", "param": "RocketFuel", "label": "Real-time Acceleration Bar",
       "desc": "Show an indicator on the left side of the screen to display real-time vehicle acceleration and deceleration. This displays what the car is currently doing, not what the planner is requesting."},
      {"type": "bool", "param": "CarrotSignalHudEnabled", "label": "Neural Signal Assist Indicator (Experimental)",
       "desc": "Draw a ring on the HUD with the traffic light evidence the neural model currently sees.<br>The outer ring is what the model observes; the centre dot is what the planner actually applies, and only appears with SignalAssistMode set to 2.<br><br>Experimental and advisory only. Nothing here lets openpilot act on a traffic light on your behalf. Always check the light yourself."},
      {"type": "bool", "param": "SignalYoloEnabled", "label": "Traffic Light Vision Boxes (YOLO)",
       "desc": "Run the YOLOv8 traffic-light detector on the road camera and draw a box around each detected signal housing on the driving view, with the observed signal (red light, green light, turn arrows) written under the box.<br>Runs at most 2 Hz on the little cores and is display only: it never feeds the planner and never lets openpilot act on a traffic light on your behalf. Always check the light yourself."},
      {"type": "multiple_button", "param": "ShowRadarInfo", "label": "Display Radar Points",
       "desc": "Label what the front radar tracks on the road view.<br>Speed Only: relative speed on moving tracks. Speed + Distance: adds lateral offset and distance. Full: every measured point, plus a marker for static returns.<br><br>Display only. It does not change how the car drives.",
       "buttons": ["Off", "Speed Only", "Speed + Distance", "Full"]},
      {"type": "multiple_button", "param": "ChevronInfo", "label": "Display Metrics Below Chevron",
       "dynamic_desc": "chevron", "capability": "longitudinal",
       "buttons": ["Off", "Distance", "Speed", "Time", "All"]},
      {"type": "multiple_button", "param": "DevUIInfo", "label": "Developer UI",
       "desc": "Display real-time parameters and metrics from various sources.",
       "buttons": ["Off", "Bottom", "Right", "Right & Bottom"]},
    ],
  },
  {
    "id": "display",
    "title": "Display",
    "widgets": [
      {"type": "option", "param": "Brightness", "label": "Screen Brightness",
       "min": 0, "max": 100, "step": 5, "label_format": "offroad_brightness", "layout": "inline",
       "desc": "Screen brightness when offroad (not driving). 0 uses the device default (50%)."},
      {"type": "option", "param": "OnroadScreenOffBrightness", "label": "Onroad Brightness",
       "min": 0, "max": 22, "step": 1, "label_format": "onroad_brightness", "layout": "inline"},
      {"type": "option", "param": "OnroadScreenOffTimer", "label": "Onroad Brightness Delay",
       "min": 0, "max": 9, "step": 1, "label_format": "onroad_brightness_timer",
       "value_map": {"0": 0, "1": 3, "2": 5, "3": 10, "4": 15, "5": 30,
                     "6": 60, "7": 180, "8": 300, "9": 600},
       "layout": "inline"},
      {"type": "option", "param": "InteractivityTimeout", "label": "Interactivity Timeout",
       "min": 0, "max": 120, "step": 10, "label_format": "interactivity_timeout",
       "desc": "Apply a custom timeout for settings UI. This is the time after which settings UI closes automatically if user is not interacting with the screen.",
       "layout": "inline"},
      # Native display.py:98-107: Hide Firehose Prompt precedes Show Driving Model.
      {"type": "bool", "param": "HideFirehosePrompt", "label": "Hide Firehose Prompt",
       "desc": "Hide the Firehose prompt on the home screen. The prompt will not be rendered when this is enabled."},
      {"type": "bool", "param": "HomeShowActiveModel", "label": "Show Driving Model on Home Screen",
       "desc": "Name the active driving model on the offroad home screen."},
      {"type": "bool", "param": "ScreenSaverEnabled", "label": "Screen Saver",
       "desc": "Show a screen saver when the device is offroad and idle, instead of turning the screen off."},
      {"type": "option", "param": "ScreenSaverTimeout", "label": "Screen Saver Duration",
       "min": 60, "max": 600, "step": 60, "label_format": "screensaver_timeout",
       "desc": "How long the screen saver runs before the screen turns off.",
       "visible_if": {"param": "ScreenSaverEnabled", "eq": "1"}},
      {"type": "separator"},
      # [WebUI-only] Camera streaming / headless controls (no big UI equivalent).
      {"type": "custom", "custom": "stream_headless_mode", "desc_i18n": "webui_headless_mode_desc"},
      {"type": "custom", "custom": "stream_preview_quality", "desc_i18n": "webui_preview_quality_desc"},
      {"type": "custom", "custom": "stream_webcodecs"},
      {"type": "custom", "custom": "stream_diagnostics"},
    ],
  },
  {
    "id": "storage",
    "title": "Storage",
    "custom": "storage",
    "widgets": [],
  },
  {
    "id": "osm",
    "title": "OSM",
    "custom": "osm",
    "widgets": [],
  },
  {
    "id": "trips",
    "title": "Trips",
    "custom": "trips",
    "widgets": [],
  },
  {
    "id": "vehicle",
    "title": "Vehicle",
    "custom": "vehicle",
    "widgets": [],
  },
  {
    # Native has no top-level Firehose sidebar entry: it is a page inside Cloud
    # (SP/layouts/settings/cloud.py:83-93), still reachable by direct deep link
    # from the home screen's Firehose prompt.
    "id": "firehose",
    "title": "Firehose",
    "parent": "sunnylink",
    "custom": "firehose",
    "widgets": [],
  },
  {
    "id": "imu_calibration",
    "title": "IMU Calibration",
    "custom": "imu_calibration",
    "widgets": [
      {"type": "bool", "param": "ImuCalibrationEnabled", "label": "Use IMU Calibration",
       "desc_i18n": "UseIMUCalibrationDescription",
       "needs_cycle": True},
      {"type": "action", "action": "imu_calibration_start", "label": "Start IMU Calibration", "button": "START",
       "desc_i18n": "StartIMUCalibrationDescription",
       "visible_if": {"param": "ImuCalibrationEnabled", "eq": "1"}},
      {"type": "action", "action": "imu_calibration_reset", "label": "Reset IMU Calibration", "button": "RESET",
       "desc_i18n": "ResetIMUCalibrationDescription",
       "confirm": "Are you sure you want to clear the IMU calibration and switch back to stock calibration?",
       "visible_if": {"param": "ImuCalibrationEnabled", "eq": "1"}},
    ],
  },
  {
    "id": "developer",
    "title": "Developer",
    "widgets": [
      {"type": "bool", "param": "AdbEnabled", "label": "Enable ADB", "offroad_only": True,
       "desc": "ADB (Android Debug Bridge) allows connecting to your device over USB or over the network. See https://docs.comma.ai/how-to/connect-to-comma for more info."},
      {"type": "bool", "param": "SshEnabled", "label": "Enable SSH"},
      {"type": "custom", "custom": "ssh_keys", "label": "SSH Keys"},
      {"type": "bool", "param": "TailscaleEnabled", "label": "Remote SSH (Tailscale)",
       "desc": "Remote SSH from anywhere via Tailscale. Enable, then scan the QR with the Tailscale app on your phone. Works over LTE too. An AGNOS update with tailscaled is required."},
      {"type": "action", "action": "tailscale_qr", "label": "Pairing QR Code", "button": "SHOW",
       "desc": "Reopen the Tailscale pairing QR and the SSH address while Remote SSH is enabled."},
      # Native stock/developer.py:152-165 + sunnypilot/layouts/settings/developer.py:79-80.
      {"type": "bool", "param": "AgentEnabled", "label": "AI Agent", "offroad_only": True,
       "desc": "Built-in AI agent (opencode). Offroad only; browser access on port 5095; the password is shown in the next row. Vehicle-control parameters are hard-blocked. Requires an AGNOS update with opencode."},
      # [WebUI-only] Native shows "Set / Reset" as one dual_button_item right after
      # AI Agent; the web UI uses a text field + reset action to preserve both flows.
      {"type": "text", "param": "AgentPassword", "label": "Agent Password", "maxlength": 64,
       "desc": "Web login for the AI agent browser page (port 5095): username is always opencode, the password is shown below. Set to type a custom one; Reset to generate a random one. The change takes effect within a minute, when the agent restarts."},
      {"type": "action", "action": "agent_password_reset", "label": "Agent Password Reset", "button": "RESET",
       "desc": "Generate a new random web login password for the AI agent browser page (port 5095)."},
      {"type": "bool", "param": "JoystickDebugMode", "label": "Joystick Debug Mode",
       "offroad_only": True, "capability": "not_release"},
      {"type": "bool", "param": "LongitudinalManeuverMode", "label": "Longitudinal Maneuver Mode",
       "offroad_only": True, "capability": "longitudinal_not_release"},
      {"type": "bool", "param": "LateralManeuverMode", "label": "Lateral Maneuver Mode",
       "offroad_only": True, "capability": "not_release"},
      {"type": "bool", "param": "ShowDebugInfo", "label": "UI Debug Mode", "capability": "not_release"},
      {"type": "bool", "param": "ShowAdvancedControls", "label": "Show Advanced Controls",
       "desc": "Toggle visibility of advanced sunnypilot controls. This only changes the visibility of the toggles; it does not change the actual enabled/disabled state."},
      {"type": "bool", "param": "EnableGithubRunner", "label": "GitHub Runner Service",
       "desc": "Enables or disables the GitHub runner service.",
       "visible_if": {"param": "ShowAdvancedControls", "eq": "1"}, "capability": "not_release"},
      {"type": "bool", "param": "EnableCopyparty", "label": "copyparty Service",
       "desc": "copyparty is a very capable file server, you can use it to download your routes, view your logs and even make some edits on some files from your browser. Requires you to connect to your comma locally via its IP address.",
       "visible_if": {"param": "ShowAdvancedControls", "eq": "1"}},
      {"type": "bool", "param": "QuickBootToggle", "label": "Quickboot Mode",
       "visible_if": {"param": "ShowAdvancedControls", "eq": "1"}, "capability": "not_release_or_tested"},
      # Native developer.py:66,74: EPS Firmware is Mazda-only, Radar Race Test
      # is gated by race_probe_page.offered.
      {"type": "action", "action": "eps_flash", "label": "EPS Firmware", "button": "OPEN",
       "offroad_only": True, "visible_if": {"state": "is_mazda"},
       "desc": "Back up, update and restore the Mazda EPS firmware. Parked only."},
      {"type": "action", "action": "radar_race_test", "label": "Radar Race Test", "button": "OPEN",
       "offroad_only": True, "visible_if": {"state": "radar_race_offered"},
       "desc": "Find where the engine computer reads the radar, for a cruise fault under the radar method. Parked with the engine running, up to 40 minutes. Offroad only: use Enable Always Offroad in Device, then start the engine."},
      # [WebUI-only] Functional web-only entries below (native has no equivalent rows).
      {"type": "readonly", "param": "NetworkAddress", "label": "Network Address"},
      {"type": "custom", "custom": "params_backup", "label": "Settings Backup"},
      {"type": "action", "action": "developer_error_log", "label": "Error Log", "button": "VIEW",
       "capability": "not_release"},
    ],
  },
]

# Sidebar order mirrors the big UI SettingsLayoutSP._build_panels
# (sunnypilot/layouts/settings/settings.py:128-151): Storage follows Models;
# OSM / Navigation / Carrot follow Display; Firehose is a page inside Cloud.
_PANEL_ORDER: list[str] = [
  "device", "network", "bluetooth", "sunnylink", "toggles", "software",
  "models", "storage", "steering", "cruise", "visuals", "display",
  "osm", "navigation", "carrot", "trips", "vehicle",
  "imu_calibration", "developer",
]
# Pages reachable from a parent panel or deep link, not from the sidebar nav.
_NON_NAV_PANELS: frozenset[str] = frozenset({"firehose"})
_by_id = {panel["id"]: panel for panel in PANELS}
assert set(_by_id) - _NON_NAV_PANELS == set(_PANEL_ORDER), "panel order list is out of sync with PANELS"
PANELS = [_by_id[panel_id] for panel_id in _PANEL_ORDER]
PANELS.append(_by_id["firehose"])

SUBPANELS: dict[str, dict[str, Any]] = {
  # [coverage-only] Not reachable from the UI: native big UI parity lives in
  # PANELS["carrot"] and navigation__carrot_tuning__*. Kept so the carrot_tuning_api
  # contract tests still see every registered nav_params key.
  "navigation__carrot_tuning": {
    "id": "navigation__carrot_tuning",
    "title": "Carrot Tuning",
    "parent": "navigation",
    "widgets": [
      {"type": "subpanel", "target": "navigation__carrot_tuning__start", "label": "Start / Engage"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__cruise", "label": "Cruise & Following"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__navi", "label": "Navigation"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__speed", "label": "Turns & Curves"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__tuning", "label": "Lateral Tuning"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__display", "label": "Display & Sound"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__vehicle", "label": "Vehicle"},
      {"type": "subpanel", "target": "navigation__carrot_tuning__developer", "label": "Developer"},
      {"type": "subpanel", "target": "carrot__egpu", "label": "eGPU"},
      {"type": "readonly", "param": "AlwaysLateral", "label": "AlwaysLateral"},
      {"type": "readonly", "param": "AutoTurnInNotRoadEdge", "label": "AutoTurnInNotRoadEdge"},
      {"type": "readonly", "param": "BsdDelayTime", "label": "BsdDelayTime"},
      {"type": "readonly", "param": "CameraYawTrimDeg", "label": "CameraYawTrimDeg"},
      {"type": "readonly", "param": "CarrotBrakingGapEnabled", "label": "CarrotBrakingGapEnabled"},
      {"type": "readonly", "param": "CarrotCruiseAccelEnabled", "label": "CarrotCruiseAccelEnabled"},
      {"type": "readonly", "param": "CarrotCruiseCoastingEnabled", "label": "CarrotCruiseCoastingEnabled"},
      {"type": "readonly", "param": "CarrotCruiseCoastingPercent", "label": "CarrotCruiseCoastingPercent"},
      {"type": "readonly", "param": "CarrotCutinAlertEnabled", "label": "CarrotCutinAlertEnabled"},
      {"type": "readonly", "param": "CarrotCutinPredecelEnabled", "label": "CarrotCutinPredecelEnabled"},
      {"type": "readonly", "param": "CarrotCutoutReliefEnabled", "label": "CarrotCutoutReliefEnabled"},
      {"type": "readonly", "param": "CarrotException", "label": "CarrotException"},
      {"type": "readonly", "param": "CarrotFastRadarEnabled", "label": "CarrotFastRadarEnabled"},
      {"type": "readonly", "param": "CarrotGapRecoveryEnabled", "label": "CarrotGapRecoveryEnabled"},
      {"type": "readonly", "param": "CarrotLateralReadinessEnabled", "label": "CarrotLateralReadinessEnabled"},
      {"type": "readonly", "param": "CarrotLeadPreviewEnabled", "label": "CarrotLeadPreviewEnabled"},
      {"type": "readonly", "param": "CarrotRadarOnlyWarningEnabled", "label": "CarrotRadarOnlyWarningEnabled"},
      {"type": "readonly", "param": "CarrotRecoveryEnabled", "label": "CarrotRecoveryEnabled"},
      {"type": "readonly", "param": "CarrotStoppingLeadEnabled", "label": "CarrotStoppingLeadEnabled"},
      {"type": "readonly", "param": "CarrotTrafficLightFusionEnabled", "label": "CarrotTrafficLightFusionEnabled"},
      {"type": "readonly", "param": "CarrotTrafficStopProfileEnabled", "label": "CarrotTrafficStopProfileEnabled"},
      {"type": "readonly", "param": "CarrotTurnAccelEnabled", "label": "CarrotTurnAccelEnabled"},
      {"type": "readonly", "param": "CarrotYouTubeLive", "label": "CarrotYouTubeLive"},
      {"type": "readonly", "param": "CarrotYouTubeQuality", "label": "CarrotYouTubeQuality"},
      {"type": "readonly", "param": "CarrotYouTubeTimestamp", "label": "CarrotYouTubeTimestamp"},
      {"type": "readonly", "param": "ContinuousLaneChange", "label": "ContinuousLaneChange"},
      {"type": "readonly", "param": "CruiseMaxVals0", "label": "CruiseMaxVals0"},
      {"type": "readonly", "param": "CruiseMaxVals1", "label": "CruiseMaxVals1"},
      {"type": "readonly", "param": "CruiseMaxVals2", "label": "CruiseMaxVals2"},
      {"type": "readonly", "param": "CruiseMaxVals3", "label": "CruiseMaxVals3"},
      {"type": "readonly", "param": "CruiseMaxVals4", "label": "CruiseMaxVals4"},
      {"type": "readonly", "param": "CruiseMaxVals5", "label": "CruiseMaxVals5"},
      {"type": "readonly", "param": "CruiseMaxVals6", "label": "CruiseMaxVals6"},
      {"type": "readonly", "param": "CustomSR", "label": "CustomSR"},
      {"type": "readonly", "param": "HotspotOnBoot", "label": "HotspotOnBoot"},
      {"type": "readonly", "param": "LaneChangeDelay", "label": "LaneChangeDelay"},
      {"type": "readonly", "param": "LaneChangeNeedTorque", "label": "LaneChangeNeedTorque"},
      {"type": "readonly", "param": "LaneLineCheck", "label": "LaneLineCheck"},
      {"type": "readonly", "param": "LatMpcAccelCost", "label": "LatMpcAccelCost"},
      {"type": "readonly", "param": "LatMpcInputOffset", "label": "LatMpcInputOffset"},
      {"type": "readonly", "param": "LatMpcJerkCost", "label": "LatMpcJerkCost"},
      {"type": "readonly", "param": "LatMpcMotionCost", "label": "LatMpcMotionCost"},
      {"type": "readonly", "param": "LatMpcPathCost", "label": "LatMpcPathCost"},
      {"type": "readonly", "param": "LatMpcSteeringRateCost", "label": "LatMpcSteeringRateCost"},
      {"type": "readonly", "param": "LatSmoothSec", "label": "LatSmoothSec"},
      {"type": "readonly", "param": "LateralTorqueAccelFactor", "label": "LateralTorqueAccelFactor"},
      {"type": "readonly", "param": "LateralTorqueCustom", "label": "LateralTorqueCustom"},
      {"type": "readonly", "param": "LateralTorqueFriction", "label": "LateralTorqueFriction"},
      {"type": "readonly", "param": "LateralTorqueKd", "label": "LateralTorqueKd"},
      {"type": "readonly", "param": "LateralTorqueKf", "label": "LateralTorqueKf"},
      {"type": "readonly", "param": "LateralTorqueKiV", "label": "LateralTorqueKiV"},
      {"type": "readonly", "param": "LateralTorqueKpV", "label": "LateralTorqueKpV"},
      {"type": "readonly", "param": "LeadAccelResponseTF1", "label": "LeadAccelResponseTF1"},
      {"type": "readonly", "param": "LeadAccelResponseTF2", "label": "LeadAccelResponseTF2"},
      {"type": "readonly", "param": "LeadAccelResponseTF3", "label": "LeadAccelResponseTF3"},
      {"type": "readonly", "param": "LeadAccelResponseTF4", "label": "LeadAccelResponseTF4"},
      {"type": "readonly", "param": "LeadBrakeLights", "label": "LeadBrakeLights"},
      {"type": "readonly", "param": "LongActuatorDelay", "label": "LongActuatorDelay"},
      {"type": "readonly", "param": "LongTuningKf", "label": "LongTuningKf"},
      {"type": "readonly", "param": "LongTuningKiV", "label": "LongTuningKiV"},
      {"type": "readonly", "param": "LongTuningKpV", "label": "LongTuningKpV"},
      {"type": "readonly", "param": "LoudBlindspotAlert", "label": "LoudBlindspotAlert"},
      {"type": "readonly", "param": "LoudBlindspotAlertMuteAtStandstill", "label": "LoudBlindspotAlertMuteAtStandstill"},
      {"type": "readonly", "param": "LoudBlindspotAlertWhenDisengaged", "label": "LoudBlindspotAlertWhenDisengaged"},
      {"type": "readonly", "param": "MapboxStyle", "label": "MapboxStyle"},
      {"type": "readonly", "param": "NewLaneWidthDiff", "label": "NewLaneWidthDiff"},
      {"type": "readonly", "param": "PathOffset", "label": "PathOffset"},
      {"type": "readonly", "param": "RecordRoadCam", "label": "RecordRoadCam"},
      {"type": "readonly", "param": "RelaxedFollow", "label": "RelaxedFollow"},
      {"type": "readonly", "param": "RelaxedJerkAcceleration", "label": "RelaxedJerkAcceleration"},
      {"type": "readonly", "param": "ShareData", "label": "ShareData"},
      {"type": "readonly", "param": "ShowCameraWithCluster", "label": "ShowCameraWithCluster"},
      {"type": "readonly", "param": "ShowCustomBrightness", "label": "ShowCustomBrightness"},
      {"type": "readonly", "param": "ShowDateTime", "label": "ShowDateTime"},
      {"type": "readonly", "param": "ShowDebugUI", "label": "ShowDebugUI"},
      {"type": "readonly", "param": "ShowDeviceState", "label": "ShowDeviceState"},
      {"type": "readonly", "param": "ShowLaneInfo", "label": "ShowLaneInfo"},
      {"type": "readonly", "param": "ShowModelView", "label": "ShowModelView"},
      {"type": "readonly", "param": "ShowPathColor", "label": "ShowPathColor"},
      {"type": "readonly", "param": "ShowPathColorCruiseOff", "label": "ShowPathColorCruiseOff"},
      {"type": "readonly", "param": "ShowPathColorLane", "label": "ShowPathColorLane"},
      {"type": "readonly", "param": "ShowPathEnd", "label": "ShowPathEnd"},
      {"type": "readonly", "param": "ShowPathMode", "label": "ShowPathMode"},
      {"type": "readonly", "param": "ShowPathModeLane", "label": "ShowPathModeLane"},
      {"type": "readonly", "param": "ShowPlotMode", "label": "ShowPlotMode"},
      {"type": "readonly", "param": "ShowRadarInfo", "label": "ShowRadarInfo"},
      {"type": "readonly", "param": "ShowRouteInfo", "label": "ShowRouteInfo"},
      {"type": "readonly", "param": "ShowTpms", "label": "ShowTpms"},
      {"type": "readonly", "param": "SideRadarMinDist", "label": "SideRadarMinDist"},
      {"type": "readonly", "param": "SoftwareMenu", "label": "SoftwareMenu"},
      {"type": "readonly", "param": "SoundLanguageSetting", "label": "SoundLanguageSetting"},
      {"type": "readonly", "param": "SteerActuatorDelay", "label": "SteerActuatorDelay"},
      {"type": "readonly", "param": "SteerRatioRate", "label": "SteerRatioRate"},
      {"type": "readonly", "param": "StockBlinkerCtrl", "label": "StockBlinkerCtrl"},
      {"type": "readonly", "param": "TrafficFollow", "label": "TrafficFollow"},
      {"type": "readonly", "param": "TrafficJerkAcceleration", "label": "TrafficJerkAcceleration"},
      {"type": "readonly", "param": "TrafficModeEnabled", "label": "TrafficModeEnabled"},
      {"type": "readonly", "param": "UseWideCamera", "label": "UseWideCamera"},
      {"type": "action", "action": "carrot_tuning_reset", "label": "Reset Carrot Tuning", "button": "RESET",
       "confirm": "Reset all Carrot tuning parameters to defaults?",
       "desc": "Restore every Carrot tuning parameter on this page to its compiled-in default."},
    ],
  },
  "navigation__carrot_tuning__start": {
    "id": "navigation__carrot_tuning__start",
    "title": "Start / Engage",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "Auto Start / Cruise"},
      {"type": "section", "label": "Auto Gas"},
      {"type": "option", "param": "AutoGasSyncSpeed", "label": "Auto Gas Sync Speed", "min": 0, "max": 200, "step": 5, "desc": "Speed at which cruise set speed is re-synchronized. Tesla BYD only."},
      {"type": "option", "param": "CruiseEcoControl", "label": "Eco Cruise Control", "min": 0, "max": 3, "step": 1},
    ],
  },
  "navigation__carrot_tuning__cruise": {
    "id": "navigation__carrot_tuning__cruise",
    "title": "Cruise & Following",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "Cruise Buttons & Speed"},
      {"type": "option", "param": "CruiseSpeedUnit", "label": "Cruise Speed Unit", "min": 1, "max": 20, "step": 1},
      {"type": "option", "param": "CruiseSpeedUnitBasic", "label": "Cruise Speed Unit (Basic)", "min": 1, "max": 20, "step": 1},
      {"type": "option", "param": "CruiseSpeed1", "label": "Cruise Speed 1", "min": 0, "max": 200, "step": 1},
      {"type": "option", "param": "CruiseSpeed2", "label": "Cruise Speed 2", "min": 0, "max": 200, "step": 1},
      {"type": "option", "param": "CruiseSpeed3", "label": "Cruise Speed 3", "min": 0, "max": 200, "step": 1},
      {"type": "option", "param": "CruiseSpeed4", "label": "Cruise Speed 4", "min": 0, "max": 200, "step": 1},
      {"type": "option", "param": "CruiseSpeed5", "label": "Cruise Speed 5", "min": 0, "max": 200, "step": 1},
      {"type": "option", "param": "CruiseButtonMode", "label": "Cruise Button Mode", "min": 0, "max": 3, "step": 1},
      {"type": "option", "param": "CruiseButtonLongDelay", "label": "Cruise Button Long Delay", "min": 10, "max": 100, "step": 1},
      {"type": "option", "param": "CancelButtonMode", "label": "Cancel Button Mode", "min": 0, "max": 3, "step": 1},
      {"type": "option", "param": "LfaButtonMode", "label": "LFA Button Mode", "min": 0, "max": 2, "step": 1},
      {"type": "option", "param": "CruiseOnDist", "label": "Cruise On Distance", "min": 0, "max": 200, "step": 1},
      {"type": "option", "param": "ApplyModelSpeed", "label": "Apply Model Speed", "min": 0, "max": 100, "step": 1},
      {"type": "option", "param": "AutoEngage", "label": "Auto Engage", "min": 0, "max": 2, "step": 1},
      {"type": "section", "label": "Following Distance"},
      {"type": "option", "param": "CruiseGapLevels", "label": "Cruise Gap Levels", "min": 2, "max": 4, "step": 1},
      {"type": "option", "param": "TFollowGap1", "label": "Follow Time Gap 1", "min": 50, "max": 300, "step": 5, "label_format": "seconds_2"},
      {"type": "option", "param": "TFollowGap2", "label": "Follow Time Gap 2", "min": 50, "max": 300, "step": 5, "label_format": "seconds_2"},
      {"type": "option", "param": "TFollowGap3", "label": "Follow Time Gap 3", "min": 50, "max": 300, "step": 5, "label_format": "seconds_2"},
      {"type": "option", "param": "TFollowGap4", "label": "Follow Time Gap 4", "min": 50, "max": 300, "step": 5, "label_format": "seconds_2"},
      {"type": "option", "param": "DynamicTFollowLC", "label": "Dynamic Follow Time on Lane Change", "min": 0, "max": 200, "step": 5, "label_format": "seconds_2"},
      {"type": "section", "label": "Longitudinal Gains"},
      {"type": "option", "param": "LeadAccelResponse", "label": "Lead Acceleration Response", "min": -100, "max": 100, "step": 5, "desc": "How aggressively the car reacts to lead car acceleration changes."},
      {"type": "option", "param": "TFollowDecelBoost", "label": "Follow Deceleration Boost", "min": 0, "max": 200, "step": 5},
      {"type": "section", "label": "Weather Adaptation"},
      {"type": "bool", "param": "WeatherOffsetsEnabled", "label": "Weather Adaptation", "desc": "Lengthen the follow time, widen the stopped gap and lower the acceleration and lateral limits in bad weather. The weather is detected from the car's position; these offsets are what gets applied."},
      {"type": "bool", "param": "WeatherAutoDetect", "label": "Detect Weather Automatically", "desc": "Ask Open-Meteo for the conditions where the car is, instead of entering them by hand. Uses the mobile data connection while driving."},
      {"type": "option", "param": "WeatherIncreaseFollowing", "label": "Extra Follow Time", "min": 0, "max": 300, "step": 10, "desc": "Seconds added to the follow time in bad weather.", "label_format": "seconds_1"},
      {"type": "option", "param": "WeatherIncreaseStoppedDistance", "label": "Extra Stopped Gap", "min": 0, "max": 2000, "step": 25, "desc": "Metres added to the distance held behind a stopped lead in bad weather.", "label_format": "meters_1"},
      {"type": "option", "param": "WeatherReduceAcceleration", "label": "Acceleration Reduction", "min": 0, "max": 100, "step": 5, "desc": "Percent taken off the acceleration ceiling in bad weather.", "label_format": "percent"},
      {"type": "option", "param": "WeatherReduceLateralAcceleration", "label": "Lateral Acceleration Reduction", "min": 0, "max": 100, "step": 5, "desc": "Percent taken off the lateral acceleration ceiling in bad weather, so curves are taken slower.", "label_format": "percent"},
      {"type": "readonly", "param": "WeatherState", "label": "Detected Weather",
       "desc": "The condition currently applied: clear, rain, rain_storm, snow or low_visibility.",
       "visible_if": {"param": "WeatherOffsetsEnabled", "eq": "1"}},
    ],
  },
  "navigation__carrot_tuning__navi": {
    "id": "navigation__carrot_tuning__navi",
    "title": "Navigation",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "Navigation Speed Control"},
      {"type": "option", "param": "AutoNaviSpeedCtrlMode", "label": "Navigation Speed Ctrl Mode", "min": 0, "max": 3, "step": 1, "desc": "0=Off, 1=Limit to nav speed, 2=Limit with early decel."},
      {"type": "option", "param": "AutoNaviSpeedDecelRate", "label": "Navigation Speed Decel Rate", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoNaviSpeedSafetyFactor", "label": "Navigation Speed Safety Factor", "min": 50, "max": 150, "step": 5, "desc": "Percent of nav speed to use as target (100 = exact limit)."},
      {"type": "option", "param": "AutoNaviSpeedCtrlEnd", "label": "Navigation Speed Ctrl End Distance", "min": 0, "max": 30, "step": 1, "desc": "Distance after the speed limit point to resume normal cruise."},
      {"type": "section", "label": "Stop / Speed Camera"},
      {"type": "bool", "param": "CarrotLongitudinalSourceEnabled", "label": "Traffic Light Stop & Go", "desc": "Master switch for the vision traffic-light chain: brake for red lights and start on green, no phone connection required. Off disables automatic traffic-light stops. Phone-app longitudinal tuning (follow time, comfort braking, stop point) also flows through this switch."},
      {"type": "bool", "param": "SameSpiCamFilter", "label": "Same Direction Speed Cam Filter"},
      {"type": "option", "param": "TrafficStopDistanceAdjust", "label": "Traffic Stop Distance Adjust", "min": -500, "max": 500, "step": 10, "desc": "Fine-tune stop distance for traffic lights (cm)."},
      {"type": "option", "param": "TrafficLightDetectMode", "label": "Traffic Light Detect Mode", "min": 0, "max": 2, "step": 1},
      {"type": "section", "label": "Road Speed Limits"},
      {"type": "option", "param": "SpeedFromPCM", "label": "Speed Source PCM", "min": 0, "max": 2, "step": 1, "desc": "1 = take the ACC set speed from the car (PCM). Required on Toyota: its PCM consumes the +/- buttons itself, so openpilot would otherwise keep its own set speed while the cluster moves."},
      {"type": "option", "param": "AutoRoadSpeedLimitOffset", "label": "Road Speed Limit Offset", "min": -20, "max": 20, "step": 1},
      {"type": "option", "param": "RoadType", "label": "Road Type", "min": 0, "max": 2, "step": 1},
      {"type": "section", "label": "Vehicle CAN Speed Arbitration"},
      {"type": "option", "param": "VehicleSpeedCameraDistanceTime", "label": "Speed Camera Alert Time", "min": 10, "max": 200, "step": 1, "desc": "Synthesises a camera distance when the car sends only an enforcement speed. 0.1 s units; 60 = 6.0 s."},
      {"type": "option", "param": "VehicleNaviCanControl", "label": "Vehicle Navi CAN Control", "min": 0, "max": 3, "step": 1, "desc": "Send navigation-based speed limits to the car over CAN."},
      {"type": "bool", "param": "VehicleNaviSchoolZoneControl", "label": "School Zone CAN Control"},
      {"type": "option", "param": "VehicleSpeedCameraControlMode", "label": "Speed Camera Control Mode", "min": 0, "max": 3, "step": 1},
      {"type": "section", "label": "Section Average Speed"},
      {"type": "bool", "param": "VehicleNaviSectionAvgControl", "label": "Section Avg Control", "desc": "Inside a point-to-point average speed section, allow up to the cruise set speed while the running average stays under the limit. Time banked in congestion is spent over the next kilometre."},
      {"type": "option", "param": "VehicleNaviSectionAvgMargin", "label": "Section Avg Margin", "min": 0, "max": 10, "step": 1, "desc": "Km/h subtracted from the section limit as the target average. Higher = more headroom before the section cap lifts."},
      {"type": "section", "label": "Speed Bumps"},
      {"type": "option", "param": "AutoNaviSpeedBumpEndDistance", "label": "Speed Bump End Distance", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoNaviCountDownMode", "label": "Countdown Mode", "min": 0, "max": 2, "step": 1},
      {"type": "option", "param": "AutoNaviSpeedBumpSpeed", "label": "Speed Bump Target Speed", "min": 0, "max": 100, "step": 1},
      {"type": "option", "param": "AutoNaviSpeedBumpTime", "label": "Speed Bump Hold Time", "min": 0, "max": 20, "step": 1},
      {"type": "section", "label": "Rear Camera"},
      {"type": "option", "param": "AutoNaviRearCameraHoldDistance", "label": "Rear Camera Hold Distance", "min": 0, "max": 300, "step": 10, "desc": "Distance over which navigation speed control stays paused while the rear camera (reverse gear) is active, in centimetres."},
    ],
  },
  "navigation__carrot_tuning__speed": {
    "id": "navigation__carrot_tuning__speed",
    "title": "Turns & Curves",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "ATC Turn Control"},
      {"type": "option", "param": "AutoTurnControl", "label": "Auto Turn Control", "min": 0, "max": 3, "step": 1, "desc": "0=Off, 1=Steering only, 2=Speed + steering (default), 3=Speed only."},
      {"type": "option", "param": "AutoTurnControlSpeedTurn", "label": "Auto Turn Speed Threshold", "min": 0, "max": 200, "step": 5, "desc": "Speed below which auto turn activates."},
      {"type": "option", "param": "AutoTurnControlTurnEnd", "label": "Auto Turn End Distance", "min": 0, "max": 500, "step": 10, "desc": "Distance before the turn to end control."},
      {"type": "bool", "param": "AutoTurnMapChange", "label": "Auto Turn on Navi Lane Change"},
      {"type": "option", "param": "AutoTurnDistOffset", "label": "Auto Turn Distance Offset", "min": -200, "max": 200, "step": 10, "desc": "Shift the auto turn trigger point earlier or later."},
      {"type": "section", "label": "Fork Control"},
      {"type": "option", "param": "AutoForkDistOffset", "label": "Fork Merge Distance Offset", "min": -200, "max": 200, "step": 10},
      {"type": "option", "param": "AutoForkDistOffsetH", "label": "Fork Merge Distance Offset (Highway)", "min": -200, "max": 200, "step": 10},
      {"type": "option", "param": "AutoDoForkBlinkerDist", "label": "Fork Blinker Trigger Distance", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoDoForkBlinkerDistH", "label": "Fork Blinker Trigger Distance (Highway)", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoDoForkNavDist", "label": "Fork Navi Trigger Distance", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoDoForkNavDistH", "label": "Fork Navi Trigger Distance (Highway)", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoDoForkDecalDist", "label": "Fork Decel Trigger Distance", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoDoForkDecalDistH", "label": "Fork Decel Trigger Distance (Highway)", "min": 0, "max": 500, "step": 10},
      {"type": "option", "param": "AutoForkDecalRate", "label": "Fork Decel Rate", "min": 0, "max": 300, "step": 10},
      {"type": "option", "param": "AutoForkDecalRateH", "label": "Fork Decel Rate (Highway)", "min": 0, "max": 300, "step": 10},
      {"type": "option", "param": "AutoForkSpeedMin", "label": "Fork Minimum Speed", "min": 0, "max": 200, "step": 5},
      {"type": "option", "param": "AutoForkSpeedMinH", "label": "Fork Minimum Speed (Highway)", "min": 0, "max": 200, "step": 5},
      {"type": "option", "param": "AutoKeepForkSpeed", "label": "Fork Keep Speed", "min": 0, "max": 200, "step": 5},
      {"type": "option", "param": "AutoKeepForkSpeedH", "label": "Fork Keep Speed (Highway)", "min": 0, "max": 200, "step": 5},
      {"type": "section", "label": "Turn Speed"},
      {"type": "option", "param": "MapTurnSpeedFactor", "label": "Map Turn Speed Factor", "min": 50, "max": 150, "step": 5, "desc": "Percent of the nav-recommended turn speed to use."},
      {"type": "option", "param": "TurnSpeedControlMode", "label": "Turn Speed Control Mode", "min": 0, "max": 3, "step": 1},
      {"type": "section", "label": "Curve Speed"},
      {"type": "option", "param": "AutoCurveSpeedFactor", "label": "Curve Speed Factor", "min": 50, "max": 200, "step": 5, "desc": "How much lateral acceleration to allow below 80 km/h, in percent. Higher slows more for curves. 100 is neutral."},
      {"type": "option", "param": "AutoCurveSpeedAggressiveness", "label": "Normal Road Curve Aggressiveness", "min": 0, "max": 200, "step": 5, "desc": "How early to react to curves on normal roads. Lower reacts to gentler curves. Only applies while Smart Cruise Control (Vision) is on."},
      {"type": "option", "param": "AutoCurveSpeedFactorH", "label": "Curve Speed Factor (Highway)", "min": 50, "max": 200, "step": 5, "desc": "How much lateral acceleration to allow at or above 80 km/h, in percent. Higher slows more for curves. 100 is neutral."},
      {"type": "option", "param": "AutoCurveSpeedAggressivenessH", "label": "Highway Curve Aggressiveness", "min": 0, "max": 200, "step": 5, "desc": "How early to react to curves on the highway. Lower reacts to gentler curves. Only applies while Smart Cruise Control (Vision) is on."},
      {"type": "option", "param": "AutoCurveSpeedLowerLimit", "label": "Curve Speed Lower Limit", "min": 0, "max": 100, "step": 5},
      {"type": "option", "param": "UseLaneLineCurveSpeed", "label": "Lane Line Curve Speed Gate", "min": 0, "max": 100, "step": 5, "desc": "Below this curve speed (km/h), the lane-line curvature correction is suppressed so tight bends rely on the map/vision curve speed alone. 0 disables the gate."},
      {"type": "section", "label": "Road Limit Raising"},
      {"type": "bool", "param": "AutoUpRoadLimit", "label": "Auto Up Road Limit"},
      {"type": "option", "param": "AutoUpRoadLimit40KMH", "label": "Auto Up 40 km/h Road Limit", "min": 0, "max": 60, "step": 5},
      {"type": "bool", "param": "AutoUpHighwayRoadLimit", "label": "Auto Up Highway Limit"},
      {"type": "option", "param": "AutoUpHighwayRoadLimit40KMH", "label": "Auto Up 40 km/h Highway Limit", "min": 0, "max": 60, "step": 5},
    ],
  },
  "navigation__carrot_tuning__tuning": {
    "id": "navigation__carrot_tuning__tuning",
    "title": "Lateral Tuning",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "FLM 转矩学习"},
      {"type": "bool", "param": "FlmRuntimeOverridesEnabled", "label": "FLM 运行时覆盖", "desc": "将 FLM 分析得到的摩擦曲线/车辆旋钮应用到转矩控制器"},
      {"type": "action", "action": "flm_analysis_request", "label": "运行 FLM 后台分析", "button": "RUN", "desc": "停车时分析最近的行驶路线，自动整定转矩摩擦特性（要求 offroad 且车道居中关闭）"},
      {"type": "custom", "custom": "flm_status", "label": "分析状态"},
      {"type": "separator"},
      {"type": "section", "label": "Blind Spot"},
      {"type": "bool", "param": "DisableBlindSpot", "label": "Disable Blind Spot"},
      {"type": "option", "param": "DynamicBlindRange", "label": "Dynamic Blind Spot Range", "min": 0, "max": 200, "step": 5},
      {"type": "option", "param": "DynamicBlindDistance", "label": "Dynamic Blind Spot Distance", "min": 0, "max": 200, "step": 5},
      {"type": "option", "param": "SideBsdDelayTime", "label": "Side Blind Spot Delay", "min": 0, "max": 50, "step": 1},
      {"type": "option", "param": "SideRelDistTime", "label": "Side Relative Distance Time", "min": 0, "max": 50, "step": 1},
      {"type": "option", "param": "SidevRelDistTime", "label": "Side vRel Distance Time", "min": 0, "max": 50, "step": 1},
    ],
  },
  "navigation__carrot_tuning__display": {
    "id": "navigation__carrot_tuning__display",
    "title": "Display & Sound",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "Steering Suspend"},
      {"type": "option", "param": "LatSuspendAngleDeg", "label": "Lateral Suspend Angle", "min": 45, "max": 300, "step": 1, "desc": "Steering angle at which lateral control pauses while you steer. 300° effectively disables it. CarrotPilot stores 0.1-degree units for this parameter but its code, like this port, compares the raw value against the steering angle, so the number reads as degrees here.", "label_format": "degrees"},
      {"type": "section", "label": "Cluster Map"},
      {"type": "option", "param": "ClusterNaviMapTheme", "label": "Cluster Navigation Map Theme", "min": 0, "max": 2, "step": 1, "label_format": "label_map", "label_map": {"0": "Auto", "1": "Dark", "2": "Light"}},
      {"type": "option", "param": "ClusterNaviMapType", "label": "Cluster Navigation Map Type", "min": 0, "max": 10, "step": 1},
      {"type": "option", "param": "ClusterNaviMapFps", "label": "Cluster Navigation Map FPS", "min": 1, "max": 60, "step": 1, "desc": "Refresh rate of the external cluster map, in frames per second."},
      {"type": "bool", "param": "CarrotNaviHudMapProfile", "label": "Cluster Map Profile", "desc": "Enable the cluster map HUD profile overlay."},
      {"type": "section", "label": "Cluster HUD (external display required)"},
      {"type": "bool", "param": "ClusterHud", "label": "Cluster HUD", "desc": "Master switch for the external cluster HUD renderer."},
      {"type": "option", "param": "ClusterHudBrightness", "label": "Cluster HUD Brightness", "min": 0, "max": 100, "step": 1, "label_format": "percent_compact"},
      {"type": "option", "param": "ClusterHudCameraViewMode", "label": "Cluster HUD Camera View Mode", "min": 0, "max": 4, "step": 1, "label_format": "label_map", "label_map": {"0": "Default", "1": "Ego Bottom", "2": "Road Camera", "3": "Wide Camera", "4": "Auto Camera"}},
      {"type": "option", "param": "ClusterHudCoreMode", "label": "Cluster HUD Core Mode", "min": 0, "max": 10, "step": 1},
      {"type": "bool", "param": "ClusterHudDebug", "label": "Cluster HUD Debug", "desc": "Show debug overlays on the external cluster."},
      {"type": "option", "param": "ClusterHudEncoder", "label": "Cluster HUD Encoder", "min": 0, "max": 3, "step": 1, "label_format": "label_map", "label_map": {"0": "Auto", "1": "JPEG", "2": "Hardware H.264", "3": "Software H.264"}},
      {"type": "option", "param": "ClusterHudLiveFps", "label": "Cluster HUD Live FPS", "min": 1, "max": 60, "step": 1},
      {"type": "bool", "param": "ClusterHudMirror", "label": "Cluster HUD Mirror", "desc": "Mirror the external cluster display horizontally."},
      {"type": "option", "param": "ClusterHudOrientation", "label": "Cluster HUD Orientation", "min": 0, "max": 3, "step": 1},
      {"type": "option", "param": "ClusterHudPanelLayout", "label": "Cluster HUD Panel Layout", "min": 0, "max": 1, "step": 1, "label_format": "label_map", "label_map": {"0": "Driving Left", "1": "Driving Right"}},
      {"type": "option", "param": "ClusterHudPriority", "label": "Cluster HUD Priority", "min": 0, "max": 100, "step": 1},
      {"type": "bool", "param": "ClusterHudRadarDisplay", "label": "Cluster HUD Radar Display", "desc": "Draw radar tracks on the external cluster."},
      {"type": "option", "param": "ClusterHudRadarInfo", "label": "Cluster HUD Radar Info", "min": 0, "max": 4, "step": 1, "label_format": "label_map", "label_map": {"0": "None", "1": "Vehicle Speed", "2": "Speed + Distance", "3": "All Speeds", "4": "All Speeds + Distance"}},
      {"type": "bool", "param": "ClusterHudRadarSourceColor", "label": "Cluster HUD Radar Source Color", "desc": "Color radar tracks by their detection source."},
      {"type": "option", "param": "ClusterHudScreenMode", "label": "Cluster HUD Screen Mode", "min": 0, "max": 6, "step": 1, "label_format": "label_map", "label_map": {"0": "Default", "1": "Debug", "2": "Debug System", "3": "Debug Graph", "4": "Debug Graph Right", "5": "Trip Report", "6": "Navi"}},
      {"type": "option", "param": "ClusterHudTheme", "label": "Cluster HUD Theme", "min": 0, "max": 2, "step": 1, "label_format": "label_map", "label_map": {"0": "Auto", "1": "Dark", "2": "Light"}},
    ],
  },
  "navigation__carrot_tuning__vehicle": {
    "id": "navigation__carrot_tuning__vehicle",
    "title": "Vehicle",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "Radar / Tracks"},
      {"type": "bool", "param": "EnableRadarTracks", "label": "Enable Radar Tracks", "desc": "BYD only: feed corner-radar tracks into the radar interface."},
      {"type": "option", "param": "SoundVolumeAdjust", "label": "Alert Volume", "min": 5, "max": 200, "step": 5, "desc": "Scale every alert sound, in percent. 100 keeps the current loudness."},
      {"type": "option", "param": "SoundVolumeAdjustEngage", "label": "Engage Chime Volume", "min": 5, "max": 200, "step": 5, "desc": "Scale the engage / disengage / reverse chimes, in percent."},
      {"type": "option", "param": "EnableSpeedTF", "label": "Speed-dependent Follow Time", "min": -3, "max": 1, "step": 1, "desc": "Shrink the follow distance as speed rises. Off disables it; the three profiles differ in how far up the speed range the gap keeps tightening.", "label_format": "label_map", "label_map": {"1": "Linear", "0": "Off", "-1": "30/60/90", "-2": "40/80/120", "-3": "50/100/150"}},
      {"type": "section", "label": "Driving Mode"},
      {"type": "option", "param": "MyDrivingMode", "label": "My Driving Mode", "min": 1, "max": 4, "step": 1},
      {"type": "option", "param": "MyDrivingModeAuto", "label": "My Driving Mode Auto", "min": 0, "max": 2, "step": 1},
      {"type": "section", "label": "Alerts"},
      {"type": "bool", "param": "MuteSeatbelt", "label": "Mute Seatbelt Alert", "desc": "Suppress the seatbelt-not-latched engage block. The car still shows its own warning; use only where the belt is genuinely fastened."},
      {"type": "bool", "param": "MuteDoor", "label": "Mute Door Alert", "desc": "Suppress the door-open engage block. The car still shows its own warning; use only if a sensor falsely reports an open door."},
    ],
  },
  "navigation__carrot_tuning__developer": {
    "id": "navigation__carrot_tuning__developer",
    "title": "Developer",
    "parent": "carrot",
    "widgets": [
      {"type": "section", "label": "Hardware / Tests"},
      {"type": "bool", "param": "ShowDebugLog", "label": "Show Debug Log"},
      {"type": "section", "label": "Navigation Control (advanced)"},
      {"type": "bool", "param": "CarrotTrafficCongestionEnabled", "label": "Traffic Congestion Slowdown", "desc": "Fold the phone app traffic congestion report into map-based cruise control. Only ever lowers the target speed. Needs Smart Cruise Control - Map to be on as well."},
      {"type": "bool", "param": "CarrotNavLaneGuideBlockEnabled", "label": "Lane Guide Blocking", "desc": "Let the phone app guided-lane arrows block lane changes toward non-guided lanes. Only ever adds blocking."},
      {"type": "section", "label": "ONNX Vision Detection (BSD / Lane)"},
      {"type": "bool", "param": "OnnxBsdEnabled", "label": "ONNX Blind Spot Detection", "desc": "Run the ONNX blind-spot model on the camera image and report side obstacles in the UI. Off unloads the model and frees its memory; the thresholds below have no effect."},
      {"type": "option", "param": "OnnxBsdThreshold", "label": "BSD Detection Threshold", "min": 25, "max": 100, "step": 5, "desc": "Confidence threshold for ONNX blind-spot detection, in percent. Higher means fewer, more certain detections."},
      {"type": "option", "param": "OnnxBsdSmoothingMs", "label": "BSD Smoothing Time", "min": 100, "max": 500, "step": 50, "desc": "How long a blind-spot object must persist before it is reported.", "label_format": "ms"},
      {"type": "option", "param": "OnnxBsdIntervalMs", "label": "BSD Inference Interval", "min": 50, "max": 1000, "step": 50, "desc": "Time between blind-spot inferences.", "label_format": "ms"},
      {"type": "option", "param": "OnnxLaneThreshold", "label": "Lane Detection Threshold", "min": 5, "max": 100, "step": 5, "desc": "Confidence threshold for ONNX lane detection, in percent."},
      {"type": "option", "param": "OnnxLaneIntervalMs", "label": "Lane Inference Interval", "min": 600, "max": 2000, "step": 100, "desc": "Time between lane inferences. Values below 600 ms are raised by the server, which would saturate a CPU core.", "label_format": "ms"},
      {"type": "section", "label": "Vehicle / Speed Calibration"},
      {"type": "bool", "param": "BydBsdType2", "label": "BYD BSD Type 2", "desc": "Use the second blind-spot detection variant on BYD platforms."},
      {"type": "bool", "param": "BydLatUseSiglin", "label": "BYD Lateral Signal Lines", "desc": "Use signal-line based lateral state on BYD platforms."},
      {"type": "bool", "param": "BydLowSpdLong", "label": "BYD Low Speed Longitudinal", "desc": "Allow longitudinal control at low speed on BYD platforms."},
      {"type": "bool", "param": "BydModifiedStockLong", "label": "BYD Modified Stock Longitudinal", "desc": "Run the modified stock longitudinal path on BYD platforms."},
      {"type": "bool", "param": "BydMpcTsr", "label": "BYD MPC TSR", "desc": "Feed traffic-sign recognition into the BYD MPC."},
      {"type": "bool", "param": "EnableExtRadar", "label": "External Radar", "desc": "Use an external radar unit instead of the stock one."},
      {"type": "bool", "param": "UseRedPanda", "label": "Use Red Panda", "desc": "Select the BYD safety configuration for red panda hardware."},
      {"type": "int", "param": "SpeedCorrect30", "label": "Speed Correct @ 30 km/h", "desc": "Dash-speed correction at 30 km/h, in tenths of km/h (10 = +1.0 km/h). Interpolated in between.", "min": -50, "max": 50, "step": 1},
      {"type": "int", "param": "SpeedCorrect60", "label": "Speed Correct @ 60 km/h", "desc": "Dash-speed correction at 60 km/h, in tenths of km/h (10 = +1.0 km/h). Interpolated in between.", "min": -50, "max": 50, "step": 1},
      {"type": "int", "param": "SpeedCorrect90", "label": "Speed Correct @ 90 km/h", "desc": "Dash-speed correction at 90 km/h, in tenths of km/h (10 = +1.0 km/h). Interpolated in between.", "min": -50, "max": 50, "step": 1},
      {"type": "int", "param": "SpeedCorrect120", "label": "Speed Correct @ 120 km/h", "desc": "Dash-speed correction at 120 km/h, in tenths of km/h (10 = +1.0 km/h). Interpolated in between.", "min": -50, "max": 50, "step": 1},
    ],
  },
  "steering__mads": {
    "id": "steering__mads",
    "title": "Customize MADS",
    "parent": "steering",
    "widgets": [
      {"type": "bool", "param": "MadsMainCruiseAllowed", "label": "Steer When Cruise On"},
      {"type": "bool", "param": "MadsUnifiedEngagementMode", "label": "Steer When Cruise Set"},
      {"type": "multiple_button", "param": "MadsSteeringMode", "label": "Steering on Brake",
       "buttons": ["Remain Active", "Pause", "Disengage"]},
      {"type": "bool", "param": "MazdaTjaButton", "label": "Mazda TJA Button",
       "visible_if": {"param": "CarBrand", "eq": "mazda"},
       "desc": "Use the TJA button on Mazda steering wheels to toggle MADS."},
    ],
  },
  "steering__lane_change": {
    "id": "steering__lane_change",
    "title": "Customize Lane Change",
    "parent": "steering",
    "widgets": [
      {"type": "option", "param": "AutoLaneChangeTimer", "label": "Auto Lane Change by Blinker",
       "min": -1, "max": 5, "step": 1, "label_format": "lane_change_timer", "layout": "stacked",
       "desc": "Set a timer to delay the auto lane change operation when the blinker is used. "
               "No nudge on the steering wheel is required to auto lane change if a timer is set. Default is Nudge. "
               "Please use caution when using this feature. Only use the blinker when traffic and road conditions permit."},
      # zoompilot: an auto (nudgeless) setting drops back to nudge below this speed.
      # Mirrors big UI lane_change_settings.py option_item_sp with Switch(NUDGE_UNDER_PARAM).
      {"type": "option", "param": "AutoLaneChangeNudgeUnderSpeed", "label": "Nudge Under",
       "min": 20, "max": 130, "step": 5, "label_format": "nudge_under_speed", "layout": "inline",
       "desc": "Below this speed, push the wheel to change lanes. Above it, the car changes lanes by itself. Off: no push needed at any speed.",
       "switch": {"param": "AutoLaneChangeNudgeUnder", "off_label": "Off"}},
      {"type": "separator"},
      {"type": "bool", "param": "AutoLaneChangeBsmDelay", "label": "Auto Lane Change: Delay with Blind Spot",
       "desc": "Toggle to enable a delay timer for seamless lane changes when blind spot monitoring (BSM) "
               "detects a obstructing vehicle, ensuring safe maneuvering."},
      {"type": "separator"},
      # RoadEdgeLaneChangeMode (relc.RoadEdgeMode): 0=Off, 1=Audible, 2=Silent —
      # mirrors big UI lane_change_settings.py multiple_button [Off, Audible, Silent].
      {"type": "multiple_button", "param": "RoadEdgeLaneChangeEnabled", "label": "Block Lane Change: Road Edge Detection",
       "buttons": ["Off", "Audible", "Silent"],
       "desc": "Blocks the lane change if the model sees a road edge on your signaled side. "
               "Silent shows the alert without the chime."},
      {"type": "separator"},
      {"type": "multiple_button", "param": "LaneChangeSmoothing", "label": "Lane Change Smoothing",
       "buttons": ["Off", "Fast", "Medium", "Slow", "Extra Slow"],
       "desc": "Slow automatic lane changes to a chosen pace. Off is stock; every pace is gentler than stock. The end-of-maneuver correction keeps its authority at every pace, so the car settles into the new lane without a wheel snap."},
    ],
  },
  # [legacy / non-UI] Native following_profile_toggles.py folds this into the
  # Cruise page (see PANELS["cruise"] following_profile_inline). Kept only for
  # params_api.py PANEL_PARAM_WHITELIST compatibility; no UI links to it.
  "cruise__following_profiles": {
    "id": "cruise__following_profiles",
    "title": "Following Profile",
    "parent": "cruise",
    "custom": "following_profile",
    "widgets": [],
  },
  "steering__torque": {
    "id": "steering__torque",
    "title": "Customize Torque Params",
    "parent": "steering",
    "widgets": [
      {"type": "bool", "param": "LateralJerkTorqueController", "label": "Lateral Jerk Torque Controller", "offroad_only": True,
       "desc": "Looks ahead at planned steering to reduce sudden corrections, so the wheel moves more smoothly through turns. Works with Self-Tune and custom tuning. Thanks to @twilsonco for the implementation."},
      {"type": "action", "action": "torque_tune_version_small", "label": "Torque Control Tune Version (Small Models)", "button": "SELECT",
       "desc": "Select the version of Torque Control Tune to use while the small model is driving."},
      {"type": "action", "action": "torque_tune_version_big", "label": "Torque Control Tune Version (Big Models)", "button": "SELECT",
       "desc": "Select the version of Torque Control Tune to use while a big model is driving."},
      {"type": "bool", "param": "LiveTorqueParamsToggle", "label": "Self-Tune", "offroad_only": True,
       "desc": "Enables self-tune for Torque lateral control for platforms that do not use Torque lateral control by default."},
      {"type": "bool", "param": "LiveTorqueParamsRelaxedToggle", "label": "Less Restrict Settings for Self-Tune (Beta)",
       "desc": "Less strict settings when using Self-Tune. This allows torqued to be more forgiving when learning values.",
       "visible_if": {"param": "LiveTorqueParamsToggle", "eq": "1"}, "offroad_only": True},
      {"type": "bool", "param": "CustomTorqueParams", "label": "Enable Custom Tuning", "offroad_only": True,
       "desc": "Enables custom tuning for Torque lateral control. Modifying Lateral Acceleration Factor and Friction below will override the offline values indicated in the YAML files within \"opendbc/car/torque_data\". The values will also be used live when \"Manual Real-Time Tuning\" toggle is enabled."},
      {"type": "bool", "param": "TorqueParamsOverrideEnabled", "label": "Manual Real-Time Tuning",
       "desc": "Enforces the torque lateral controller to use the fixed values instead of the learned values from Self-Tune. Enabling this toggle overrides Self-Tune values.",
       "visible_if": {"param": "CustomTorqueParams", "eq": "1"}, "offroad_only": True},
      {"type": "option", "param": "TorqueParamsOverrideLatAccelFactor", "label": "Lateral Acceleration Factor",
       "min": 1, "max": 500, "step": 1, "label_format": "torque_lat_accel",
       "visible_if": {"param": "CustomTorqueParams", "eq": "1"}},
      {"type": "option", "param": "TorqueParamsOverrideFriction", "label": "Friction",
       "min": 1, "max": 100, "step": 1, "label_format": "torque_friction",
       "visible_if": {"param": "CustomTorqueParams", "eq": "1"}},
    ],
  },
  "cruise__sla": {
    "id": "cruise__sla",
    "title": "Speed Limit",
    "parent": "cruise",
    "widgets": [
      {"type": "multiple_button", "param": "SpeedLimitMode", "label": "Speed Limit",
       "buttons": ["Off", "Info", "Warning", "Assist"]},
      {"type": "subpanel", "target": "cruise__sla__policy", "label": "Customize Source", "button": "CUSTOMIZE"},
      {"type": "multiple_button", "param": "SpeedLimitOffsetType", "label": "Speed Limit Offset",
       "buttons": ["None", "Fixed", "%", "Tiered"]},
      {"type": "option", "param": "SpeedLimitValueOffset", "label": "Offset Value",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "visible_if": {"param": "SpeedLimitOffsetType", "ne": "0"}},
      {"type": "subpanel", "target": "cruise__sla__tiered", "label": "Manage Tiered Offsets", "button": "CUSTOMIZE",
       "visible_if": {"param": "SpeedLimitOffsetType", "eq": "3"}},
      {"type": "multiple_button", "param": "SpeedLimitConfirmOnChange", "label": "Confirm Limit Changes",
       "buttons": ["Never", "Lower", "Higher", "Both"],
       "desc": "Ask before taking a new speed limit. Adds to the low-speed confirmation, never replaces it."},
      {"type": "bool", "param": "SpeedLimitChangedAlert", "label": "Speed Limit Change Alert",
       "desc": "Play a chime and show an alert whenever the displayed speed limit changes (jump larger than 5 km/h within 2 seconds)."},
    ],
  },
  "cruise__sla__tiered": {
    "id": "cruise__sla__tiered",
    "title": "Manage Tiered Offsets",
    "parent": "cruise__sla",
    "widgets": [
      {"type": "option", "param": "SpeedLimitTierOffset0", "label": "Up to 30 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
      {"type": "option", "param": "SpeedLimitTierOffset1", "label": "31-50 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
      {"type": "option", "param": "SpeedLimitTierOffset2", "label": "51-60 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
      {"type": "option", "param": "SpeedLimitTierOffset3", "label": "61-80 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
      {"type": "option", "param": "SpeedLimitTierOffset4", "label": "81-100 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
      {"type": "option", "param": "SpeedLimitTierOffset5", "label": "101-120 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
      {"type": "option", "param": "SpeedLimitTierOffset6", "label": "Above 120 km/h",
       "min": -30, "max": 30, "step": 1, "label_format": "speed_limit_offset",
       "desc": "Offset applied to the speed limit in this range."},
    ],
  },
  "cruise__sla__policy": {
    "id": "cruise__sla__policy",
    "title": "Speed Limit Source",
    "parent": "cruise__sla",
    "widgets": [
      {"type": "multiple_button", "param": "SpeedLimitPolicy", "label": "Speed Limit Source",
       "buttons": ["Car Only", "Map Only", "Car First", "Map First", "Combined"]},
    ],
  },
  "network__advanced": {
    "id": "network__advanced",
    "title": "Advanced Network",
    "parent": "network",
    "custom": "network_advanced",
    "widgets": [
      {"type": "bool", "param": "GsmRoaming", "label": "Enable Roaming"},
      {"type": "bool", "param": "GsmMetered", "label": "Cellular Metered",
       "desc": "Prevent large data uploads when on a metered cellular connection"},
    ],
  },
  "bluetooth__advanced": {
    "id": "bluetooth__advanced",
    "title": "Bluetooth Advanced",
    "parent": "bluetooth",
    "custom": "bluetooth_advanced",
    "widgets": [],
  },
  # eGPU status subpanel — mirrors sidebarSP eGPU icon state
  "carrot__egpu": {
    "id": "carrot__egpu",
    "title": "eGPU",
    "parent": "carrot",
    "custom": "egpu",
    "widgets": [],
  },
  "cruise__longitudinal_mpc_tuning": {
    "id": "cruise__longitudinal_mpc_tuning",
    "title": "Longitudinal MPC Tuning",
    "parent": "cruise",
    "custom": "longitudinal_mpc_tuning",
    "widgets": [],
  },
}


def panel_ids() -> list[str]:
  return [p["id"] for p in PANELS]


def get_panel(panel_id: str) -> dict[str, Any] | None:
  if panel_id in SUBPANELS:
    return SUBPANELS[panel_id]
  for p in PANELS:
    if p["id"] == panel_id:
      return p
  return None


# Declared depths, memoised per process. They come from the compiled key table, so they
# cannot change without a restart; a panel fetch per request would otherwise re-ask the
# store for every key on the page.
_LEVEL_CACHE: dict[str, dict[str, int]] = {}


def declared_tuning_metadata(names) -> dict[str, dict[str, int]]:
  """`{name: {tuningLevel, settingsTier}}` read from the compiled key table.

  The numbers are declared once, in `openpilot/common/params_keys.h`, and compiled into
  `libparams_c.so`. Reading them here is what keeps this catalogue from being a second,
  hand-maintained opinion about how deep a knob sits and which settings tier owns it: a
  control added to the header shows up with the right depth without an edit in this file.

  A host with no store, or a device whose `libparams_c.so` predates the metadata, gets an
  empty map and therefore no extra fields at all - the pre-metadata payload. That is why
  the caller must treat a missing key as "no opinion" rather than as level 0.
  """
  names = [n for n in dict.fromkeys(names) if n]
  if not names:
    return {}
  unknown = [n for n in names if n not in _LEVEL_CACHE]
  if unknown:
    try:
      from openpilot.common.params import Params
      from openpilot.sunnypilot.common.param_read import read_settings_tier, read_tuning_level

      params = Params()
      for name in unknown:
        _LEVEL_CACHE[name] = {
          "tuningLevel": read_tuning_level(params, name, 0),
          "settingsTier": read_settings_tier(params, name, 1),
        }
    except Exception:
      return {}
  return {n: _LEVEL_CACHE[n] for n in names}


def stamped_widgets(widgets: list[dict]) -> list[dict]:
  """The widgets with their declared depth attached.

  Both fetch paths go through this - `panel_schema` for the root panels and
  `params_api.panel_values` for a single panel, subpanels included. Subpanels matter: the
  carrot tuning page is entirely subpanels, so stamping only `PANELS` would have left
  every control on it without a depth.
  """
  metadata = declared_tuning_metadata([w.get("param") for w in _walk_widgets(widgets)])
  return _stamp_tuning_metadata(widgets, metadata)


def _walk_widgets(widgets: list[dict]):
  """Yield every widget in the tree, tabs included."""
  for w in widgets:
    yield w
    if isinstance(w.get("widgets"), list):
      yield from _walk_widgets(w["widgets"])


def _stamp_tuning_metadata(widgets: list[dict], metadata: dict[str, dict[str, int]]) -> list[dict]:
  """Copy each widget with its declared depth attached, recursing into tabs.

  Copies rather than mutates: `PANELS` is module state, and handing a caller a reference
  into it would let one request's payload change the next one's.
  """
  out = []
  for w in widgets:
    stamped = dict(w)
    meta = metadata.get(w.get("param") or "")
    if meta:
      stamped.update(meta)
    if isinstance(w.get("widgets"), list):
      stamped["widgets"] = _stamp_tuning_metadata(w["widgets"], metadata)
    out.append(stamped)
  return out


def panel_schema() -> dict[str, Any]:
  from webui.server.bridge.design_tokens import PANEL_ICONS, tokens_payload
  from webui.server.bridge.headless_util import is_headless_mode
  from webui.server.bridge.lite_util import is_lite_hw, should_hide_widget

  headless = is_headless_mode()
  lite = is_lite_hw()
  headless_hide_params = {
    "Brightness", "OnroadScreenOffBrightness", "OnroadScreenOffTimer",
    "InteractivityTimeout", "ScreenSaverEnabled", "ScreenSaverTimeout",
  }

  # One store read for the whole payload: every panel's params, resolved into the depth
  # each control was declared with. Memoised per process, so later panel fetches are free.
  declared_tuning_metadata([key for panel in PANELS for key in panel_param_keys(panel["id"])])

  def _filter_widgets(widgets: list[dict]) -> list[dict]:
    out = []
    for w in widgets:
      if should_hide_widget(w):
        continue
      if headless and w.get("param") in headless_hide_params:
        continue
      if w.get("type") == "separator" and out and out[-1].get("type") == "separator":
        continue
      out.append(w)
    return out

  panels_out = []
  for p in PANELS:
    if p["id"] in _NON_NAV_PANELS:
      continue
    entry = {**p, "icon": PANEL_ICONS.get(p["id"], "")}
    widgets = _filter_widgets(list(entry.get("widgets") or []))
    if headless and p.get("id") == "display":
      entry["headless_note"] = "Built-in display settings are hidden on headless devices."
      widgets.insert(0, {
        "type": "html",
        "i18n_key": "No built-in screen — brightness and screen saver do not apply. Camera stream settings below are used by Web UI.",
      })
      widgets.insert(1, {"type": "separator"})
    entry["widgets"] = stamped_widgets(widgets)
    panels_out.append(entry)
  return {
    "ok": True,
    "panels": panels_out,
    "subpanels": list(SUBPANELS.keys()),
    "headless": headless,
    "lite": lite,
    **tokens_payload(),
  }


def _collect_widget_keys(widgets: list[dict], keys: list[str], _seen: set[str] | None = None) -> None:
  seen = _seen if _seen is not None else set()
  for w in widgets:
    for dep_key in ("visible_if", "advanced_if"):
      dep = w.get(dep_key)
      if isinstance(dep, dict) and dep.get("param"):
        keys.append(dep["param"])
    if w.get("type") == "dual_button":
      for side in ("left", "right"):
        sk = (w.get(side) or {}).get("param")
        if sk:
          keys.append(sk)
      continue
    if w.get("type") == "tab" and "widgets" in w:
      _collect_widget_keys(w["widgets"], keys, seen)
      continue
    # A subpanel owns its own widgets, so its params belong to the parent's
    # coverage too - otherwise moving widgets into a subpanel would silently
    # drop them from panel_param_keys(). `seen` guards against a cycle.
    if w.get("type") == "subpanel" and w.get("target"):
      target = w["target"]
      if target not in seen:
        seen.add(target)
        sub = get_panel(target)
        if sub:
          _collect_widget_keys(sub.get("widgets", []), keys, seen)
      continue
    key = w.get("param")
    if key:
      keys.append(key)


def panel_param_keys(panel_id: str) -> list[str]:
  panel = get_panel(panel_id)
  if not panel:
    return []
  keys: list[str] = []
  _collect_widget_keys(panel.get("widgets", []), keys)
  return sorted(set(keys))
