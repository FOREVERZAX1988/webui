/**
 * Training guide steps — 1:1 mirror of
 * openpilot/selfdrive/ui/sunnypilot/layouts/training_guide.py:107-258 (20 steps).
 * Every visible string is a msgid resolved through tr() at render time, so the
 * Chinese translations added to app_zh-CHS.po apply here too.
 *
 * kind:  hero      full-screen background + native GuideButton row
 *        section   numbered chapter intro + native right chevron column
 *        checklist tick/cross list + native right chevron column
 *        photo     photo + title + body, native TapArea to advance
 *        mads      MADS status preview cards (3 border colours) + title + body
 *        record    driver-camera data-sharing Yes/No choice (GuideButtons)
 *
 * bg / nextColor / tapRect / buttons[].rect mirror the exact native constants in
 * openpilot/selfdrive/ui/layouts/training_guide.py:20-56 and STEP_RECTS_SP in
 * sunnypilot/layouts/training_guide.py:27-31 (all in 2160x1080 coordinates).
 * photo paths are relative to selfdrive/assets/ (same dir BIG UI loads from).
 */

const ASSET = "selfdrive/assets/training";
const NEXT_RECT = [1840, 0, 320, 1080];

export const TRAINING_STEPS = [
  // 0 — welcome (HeroStep bg_welcome)
  {
    kind: "hero", bg: "#000000", photo: `${ASSET}/bg_welcome.png`,
    title: "Welcome to sunnypilot",
    body: ["Let's review the functionality and limitations of sunnypilot before getting started."],
    buttons: [{ label: "Begin Training", action: "next", rect: [112, 804, 618, 163], color: "#ffffff", textColor: "#000000" }],
  },
  // 1 — What is sunnypilot? (SectionStep 1, NAVY)
  {
    kind: "section", bg: "#0b1037", nextColor: "#465bea", tapRect: NEXT_RECT, badge: "1",
    title: "What is sunnypilot?",
    body: [
      "sunnypilot is an advanced driver assistance system.",
      "A driver assistance system is not a self-driving car.",
      "This means sunnypilot is designed to work with you, not without you.",
      "Your attention is required at all times to drive with sunnypilot.",
    ],
    underlineLine: 1,
  },
  // 2 — confirm checklist (ChecklistStep, mark=check, GREEN)
  {
    kind: "checklist", bg: "#07683a", nextColor: "#239a61", tapRect: NEXT_RECT, mark: `${ASSET}/check.png`,
    title: "Before we continue, please confirm the following:",
    items: [
      "I will keep my eyes on the road.",
      "I will be ready to take over at any time.",
      "I will be ready to take over at any time!",
    ],
  },
  // 3 — The Driving Path (PhotoStep path, NAVY)
  {
    kind: "photo", bg: "#0b1037", nextColor: "#465bea", tapRect: [1526, 473, 427, 472],
    icon: `${ASSET}/icon_path.png`, photo: `${ASSET}/photo_path.png`,
    title: "The Driving Path",
    body: [
      "sunnypilot uses the road-facing camera to plan the best path to drive.",
      "Alongside this path, lane lines are displayed in white and road edges are displayed in red.",
    ],
    prompt: "Tap the driving path to continue",
  },
  // 4 — The Lead Car Indicator (PhotoStep lead, NAVY)
  {
    kind: "photo", bg: "#0b1037", nextColor: "#465bea", tapRect: [1643, 441, 217, 223],
    icon: `${ASSET}/icon_lead.png`, photo: `${ASSET}/photo_lead.png`,
    title: "The Lead Car Indicator",
    body: [
      "The lead car indicator is displayed as a triangle under the lead car.",
      "sunnypilot can detect 2 cars simultaneously. The second triangle will appear when a cut-in is detected.",
      "If no triangle is present, your car may be using its stock ACC system, and some sunnypilot features may not be available.",
      "–",
      "Tap the lead car indicator",
    ],
    boldLine: 4,
  },
  // 5 — How to engage and control (SectionStep 2, TEAL)
  {
    kind: "section", bg: "#144741", nextColor: "#25a395", tapRect: NEXT_RECT, badge: "2",
    title: "Engaging and controlling sunnypilot",
    body: [
      "sunnypilot is controlled using your car's cruise control and lane-keep inputs.",
      "These are usually located on the steering wheel or on a control lever near the steering column.",
    ],
  },
  // 6 — Engage sunnypilot (PhotoStep engage, TEAL)
  {
    kind: "photo", bg: "#144741", nextColor: "#25a395", tapRect: [1786, 591, 267, 236],
    icon: `${ASSET}/icon_engage.png`, photo: `${ASSET}/photo_set.png`,
    title: "Engage sunnypilot",
    body: [
      "Press “SET” to start steering and speed control together.",
      "On some cars, turning on cruise control or pressing the lane-keep button starts steering only.",
      "Screen borders show active controls: green for both, cyan for steering only, and purple for speed only.",
    ],
    prompt: "Tap “SET” in the image to continue",
  },
  // 7 — MADS Steering (MadsStatusStep, TEAL, native :184-187)
  {
    kind: "mads", bg: "#144741", tapRect: [1350, 0, 810, 1080],
    icon: `${ASSET}/icon_engage.png`,
    title: "MADS Steering",
    body: [
      "Modular Assistive Driving System (MADS) is enabled by default in sunnypilot.",
      "MADS keeps steering assistance independent of cruise control. Customize it anytime in Settings > Steering > Customize MADS.",
    ],
    prompt: "Tap the status preview to continue",
    statusCards: [
      { label: "Green: Steering + Speed", color: "#167f40" },
      { label: "Cyan: Steering Only (MADS)", color: "#00c8c8" },
      { label: "Purple: Speed Only", color: "#961ca8" },
    ],
  },
  // 8 — Driver Monitoring (PhotoStep driver, TEAL)
  {
    kind: "photo", bg: "#144741", nextColor: "#25a395", tapRect: [1353, 0, 804, 1080],
    icon: `${ASSET}/icon_driver.png`, photo: `${ASSET}/photo_driver.png`,
    title: "Driver Monitoring",
    body: [
      "sunnypilot monitors your awareness through the device's driver-facing camera.",
      "If sunnypilot senses that your eyes aren't on the road, the system will go through a series of alerts and actions.",
    ],
    prompt: "Tap the driver to continue",
  },
  // 9 — Distracted Driving (PhotoStep distracted + draw_distracted_screen overlay)
  {
    kind: "photo", bg: "#144741", nextColor: "#25a395", tapRect: [1458, 485, 633, 211],
    icon: `${ASSET}/icon_distracted.png`, photo: `${ASSET}/photo_alert.png`,
    distractedOverlay: true,
    title: "Distracted Driving",
    body: [
      "You must pay attention at all times.",
      "If you are distracted, sunnypilot shows escalating alerts and locks you out from engaging.",
      "On cars where sunnypilot controls speed, persistent distraction will begin decelerating the vehicle.",
    ],
    prompt: "Tap the alert to continue",
  },
  // 10 — Improve Driver Monitoring (PhotoStep dm_record, No/Yes GuideButtons)
  {
    kind: "record", bg: "#144741",
    icon: `${ASSET}/icon_driver.png`, photo: `${ASSET}/photo_driver_cam.png`,
    title: "Improve Driver Monitoring",
    body: [
      "Help improve driver monitoring by sharing your driver camera data with comma for the training data set.",
      "Your preference can be changed at any time in Settings. Would you like to share your data?",
    ],
    buttons: [
      { label: "No", action: "record_no", rect: [112, 804, 530, 163], color: "#091f1d", textColor: "#ffffff" },
      { label: "Yes", action: "record_yes", rect: [706, 804, 530, 163], color: "#ffffff", textColor: "#000000" },
    ],
  },
  // 11 — Speed Control (PhotoStep max_speed, TEAL)
  {
    kind: "photo", bg: "#144741", nextColor: "#25a395", tapRect: [1560, 170, 392, 397],
    icon: `${ASSET}/icon_max_speed.png`, photo: `${ASSET}/photo_max_speed.png`,
    title: "Speed Control",
    body: [
      "If you see a triangle under the car ahead, sunnypilot manages speed.",
      "It may slow for red lights and stop signs, but it may not stop.",
      "If you never see one, your car's own cruise control manages speed.",
      "It won't stop for them. Always be ready to brake.",
    ],
    prompt: "Tap the max speed to continue",
  },
  // 12 — How to change lanes (SectionStep 3, GRAY)
  {
    kind: "section", bg: "#282828", nextColor: "#656565", tapRect: NEXT_RECT, badge: "3",
    title: "How to change lanes with sunnypilot",
    body: [
      "If you are traveling above 20 mph (32 km/h) with steering active, sunnypilot can perform a lane change.",
      "Keep in mind that it is not capable of checking if a lane change is safe. This is your job.",
      "Once initiated, sunnypilot will change lanes regardless if another vehicle is present.",
    ],
  },
  // 13 — Perform Lane Change (PhotoStep lane_change, GRAY)
  {
    kind: "photo", bg: "#282828", nextColor: "#656565", tapRect: [1351, 0, 807, 1080],
    icon: `${ASSET}/icon_lane_change.png`, photo: `${ASSET}/photo_wheel.png`,
    title: "Perform Lane Change",
    body: [
      "With sunnypilot steering active (including MADS), turn on your signal and check your surroundings.",
      "When it's safe, gently nudge the steering wheel towards your desired lane.",
      "The sequence of turn signal and wheel nudge will prompt sunnypilot to change lanes.",
    ],
    prompt: "Tap the steering wheel to continue",
  },
  // 14 — How to disengage (SectionStep 4, BLUE, paragraph_gap=BODY_GAP)
  {
    kind: "section", bg: "#094c5a", nextColor: "#048caa", tapRect: NEXT_RECT, badge: "4", paragraphGap: 48,
    title: "How to disengage sunnypilot",
    body: [
      "Press the brake pedal or your car's cancel button to disengage speed control.",
      "When you brake, steering may stay on, turn off, or pause until you release the brake.",
      "This depends on your car and MADS settings.",
    ],
  },
  // 15 — Limited Features (SectionStep "limited", BLUE)
  {
    kind: "section", bg: "#094c5a", nextColor: "#048caa", tapRect: NEXT_RECT, badge: "limited",
    icon: `${ASSET}/icon_limited.png`, paragraphGap: 48,
    title: "Limited Features",
    body: [
      "sunnypilot will not recognize scenarios like construction zones, close cut-ins, or pedestrians.",
      "You must stay alert and be ready to retake control of the vehicle at all times.",
      "Read more at docs.sunnypilot.ai and docs.comma.ai/limitations.",
    ],
  },
  // 16 — Disengage sunnypilot (PhotoStep disengage, BLUE)
  {
    kind: "photo", bg: "#094c5a", nextColor: "#048caa", tapRect: [1336, 438, 490, 393],
    icon: `${ASSET}/icon_disengage.png`, photo: `${ASSET}/photo_pedal.png`,
    title: "Disengage sunnypilot",
    body: [
      "You can override the accelerator, brake, and steering at any time.",
      "Braking or pressing cancel disengages speed control.",
      "Steering may stay on, depending on your car and MADS settings.",
    ],
    prompt: "Tap the brake pedal to continue",
  },
  // 17 — sunnypilot can (ChecklistStep, mark=check, GREEN)
  {
    kind: "checklist", bg: "#07683a", nextColor: "#239a61", tapRect: NEXT_RECT, mark: `${ASSET}/check.png`,
    title: "Let's review. sunnypilot can:",
    items: [
      "Plan a driving path and assist steering via MADS.",
      "Maintain a maximum speed on supported cars.",
      "Maintain a safe distance from a lead car on supported cars.",
      "Change lanes with driver assistance.",
    ],
  },
  // 18 — sunnypilot cannot (ChecklistStep, mark=cross, RED)
  {
    kind: "checklist", bg: "#9a2323", nextColor: "#dc3838", tapRect: NEXT_RECT, mark: `${ASSET}/cross.png`,
    title: "sunnypilot cannot:",
    items: [
      "Stop reliably for red lights and stop signs.",
      "See other cars during a lane change.",
      "Avoid construction barriers, cones, or pedestrians.",
      "React to unsafe situations like close vehicle cut-ins or road hazards.",
    ],
  },
  // 19 — finish (HeroStep bg_finish, GuideButtons Restart + Finish Training)
  {
    kind: "hero", bg: "#000000", photo: `${ASSET}/bg_finish.png`,
    title: "Congratulations! You have completed sunnypilot training.",
    body: [
      "This guide can be replayed at any time from Device settings.",
      "Learn more at docs.sunnypilot.ai and community.sunnypilot.ai.",
    ],
    buttons: [
      { label: "Restart", action: "restart", rect: [112, 804, 422, 163], color: "#404040", textColor: "#ffffff" },
      { label: "Finish Training", action: "finish", rect: [630, 804, 626, 163], color: "#ffffff", textColor: "#000000" },
    ],
  },
];
