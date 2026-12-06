/**
 * Training guide steps — 1:1 mirror of BIG UI layouts/training_guide.py:413-509.
 * Every visible string is a msgid resolved through tr() at render time, so the
 * Chinese translations added to app_zh-CHS.po apply here too.
 *
 * kind:  hero      full-screen background + Begin/Restart/Finish buttons
 *        section   numbered chapter intro
 *        checklist tick/cross list of confirmations
 *        photo     photo + title + body, tap-the-photo (or a labelled button) to advance
 *        record    driver-camera data-sharing Yes/No choice
 *
 * photo paths are relative to selfdrive/assets/ (same dir BIG UI loads from).
 */

const ASSET = "selfdrive/assets/training";

export const TRAINING_STEPS = [
  // 0 — welcome (HeroStep bg_welcome)
  {
    kind: "hero", photo: `${ASSET}/bg_welcome.png`,
    title: "Welcome to openpilot",
    body: ["Let's review the functionality and limitations of openpilot before getting started."],
    buttons: [{ label: "Begin Training", action: "next" }],
  },
  // 1 — What is openpilot? (SectionStep 1)
  {
    kind: "section", badge: "1", icon: `${ASSET}/icon_1.png`,
    title: "What is openpilot?",
    body: [
      "openpilot is an advanced driver assistance system.",
      "A driver assistance system is not a self-driving car.",
      "This means openpilot is designed to work with you, not without you.",
      "Your attention is required at all times to drive with openpilot.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 2 — confirm checklist (ChecklistStep, mark=check)
  {
    kind: "checklist", mark: `${ASSET}/check.png`,
    title: "Before we continue, please confirm the following:",
    items: [
      "I will keep my eyes on the road.",
      "I will be ready to take over at any time.",
      "I will be ready to take over at any time!",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 3 — The Driving Path (PhotoStep path)
  {
    kind: "photo", icon: `${ASSET}/icon_path.png`, photo: `${ASSET}/photo_path.png`,
    title: "The Driving Path",
    body: [
      "openpilot uses the road-facing camera to plan the best path to drive.",
      "Alongside this path, lane lines are displayed in white and road edges are displayed in red.",
    ],
    prompt: "Tap the driving path to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 4 — The Lead Car Indicator (PhotoStep lead)
  {
    kind: "photo", icon: `${ASSET}/icon_lead.png`, photo: `${ASSET}/photo_lead.png`,
    title: "The Lead Car Indicator",
    body: [
      "The lead car indicator is displayed as a triangle under the lead car.",
      "openpilot can detect 2 cars simultaneously. The second triangle will appear when a cut-in is detected.",
      "If no triangle is present, your car may be using its stock ACC system, and some openpilot features may not be available.",
      "Tap the lead car indicator",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 5 — How to engage and control (SectionStep 2)
  {
    kind: "section", badge: "2", icon: `${ASSET}/icon_2.png`,
    title: "How to engage and control openpilot",
    body: [
      "openpilot is controlled using your car's cruise control inputs.",
      "These are usually located on the steering wheel or on a control lever near the steering column.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 6 — Engage openpilot (PhotoStep engage)
  {
    kind: "photo", icon: `${ASSET}/icon_engage.png`, photo: `${ASSET}/photo_set.png`,
    title: "Engage openpilot",
    body: [
      "When you are ready to engage openpilot at a comfortable speed, engage the cruise control system and press “SET” to begin.",
      "A green border will appear around the screen whenever openpilot is engaged.",
    ],
    prompt: "Tap “SET” in the image to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 7 — Driver Monitoring (PhotoStep driver)
  {
    kind: "photo", icon: `${ASSET}/icon_driver.png`, photo: `${ASSET}/photo_driver.png`,
    title: "Driver Monitoring",
    body: [
      "openpilot monitors your awareness through the device's driver-facing camera.",
      "If openpilot senses that your eyes aren't on the road, the system will go through a series of alerts and actions.",
    ],
    prompt: "Tap the driver to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 8 — Distracted Driving (PhotoStep distracted)
  {
    kind: "photo", icon: `${ASSET}/icon_distracted.png`, photo: `${ASSET}/photo_alert.png`,
    title: "Distracted Driving",
    body: [
      "You must pay attention at all times.",
      "If you are distracted, openpilot will show alerts of increasing severity, and you will be locked out from engaging.",
      "If the problem persists, the system will begin decelerating the vehicle.",
    ],
    prompt: "Tap the alert to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 9 — Improve Driver Monitoring (PhotoStep dm_record, Yes/No)
  {
    kind: "record", icon: `${ASSET}/icon_driver.png`, photo: `${ASSET}/photo_driver_cam.png`,
    title: "Improve Driver Monitoring",
    body: [
      "Help improve driver monitoring by including your driving data in the training data set.",
      "Your preference can be changed at any time in Settings. Would you like to share your data?",
    ],
    buttons: [
      { label: "No", action: "record_no" },
      { label: "Yes", action: "record_yes" },
    ],
  },
  // 10 — Adjust the Max Speed (PhotoStep max_speed)
  {
    kind: "photo", icon: `${ASSET}/icon_max_speed.png`, photo: `${ASSET}/photo_max_speed.png`,
    title: "Adjust the Max Speed",
    body: [
      "Press + or - on your cruise control inputs to adjust the max speed shown in the upper left corner.",
      "This is only a maximum, not a set speed. openpilot may drive slower for curves, the road scene, red lights, and stop signs.",
    ],
    prompt: "Tap the max speed to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 11 — How to change lanes (SectionStep 3)
  {
    kind: "section", badge: "3", icon: `${ASSET}/icon_3.png`,
    title: "How to change lanes with openpilot",
    body: [
      "If you are traveling above 20 mph (32 km/h), openpilot can perform a lane change.",
      "Keep in mind that it is not capable of checking if a lane change is safe. This is your job.",
      "Once initiated, openpilot will change lanes regardless if another vehicle is present.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 12 — Perform Lane Change (PhotoStep lane_change)
  {
    kind: "photo", icon: `${ASSET}/icon_lane_change.png`, photo: `${ASSET}/photo_wheel.png`,
    title: "Perform Lane Change",
    body: [
      "With openpilot engaged, turn on your signal and check your surroundings.",
      "When it's safe, gently nudge the steering wheel towards your desired lane.",
      "The sequence of turn signal and wheel nudge will prompt openpilot to change lanes.",
    ],
    prompt: "Tap the steering wheel to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 13 — How to disengage (SectionStep 4)
  {
    kind: "section", badge: "4", icon: `${ASSET}/icon_4.png`,
    title: "How to disengage openpilot",
    body: [
      "When you encounter a potentially unsafe situation or need to exit a highway, disengage openpilot by pressing the brake pedal.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 14 — Limited Features (SectionStep "limited")
  {
    kind: "section", badge: "limited", icon: `${ASSET}/icon_limited.png`,
    title: "Limited Features",
    body: [
      "Keep in mind that openpilot will not recognize certain scenarios including construction zones, close cut-ins, or pedestrians.",
      "You must stay alert and be ready to retake control of the vehicle at all times.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 15 — Disengage openpilot (PhotoStep disengage)
  {
    kind: "photo", icon: `${ASSET}/icon_disengage.png`, photo: `${ASSET}/photo_pedal.png`,
    title: "Disengage openpilot",
    body: [
      "While openpilot is engaged, you may keep your hands on the wheel to override steering controls.",
      "Both steering and distance to the lead car will be managed by openpilot until the brake pedal is pressed to disengage.",
    ],
    prompt: "Tap the brake pedal to continue",
    buttons: [{ label: "Next", action: "next" }],
  },
  // 16 — openpilot can (ChecklistStep, mark=check)
  {
    kind: "checklist", mark: `${ASSET}/check.png`,
    title: "Let's review. openpilot can:",
    items: [
      "Determine a path to drive.",
      "Maintain a maximum speed.",
      "Maintain a safe distance from a lead car.",
      "Change lanes with driver assistance.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 17 — openpilot cannot (ChecklistStep, mark=cross)
  {
    kind: "checklist", mark: `${ASSET}/cross.png`,
    title: "openpilot cannot:",
    items: [
      "Stay engaged while the driver is distracted.",
      "See other cars during a lane change.",
      "Avoid construction barriers, cones, or pedestrians.",
      "React to unsafe situations like close vehicle cut-ins or road hazards.",
    ],
    buttons: [{ label: "Next", action: "next" }],
  },
  // 18 — finish (HeroStep bg_finish)
  {
    kind: "hero", photo: `${ASSET}/bg_finish.png`,
    title: "Congratulations! You have completed openpilot training.",
    body: [
      "This guide can be replayed at any time from the device settings.",
      "To read more about openpilot, visit github.com/commaai/openpilot and join the community at discord.comma.ai.",
    ],
    buttons: [
      { label: "Restart", action: "restart" },
      { label: "Finish Training", action: "finish" },
    ],
  },
];
