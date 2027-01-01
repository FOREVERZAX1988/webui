"""Exact design tokens from openpilot/sunnypilot raylib UI (BIG 2160×1080)."""

from __future__ import annotations

DESIGN = {
  "width": 2160,
  "height": 1080,
  "sidebar_width": 500,
  "onroad_sidebar_width": 300,
  "panel_margin": 40,
  "close_btn_size": 200,
  "close_icon_size": 70,
  "nav_btn_height": 110,
  "nav_icon_size": 70,
  "list_row_height": 170,
  "toggle_width": 210,
  "toggle_height": 120,
  "border_size": 30,
  "border_roundness": 0.12,
  "panel_radius": 30,
  "list_font_size": 50,
  "nav_font_size": 55,
  "hud_speed_size": 176,
  "hud_unit_size": 66,
  "set_speed_size": 90,
  "alert_min_height": 271,
}

COLORS = {
  "sidebar": "#000000",
  "panel": "#292929",
  "panel_op": "#0a0a0a",
  "close_btn": "#292929",
  "close_btn_pressed": "#3b3b3b",
  "on_bg": "#1C65BA",
  "off_bg": "#393939",
  "button_primary": "#465BEA",
  "item_text": "#ffffff",
  "item_desc": "#808080",
  "text_selected": "#ffffff",
  "line_separator": "#3a3a3a",
  "disengaged": "#122839",
  "engaged": "#167f40",
  "override": "#89928d",
  "lat_only": "#00c8c8",
  "long_only": "#961ca8",
  "alert_normal": "#151515f1",
  "alert_user": "#da6f25",
  "alert_critical": "#c92231",
  "hud_engaged": "#80d8a6",
  "hud_disengaged": "#919b95",
  "metric_border": "rgba(255,255,255,0.33)",
  "temp_warn": "#daca25",
  "temp_danger": "#c92231",
}

PANEL_ICONS: dict[str, str] = {
  "device": "sunnypilot/selfdrive/assets/offroad/icon_home.png",
  "imu_calibration": "icons/shell.png",
  "network": "icons/network.png",
  "bluetooth": "sunnypilot/selfdrive/assets/offroad/icon_bluetooth.png",
  "sunnylink": "sunnypilot/selfdrive/assets/offroad/icon_cloud.png",
  "toggles": "sunnypilot/selfdrive/assets/offroad/icon_toggle.png",
  "software": "sunnypilot/selfdrive/assets/offroad/icon_software.png",
  "models": "sunnypilot/selfdrive/assets/offroad/icon_models.png",
  "steering": "sunnypilot/selfdrive/assets/offroad/icon_lateral.png",
  "cruise": "icons/speed_limit.png",
  "navigation": "sunnypilot/selfdrive/assets/offroad/icon_map.png",
  "carrot": "sunnypilot/selfdrive/assets/offroad/icon_map.png",
  "visuals": "sunnypilot/selfdrive/assets/offroad/icon_visuals.png",
  "display": "sunnypilot/selfdrive/assets/offroad/icon_display.png",
  "storage": "sunnypilot/selfdrive/assets/offroad/icon_models.png",
  "osm": "sunnypilot/selfdrive/assets/offroad/icon_map.png",
  "trips": "sunnypilot/selfdrive/assets/offroad/icon_trips.png",
  "vehicle": "sunnypilot/selfdrive/assets/offroad/icon_vehicle.png",
  "firehose": "sunnypilot/selfdrive/assets/offroad/icon_firehose.png",
  "developer": "icons/shell.png",
}

FONT_FILES = {
  "regular": "selfdrive/assets/fonts/Inter-Regular.ttf",
  "medium": "selfdrive/assets/fonts/Inter-Medium.ttf",
  "semibold": "selfdrive/assets/fonts/Inter-SemiBold.ttf",
  "bold": "selfdrive/assets/fonts/Inter-Bold.ttf",
  "op_medium": "selfdrive/assets/fonts/OpFont-Medium.otf",
  "audiowide": "selfdrive/assets/fonts/Audiowide-Regular.ttf",
}

# Native per-row button_width overrides (px at 2160x1080). SP's default is 300
# (styles.py:31 BUTTON_ACTION_WIDTH); stock list_view uses 250 (BUTTON_WIDTH).
# Keyed by widget param for multiple_button rows and by subpanel target for
# simple_button_item_sp rows, so panels.js can set --opui-segment-btn-w /
# button width inline without touching opui.css.
BUTTON_WIDTH_OVERRIDES: dict[str, int] = {
  # cruise_sub_layouts/speed_limit_settings.py:103,119,136
  "SpeedLimitMode": 380,
  "SpeedLimitOffsetType": 280,
  "SpeedLimitConfirmOnChange": 280,
  # cruise_sub_layouts/speed_limit_policy.py:43
  "SpeedLimitPolicy": 250,
  # alpha_longitudinal_toggles.py:67
  "MazdaRadarMode": 500,
  # cruise_zp.py:35, device.py:89, visuals.py:165
  "CurveSpeedProfile": 280,
  "DeviceBootMode": 364,
  "DevUIInfo": 350,
  # steering_sub_layouts/mads_settings.py:64, lane_change_settings.py:79,89
  "MadsSteeringMode": 350,
  "RoadEdgeLaneChangeEnabled": 280,
  "LaneChangeSmoothing": 280,
  # simple_button_item_sp widths (steering.py:56,61,90; cruise.py:122,128;
  # speed_limit_settings.py:108,141)
  "steering__mads": 800,
  "steering__lane_change": 800,
  "steering__torque": 850,
  "cruise__sla": 800,
  "cruise__longitudinal_mpc_tuning": 800,
  "cruise__sla__policy": 720,
  "cruise__sla__tiered": 720,
}

SIMPLE_BUTTON = {
  # native SimpleButtonActionSP (sunnypilot/widgets/list_view.py:65-70) +
  # Button default (widgets/button.py:28) + styles.py:35-36
  "width": 800,
  "height": 150,
  "border_radius": 20,
  "font_size": 60,
}

def tokens_payload() -> dict:
  return {"design": DESIGN, "colors": COLORS, "panel_icons": PANEL_ICONS, "fonts": FONT_FILES,
          "button_widths": BUTTON_WIDTH_OVERRIDES, "simple_button": SIMPLE_BUTTON}
