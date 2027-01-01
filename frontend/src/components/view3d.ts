// Lit wrapper around the lazily loaded 3D viewer.

import { pictureGone, pictureHere } from "../broken-picture.ts";
import type { ModelSource } from "../viewer/own-models.ts";
import { defineElement } from "../define.ts";
import { shownOn, titleOf, tvInUse } from "../app-name.ts";
import type { MediaNow } from "./media-card.ts";
import type { GrowFrom } from "../sheet-frame.ts";
import type { Speaker, SpeakerPair } from "../speaker-pairs.ts";
import { GROUP_RADIUS, isWay, losers, tvGroups, tvRest, tvShows, type MediaCandidate, type TvGroup } from "../media-groups.ts";
import { css, html, LitElement, nothing, svg, unsafeCSS, type PropertyValues } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { withDeviceActions, type DeviceActions } from "../device-actions.ts";
import { actionIndex, gestureAction, runItemAction, TapSequencer, type ActionOwner, type ItemAction } from "../item-actions.ts";
import { loadAreaSensors, carState, hasCarCard, type CarState, heatSensorOn, roomClimateValue,
  appColor,
  mediaScreenLit,
  areaEntities,
  entityName,
  furnitureEntities,
  alarmTriggered,
  isActive,
  isUnavailable,
  chargerStatus,
  kindOf,
  lightGlow,
  motorOpen,
  openingEntities,
  openingOpen,
  openingState,
  drawnOpening,
  type FurnitureLinks,
  type OpeningEntities, awningStates, confirmEntities, fridgeDoors, hasScreen, isMediaFurniture, pictureRuleMatches, rulesInOrder,
  fromCelsius,
  tempUnit,
  robotRoomAcross,
  robotRoomSensor,
  vacuumCleaning,
  roomNamed,
  carEntities,
  isStatusSensor,
  isMeteredPlug,
  displayOn,
  sensesPresence,
  waterHeating,
  favoriteCall,
  runButton,
  haNavigate,
  climateModeGlow,
  cooktopLevel,
  onlyColor,
  fanSpeed,
  apOnline,
  isPulseDrive,
  entityAreaId,
  brightnessOf,
} from "../devices.ts";
import { linkedContactIds } from "../opening-links.ts";
import { effectSettings, heatedFloors, itemShade, motionRooms, tempShade, type FloorHeatState } from "../room-effects.ts";
import type { NowInput, NowTarget } from "../now.ts";
import type { HealthReport } from "../health.ts";
import type { HealthPin } from "./health-panel.ts";
import { HEALTH_BATTERY_DEFAULT, HEALTH_MINUTES_DEFAULT } from "../health-pref.ts";
import { guardImport } from "../guard-import.ts";

/** The device health layer's chunk (#619): its list element and the report's working out. */
type HealthModule = typeof import("./health-panel.ts");
/** The mesh map's layer (#625), from its chunk: it reads the networks, places and draws them, and feeds its list. */
type MeshLayer = InstanceType<typeof import("./mesh-panel.ts").MeshLayer>;
/** mmWave radar targets and zones (#624), from their chunk: loaded only for a plan with a radar. */
type RadarLayer = InstanceType<typeof import("../radar-layer.ts").RadarLayer>;
/** People as dots at their real position (#637), from their chunk: loaded only when someone is opted in. */
type PersonDotsLayer = InstanceType<typeof import("../person-dots-layer.ts").PersonDotsLayer>;
/** Irrigation zones (#636), from their chunk: loaded only for a plan with zones. */
type IrrigationLayer = InstanceType<typeof import("./irrigation-panel.ts").IrrigationLayer>;
type EnvFx = InstanceType<typeof import("../env-fx.ts").EnvFx>;
/** The alarm map's layer (#626), from its chunk: the report, the drawing and the card to arm and disarm. */
type AlarmLayer = InstanceType<typeof import("./alarm-panel.ts").AlarmLayer>;
import { lightsOnce, litRooms } from "../lights-once.ts";
import { leadsOutside } from "../geometry/outside.ts";
import { alertLine, type SaidAlert } from "../alert-line.ts";
import { lostSince } from "../connection.ts";
import { alertDetail, alertEntities, alertKey, alertSources, alertText, alertTint, clearedSnoozes, dismissAlert, findAlerts, handAlarm, HOUSE_ALERTS, SAFETY_ALERTS, shownAlerts, snoozeKey, type Alert, type AlertSources } from "../alerts.ts";
import { iconSvg, mdiIcon } from "../icons.ts";
import { chipViews, energyChipsHidden, TOP_CONTROLS_SELECTOR } from "../energy-chips.ts";
import { neonSignPicture, signFont, signLight, signLines, signText, signValue } from "../neon-sign.ts";
import { uiIcon } from "../ui-icons.ts";
import type { FlowInputs, FlowScene } from "../flow-kit.ts";
import type { DashboardDevice } from "../energy-names.ts";
import type { Fp3dFlowLayer } from "./flow-layer.ts";
import type { BarInfo } from "./view-bar.ts";
import { applianceIdle, binShine, calendarItems, untoldEvents, type DayEvent, fetchDayEvents, householdCalendars, binDue, binNext, binOut, binOutToggleable, binPlace, binTagsShown, doorsOf, fetchPickups, FinishedMemory, fridgeOpenTooLong, groupTags, hassCountry, isFinishedState, mailboxPost, nextFridgeCheck, plantThirsty, remainingMinutes, remainingText, servicesDue, sameHousehold, setHouseholdCountry, wasteCalendars, isPackPlant, type HouseholdItem, type HouseholdTag, type Pickup } from "../household.ts";
import { BAR_RGB, CHARGE_BAR_COUNT, chargeBars, DARK_BAR_RGB } from "../charge-bars.ts";
import { devicePowers } from "../home-power.ts";
import { carSensor, realUsers } from "../house-use.ts";
import { powerBalance } from "../power-balance.ts";
import { batteryCharge, deviceSensors, energySummary, mainSolarSensor, pvWithStrings, stringsPower, fetchSolarRows, fetchTodayChange, type EnergyPrefs, fieldLevels, fieldPowers, findConsumers, isLoad, meterPosition, powerSensorFor, readPower, solarCurvePath, solarDayFromStats, type Consumer, type EnergySummary, type SolarDay, type StatRow } from "../energy.ts";
import { fieldFace, fieldSize, roofFaces, roofWindowRoom, surfacePoint } from "../solar.ts";
import { type CustomButton, type EnergySettings, type EntityRef, DEFAULT_HOLOGRAM, latchAlong, lockAlong, type PoolPipe, type RoofWindow, type ShowRule, type SolarField, uid } from "../model.ts";

/** A service call from the 3D view; a refused one shows a short message instead of doing nothing (#171). */
function safeCall(hass: HomeAssistant, domain: string, service: string, data: Record<string, unknown>): void {
  callServiceSafe(hass, domain, service, data, (error) => translate(hass, "service_failed", { error }));
}

/** A hologram card: the house's balance on the main plant, one plant (a balcony plant) on its own, or a device. */
/** A module card's small curve (the last hours) in its colour. */
function sparkLine(values: readonly number[], color: string) {
  return html`<svg class="fp3d-holo-spark" viewBox="0 0 120 22" preserveAspectRatio="none" aria-hidden="true">${svg`<polyline points=${sparkPoints(values, 120, 22)} style=${`stroke:${color}`} />`}</svg>`;
}

/** A furniture item's pin as furnitureMarkers makes it. */
type FurnMarker = DeviceMarker & { fromFurniture: boolean; energyDevice?: boolean; standby?: boolean };

/** Whether an item's fields are those of `was` (nested values by identity). */
const sameFields = (f: Furniture, was: Furniture): boolean => {
  const a = f as unknown as Record<string, unknown>;
  const w = was as unknown as Record<string, unknown>;
  let n = 0;
  for (const k in a) {
    if (a[k] !== w[k]) return false;
    n++;
  }
  return n === Object.keys(w).length;
};

/** Which of furnitureMarkers' sets an item asked or added to: taken, placed, consumerSensors. */
type ItemSet = 0 | 1 | 2;

/**
 * #393: what an item's last pass in furnitureMarkers made and what it read: the states (by id, the state objects
 * themselves), the answers of the shared sets and the rest of its world (`env`). The same again: the pass is taken as
 * it was instead of being worked out anew.
 */
interface ItemMemo {
  f: Furniture;
  /** its fields then (an item may be changed in place: a lift in the wall view) */
  fv: Furniture;
  floor: Floor;
  env: readonly unknown[];
  reads: [string, unknown][];
  asked: [ItemSet, string, boolean][];
  out: { markers: FurnMarker[]; consumers: Consumer[]; screens: [string, ScreenState][]; target: string | undefined; today: HouseholdItem[]; adds: [ItemSet, string][] };
}

/** #393: where an item's pin and lamp sit: the plan alone decides it (placeOf, once per plan). */
interface ItemPlace {
  f: Furniture;
  fv: Furniture;
  /** the room that holds it (roomHolding) */
  hold: string | null;
  /** a plain item's pin height */
  pinY?: number;
  lamp?: LampPlace;
}

/** A lamp's model, room and heights (lampMarker). */
interface LampPlace {
  model: string;
  roomId: string | null;
  base: number;
  top: number | undefined;
  y: number;
  /** The middle of what shines: its ring stands there. */
  mid: number;
  lightY: number | undefined;
}

/** The icon or card rules of a plan by item (#536, #537), found once per plan. */
interface RuleIndex {
  from: Building;
  list: ItemRule[];
  furniture: Map<string, ItemRule>;
  placements: Map<string, ItemRule>;
  timed: boolean;
}

/** A sync's TVs and players (mediaPass). */
interface MediaPass {
  tvs: TvGroup[];
  of: Map<string, TvGroup>;
  /** The player that speaks for a TV. */
  best: Map<TvGroup, string>;
  rooms: Map<TvGroup, string | null>;
  yields: Set<string>;
  /** The card rule's key of a player. */
  rules: Map<string, string>;
  /** The icon that stands for a TV; it steps aside for the TV's card. */
  pins: Map<string, { card: boolean; rule?: string }>;
  /** A left and a right speaker that play the same, under each of their players (speaker-pairs.ts). */
  pairs: ReadonlyMap<string, SpeakerPair>;
}

/** A card in the list of closed ones (#670): a TV or player by its entity and a printer by its item, as before 1.18. */
const hideKey = (c: HoloCard) => (c.media ? (c.media.key ?? c.media.id) : c.printer ? `printer:${c.printer.id}` : `card:${zoomKey(c)}`);
const CARD_ICONS: Record<HoloCard["kind"], string> = { main: "☀", plant: "☀", device: "⚡", media: "♪", car: "🚗", module: "◆", bin: "", rack: "▤", printer: "🖨" };

interface HoloCard {
  /** The item whose card rule decides when it shows (#537): "f:<furniture id>", "p:<placed entity>" or "main". */
  rule?: string;
  kind: "main" | "plant" | "device" | "media" | "car" | "module" | "bin" | "rack" | "printer";
  /** Chosen to show whatever the device does (#842). */
  always?: boolean;
  /** 3D printers (#426): what the printer's card shows. */
  printer?: PrinterCardInfo;
  /** Racks (#120): the rack's chosen live values and its gear's names (slot id -> name). */
  rack?: { id: string; values: RackCardValue[]; names: Record<string, string> };
  /**
   * Household: the tag of a waste bin that goes out – its colour and when ("Tomorrow") – or of bins standing
   * together (one line each, in pickup order), a mailbox with post or a thirsty plant (a round symbol from afar).
   */
  bin?: { lines: { id?: string; color: string; when: string; name: string; soon: boolean; out: boolean }[]; soon: boolean; icon: "mail" | "plant" | null };
  /** A module's small label, drawn like a bin's tag. */
  tag?: boolean;
  /** A module's card (the pool module: the pool), drawn by the host from what the module says. */
  module?: ModuleCard;
  name: string;
  /** Cars: the car in its parking spot (charge, range, charging, lock, climate). */
  car?: { spot: string; soc: number | null; range: number | null; rangeUnit: string; chargingW: number | null; charging: boolean; locked: boolean | null; climateOn: boolean | null; lock: string | null; climate: string | null; charge: string | null };
  /** Klang & Kino: what the player plays right now. */
  media?: MediaNow;
  /** The plant's power now (W); null on the main card (it shows the house). */
  w: number | null;
  /** Sensors whose statistics give today's curve. */
  dayIds: string[];
  /** A battery of this plant (the nearest one on its floor). */
  battery: { soc: number | null; w: number | null } | null;
}

/** How long the grown solar card's forecast and statistics are kept before it fetches them again. */
const SOLAR_MORE_MS = 300000;

/** How far back a rack card's sparklines reach (#120). */
const RACK_SPARK_MS = 6 * 3600000;

/** How long a detection pin stays after its sensor dropped back. */
const DETECT_LINGER_MS = 120000;
/** The preview of a camera waits so long for the mouse to come onto it, and stays away so long after its X (#918). */
const POPUP_LEAVE_MS = 300;
const POPUP_REST_MS = 1500;

/** A cloud speaker says "idle" for a moment between two songs: so long its card waits for the next one. */
const GRACE_MS = 15000;

/** Pins of what a camera detects (Frigate and the like): a person, a vehicle, an animal, motion. */
const DETECT_ICONS: Record<string, string> = {
  person: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6m-3 7h6a2 2 0 0 1 2 2v6h-2v6H9v-6H7v-6a2 2 0 0 1 2-2"/></svg>',
  car: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11a2 2 0 0 1 2 2v5h-2v2h-3v-2H8v2H5v-2H3v-5a2 2 0 0 1 2-2m1.1 0h11.8l-1-3H7.1zM6.5 13a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3m11 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3"/></svg>',
  pet: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8.3 3.5a2 1.6 0 1 1 0 3.2 2 1.6 0 0 1 0-3.2m7.4 0a2 1.6 0 1 1 0 3.2 2 1.6 0 0 1 0-3.2M4.5 8a1.8 1.5 0 1 1 0 3 1.8 1.5 0 0 1 0-3m15 0a1.8 1.5 0 1 1 0 3 1.8 1.5 0 0 1 0-3M12 10c2.5 0 4.6 1.9 5.3 4.3.6 2 .2 3.7-1.3 4.5-1.4.8-2.6-.2-4-.2s-2.6 1-4 .2c-1.5-.8-1.9-2.5-1.3-4.5C7.4 11.9 9.5 10 12 10"/></svg>',
  motion: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6z"/></svg>',
};

import { STAGE, type Look, type Theme } from "../themes.ts";
import { shownLook, shownStyle, type CardStyle } from "../ha-theme.ts";
import { onPackStyles, setCustomStyles, styleById, type StyleDef, type StylePlan } from "../looks.ts";
import { styleName, styleNames } from "../style-names.ts";
import { keepOverride, liveOverride, overrideFor, readOverride, styleIsForScreen, type ScreenStyle, type StyleOverride } from "../style-override.ts";
import { contrastChrome, lightChrome } from "../scheme.ts";
import { HEAT_SCALES, floorSamples, heatColor, heatGradient, roomValues, type HeatMode } from "../heatmap.ts";
import type { HeatField, HeatGrid } from "../heat-field.ts";
import { furnitureName } from "../furniture-names.ts";
import { PREFS_EVENT } from "../change-note.ts";
import { getPref, setPref, setPrefQuietly } from "../device-prefs.ts";
import { cleanName, cleanNames, planName } from "../names.ts";
import { withRoomAsks } from "../room-asks.ts";
import { cardRests, cardWhen, readCardChoice, type CardWhen } from "../card-rests.ts";
import type { RackDraw, RackElevation } from "../rack-elevation.ts";
import type { RoomTv } from "./room-panel.ts";

/** A rack's front view as the sheet shows it: the drawing and the rack's name (#115). */
type RackView = RackElevation & { name: string };
import { fetchImage } from "../api.ts";
import { FallbackPlanSaver } from "../plan-fallback.ts";
import { PictureCache } from "../picture-cache.ts";
import { metersToday, type MeterUse } from "../energy-meters.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { boardAspect, BOARD_MAX, boardSource, isBoardItem, type BoardSource } from "../board.ts";
import type { BoardFeed, BoardStyle, BoardTexts } from "../board-draw.ts";
import { dateLanguage } from "../time-format.ts";
import { formatTime, timeStyleOf } from "../time-text.ts";
import { uses12Hours } from "../time-format.ts";
import { agreed } from "../fit-power.ts";
import { tone } from "../flow-colors.ts";
import { formatPower, saysPower } from "../format-power.ts";
import { holdTarget } from "../hold.ts";
import { popupKind, popupPosition } from "../device-popup-model.ts";
import { tapSwitches } from "../tap-switches.ts";
import { switchUndo } from "../undo-bar.ts";
import { maySwitch, type MaySwitch } from "../may-switch.ts";
import type { SheetArgs } from "./device-sheet.ts";
import { floorPictureKey } from "../floor-sig.ts";
import { buildWhere, elsewhere, tapInRoomOn, type Where, type WhereIndex, type WhereInput } from "../tap-room.ts";
import type { CardRow } from "./cards-menu.ts";
import type { RoofOpens } from "../roof-opens.ts";
import { loadCardsMenu, loadDevicePopup, loadDeviceSheet, loadEnergySheet, loadFind, loadFlow, flowKit, loadFloorTabs, loadHeatScale, loadRoomChoose, loadRoomStrip, loadTrouble, loadViewNav, loadWeatherTile } from "../load-parts.ts";
import { need } from "../lazy-part.ts";
import { liveValues } from "../live-values.ts";
import { packSpinAxis, type GlowTint } from "../live-parts.ts";
import { assistStage, envKind, eventAt, eventColour, EVENT_RECENT, fanTurn, leakWet, lockWarns, type FxSpec } from "../live-fx.ts";
import { energyRole, getPacks, getPlanRecipes, heatGlow, isPackCooktop, isPackHeater, isPackType, isPictureFrame, isPlainTowelRail, isRobotMower, isRobotVacuum, mountBase, packAmbilight, packInfo, packItem, packRobotCentre, packItemName, packMotion, packsVersion } from "../packs.ts";
import { carBody, isLinkedCar, isLinkedMailbox, itemKind, linkedRef, runsProgramme } from "../item-kind.ts";
import { parkedVehicle, PRESENT_STATES, parkedVehicles, vehicleFurniture } from "../parking.ts";
import { TRAIL_ICON, TRAIL_WINDOW_MS, trailEvents, trailPoints, trailSources, trailTime, type HistoryRow } from "../trail.ts";
import { limitEffects, weatherEntity, weatherState } from "../weather.ts";
import { christmasDays, lawnSnow, lightSeason, roofLightsMode, roofSnowLevel, snowLevel, winterOf } from "../winter.ts";
import { realisticSky, type RealisticSky } from "../realistic.ts";
import { SHOW_PRESENCE } from "../flags.ts";
import { projectionOn, released } from "../features.ts";
import { searchIndex, type SearchItem } from "../search.ts";
import type { Shown } from "../voice/targets.ts";
import type { SpokenRack } from "../voice/racks.ts";
import { anyModule, moduleAlerts, moduleCards, moduleMenuSheets, modulePools, moduleRoomSheets, moduleScene, modulesWithSettings, moduleVoice, moduleWatched, syncModules, type ModuleCard, type ModuleHost, type ModuleSheet, type ScenePiece, type SpokenAlert, type SpokenCar, type SpokenDevice, type SpokenOpening, type VoiceAnswer } from "../modules.ts";
import { lineFlows, majorOnly, markerEmoji, markerPath, sparkPoints } from "../module-scene.ts";
import { freeOpeningTurned, generateWalls, openingHost, placeWallPlate, pointOnRoomEdge, type Wall } from "../geometry/walls.ts";
import { signedArea } from "../model.ts";
import { OSM_ATTRIBUTION, OSM_COPYRIGHT } from "../surroundings.ts";
import { coverPositionable, lightAbilities } from "../light-abilities.ts";
import { load3d } from "../load3d.ts";
import { load2d } from "../load2d.ts";
import { QUIET_FROM, rests } from "../viewer/quiet-from.ts";
import { pinIn2d } from "../plan2d/pins.ts";
import { alarmArmed, calmMark } from "../calm-marks.ts";
import { lampsTogether, matters, roomLineup, roomTemps, type RoomThing } from "../room-show.ts";
import { lampsPin, lampsRoom } from "../lamps-pin.ts";
import type { ChooseRow } from "./room-choose.ts";
import type { Fp3dRoomStrip } from "./room-strip.ts";
import type { MarkerShow } from "../model.ts";
import type { ViewerSurface } from "../viewer-surface.ts";
import { zoomLateOf } from "../zoom-pref.ts";
import { loadFun } from "../load-fun.ts";
import { isHalloween, seasonNow } from "../seasons.ts";
import { detectionKind, scaleGlow, buildMarkers, cameraMotionSensors, cameraRedUntil, openMoreInfo, setCameraSensors, stateText, toggleEntity } from "../markers.ts";
import { RACK_STATUS_COLOURS, rackLedStates, slotEntities, slotStatus } from "../rack-links.ts";
import { fetchRackSpark, RACK_HOTTEST, RACK_ONLINE, rackCardValues, rackSpark, type RackCardValue } from "../rack-card.ts";
import { activeSections, roofUnderAt, sectionAbove, sectionCutsBelow } from "../roof-sections.ts";
import type { RoofWindowState } from "../viewer/roof.ts";
import { centroid, furnitureFootprint, labelScale, gangEntities, gangsOf, GANG_TYPES, TECH_TYPES, isLamp, setTerrain, poolFloorY, LAMP_MODEL, LIFT_SPOTS, outdoorGround, pointInPolygon, poolWaterY, roomHolding, spotDepth, surfaceHeight, zonesOf, type Building, type Floor, type Furniture, type Pet, type StartView, type Vec2 } from "../model.ts";

import { pathLength, pipePath, pointAlong, type P3 } from "../geometry/runs.ts";
import { pipePieces, poolAreas, poolNodeAt, poolWallNormal, underBasin, PIPE_IDLE, type PipePiece } from "../pool-runs.ts";
import type { PipeTube } from "../viewer/viewer3d.ts";
import type { PoolPiece } from "../viewer/pool-water.ts";
import { EDITOR_SENSOR_SYNC_MS, MOVE_HOLD_MAX, MOVE_SYNC_MS, pacedSyncDelay, REST_SENSOR_MS, sensorSyncDelay } from "../viewer/pace.ts";
import type { RestKit } from "../viewer/rest-pace.ts";
import { nextTask } from "../viewer/slices.ts";
import { flyInAllowed } from "../viewer/fly-in-gate.ts";
import { roomSentence, sceneSummary, type FloorSummary } from "../room-summary.ts";
import { isKnown, realPersons } from "../persons.ts";
import { floorCounts, floorInfoText, locatedPersons, personLook, personsInRooms, personsShown } from "../presence.ts";
import { followSpaceMouse } from "../spacemouse-on.ts";
import { controls, tokens } from "../styles.ts";
import type { HassEntity, HomeAssistant } from "../types.ts";
import { callServiceSafe } from "../failure.ts";
import { forwardHass, HASS_CHILDREN, HassWatch } from "../hass-watch.ts";
import type { BinCue, DeviceMarker, FloorplanViewer, FloorStack, RobotInfo, Quality, ScreenState, SoundSource, SurfaceGrab, ViewerStats, WallMode } from "../viewer/viewer3d.ts";
import { lawnFor, mowerMode } from "../viewer/robot.ts";
import type { WallWindow } from "../float-window.ts";
import { watchedEntities } from "../watched.ts";
import { isPrinter, isPrinterLike, type PrinterCardInfo } from "../printer.ts";
type PrinterLive = InstanceType<typeof import("../printer-live.ts").PrinterLive>;
import type { NavAction } from "./view-nav.ts";
import { swipeValue, swipeWasTap } from "../swipe-slack.ts";
import { type CardSize, CardSizes, nextSize, zoomKey } from "../card-state.ts";
import type { CardsView, ViewCards } from "./view-cards.ts";
import type { WalkHost, WalkUi, WalkView } from "./walk-view.ts";
import { hiddenItemIds, typeOfEntity, type ObjectType } from "../object-types.ts";
import { hasTimedRules, planHiddenItems, shownBuilding, stateHiddenItems } from "../show-when.ts";
import { itemRules, ruleEntities, ruleShows, rulesTimed, ruleTimed, type ItemRule } from "../show-rules.ts";
import { CARD_HOLD_KEY, cardHoldMs, devicePref } from "../card-times.ts";
import { roomsOnly, shownRoomIds } from "../rooms-filter.ts";
import { backdropCss } from "../backdrop.ts";
import { loadVoice, micProbeAsked, micProbeDone, voicePipeline } from "../load-voice.ts";
import { answerAsk, subscribeAsk, type Ask } from "../api.ts";
import { pipePlanner } from "../pipe-planner.ts";
import type { ClockPos } from "../card-config.ts";
import type { ClockTime } from "../clock-hands.ts";
import { CLOCK_LOOK, clockParts, renderClock, type ClockLook } from "../clock.ts";
import type { RestFacts } from "../rest-state.ts";
import { Director, HOLD_DEFAULT, directorAny, directorOf, doorbellCamera, doorbellEntities, doorbellRang, triggerFired, type DirectorSettings, type Shot } from "../director.ts";
import type { HistorySpec, ReplayInfo } from "../timetravel/types.ts";
import { sunPath, type SunHeight, type SunPath } from "../sun-path.ts";
import { cheapRate, ratesFromSensors } from "../cheap-rate.ts";
import { askConfirm, askWith } from "../ask.ts";
import { findView, layerHeat, showTarget, viewButtons, viewPlace, viewsOf, type SavedView, type ScreenShow, type ViewLayers } from "../saved-views.ts";
import { BESIDE_EVENT, type Beside, OutsideTaps } from "../tap-outside.ts";
import { BackLayers, navHosted } from "../back-stack.ts";
import { fetchTodayKwh, type WireEnd } from "../wire-ends.ts";
import { forecastCurvePath, forecastSplit, solarMoreRows, solarPrefsInfo, type SolarForecast, type SolarPrefsInfo } from "../solar-more.ts";
import { isPhoneWidth, NO_FIT_MARGIN, PHONE_FIT_MARGIN, PHONE_MEDIA, thumbsCompact } from "../phone.ts";
import { iso } from "../text-direction.ts";

// the dialog of a question ("ask before switching") loads with the first question
askWith(() => guardImport(import("./ask-dialog.ts")));

/** Where one can walk on a floor: the walk's and the pets' map, a chunk of its own (#179): it needs no three.js. */
const loadWalk = () => import("../viewer/walk.ts");

const NO_TYPES: ReadonlySet<ObjectType> = new Set();

/** Which HTML markers are shown: none, only what has no 3D object or shows a value, or all. */
/** "room": no symbols in the house and floor views, in a room only that room's (D477, D595). */
export type MarkerMode = "none" | "important" | "all" | "room" | "auto";



/**
 * An own button lights up while the entity it works on is active (#188): the entity of "more info", or the
 * entity_id a service call targets (a single one).
 */
/** The room a point of a floor lies in (for device cards shown in their room). */
function roomAt(floor: { rooms: readonly { id: string; points: [number, number][] }[] }, x: number, z: number): string | null {
  return roomHolding(floor, x, z)?.id ?? null;
}

/** … or the outdoor area that acts as one (a drive with its car). */
const zoneAt = (floor: Floor, x: number, z: number): string | null => zonesOf(floor).find((r) => pointInPolygon([x, z], r.points))?.id ?? null;

function ownButtonOn(hass: HomeAssistant, btn: CustomButton): boolean {
  const target = btn.action === "more_info" ? btn.target : btn.data?.entity_id;
  return typeof target === "string" && isActive(hass.states[target]);
}

/** A remembered switch of this browser (storage may be blocked: then off). */
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? "1" : "0");
  } catch {
    /* the switch is only not remembered */
  }
}

/** The floating cards this browser closed (#281, all kinds since #670), by hideKey; storage may be blocked: none. */
function readCardKeys(pref: "tv_hidden" | "cards_always"): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(`home3d.${pref}`) ?? "[]") as unknown;
    return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : []);
  } catch {
    return new Set();
  }
}

const writeCardKeys = (pref: "tv_hidden" | "cards_always", ids: ReadonlySet<string>): void => setPref(pref, JSON.stringify([...ids]));

/** A roof window's sash and blind as the 3D view shows them: its contact and tilt sensors, or its window motor. */
function roofWindowState(hass: HomeAssistant, w: RoofWindow): { open: number; tilt: number; cover: number } {
  const ref = (e: string | null | undefined) => (e && e !== "none" ? e : null);
  const s = openingState(hass, { cover: ref(w.cover), contact: ref(w.contact), tilt: ref(w.tilt) }, "window");
  const motor = ref(w.window);
  return { open: motorOpen(motor ? hass.states[motor] : undefined) ?? s.open, tilt: s.tilt, cover: s.cover ?? 0 };
}

/** Height the open room's line of buttons takes above the bar (px). */
const STRIP_SPACE = 48;
/** What covers more than this of a side (px) is a panel: what stands at the foot or the top goes beside it. */
const BESIDE = 240;
/** What a floating card takes beside an open room (px). */
const CARD_SPACE = 216;

export class Fp3dView3d extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    canEdit: { attribute: false },
    noSettings: { attribute: false },
    home: { attribute: false },
    floorId: { attribute: false },
    roomId: { attribute: false },
    wallMode: { attribute: false },
    explode: { type: Boolean },
    roofOpens: { attribute: false },
    markerMode: { attribute: false },
    pinSize: { attribute: false },
    markerNames: { attribute: false },
    heatMode: { attribute: false },
    theme: { attribute: false },
    themeEvening: { attribute: false },
    themeNight: { attribute: false },
    styleEntity: { attribute: false },
    zoomStyle: { attribute: false },
    zoomLate: { attribute: false },
    zoomScope: { attribute: false },
    clock: { attribute: false },
    clockLook: { attribute: false },
    clockWeather: { attribute: false },
    free: { attribute: false },
    _clockTick: { state: true },
    accent: { attribute: false },
    packs: { attribute: false },
    showEnergy: { attribute: false },
    flows: { attribute: false },
    holograms: { attribute: false },
    doorPins: { attribute: false },
    motionPins: { attribute: false },
    health: { attribute: false },
    healthBattery: { attribute: false },
    healthMinutes: { attribute: false },
    mesh: { attribute: false },
    alarm: { attribute: false },
    furnish: { type: Boolean },
    surfaceGrab: { attribute: false },
    onViewer: { attribute: false },
    furnishTypes: { attribute: false },
    trail: { type: Boolean },
    cameraWall: { attribute: false },
    wallUnder: { attribute: false },
    weather: { type: Boolean },
    weatherEntityId: { attribute: false },
    _flash: { state: true },
    selectedFurniture: { attribute: false },
    selectedSet: { attribute: false },
    selectedDevice: { attribute: false },
    _sky: { state: true },
    _realSky: { state: true },
    quality: { attribute: false },
    showStats: { type: Boolean },
    plan2d: { attribute: false },
    _stats: { state: true },
    _error: { state: true },
    _energy: { state: true },
    _holos: { state: true },
    _rows: { state: true },
    _meters: { state: true },
    _cheap: { state: true },
    _costs: { state: true },
    _flow: { state: true },
    _flowBack: { state: true },
    _wireKwh: { state: true },
    _holoOpen: { state: true },
    _wallboxW: { state: true },
    _plants: { state: true },
    _zoom: { state: true },
    _solarMore: { state: true },
    _flows: { state: true },
    _healthReport: { state: true },
    _healthOpen: { state: true },
    _meshTick: { state: true },
    _meshOpen: { state: true },
    _alarmTick: { state: true },
    _alarmOpen: { state: true },
    _irrTick: { state: true },
    _irrOpen: { state: true },
    _holoShow: { state: true },
    _energyFold: { state: true },
    _swipe: { state: true },
    _menu: { state: true },
    _popup: { state: true },
    _through: { state: true },
    _blend: { state: true },
    _find: { state: true },
    _walk: { state: true },
    walkable: { attribute: false },
    pivotMark: { attribute: false },
    chromeLook: { attribute: false },
    petsOn: { attribute: false },
    ghostOn: { attribute: false },
    vacuumMaps: { attribute: false },
    _central: { state: true },
    _cardList: { state: true },
    _cardsMenu: { state: true },
    _sheet: { state: true },
    _rackView: { state: true },
    _note: { state: true },
    _tourStop: { state: true },
    _thumbsCompact: { state: true },
    central: { attribute: false },
    buttons: { attribute: false },
    deviceActions: { attribute: false },
    _thumbs: { state: true },
    _cardsQuiet: { state: true },
    _asked: { state: true },
    phoneView: { attribute: false },
    floorThumbs: { attribute: false },
    floorTabs: { attribute: false },
    bar: { attribute: false },
    alertsInBar: { attribute: false },
    _energyEnd: { state: true },
    clean: { attribute: false },
    cleanButton: { attribute: false },
    viewOnly: { attribute: false },
    roomLabels: { attribute: false },
    roomCard: { attribute: false },
    surroundings: { attribute: false },
    rooms: { attribute: false, hasChanged: (a: string[] | null, b: string[] | null) => (a ?? []).join(",") !== (b ?? []).join(",") },
    hiddenTypes: { attribute: false },
    furnitureOn: { attribute: false },
    pulse: { attribute: false },
    floorStack: { attribute: false },
    panelOpen: { attribute: false },
    controlsRight: { attribute: false },
    keepView: { attribute: false },
    /** "Room on its own": an open room without the rest of the house (#500). */
    solo: { attribute: false },
    angleLock: { attribute: false },
    windowSpill: { attribute: false },
    sunHeight: { attribute: false },
    navButtons: { attribute: false },
    alerts: { attribute: false },
    alertJump: { attribute: false },
    director: { attribute: false },
    hideRoof: { attribute: false },
    voice: { attribute: false },
    screen: { attribute: false },
    _voice: { state: true },
    scenes: { attribute: false },
    dimmed: { attribute: false },
    rest: { attribute: false },
    autoOrbit: { attribute: false },
    startView: { attribute: false },
    _low: { state: true },
    _micProbe: { state: true },
    _narrowStage: { state: true },
    _phoneStage: { state: true },
    _alerts: { state: true },
    _household: { state: true },
    _hhFolded: { state: true },
    _hhRuled: { state: true },
    _binInfo: { state: true },
    _gangMenu: { state: true },
    householdCard: { attribute: false },
    rackCards: { attribute: false },
    _rackRows: { state: true },
    _sceneFired: { state: true },
    roomMenu: { attribute: false },
    _scenesOpen: { state: true },
    _choose: { state: true },
    _roomRest: { state: true },
    _roomAll: { state: true },
    viewButtons: { attribute: false },
    viewTools: { attribute: false },
    startSaved: { attribute: false },
    _layers: { state: true },
    _viewsEdit: { state: true },
    _energySheet: { state: true },
    replay: { attribute: false },
    _info: { state: true },
    _styleOverride: { state: true },
  };

  /**
   * Home Assistant as handed in; `hass` reads it through `hassWatch` during an update (#177): its render and the
   * director note the states they read. Elements it draws get the plain object.
   */
  private rawHass: HomeAssistant | undefined;
  private readonly hassWatch = new HassWatch({ entityLists: false });

  get hass(): HomeAssistant {
    const h = this.rawHass;
    return (h && this.hassWatch.recording ? this.hassWatch.wrap(h) : h) as HomeAssistant;
  }

  set hass(value: HomeAssistant) {
    this.rawHass = value;
  }

  declare building: Building | null;
  /** On the editors list (#7): may change the plan's settings from the view. Unset: admins may (a backend before #7). */
  declare canEdit: boolean | undefined;
  /** Locked tablet mode (#92): the central menu offers no view settings. */
  declare noSettings: boolean;
  /** The home shown (#53): its pictures are fetched and its settings saved there; unset: the active home. */
  declare home: string | null | undefined;
  /** Time travel: the replayed moment (hass is then the past, read-only); null = live. */
  declare replay: ReplayInfo | null;
  /** Time travel: a tapped device's state at the replayed moment, next to the finger. */
  private declare _info: { entity: string; x: number; y: number } | null;
  private infoTimer: ReturnType<typeof setTimeout> | undefined;
  /** The replay's jump counter as last seen (a jump sets doors and blinds at once). */
  private seenSeek = 0;
  /** The replayed moment as last seen; the replay's ticks reach the view through its listener. */
  private seenT = 0;
  private replayTicked = false;
  /** The replay's focus counter as last seen (an event was tapped: the view shows where). */
  private seenFocus = 0;
  private unlistenReplay: (() => void) | null = null;
  /** The last sync showed something that follows the clock (a camera's detection pin). */
  private detecting = false;
  /** How long the last full sync took (ms, smoothed), shown with the stats. */
  private syncMs = 0;
  declare floorId: string | null;
  declare roomId: string | null;
  declare wallMode: WallMode;
  declare explode: boolean;
  /** The roof stays while zooming in (no lift, no fade). */
  declare roofOpens: RoofOpens;
  declare markerMode: MarkerMode;
  /** How large the device symbols are (D596). */
  declare pinSize: "small" | "normal" | "large";
  /** Card option marker_names: every device with an own name shows it under its pin. */
  declare markerNames: boolean;
  declare heatMode: HeatMode;
  /** Imported furniture packs (a new list rebuilds pack furniture). */
  declare packs: unknown;
  /** The look; "auto" is Day while the sun is up and Neon at night (D623), "theme" follows the HA theme (#38). */
  declare theme: Look;
  /** The card's own evening and night styles (with `theme` as its day style) and a helper entity that names the style (#439). */
  declare themeEvening: string | null;
  declare themeNight: string | null;
  declare styleEntity: string | null;
  /**
   * The zoom style (#456): the style the house blends into close up (a style id, an own style, or "house" for the
   * house's plan; empty: none), how late it sets in (0 early … 100 late) and where ("all" rooms or only the "room").
   */
  declare zoomStyle: string | null;
  declare zoomLate: number | string | null;
  declare zoomScope: string | null;
  /** How far the zoom style has come (0 … 1): the zoom style's background's opacity, set straight on its element. */
  private zoomM = 0;
  /** A style set from outside for this device (the action `home_3d.set_style`, a spoken style), until a time (#442). */
  private declare _styleOverride: StyleOverride | null;
  /** The styles dialog's try-out (#441), shown instead of the chosen style while it is open. */
  private _stylePreview: StyleDef | null = null;
  private styleTimer: ReturnType<typeof setTimeout> | undefined;
  /** Date and time in a corner of the view (D631); null or "off": none. */
  declare clock: ClockPos | null;
  /** What the clock looks like (#232); the default is digits with the date. */
  declare clockLook: ClockLook | null;
  /** A weather tile by the clock (#333; a device preference, on by default since #347). */
  declare clockWeather: boolean;
  /** What the host's controls cover of the picture (CSS px at each edge, #813); null: nothing does. The house goes into the rest. */
  declare free: { top: number; right: number; bottom: number; left: number; wide?: number } | null;
  private declare _clockTick: number;
  private clockTimer: ReturnType<typeof setInterval> | undefined;
  private handsTimer: ReturnType<typeof setTimeout> | undefined;
  private clockEvery = 0;
  /** Seasonal and conditional items (#15): the plan the viewer shows (hidden items left out), what it was made of, and the minute tick. */
  private shownPlan: { from: Building; hidden: string; plan: Building } | null = null;
  private showTimer: ReturnType<typeof setTimeout> | undefined;
  /** Festive roof (#594): looks again at the date and a melting snow now and then (the lights' season, the thaw). */
  private winterTimer: ReturnType<typeof setTimeout> | undefined;
  /** Accent colour for the neon look ("#rrggbb"), null for the stock cyan. */
  declare accent: string | null;
  /** Show the energy values at the top (cards can switch them off). */
  declare showEnergy: boolean;
  /** Power flow lines fixed on or off (cards); null: the viewer's own toggle decides. */
  declare flows: boolean | null;
  /** Energy holograms always on or off (card option); null = the bar's own switch. */
  declare holograms: boolean | null;
  /** View option "Door sensor pins" (#349): off, the contact sensors linked to a door or window show on the opening only. */
  declare doorPins: boolean;
  /** The marks at cameras that see movement (#853). */
  declare motionPins: boolean;
  /** View option "Device health" (#619): low batteries, unavailable devices and updates get a badge and a list. */
  declare health: boolean;
  /** Its battery threshold (%) and the minutes a device must be unavailable before it counts. */
  declare healthBattery: number;
  declare healthMinutes: number;
  /** The health layer's report (null while the layer is off or its chunk loads). */
  private declare _healthReport: HealthReport | null;
  /** The health list is open. */
  private declare _healthOpen: boolean;
  /** The health layer's chunk (components/health-panel.ts), once loaded: it also works the report out. */
  private healthMod: HealthModule | null = null;
  private healthTimer: ReturnType<typeof setTimeout> | undefined;
  /** View option "Zigbee and Thread mesh" (#625): the panel passes it on for a Home Assistant admin only. */
  declare mesh: boolean;
  /** Counts the mesh layer's news (its list redraws), and its list is open. */
  private declare _meshTick: number;
  private declare _meshOpen: boolean;
  /** The mesh map's layer while it is on and its chunk is there. */
  private meshLayer: MeshLayer | null = null;
  /** The radar layer (#624) while the plan has a radar and a viewer is there. */
  private radarLayer: RadarLayer | null = null;
  /** People as dots (#637) while someone is opted in and a viewer is there. */
  private dotsLayer: PersonDotsLayer | null = null;
  private dotsLoading = false;
  private dotsQueued = false;
  /** Irrigation zones (#636) while the plan has some and a viewer is there; its news and its list being open. */
  private irrLayer: IrrigationLayer | null = null;
  private irrLoading = false;
  private declare _irrTick: number;
  private declare _irrOpen: boolean;
  private radarLoading = false;
  /** The room effects (#627) once their chunk is there, and the devices they were last given. */
  private envFx: EnvFx | null = null;
  private envPlaced: readonly DeviceMarker[] | null = null;
  private envLoading = false;
  /** View option "Alarm map" (#626), its layer's news and its card being open, and the layer once its chunk is there. */
  declare alarm: boolean;
  private declare _alarmTick: number;
  private declare _alarmOpen: boolean;
  private alarmLayer: AlarmLayer | null = null;
  private alarmLoading = false;
  private meshLoading = false;
  private declare _holoShow: boolean;
  /** The energy row is folded to the Consumption tile (#348; kept per device). */
  private declare _energyFold: boolean;
  /** Furnishing: furniture and lamps are dragged in 3D (admins, panel only). */
  declare furnish: boolean;
  /** Editor: moves solar fields and roof windows with rays from the camera (null: none). */
  declare surfaceGrab: SurfaceGrab | null;
  /** Told about the 3D viewer when it is made and when it goes (null): the editor works in the house with it (#907). */
  declare onViewer: ((viewer: unknown, lib: unknown) => void) | null | undefined;
  /** Editor: only these furniture types can be moved in 3D (null: all). */
  declare furnishTypes: readonly string[] | null;
  /** Motion trail: where motion was reported in the last half hour, with times. */
  declare trail: boolean;
  /** The camera wall: every placed camera's live picture at once (Pro). */
  declare cameraWall: boolean;
  /** A page of the panel lies over the wall of cameras: it waits, hidden (#810). */
  declare wallUnder: boolean;
  /** Weather outside: rain, snow, fog and clouds from a weather entity, sun and moon from sun.sun. */
  declare weather: boolean;
  /** The weather entity to use (null: the first one). */
  declare weatherEntityId: string | null;
  /** A lightning flash lights the stage for a moment. */
  private declare _flash: boolean;
  /** A feature that is not available here was asked for: a short hint. */
  private flashTimer: ReturnType<typeof setTimeout> | undefined;
  private cloud = 0;
  /** The sun's way today, worked out once a day (see sunPathToday). */
  private sunPathKey = "";
  private sunPathCache: SunPath | null = null;
  /** Entities that ask before a tap switches them. */
  private confirmSet = new Set<string>();
  /** What asks at this moment: the marked devices, and the lights of a room that asks now (#901). */
  private get asks(): ReadonlySet<string> {
    return this.hass && this.building ? withRoomAsks(this.confirmSet, this.hass, this.building) : this.confirmSet;
  }
  /** History rows of the trail's sensors (fetched while the trail is shown, again every minute). */
  private trailRows: Record<string, HistoryRow[]> = {};
  private trailTimer: ReturnType<typeof setInterval> | undefined;
  declare selectedFurniture: string | null;
  /** Further chosen pieces (a block): outlined too. */
  declare selectedSet: string[];
  declare selectedDevice: string | null;
  /** How much daylight there is (0 = night, 1 = day), from sun.sun. */
  private declare _sky: number;
  /** The realistic look's sky (#39): zenith, horizon and ground from the sun and the weather entity, as a CSS gradient. */
  private declare _realSky: RealisticSky | null;
  declare quality: Quality;
  declare showStats: boolean;
  private declare _stats: ViewerStats | null;
  private declare _error: { hint: string | null; text: string } | null;
  private declare _energy: EnergySummary | null;
  /** The energy tile shown enlarged after a tap (touch has no hover), null = none (#90). */
  /** Energy: today's solar statistics for the hologram (kWh, peak and the day curve). */
  /** The hologram cards (main plant first) and today's statistics rows of their sensors. */
  private declare _holos: HoloCard[];
  private declare _rows: Record<string, StatRow[]> | null;
  private declare _holoOpen: boolean;
  /** Power of the wallboxes in the plan (W), for the hologram. */
  private declare _wallboxW: number | null;
  /** The inverters with their own sensors (name and W), for the hologram when there are several plants. */
  private declare _plants: { name: string; w: number }[];
  private holoTimer: ReturnType<typeof setInterval> | undefined;
  /** The card open near full screen (#541, card-zoom.ts), by zoomKey, or "tv|<player>" for the TV view (#764); null: none. */
  private declare _zoom: string | null;
  /** The TV view's chunk (tv-view.ts, #764), loaded with the first click on a TV; the players that are TVs open it. */
  private tv: typeof import("./tv-view.ts") | null = null;
  private tvs = new Set<string>();
  /** What the grown solar card adds (fetched only when it grows, kept for a few minutes). */
  private declare _solarMore: { at: number; prefs: SolarPrefsInfo; forecast: SolarForecast | null; change: Map<string, number> | null } | null;
  private solarMoreLoading = false;
  /** The size of every card, as chosen with a click on this device (#763). */
  private cardSizes = new CardSizes();
  /** What the lazy part of the cards does (view-cards.ts): the places, the clicks, the windows; it loads beside the 3D bundle. */
  private cards: ViewCards | null = null;
  /** The filament slot the large view of a printer's card opens with (#760). */
  private _zoomSlot: string | null = null;
  /** What the panel lays over the view (its bar, the room's panel): the cards keep clear of it (#762). */
  overView: (() => Iterable<Element | null | undefined>) | null = null;
  /** Module cards that show their minor values also on a narrow card or the tablet level (this device, #452). */
  private moduleFull = new Set<string>(readModuleFull());
  /** Cards hidden on this device (#281), by hideKey; the Cards list brings them back, a click on a speaker or a printer too. */
  private tvHidden = readCardKeys("tv_hidden");
  /** The cards that show whatever their device does (#842). */
  private cardsAlways = readCardKeys("cards_always");
  /** The TV each of its players belongs to (#775), and the pair each speaker is one of (#830). */
  tvOf = new Map<string, TvGroup>();
  pairOf: ReadonlyMap<string, SpeakerPair> = new Map();
  /** One speaker known by two players (Cast and Music Assistant): the one that gave way -> the one that has the card. */
  twinOf: ReadonlyMap<string, string> = new Map();
  /** The players whose icon stands for their TV. */
  private tvPins: ReadonlyMap<string, unknown> = new Map();
  /** A module card just opened from its marker (it lights up for a moment). */
  private cardPing: string | null = null;
  private cardPingTimer: ReturnType<typeof setTimeout> | undefined;
  /** Klang & Kino: the last card of each player and until when it may stand in for a short dropout. */
  private mediaGrace = new Map<string, { until: number; card: HoloCard; anchor: Parameters<FloorplanViewer["setAnchors"]>[0][number] }>();
  private mediaGraceTimer: ReturnType<typeof setTimeout> | undefined;
  /** What the loaded modules add to the stage right now (water, pipe flows, device glows), computed once per sync. */
  private scene: ScenePiece[] = [];
  private holoIds = "";
  /** When the day curves were last fetched, and a fetch for when the page shows again. */
  private holoFetched = 0;
  private holoRefetch: (() => void) | null = null;
  /** The start view last handed to the viewer (JSON), to notice a new one. */
  private shownStartView: string | undefined;
  /** A running swipe on a lamp or blind: the value shown next to the finger. */
  private declare _swipe: { entity: string; kind: "light" | "cover"; start: number; value: number; x: number; y: number } | null;
  /** Quick menu at a device (long press). */
  /** The quick menu has just opened and takes no touch yet. */
  /** The kinds of the cards drawn last (see updated). */
  /** The device whose sheet is open (#809, device-sheet.ts): a car by its parking spot, a printer by its item, a garage door driven by a pulse. */
  private declare _menu: { entity: string; car?: string; printer?: string; pulse?: boolean; /** The window whose motor and blind this is. */ opening?: string } | null;
  /** The device popup (#272 #271 #284): a light's, a robot vacuum's or a camera's card; `hover`: a camera's floating live preview. */
  private declare _popup: { entity: string; x: number; y: number; hover?: boolean } | null;
  private popupTimer: ReturnType<typeof setTimeout> | undefined;
  /** Looking through a camera: its live picture lies over the 3D view; `back` is the view to return to. */
  /** Looking through a camera: which one, the view to go back to, and whether the flight there has arrived. */
  private declare _through: { entity: string; back: ReturnType<FloorplanViewer["getView"]>; ready?: boolean } | null;
  /** The edge of the view the camera wall is docked to (#266), kept per device. */
  /** The camera wall as a free window (#314): its own chunk, loaded when the wall first opens. */
  private wallWin: WallWindow | null = null;
  private wallWinLoading = false;
  /** Looking through a camera: Home Assistant's own stream player (a picture-entity card in live view), one at a time. */
  private live: { id: string; el: (HTMLElement & { hass?: unknown }) | null } | null = null;
  /** How strongly the camera picture covers the 3D view (0 = only 3D, 1 = only the picture). */
  private declare _blend: number;
  /** Floor switcher with small pictures of the floors (panel and card; off with a fixed floor). */
  declare floorThumbs: boolean;
  /**
   * The floor switcher as tabs at the top left (#548, components/floor-tabs.ts) in place of the pictures and the floors'
   * name boxes: true always, false never (the panel has its own floor bar), null on a phone-sized stage (a card's default).
   */
  declare floorTabs: boolean | null;
  /** Where the energy values end on the stage (px; 0: none), see watchEnergy. */
  /** The panel's view bar (#754, view-bar.ts) has the controls: the corners show none of their own, it asks for them. */
  declare bar: boolean;
  /** The host\'s state row says what is wrong (nowInput, alert-line.ts): the view does not say it a second time (#811). */
  declare alertsInBar: boolean;
  private declare _energyEnd: number;
  /** The read-only 2D plan (#41) instead of the 3D view: the same building, devices and actions, drawn flat. */
  declare plan2d: boolean;
  /** Clean view: only the stage – no energy values, thumbnails, legend, scene chips or search (the host hides its own bars). */
  declare clean: boolean;
  /** Show the eye button that toggles the clean view (the host listens for "clean-toggle"). */
  declare cleanButton: boolean;
  /** Card option view_only (#553): shows everything, switches nothing (the hass handed in cannot switch either). */
  declare viewOnly: boolean;
  /** Room names in 3D (cards can switch them off). */
  declare roomLabels: boolean;
  /** A card for one room (its `room` option): it shows the house without the neighbourhood from the map (#463). */
  declare roomCard: boolean;
  /** Draw the surroundings from the map; false: this view leaves them out (the card option `surroundings: false`, #492). */
  declare surroundings: boolean;
  /** Only these rooms (and outdoor areas) are drawn, with their furniture and devices (#500): a card's `rooms`, a phone's room on its own. */
  declare rooms: string[] | null;
  /** Kinds of objects the View hides (#268; the old Furniture switch, #269, is its furniture and decor kinds, #306); hiding is a flag in the viewer, not a rebuild. */
  declare hiddenTypes: ReadonlySet<ObjectType>;
  declare furnitureOn: boolean;
  private hiddenIds: { sig: string; ids: ReadonlySet<string> } = { sig: "", ids: new Set() };
  /** Pins that can be tapped draw a faint outline now and then, staggered (#283); off in low quality and with reduced motion. */
  declare pulse: boolean;
  /** Floors below an opened floor: dimmed, stacked (the house up to it) or hidden. */
  declare floorStack: FloorStack;
  private declare _thumbs: { floorId: string; url: string }[];
  /** The phone view's house check runs (#493): no glass card may lie over the window it shows. */
  private declare _cardsQuiet: boolean;
  /** The TV or speaker whose card a tap brought (#833), in whatever state it is. */
  declare _asked: string | null;
  /** Where on the screen the card was that its controls grow out of (sheet-frame.ts). */
  growFrom: GrowFrom | null = null;
  /** The host shows the phone view (#493): on a phone the floor pictures and the floors' counts make way. */
  declare phoneView: boolean;
  /** The viewer runs at the tablet level: heavy CSS effects are left out as well. */
  private declare _low: boolean;
  /** A room panel (or sheet) is open next to the view: on small screens the view's own controls hide. */
  declare panelOpen: boolean;
  /** The floor pictures, star, search and eye on the right instead of the left (#285). */
  declare controlsRight: boolean;
  /** Floor switches keep the camera (#191). */
  declare keepView: boolean;
  declare solo: boolean;
  /** 3D lock: the angle stays fixed (a wall tablet nobody should turn the house on). */
  declare angleLock: boolean;
  /** The light out of lit windows at night (#274); off unless the device's setting is on. */
  declare windowSpill: boolean;
  /** How high the sun's way is drawn (#319; a device preference). */
  declare sunHeight: SunHeight;
  /** The zoom, move and turn pad (#297, #307); a device choice, off unless the host turns it on. */
  declare navButtons: boolean;
  /** The stage is narrower than 700 px (smaller floor pictures, phone layout). */
  private declare _narrowStage: boolean;
  /** The stage is phone-wide (#93): floor pictures folded, the house fitted clear of the bars. */
  private declare _phoneStage: boolean;
  /** The floor pictures' fold as the user left it ("1"/"0"; null: never touched, the stage width decides). */
  private thumbsSaved: string | null = null;
  private resizeObs: ResizeObserver | null = null;
  /** Warnings (smoke, water, alarm, window in the rain): pulsing rooms and a banner; jump to new ones. */
  declare alerts: boolean;
  declare alertJump: boolean;
  /** Kamera-Cockpit: this screen shows by itself what happens (the events chosen in the settings; default off). */
  declare director: boolean;
  /** The roof left out altogether (card option `roof: false`). */
  declare hideRoof: boolean;
  /** Voice control: a microphone button – "Show the living room" shows it, other sentences go to Assist (default off). */
  declare voice: boolean;
  /** This view's screen name: a sentence from Assist that names a screen is only for the view with that name. */
  declare screen: string | null;
  private declare _voice: { phase: "wait" | "listen" | "done" | "error"; text: string } | null;
  /** The subscription to the sentences Assist hands over (every open view listens, with or without a microphone). */
  private unsubAsk: Promise<() => Promise<void>> | null = null;
  /** The screen name the sentences are listened for under (#366): a new name listens again. */
  private askScreen = "";
  private voiceTimer: ReturnType<typeof setTimeout> | undefined;
  private declare _alerts: Alert[];
  /** The banner warning whose dismiss choices are open (its key), #138. */
  /** Household: what is due in the household now (the glass card "Today in the household"). */
  private declare _household: HouseholdItem[];
  private declare _hhFolded: boolean;
  /** "Today in the household" hidden by its rule (#537). */
  private declare _hhRuled: boolean;
  /** Household: the bin tapped – its next pickups in a small pop-up. */
  private declare _binInfo: { furnitureId: string; x: number; y: number } | null;
  /** A wall switch or socket with several gangs: its small menu (one button per gang). */
  private declare _gangMenu: { furnitureId: string; x: number; y: number } | null;
  /** The glass card "Today in the household" (the household feature; the dashboard card can switch it off). */
  declare householdCard: boolean;
  /** Racks (#120): a glass card over every rack with linked gear (the dashboard card can switch them off). */
  declare rackCards: boolean;
  /** The unfolded rack cards' sparklines: the recorder's five-minute means of the last hours, by entity. */
  private declare _rackRows: Record<string, StatRow[]> | null;
  private rackSparkKey = "";
  private rackSparkAt = 0;
  private alertSrc: AlertSources | null = null;
  private alertTimer: ReturnType<typeof setInterval> | undefined;
  /** When the next room motion lit goes dark again (#10). */
  private motionTimer: ReturnType<typeof setTimeout> | undefined;
  /** When the next camera that saw motion turns back from red. */
  private redTimer: ReturnType<typeof setTimeout> | undefined;
  private seenAlerts = new Set<string>();
  /** A room briefly lit up after a double tap switched its lights. */
  /** Scene and script chips of the selected room. */
  declare scenes: boolean;
  private declare _sceneFired: string | null;
  /** The host has a menu for the open room (a card may do without). */
  declare roomMenu: boolean;
  declare _scenesOpen: boolean;
  declare _choose: boolean;
  /** Quiet devices of the open room, behind the chip in its line; all of them show (until the room closes). */
  private declare _roomRest: number;
  private declare _roomAll: boolean;
  /** The saved views shown as buttons (#620): all (true), the ones named, or none (false). */
  declare viewButtons: boolean | string[];
  /** An editor may save the view as it stands, and rename, delete or pick the start one, from the button bar (#620). */
  declare viewTools: boolean;
  /** The saved view (id or name) this screen opens with (the card's `start_view` as a name); else the home's own. */
  declare startSaved: string | null;
  /** Layers a saved view switched (#620): they win over the screen's own until it is left or a layer is switched. */
  private declare _layers: ViewLayers | null;
  /** The bar's edit mode: rename, delete, pick the start view. */
  private declare _viewsEdit: boolean;
  /** The sheet about the house's power is open (#810). */
  private declare _energySheet: boolean;
  /** Where a screen goes back to after `home_3d.show` with minutes (#620), and what the show set. */
  private showBack: { floorId: string | null; roomId: string | null; view: ReturnType<FloorplanViewer["getView"]>; style: StyleOverride | null; layers: ViewLayers | null; styleSet?: StyleOverride | null } | null = null;
  private showBackTimer?: ReturnType<typeof setTimeout>;
  private flyTimer?: ReturnType<typeof setTimeout>;
  private startSavedDone = false;
  /** Night (kiosk): no effects, cables or floor pictures. */
  declare dimmed: boolean;
  /** Screensaver: the view turns slowly by itself. */
  declare autoOrbit: boolean;
  /** The wall at rest (#815, rest-state.ts): only the picture shows, and it draws rarely; null while the screen is used. */
  declare rest: { drift: boolean; kit: RestKit } | null;
  /** A start view of the card's own (YAML `start_view`); else the one remembered in the editor. */
  declare startView: StartView | null;
  /** Search index (rooms and devices), built when the search opens and reused while it is open. */
  private findIndex: SearchItem[] | null = null;
  /** The consumers of the last sync (the modules ask what draws power right now). */
  /** The readings of the last sync, for the sheet: it counts as the cables do. */
  private powerNow: FlowInputs | null = null;
  private lastConsumers: Consumer[] = [];
  /** A tour of the house (a module's answer): its stops run one after the other until a tap ends them. */
  private tourToken = 0;
  private tourTimer: ReturnType<typeof setTimeout> | undefined;
  /** Room colours (heatmap) as last sent to the viewer. */
  private tintSig = "";
  private thumbTimer: ReturnType<typeof setTimeout> | undefined;
  /** What the floor pictures show of the devices (lamps, blinds): they are drawn again when it changes. */
  private thumbSig = "";
  private thumbsAt = 0;
  private thumbTurn = 0;
  /** Search ("where is …?"): null = closed. */
  private declare _find: string | null;
  /** Floor pictures folded to plain floor buttons (D177), remembered per device. */
  private declare _thumbsCompact: boolean;
  /** The central menu (all lights / blinds of the floor or house, favourites) is open (#145). */
  private declare _central: boolean;
  /** The floating cards there are now, for the Cards button (#671); `on`: not closed on this device. */
  private declare _cardList: CardRow[];
  private declare _cardsMenu: boolean;
  /** A module's sheet that is open (an announcement …): from a room's panel (with its room) or from the ⭐ menu. */
  private declare _sheet: { id: string; floorId: string | null; roomId: string | null } | null;
  /** The rack whose front view is open (#115; its furniture id and its drawing, from a tap in 2D or 3D) and the gear whose details show (#119). */
  private declare _rackView: { id: string; draw: RackDraw; slot: string | null } | null;
  /** That front view, by what it was drawn from: built on the tap, not per render (#115). */
  private rackViewMemo: { key: string; draw: RackDraw; view: RackView } | null = null;
  /** An own action asking first (#6): its question, and the answer to give. */
  /** Items with own tap, hold or double-tap actions, by the id a tap on them reports (#6). */
  private actionOwners = new Map<string, ActionOwner>();
  /** Tells a tap from a double tap on items that have a double-tap action. */
  private readonly taps = new TapSequencer();
  /** A short note at the bottom (a module's "sent"), with its timer. */
  private declare _note: string | null;
  /** What the tour is looking at now (a module's flight through the house): its words and "2 / 5". */
  private declare _tourStop: { text: string; step: string } | null;
  private noteTimer: ReturnType<typeof setTimeout> | undefined;
  /** The people shown in the last sync (for the rooms someone is in). */
  private lastPersons: { id: string; floorId: string; roomId: string }[] = [];
  /** Show the star with the central menu (card option central; default on). */
  declare central: boolean;
  /** Offer the walk through the house at eye height (card option walk; default on). */
  declare walkable: boolean;
  /** The editor's 3D pane: a small cross marks the point the view turns about (it is always the middle, #733). */
  declare pivotMark: boolean;
  /** A view inside the editor shows the house as it is built, its buttons in the look of the page around it (#834). */
  declare chromeLook: string | undefined;
  /** The card can leave the pets out (card option "pets: false"); the panel always shows them. */
  declare petsOn: boolean;
  /** The card can leave the Halloween ghost out (card option "ghost: false"). */
  declare ghostOn: boolean;
  /** Robot vacuum maps on the floors (#350): the View's switch (default on). */
  declare vacuumMaps: boolean;
  /** The maps' overlay (a lazy chunk, loaded only for a plan with maps while the switch is on). */
  private vacuums: { update(b: Building): void; setHass(h: HomeAssistant | undefined): void; dispose(): void } | null = null;
  private vacuumsFor: Building | null = null;
  private vacuumsLoading = false;
  /** The walk (components/walk-view.ts): what it shows, or false when not walking. */
  private declare _walk: WalkUi | false;
  private walker: WalkView | null = null;
  /** Fun pack "pets": the animals living in the house (their own bundle), and what they were last given. */
  private pets: { update(b: Building, pets: readonly Pet[]): void; dispose(): void } | null = null;
  private petsFor: Building | null = null;
  private petsLoading = false;
  /** The way up a stair of the Stair Kit, once the plan has one (viewer/walk-kit-stairs.ts). */
  private kitWay: typeof import("../viewer/walk-kit-stairs.ts").kitWay | null = null;
  /** Fun pack "Halloween": the ghost floating through the house now and then. */
  private ghost: { update(b: Building): void; dispose(): void } | null = null;
  private ghostLoading = false;
  /** Seasonal themes (#239): the holiday's glow, greeting and effect over the view (the fun bundle). */
  private season: { refresh(): void; place(): void; dispose(): void } | null = null;
  private seasonLoading = false;
  private seasonTimer: ReturnType<typeof setTimeout> | undefined;
  private ghostTimer: ReturnType<typeof setTimeout> | undefined;
  /** Own buttons from the card's YAML (replace the house's buttons when set). */
  declare buttons: CustomButton[] | null;
  /** Own tap, hold and double-tap actions per device from the card's YAML (`device_actions`, by entity id; #648). */
  declare deviceActions: DeviceActions | null;
  private swipeSent = 0;
  /** The farthest the finger went in the running swipe, in pixels. */
  private swipeFar = 0;
  private swipeTimer: ReturnType<typeof setTimeout> | undefined;
  /** Energy cables from the meter to the consumers (off unless switched on; kept per browser). */
  private declare _flows: boolean;

  private viewer: ViewerSurface | null = null;
  /** The live effects last asked for, and whether their chunk is on its way (pushFx). */
  private fxWanted: FxSpec[] = [];
  private fxLoading = false;
  private starting = false;
  /** States of the placed entities as last sent to the viewer. */
  private shownStates = new Map<string, HassEntity | undefined>();
  private shownPacks = -1;
  /** Entities of each door and window, and the registry they were matched with. */
  private openingLinks: Map<string, OpeningEntities> | null = null;
  private linkedRegistry: HomeAssistant["entities"] | undefined;
  /** Entities of electric furniture (TV, fridge, …). */
  private furnitureLinks = new Map<string, FurnitureLinks>();
  /** Household: the pickups of the waste calendars (fetched every 10 minutes while bins read one). */
  private pickups = new Map<string, Pickup[]>();
  /** Household: today's entries of the calendars chosen for the glass card (#457). */
  private dayEvents: DayEvent[] = [];
  private pickupKey = "";
  private householdTimer: ReturnType<typeof setInterval> | undefined;
  /** Looks again when an appliance that stopped a moment ago may count as finished (no state changes by then). */
  private finishedTimer: ReturnType<typeof setTimeout> | undefined;
  /** Household: small holograms – bins that go out today or tomorrow, post, a thirsty plant (set by the furniture pass). */
  private binHolos: HouseholdTag[] = [];
  /** The collections that have their line in this pass. */
  private binTold = new Set<string>();
  /** Household (#142): bins marked out stand at their kerb spot (id -> spot); due bins point at theirs. */
  private binSpots = new Map<string, Vec2>();
  private binCues: BinCue[] = [];
  /**
   * 3D printers (#11, #425): their rings, chamber lights, taps and cards (printer-live.ts), a lazy chunk loaded the
   * first time the plan has a printer (null until then: a wall tablet without one never fetches it).
   */
  private printers: PrinterLive | null = null;
  private printersLoading = false;
  /** Household: appliances that ended their program while the page is open ("finished" until the door opens). */
  private finished = new FinishedMemory();
  /** Washers, dryers and dishwashers as last read: whether they run (the live director notices a program ending). */
  private appliances = new Map<string, { floorId: string; x: number; z: number; entity: string; running: boolean }>();
  /** #393: each item's last pass in furnitureMarkers (ItemMemo), by item id. */
  private itemMemo = new Map<string, ItemMemo>();
  /** #393: where the items of a floor sit (placeOf), for the plan and packs they were worked out with. */
  private placeMemo = new WeakMap<Floor, { from: Building | null; packs: number; at: Map<string, ItemPlace> }>();
  private directing = new Director();
  /** Lab: the microphone probe ("?fp3d_mic=1" in the address). */
  private declare _micProbe: boolean;
  private directorTimer: ReturnType<typeof setTimeout> | undefined;
  private restTimer: ReturnType<typeof setTimeout> | undefined;
  private directorSrc: {
    registry: HomeAssistant["entities"];
    building: Building;
    sig: string;
    bells: { id: string; camera: string | null }[];
    motion: { sensor: string; cam: string }[];
  } | null = null;
  /** Where the view was before the director took it: it goes back there. */
  private directorBack: { floorId: string | null; roomId: string | null; view: ReturnType<FloorplanViewer["getView"]> } | null = null;
  /** Household: looks again when an open fridge door reaches its limit. */
  private fridgeTimer: ReturnType<typeof setTimeout> | undefined;
  /** Measured values alone are shown at most every second (2 s on the tablet level, pace.ts): the pending sync, the last one. */
  private sensorTimer: ReturnType<typeof setTimeout> | undefined;
  /** A module asked to be drawn again (its own state changed: a target just set, a simulation ticking). */
  private moduleTimer: ReturnType<typeof setTimeout> | undefined;
  private lastSync = 0;
  /**
   * The 3D view beside the editor's plan (#389): a state change (lamp, door, sensor) reaches it at most this often, in
   * ms, trailing; the plan, the look and the selection still show at once. 0: every change shows at once.
   */
  syncPace = 0;
  /** Room values of the current heatmap (for the legend). */
  private heatValues = new Map<string, number>();
  /** The smooth heatmap (#623): what the last fields were made from, the room grid per floor, the last inputs looked at. */
  private heatSig = "";
  private heatGrids = new WeakMap<Floor, { key: string; grid: HeatGrid | null }>();
  private heatTags = new WeakMap<Floor, number>();
  private heatMod: typeof import("../heat-field.ts") | null = null;
  private heatLoading = false;
  private heatTagSeq = 0;

  /** A number per floor object: a changed plan brings new floor objects and so new numbers. */
  private heatTag(f: Floor): number {
    let n = this.heatTags.get(f);
    if (n === undefined) this.heatTags.set(f, (n = ++this.heatTagSeq));
    return n;
  }
  private heatSeen: { hass: HomeAssistant; b: Building; mode: string; skip: string } | null = null;
  /** Entities whose state changes redraw markers, cables, people and floor labels. */
  private watched: string[] = [];
  /** Stored images used as screen pictures, as data URLs (fetched once); null while loading or missing. */
  private pictureUrls = new PictureCache();
  /** Screens showing a camera: their snapshots are refreshed every few seconds (a changing query parameter). */
  private cameraTick = 0;
  private cameraTimer: ReturnType<typeof setInterval> | undefined;
  private cameraScreens = 0;
  /** The look through a camera itself opens this floor: that floor change must not end it. */
  private throughFloor: string | null = null;

  constructor() {
    super();
    this.building = null;
    this.replay = null;
    this._info = null;
    this.floorId = null;
    this.roomId = null;
    this.wallMode = "auto";
    this.explode = true;
    this.roofOpens = "normal";
    this.markerMode = "important";
    this.pinSize = "normal";
    this.heatMode = "none";
    this.theme = "neon";
    this.themeEvening = null;
    this.themeNight = null;
    this.styleEntity = null;
    this.zoomStyle = null;
    this.zoomLate = null;
    this.zoomScope = null;
    this._styleOverride = readOverride(Date.now());
    this.clock = null;
    this.clockLook = null;
    this.clockWeather = true;
    this.free = null;
    this._clockTick = 0;
    this.accent = null;
    this.furnish = false;
    this.trail = false;
    this.weather = true;
    this.weatherEntityId = null;
    this._flash = false;
    this.showEnergy = true;
    this.flows = null;
    this.selectedFurniture = null;
    this.selectedSet = [];
    this.selectedDevice = null;
    this._sky = 0;
    this._realSky = null;
    this.quality = "auto";
    this.showStats = false;
    this._stats = null;
    this._error = null;
    this._energy = null;
    this._holos = [];
    this._rows = null;
    this._holoOpen = true;
    this._wallboxW = null;
    this._plants = [];
    this._zoom = null;
    this._solarMore = null;
    this._swipe = null;
    this._menu = null;
    this._popup = null;
    this._through = null;
    this._blend = 1;
    this._find = null;
    this._central = false;
    this._cardList = [];
    this._cardsMenu = false;
    this._sheet = null;
    this._rackView = null;
    this._note = null;
    this._tourStop = null;
    try {
      this.thumbsSaved = localStorage.getItem("home3d.thumbs_compact");
    } catch {
      this.thumbsSaved = null;
    }
    this._thumbsCompact = thumbsCompact(this.thumbsSaved, false);
    this._phoneStage = false;
    this.central = true;
    this.walkable = true;
    this.pivotMark = false;
    this.petsOn = true;
    this.ghostOn = true;
    this.vacuumMaps = true;
    this._walk = false;
    this.buttons = null;
    this.deviceActions = null;
    this._thumbs = [];
    this._cardsQuiet = false;
    this._asked = null;
    this.phoneView = false;
    this.floorThumbs = true;
    this.floorTabs = false;
    this.bar = false;
    this.alertsInBar = false;
    this._energyEnd = 0;
    this.plan2d = false;
    this.clean = false;
    this.cleanButton = false;
    this.viewOnly = false;
    this.noSettings = false;
    this.roomLabels = true;
    this.roomCard = false;
    this.surroundings = true;
    this.rooms = null;
    this.solo = false;
    this.hiddenTypes = NO_TYPES;
    this.furnitureOn = true;
    this.pulse = true;
    this.floorStack = "dim";
    this._low = false;
    this.panelOpen = false;
    this.controlsRight = false;
    this.keepView = false;
    this.angleLock = false;
    this.windowSpill = false;
    this.sunHeight = "auto";
    this.navButtons = false;
    this._narrowStage = false;
    this.alerts = true;
    this.alertJump = false;
    this.director = false;
    this.hideRoof = false;
    this.voice = false;
    this.screen = null;
    this._voice = null;
    this._micProbe = micProbeAsked();
    this._alerts = [];
    this._household = [];
    this._hhFolded = readFlag("home3d.hhFolded");
    this._hhRuled = false;
    this._binInfo = null;
    this._gangMenu = null;
    this.householdCard = true;
    this.rackCards = true;
    this._rackRows = null;
    this.scenes = true;
    this._sceneFired = null;
    this.roomMenu = true;
    this._scenesOpen = this._roomAll = this._choose = false;
    this._roomRest = 0;
    this.dimmed = false;
    this.rest = null;
    this.autoOrbit = false;
    this.startView = null;
    this.viewButtons = false;
    this.viewTools = false;
    this.startSaved = null;
    this._layers = null;
    this._viewsEdit = false;
    this._energySheet = false;
    this._flowBack = false;
    this.cameraWall = false;
    this.wallUnder = false;
    this.holograms = null;
    this.doorPins = false;
    this.motionPins = true;
    this.health = false;
    this.healthBattery = HEALTH_BATTERY_DEFAULT;
    this.healthMinutes = HEALTH_MINUTES_DEFAULT;
    this._healthReport = null;
    this._healthOpen = false;
    this.mesh = false;
    this._meshTick = 0;
    this._meshOpen = false;
    this.alarm = false;
    this._alarmTick = 0;
    this._alarmOpen = false;
    this._irrTick = 0;
    this._irrOpen = false;
    try {
      this._flows = localStorage.getItem("home3d.flows") === "1";
      this._holoShow = localStorage.getItem("home3d.holos") !== "0";
      this._energyFold = localStorage.getItem("home3d.energy_fold") === "1";
    } catch {
      this._energyFold = false;
      this._flows = false;
      this._holoShow = true;
    }
  }

  /** Ends following a SpaceMouse (#766). */
  private unfollow?: () => void;

  /** Undo put a choice of this device back (#835). */
  private readonly onPrefs = (): void => {
    this._flows = getPref("flows") === "1";
    this._holoShow = getPref("holos") !== "0";
    this.tvHidden = readCardKeys("tv_hidden");
    this.cardsAlways = readCardKeys("cards_always");
    if (this.hass) this.syncDevices(true);
  };

  connectedCallback(): void {
    super.connectedCallback();
    globalThis.window?.addEventListener?.(PREFS_EVENT, this.onPrefs);
    this.unfollow = followSpaceMouse(this, () => this.viewer);
    this.unhearStyles = onPackStyles(this.stylesChanged);
    this.listenReplay();
    // the opt-in reports sample the frame rate the viewer measures for its stats anyway
    if (this.hasUpdated) {
      this.observeStage();
      if (!this.viewer) void this.start();
      // back in the page: the trail's history is fetched again (its timer stopped while away)
      this.watchTrail();
      // and a held card's time runs again (#543), else it stayed against its rule until the next touch
      this.holdAgain();
    }
    document.addEventListener("visibilitychange", this.onVisible);
    this.watchAsk();
    this.endStyleAt(this._styleOverride);
  }

  /** Listens to the sentences Assist and the service `home_3d.ask` hand to the views (once the connection is there). */
  private watchAsk(): void {
    const hass = this.hass;
    if (this.unsubAsk || !hass?.connection || !this.isConnected) return;
    this.askScreen = (this.screen ?? "").trim();
    this.unsubAsk = subscribeAsk(hass, this.askScreen, (ask) => void this.onAsk(ask), (st) => this.onStyle(st), (sh) => this.onShow(sh)).catch(() => {
      // a replay or an older backend: nothing to listen to
      this.unsubAsk = null;
      return async () => {};
    });
  }

  /** Keeps a style set from outside for this device ("" or "reset": back to the setting); a word naming no style changes nothing. */
  private setStyleOverride(style: string, minutes: number | null): string | null {
    const next = overrideFor(style, minutes, Date.now(), styleNames(this.hass));
    if (next === undefined) return null;
    this._styleOverride = next;
    keepOverride(next);
    this.endStyleAt(next);
    return next?.style ?? "";
  }

  /** The style set from outside ends when its time is up, with no other change to wake the view. */
  private endStyleAt(o: StyleOverride | null): void {
    clearTimeout(this.styleTimer);
    this.styleTimer = undefined;
    if (o?.until) this.styleTimer = setTimeout(() => this.setStyleOverride("reset", null), Math.min(o.until - Date.now(), 2 ** 31 - 1) + 50);
  }

  /** The action `home_3d.set_style` for the open screens: this view when it is named, or when none is. */
  private onStyle(st: ScreenStyle): void {
    if (this.replay || !styleIsForScreen(st.screens, this.screen)) return;
    this.setStyleOverride(st.style, st.minutes ?? null);
  }

  /** The heatmap chosen: a saved view's (#620), else the screen's. */
  private heatChosen(): HeatMode {
    return layerHeat(this._layers) ?? this.heatMode;
  }

  /** This home has a power flow: a consumer unit, and something that is measured. */
  private flowThere(): boolean {
    const b = this.building;
    return !!b && !!meterPosition(b) && (!!this._energy || Object.values(b.energy ?? {}).some((v) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.includes("."))));
  }

  /** The heatmap shown: the power flow has the floors to itself (#871). */
  private heat(): HeatMode {
    return this.flowUp ? "none" : this.heatChosen();
  }

  /** Whether the power flow shows: a saved view's (#620), else the card's option, else the screen's switch. */
  private flowsShown(): boolean {
    return !!(this._layers?.flows ?? this.flows ?? this._flows);
  }

  /** The action `home_3d.show` for the open screens (#620): this view when it is named, or when none is. */
  private onShow(msg: ScreenShow): void {
    const b = this.building;
    if (this.replay || this.furnish || !b || !this.viewer || !styleIsForScreen(msg.screens, this.screen)) return;
    const target = showTarget(b, msg);
    // a view, floor or room this home does not know (another home's): nothing moves
    if (!target) return;
    this.rememberBack(msg.minutes ?? null);
    if (this._through) this.endThrough();
    if (target.kind === "view") this.showSaved(target.view);
    else if (target.kind === "entity") this.showEntity(target.entity);
    else this.goPlace(target.floorId, target.kind === "room" ? target.roomId : null);
  }

  /** Opens a floor (null: the house) and a room (null: none) through the host, as taps would. */
  private goPlace(floorId: string | null, roomId: string | null): void {
    const single = (this.building?.floors.length ?? 0) <= 1;
    const floorChange = !single && this.floorId !== floorId;
    if (floorChange || (this.roomId && this.roomId !== roomId)) this.fire("floor-tap", { floorId: single ? (this.floorId ?? floorId) : floorId });
    // the host switches the floor first; the room follows once it has rendered
    if (roomId && this.roomId !== roomId) setTimeout(() => this.fire("room-tap", { floorId, roomId }), floorChange ? 60 : 0);
  }

  /** A saved view (#620): its floor and room open, its style and layers apply, and the camera flies there (eased). */
  private showSaved(v: SavedView): void {
    const b = this.building;
    if (!b || !this.viewer) return;
    const place = viewPlace(b, v);
    this.goPlace(place.floorId, place.roomId);
    if (v.style) {
      this.setStyleOverride(v.style, null);
      if (this.showBack) this.showBack.styleSet = this._styleOverride;
    }
    this._layers = v.layers ? { ...v.layers } : null;
    this.viewer.setAutoOrbit(0);
    this.afterPlace(place.floorId, place.roomId, () => {
      this.viewer?.flySaved(v.camera, undefined, v.id);
      if (this.autoOrbit) setTimeout(() => this.viewer?.setAutoOrbit(0.06), 1800);
    });
  }

  /**
   * Runs `fly` as soon as the host shows the floor and room asked for (at most 800 ms: a card fixed to a floor never
   * switches). The floor's and the room's own flights have only just begun then, so the one flight takes over from
   * where the camera still is: no detour out to the floor's framing and back in.
   */
  private afterPlace(floorId: string | null, roomId: string | null, fly: () => void): void {
    clearTimeout(this.flyTimer);
    const t0 = Date.now();
    const single = (this.building?.floors.length ?? 0) <= 1;
    const wait = () => {
      const there = (single || this.floorId === floorId) && (this.roomId ?? null) === roomId;
      if (there || Date.now() - t0 > 800) fly();
      else this.flyTimer = setTimeout(wait, 20);
    };
    wait();
  }

  /** `home_3d.show` with minutes: where the screen was (kept from the first of a series), and when to go back. */
  private rememberBack(minutes: number | null): void {
    clearTimeout(this.showBackTimer);
    this.showBackTimer = undefined;
    const v = this.viewer;
    if (!minutes || !v) {
      this.showBack = null;
      return;
    }
    this.showBack ??= { floorId: this.floorId, roomId: this.roomId, view: this._through?.back ?? v.getView(), style: this._styleOverride, layers: this._layers };
    this.showBackTimer = setTimeout(() => this.showDue(), minutes * 60000);
  }

  /** The show's time is up: back to the floor, room, camera, style and layers it had (a style set since stays). */
  private showDue(): void {
    const back = this.showBack;
    this.showBack = null;
    this.showBackTimer = undefined;
    if (!back || !this.viewer) return;
    this.goPlace(back.floorId, back.roomId);
    this._layers = back.layers;
    if (back.styleSet !== undefined && this._styleOverride === back.styleSet) {
      this._styleOverride = back.style;
      keepOverride(back.style);
      this.endStyleAt(back.style);
    }
    this.afterPlace(back.floorId, back.roomId, () => this.viewer?.flyTo(back.view, 1600));
  }

  /** A view button: the view, and no way back pending (someone chose it). */
  private pickView(v: SavedView): void {
    clearTimeout(this.showBackTimer);
    this.showBack = null;
    this.showSaved(v);
  }

  /** The saved view this screen opens with, once (the card's own, else the home's). */
  private applyStartSaved(): void {
    const b = this.building;
    if (this.startSavedDone || !b || !this.viewer || this.replay || this.furnish) return;
    this.startSavedDone = true;
    const v = findView(viewsOf(b), this.startSaved ?? b.settings.start_saved_view);
    if (v) setTimeout(() => this.showSaved(v), 300);
  }

  /** The editor tools of the saved views (save, rename, delete): a chunk of their own, loaded on the first tap. */
  private viewTool(run: (m: typeof import("./view-tools.ts"), h: import("./view-tools.ts").ViewToolsHost) => Promise<void>): void {
    if (!this.mayEdit) return;
    const host = {
      hass: this.hass,
      building: this.building,
      from: this,
      now: () => {
        const camera = this.viewer?.currentView();
        if (!camera) return null;
        return { camera, floorId: this.floorId, roomId: this.roomId, style: liveOverride(this._styleOverride, Date.now()), layers: { holograms: this.holoVisible(), flows: this.flowsShown(), heat: this.heatChosen() } };
      },
      change: (c: (b: Building) => void) => this.changePlan(c),
    };
    void import("./view-tools.ts").then((m) => run(m, host)).catch((err) => this.serviceFailed("home_3d/building/save", err));
  }

  /** The view the panel and the cards open with (a second tap: none again). */
  private startWithView(id: string): void {
    const start = this.building?.settings.start_saved_view ?? null;
    this.setPlanSettings({ start_saved_view: start === id ? null : id });
  }

  /** The saved views as buttons (#620); with the tools, an editor saves the view and manages the list. */
  private renderViews(up: boolean) {
    const b = this.building;
    if (!b || !this.hass || this.plan2d || this.replay || this.furnish || this.bar) return nothing;
    const all = viewsOf(b);
    const tools = this.viewTools && this.mayEdit && !this.viewOnly;
    const edit = tools && this._viewsEdit && all.length > 0;
    const shown = edit ? all : viewButtons(all, this.viewButtons);
    if (!shown.length && !tools) return nothing;
    const t = (k: I18nKey) => translate(this.hass, k);
    const start = b.settings.start_saved_view ?? null;
    return html`<nav class="fp3d-views ${up ? "fp3d-views-up" : ""}" aria-label=${t("views_bar")}>
      ${shown.map((v) =>
        edit
          ? html`<span class="fp3d-view-edit">
              <button class="fp3d-chip" aria-pressed=${start === v.id} title=${t(start === v.id ? "view_start_on" : "view_start")} @click=${() => this.startWithView(v.id)}>${start === v.id ? "★" : "☆"} ${v.name}</button>
              <button class="fp3d-chip fp3d-chip-icon" title=${t("view_rename")} aria-label=${`${t("view_rename")}: ${v.name}`} @click=${() => this.viewTool((m, h) => m.renameSaved(h, v))}>✎</button>
              <button class="fp3d-chip fp3d-chip-icon" title=${t("delete")} aria-label=${`${t("delete")}: ${v.name}`} @click=${() => this.viewTool((m, h) => m.deleteSaved(h, v))}>✕</button>
            </span>`
          : html`<button class="fp3d-chip" @click=${() => this.pickView(v)}>${v.name}</button>`,
      )}
      ${tools
        ? html`<button class="fp3d-chip fp3d-chip-icon" title=${t("view_save")} aria-label=${t("view_save")} @click=${() => this.viewTool((m, h) => m.saveView(h))}>+</button>
            ${all.length ? html`<button class="fp3d-chip fp3d-chip-icon" aria-pressed=${this._viewsEdit} title=${t("view_manage")} aria-label=${t("view_manage")} @click=${() => (this._viewsEdit = !this._viewsEdit)}>⋯</button>` : nothing}`
        : nothing}
    </nav>`;
  }

  private unwatchAsk(): void {
    const sub = this.unsubAsk;
    this.unsubAsk = null;
    void sub?.then((unsub) => unsub()).catch(() => undefined);
  }

  /**
   * A finger on the house turns, moves and zooms it – nothing else: Home Assistant's dashboard would otherwise take
   * a swipe for a change of view and the iPad's browser for a step back (#635, #633).
   */
  private keepTouch = (e: TouchEvent): void => {
    e.stopPropagation();
  };

  /** A wall tablet's screen on again: stale day curves are fetched at once. */
  private onVisible = (): void => {
    if (!document.hidden && this.meterKey && !this._meters) void this.askMeters?.();
    if (!document.hidden) this.holoRefetch?.();
  };

  disconnectedCallback(): void {
    super.disconnectedCallback();
    globalThis.window?.removeEventListener?.(PREFS_EVENT, this.onPrefs);
    this.unfollow?.();
    this.unhearStyles?.();
    this.printers?.stop();
    this.boards?.stop();
    this.boards = undefined;
    clearTimeout(this.pacedTimer);
    this.pacedTimer = undefined;
    clearTimeout(this.showBackTimer);
    clearTimeout(this.flyTimer);
    this.showBack = null;
    this.backLayers.closeAll();
    this.outside.closeAll();
    clearTimeout(this.holdTimer);
    clearInterval(this.wireTimer);
    clearInterval(this.meterTimer);
    this.meterTimer = undefined;
    clearInterval(this.costTimer);
    this.costTimer = undefined;
    this.costFetch = null;
    this.wireKey = "";
    this.meterKey = "";
    this.costKey = "";
    document.removeEventListener("visibilitychange", this.onVisible);
    this.wallWin?.dispose();
    this.taps.cancel();
    this.stopWalk();
    this.pets?.dispose();
    this.pets = null;
    this.petsFor = null;
    this.dropVacuums();
    this.meshLayer?.drop(true);
    this.dropRadar();
    this.dropDots();
    this.dropIrrigation();
    this.alarmLayer?.drop();
    this.ghost?.dispose();
    this.ghost = null;
    this.season?.dispose();
    this.season = null;
    clearTimeout(this.seasonTimer);
    clearTimeout(this.ghostTimer);
    this.unlistenReplay?.();
    this.unlistenReplay = null;
    this.unwatchAsk();
    clearTimeout(this.styleTimer);
    this.styleTimer = undefined;
    clearInterval(this.clockTimer);
    this.clockTimer = undefined;
    clearTimeout(this.showTimer);
    clearTimeout(this.handsTimer);
    this.handsTimer = undefined;
    clearTimeout(this.winterTimer);
    this.showTimer = undefined;
    this.resizeObs?.disconnect();
    this.resizeObs = null;
    this.energyObs?.disconnect();
    this.energyObs = null;
    this.energyEl = null;
    clearInterval(this.alertTimer);
    this.alertTimer = undefined;
    clearTimeout(this.motionTimer);
    this.motionTimer = undefined;
    clearTimeout(this.redTimer);
    this.redTimer = undefined;
    clearInterval(this.cameraTimer);
    this.cameraTimer = undefined;
    this.live = null;
    clearInterval(this.trailTimer);
    this.trailTimer = undefined;
    clearInterval(this.holoTimer);
    this.holoTimer = undefined;
    this.cards?.dispose();
    this.cards = null;
    clearInterval(this.householdTimer);
    this.householdTimer = undefined;
    clearTimeout(this.finishedTimer);
    this.finishedTimer = undefined;
    clearTimeout(this.fridgeTimer);
    clearTimeout(this.sensorTimer);
    this.sensorTimer = undefined;
    clearTimeout(this.directorTimer);
    clearTimeout(this.restTimer);
    clearTimeout(this.voiceTimer);
    this.directing.clear();
    this.pickupKey = "";
    // back in the page (another dashboard view and back), the day curves are fetched and kept fresh again (#527)
    this.holoIds = "";
    // the room tint goes to the next viewer again (#1105; ported from NeonPlan 3D 3.3.1, MIT, Mastershort)
    this.tintSig = "";
    this.heatSig = "";
    clearTimeout(this.flashTimer);
    this.flashTimer = undefined;
    clearTimeout(this.infoTimer);
    if (this.viewer) this.onViewer?.(null, null);
    this.viewer?.dispose();
    this.viewer = null;
  }

  protected firstUpdated(): void {
    this.observeStage();
    // the microphone probe lives in the voice bundle: it shows once that has loaded
    if (this._micProbe) loadVoice().catch(() => (this._micProbe = false));
    // a touch means someone uses the screen: the director leaves them the view (a shot on screen stays)
    const touched = () => this.directing.touch(Date.now());
    this.addEventListener("pointerdown", touched, { passive: true });
    this.addEventListener("wheel", touched, { passive: true });
    // the mouse wheel over a hologram card zooms the view like anywhere else on the stage (#239)
    this.renderRoot.addEventListener(
      "wheel",
      (e) => {
        const ev = e as WheelEvent;
        if (!(ev.target as Element | null)?.closest?.(".fp3d-holo")) return;
        const canvas = this.renderRoot.querySelector("canvas");
        if (!canvas) return;
        ev.preventDefault();
        canvas.dispatchEvent(new WheelEvent("wheel", ev));
      },
      { passive: false },
    );
    void this.start();
  }

  /** Follows the stage's width: the floor pictures shrink on narrow screens. */
  private observeStage(): void {
    const stage = this.renderRoot.querySelector(".fp3d-stage");
    if (!stage || this.resizeObs || typeof ResizeObserver !== "function") return;
    this.resizeObs = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 1000;
      const narrow = width < 700;
      const phone = isPhoneWidth(width);
      if (phone !== this._phoneStage) {
        this._phoneStage = phone;
        this._thumbsCompact = thumbsCompact(this.thumbsSaved, phone);
      }
      if (narrow === this._narrowStage) return;
      this._narrowStage = narrow;
      this.scheduleThumbs();
    });
    this.resizeObs.observe(stage);
  }

  private async start(): Promise<void> {
    if (this.starting || this.viewer) return;
    this.starting = true;
    const flat = this.plan2d;
    try {
      const [mod, hands] = await Promise.all([flat ? load2d() : load3d(), guardImport(import("./view-cards.ts"))]);
      // switched between 2D and 3D while loading: the other one starts instead
      if (!this.isConnected || flat !== this.plan2d) return;
      const host = this.renderRoot.querySelector(".fp3d-stage") as HTMLElement;
      if (!this.cards) {
        hands.keepTapClick(host);
        host.addEventListener(BESIDE_EVENT, (e) => this.onBeside((e as CustomEvent<Beside>).detail));
        hands.addHoloLook(this.renderRoot as ShadowRoot);
      }
      this.cards ??= new hands.ViewCards(this as unknown as CardsView);
      // a tap into the 3D view closes the name of a device
      host.addEventListener("pointerdown", () => {
        if (this._info) this._info = null;
      });
      // a new viewer gets the heatmap's fields again (#623)
      this.heatSig = "";
      // own 3D models (#633) come from Home Assistant, signed in as this view's user
      if ("setModelSource" in mod) mod.setModelSource(this as unknown as ModelSource);
      this.viewer = mod.createViewer(host, {
        quality: this.quality,
        explode: this.explode,
        // a tap beside an open sheet only closes it
        onRoomTap: (floorId, roomId) => (this._menu ? (this._menu = null) : this._zoom ? this.zoomTo(null) : this.fire("room-tap", { floorId, roomId, tap: true })),
        onFloorTap: (floorId) => this.fire("floor-tap", { floorId }),
        onSaved: () => this.fire("saved-at", null),
        floorInfo: (floor) =>
          floor.rooms.length === 1 ? translate(this.hass, "floor_rooms_one") : translate(this.hass, "floor_rooms", { n: floor.rooms.length }),
        onBack: () => this.fire("back", {}),
        onDeviceTap: (id, x, y) => this.onDeviceTap(id, x, y),
        onRackTap: (id, draw, slot) => this.showRackView(id, draw, slot),
        onDeviceHold: (id, x, y) => this.onDeviceHold(id, x, y),
        onDeviceHover: (id, x, y) => this.onModelHover(id, x, y),
        onDeviceDoubleTap: (id) => !this.ro && this.taps.doubleTap(id),
        onRoomDoubleTap: (floorId, roomId) => this.fire("room-tap", { floorId, roomId, tap: true, double: true }),
        onZoom: (m) => {
          // straight onto the element: a render of the whole view per frame would make the zoom stutter
          this.zoomM = m;
          const el = this.renderRoot.querySelector<HTMLElement>(".fp3d-zoom-bg");
          if (el) el.style.opacity = String(m);
        },
        onDeviceSwipe: (id, phase, dy, x, y) => this.onDeviceSwipe(id, phase, dy, x, y),
        onFurnitureSelect: (id) => this.fire("furniture-select", { id }),
        onFurnitureMove: (id, x, z, free) => this.fire("furniture-move", { id, x, z, free }),
        onDeviceSelect: (id) => this.fire("device-select", { id }),
        onDeviceMove: (id, x, z) => this.fire("device-move", { id, x, z }),
        // stats can be switched on at any time; they only cause updates while shown
        onStats: (s) => {
          if (this.showStats) this._stats = s;
        },
        onLevel: (low) => {
          this._low = low;
          this.syncSurfaces();
          this.replay?.setQuality(this.quality, low);
        },
      });
      this.viewer.setWallMode(this.wallMode);
      this.viewer.setKeepView(this.keepView);
      this.viewer.setSolo(this.solo);
      this.viewer.setAngleLock(this.angleLock);
      this.viewer.setWindowSpill(this.windowSpill);
      this.viewer.setSunHeight(this.sunHeight);
      this.viewer.setStyle(this.effectiveStyle());
      this.syncZoom(this.viewer);
      this.viewer.setDescription((this.sceneLabel = translate(this.hass, flat ? "sr_plan" : "sr_scene")));
      this.viewer.setAccent(this.accent ?? null);
      this.viewer.setFurnishMode(this.furnish);
      this.viewer.setSurfaceGrab(this.surfaceGrab ?? null);
      this.viewer.setFurnishTypes(this.furnishTypes ?? null);
      if ("funLib" in mod) this.onViewer?.(this.viewer, mod.funLib);
      this.viewer.roomPlacer = (pins, had) => this.cards?.placer.icons(pins.map((p) => (lampsRoom(p.key) ? { ...p, whole: true } : this._phoneStage && !this._roomAll && !p.key.startsWith("sensor.") /* its number is all it has to say (#882) */ ? { ...p, w: p.h } : p)), had) ?? new Map();
      this.viewer.setAnchorCallback((i, x, y, on, scale) => (i < this.holoCount ? this.cards?.placer.anchor(i, this.holoCount, x, y, on, scale) : this.flowLayer?.place(i - this.holoCount, x, y, on)));
      this.viewer.setFloorStack(this.floorStack);
      this.viewer.setStats(this.showStats);
      this.viewer.setAutoOrbit(this.autoOrbit ? 0.06 : 0);
      this.viewer.setRoofOpens(this.roofOpens);
      this.viewer.setHideRoof(this.roofHidden());
      this._low = this.viewer.low;
      this.viewer.setPacks([...getPacks()], getPlanRecipes());
      if (this.hass) void syncModules(this.hass, getPacks()).then(() => this.syncDevicesSoon());
      this.shownPacks = packsVersion();
      // the open floor is the one built first (run 6 speed)
      this.viewer.setFloor(this.floorId, false);
      if (this.rest) this.viewer.setRest(this.rest);
      if (this.building) {
        this.shownStartView = JSON.stringify(this.startViewOf());
        this.viewer.setStartView(this.startViewOf());
        this.viewer.setBuilding(this.viewPlan(this.building));
        this.maybeFlyIn();
      }
      this.scheduleThumbs();
      this.syncDevicesSoon();
      void this.syncPets();
      void this.syncVacuums();
      void this.syncRadar();
      void this.syncDots();
      this.syncSurfaces();
      void this.syncIrrigation();
      void this.syncGhost();
      void this.syncSeason();
      this.viewer.setFloor(this.floorId, false);
      if (this.roomId) this.viewer.selectRoom(this.roomId);
    } catch (err) {
      // the browser hands out no WebGL context (after a graphics driver crash, or with hardware acceleration off):
      // nothing in the plan is wrong, so say what helps instead of three.js's bare message (#576)
      console.error("Home 3D: the house could not be drawn", err);
      this._error = { hint: /WebGL context/i.test(String(err)) ? translate(this.hass, "error_webgl") : null, text: String(err) };
    } finally {
      this.starting = false;
      if (this.isConnected && !this.viewer && flat !== this.plan2d) void this.start();
    }
  }

  private deviceSyncQueued = false;

  /**
   * The devices synced in a task of their own (run 6 speed), once for any number of asks before it: on the 3D view's
   * start (the viewer models the floors in slices meanwhile) and when the modules have synced.
   */
  private syncDevicesSoon(): void {
    if (this.deviceSyncQueued) return;
    this.deviceSyncQueued = true;
    void nextTask().then(() => {
      this.deviceSyncQueued = false;
      if (this.viewer && this.isConnected) this.syncDevices(true);
    });
  }

  /** The rooms with a card that shows now: an open room leaves the card a strip beside it (#803). */
  private readonly cardRooms = new Set<string>();

  private roomFree: { free: Fp3dView3d["free"] } | null = null;

  /** A device's or a TV's sheet is open: on a phone it lies over the room's line. */
  private get sheetOver(): boolean {
    return !!this._menu || !!this._zoom?.startsWith("tv|");
  }

  /** An open room fills the picture up to its edges (#806): it stands below the clock and what hangs under it and above its own line of buttons, or its walls lie behind them. */
  private belowCorner(): Fp3dView3d["free"] {
    if (!this.free || !this.roomId) return this.free;
    const strip = this.furnish || this._walk || (this.clean && !this.phoneView) || (this.panelOpen && this._narrowStage) || (this._phoneStage && this.sheetOver) ? 0 : STRIP_SPACE;
    const free = { ...this.free, bottom: this.free.bottom + strip };
    if (this._phoneStage) return free;
    const top = this.getBoundingClientRect().top;
    const ends = [...this.renderRoot.querySelectorAll(".fp3d-corner > *, .fp3d-clock, .fp3d-clockrow")].map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top - top < 120);
    // a long column of chips may lie over the room's corner: it would leave it no height
    return { ...free, top: Math.max(free.top, ...ends.map((r) => Math.min(130, Math.round(r.bottom - top + 4)))), right: free.right + (this.cardRooms.has(this.roomId) && this.clientWidth - free.left - free.right > CARD_SPACE * 3 ? CARD_SPACE : 0) };
  }

  /** Between the 2D plan and the 3D view (#41): the one shown goes, the other starts with everything it shows. */
  private switchViewer(): void {
    this.stopWalk();
    this.pets?.dispose();
    this.pets = null;
    this.petsFor = null;
    this.dropVacuums();
    this.meshLayer?.drop(false);
    this.dropRadar();
    this.dropDots();
    this.dropIrrigation();
    this.alarmLayer?.drop();
    this.ghost?.dispose();
    this.ghost = null;
    this._through = null;
    this._menu = null;
    this._popup = null;
    if (this.viewer) this.onViewer?.(null, null);
    this.viewer?.dispose();
    this.viewer = null;
    this.shownPacks = -1;
    this._thumbs = [];
    this._cardsQuiet = false;
    this._asked = null;
    this.thumbsAt = 0;
    this._error = null;
    void this.start();
  }

  /**
   * A new `hass` that changes no state the last update read and none the 3D scene shows (most of the several a second
   * on a wall tablet) skips the whole update (#177): render, device sync and director. The quick menu, the microphone
   * probe and a camera's live player still get it, as a render would have handed it to them.
   */
  protected shouldUpdate(changed: PropertyValues): boolean {
    const old = changed.get("hass") as HomeAssistant | undefined;
    const hass = this.rawHass;
    // a replay ticks with updates of its own: it is never skipped
    // robot vacuum maps (#350): their markers follow every new state, rendered or not
    if (changed.has("hass")) this.vacuums?.setHass(hass);
    // radar targets (#624) likewise: they move with every new reading of their own sensors, paced or not
    if (changed.has("hass")) this.radarLayer?.setHass(hass);
    // people as dots (#637) likewise: their trackers and targets move them, paced or not
    if (changed.has("hass")) this.dotsLayer?.setHass(hass);
    // irrigation zones (#636) likewise: a valve opening starts its water at once
    if (changed.has("hass")) this.irrLayer?.setHass(hass);
    if (changed.size !== 1 || !changed.has("hass") || !old || !hass || this.replay) return true;
    // (so the show/hide check below only runs live, with the clock; a replay returned above and syncs with its own moment, #394)
    // beside the editor's plan (#389): a new hass alone updates the view at most once every `syncPace` ms (trailing),
    // whatever it changed – power sensors tick many times a second in a large home
    if (this.syncPace > 0 && this.pacedHold(old)) {
      forwardHass(this.hassKids ?? this.renderRoot, HASS_CHILDREN["components/view3d.ts"], [[old, hass]]);
      return false;
    }
    if (this.syncPace <= 0 && this.viewHold(old, hass)) {
      forwardHass(this.hassKids ?? this.renderRoot, HASS_CHILDREN["components/view3d.ts"], [[old, hass]]);
      if (this.live?.el) this.live.el.hass = hass;
      return false;
    }
    if (this.hassWatch.matters(old, hass)) return this.pacedPass();
    if (old.states !== hass.states) {
      // what the scene shows (syncDevices notes no reads, see there): the watched entities and the items shown only
      // while a state holds (#15)
      if (this.watched.some((id) => old.states[id] !== hass.states[id])) return this.pacedPass();
      const b = this.building;
      if (b && !this.furnish && this.shownPlan?.from === b && planHiddenItems(b, hass.states, new Date()).join("|") !== this.shownPlan.hidden) return true;
    }
    forwardHass(this.hassKids ?? this.renderRoot, HASS_CHILDREN["components/view3d.ts"], [[old, hass]]);
    if (this.live?.el) this.live.el.hass = hass;
    return false;
  }

  /** The elements a skipped render hands hass to, found after each render (updated). */
  private hassKids: Element[] | null = null;

  /** A paced hass update held back: the oldest hass it was not shown yet (the comparisons start there) and its timer. */
  private pacedOld: HomeAssistant | undefined;
  private pacedTimer: ReturnType<typeof setTimeout> | undefined;
  private pacedAt = -Infinity;

  /**
   * Whether a new hass alone waits (#389): within `syncPace` ms of the last hass update that went through, it is held,
   * and one update follows when the pace is over, with the hass of then compared with the oldest held one.
   */
  private pacedHold(old: HomeAssistant): boolean {
    const wait = pacedSyncDelay(performance.now() - this.pacedAt, this.syncPace);
    if (wait <= 0 && !this.pacedTimer) return false;
    this.pacedOld ??= old;
    this.pacedTimer ??= setTimeout(() => {
      this.pacedTimer = undefined;
      const from = this.pacedOld;
      this.pacedOld = undefined;
      // the held hass counts as just let through; one that changed nothing shown is still skipped by shouldUpdate
      this.requestUpdate("hass", from);
    }, Math.max(wait, 0));
    return true;
  }

  /** Since when new states wait for the view to come to rest (0: none waits). */
  private turnHeld = 0;

  /**
   * The House view: a new hass alone waits while the view is turned (each update takes whole frames on a slow device),
   * and one that brought only new measured values waits until the last update is a second old (two on the tablet
   * level). A switch, a door or an alarm in a view at rest shows at once. As with `pacedHold`, one update follows.
   */
  private viewHold(old: HomeAssistant, hass: HomeAssistant): boolean {
    const now = performance.now();
    let wait = 0;
    if (this.viewer?.cameraBusy?.()) {
      this.turnHeld ||= now;
      if (now - this.turnHeld < MOVE_HOLD_MAX) wait = MOVE_SYNC_MS;
    }
    if (!wait) {
      this.turnHeld = 0;
      const from = this.pacedOld ?? old;
      if (!this.hassWatch.onlySensors(from, hass, this.watched)) {
        // what waited goes along with it
        clearTimeout(this.pacedTimer);
        this.pacedTimer = undefined;
        this.pacedOld = undefined;
        return false;
      }
      wait = sensorSyncDelay(now - this.pacedAt, this._low);
      if (wait <= 0 && !this.pacedTimer) return false;
    }
    this.pacedOld ??= old;
    this.pacedTimer ??= setTimeout(() => {
      this.pacedTimer = undefined;
      const from = this.pacedOld;
      this.pacedOld = undefined;
      this.requestUpdate("hass", from);
    }, Math.max(wait, 0));
    return true;
  }

  /** A hass update goes through: the pace counts from now. */
  private pacedPass(): true {
    this.pacedAt = performance.now();
    return true;
  }

  /** The update ends here (after `updated`): see willUpdate. */
  protected performUpdate(): void {
    try {
      super.performUpdate();
    } finally {
      this.hassWatch.end();
    }
  }

  protected willUpdate(changed: PropertyValues): void {
    this.cards?.willUpdate(changed);
    // the wall of cameras lies under every window that opens: one page in front, never two (#810)
    const under = !!this.cameraWall && !!this.cards?.windows.any;
    if (under !== this.wallHid) {
      this.wallHid = under;
      this.dispatchEvent(new CustomEvent("camera-wall-under", { detail: under }));
    }
    // the states read from here to the end of `updated` decide whether the next hass needs an update (#177); an update
    // without a new hass runs only part of that work, so it adds to what the last one read
    this.hassWatch.begin(!changed.has("hass"));
    // this bundle's own copy of the ground: lamps and markers on a sloped lawn sit on it
    if (changed.has("home")) this.pictureUrls.clear();
    if (changed.has("building")) {
      setTerrain(this.building ?? null);
      setCameraSensors(this.building);
      // the plan's own styles resolve by id and by name from here on (#441)
      setCustomStyles(this.building?.settings?.styles_custom);
    }
    // waste bins start from the colours usual in the Home Assistant's country
    if (changed.has("hass") && this.hass) {
      setHouseholdCountry(hassCountry(this.hass));
      loadAreaSensors(this.hass);
    }
  }

  /** Back closes a device's controls, a sheet, a rack's front, the star menu and a socket's menu first (#322): in the panel only, never on a dashboard. */
  private readonly backLayers = new BackLayers("view3d", navHosted);

  private syncBack(changed: PropertyValues): void {
    const { _menu: menu, _sheet: sheet, _rackView: rack, _gangMenu: gang, _binInfo: bin } = this;
    const rows: Parameters<BackLayers["syncAll"]>[0] = [];
    const row = (prop: string, ...r: (typeof rows)[number]) => changed.has(prop) && rows.push(r);
    const asked = this._asked;
    // (first: its controls lie over it, Back closes them before the card)
    row("_asked", "asked", !!asked, () => (this._asked = null), asked ? () => (this._asked = asked) : undefined);
    row("_menu", "menu", !!menu, () => (this._menu = null), menu ? () => (this._menu = menu) : undefined);
    row("_sheet", "sheet", !!sheet, () => (this._sheet = null), sheet ? () => (this._sheet = sheet) : undefined);
    row("_rackView", "rack", !!rack, () => (this._rackView = null), rack ? () => (this._rackView = rack) : undefined);
    row("_gangMenu", "gang", !!gang, () => (this._gangMenu = null), gang ? () => (this._gangMenu = gang) : undefined);
    row("_binInfo", "bin", !!bin, () => (this._binInfo = null), bin ? () => (this._binInfo = bin) : undefined);
    row("_viewsEdit", "views-edit", !!this._viewsEdit, () => (this._viewsEdit = false));
    row("_energySheet", "energy", this._energySheet, () => (this._energySheet = false), () => (this._energySheet = true));
    row("_flowBack", "flow", this._flowBack, () => this.setFlow(false), () => this.setFlow(true));
    row("_central", "central", this._central, () => (this._central = false), () => (this._central = true));
    row("_cardsMenu", "cards", this._cardsMenu, () => (this._cardsMenu = false), () => (this._cardsMenu = true));
    row("_choose", "choose", this._choose, () => (this._choose = false), () => this.chooseIcons());
    row("_scenesOpen", "scenes", this._scenesOpen, () => (this._scenesOpen = false), () => (this._scenesOpen = true));
    // Back ends a walk (#351)
    row("_walk", "walk", !!this._walk, () => this.stopWalk());
    // Back closes a camera's picture over the house, and on the wall goes from one camera to all of them (#798)
    row("_through", "through", !!this._through, () => this.endThrough());
    // Back closes the zoomed card (#541)
    row("_zoom", "zoom", !!this._zoom, () => this.zoomTo(null));
    this.backLayers.syncAll(rows);
    // a tap beside a small window closes it and opens no room below (#836); the sheets do it themselves (sheet-frame.ts)
    const beside = (prop: string, open: boolean, sel: string, close: () => void) => changed.has(prop) && this.outside.sync(prop, open, this.renderRoot, sel, close);
    beside("_binInfo", !!bin, ".fp3d-bin-info", () => (this._binInfo = null));
    beside("_central", this._central, ".fp3d-central, .fp3d-central-btn", () => (this._central = false));
    beside("_cardsMenu", this._cardsMenu, "h3d-cards-menu, .fp3d-cards-btn", () => (this._cardsMenu = false));
  }
  private readonly outside = new OutsideTaps();

  private energyObs: ResizeObserver | null = null;
  private energyEl: HTMLElement | null = null;

  /**
   * Where the energy values end (#549): on a narrow stage they wrap into more rows, so the heat legend and a clock at the
   * top stand below them (--fp3d-energy-end in the stage's style; a render only when that changes). Values inside the
   * floor tabs' column need none of it.
   */
  private watchEnergy(): void {
    const el = this.renderRoot?.querySelector<HTMLElement>(".fp3d-stage > .fp3d-energy") ?? null;
    if (el === this.energyEl || typeof ResizeObserver !== "function") return;
    this.energyObs ??= new ResizeObserver(() => {
      const e = this.energyEl;
      const end = e?.isConnected ? Math.round(e.offsetTop + e.offsetHeight) : 0;
      if (end !== this._energyEnd) this._energyEnd = end;
    });
    if (this.energyEl) this.energyObs.unobserve(this.energyEl);
    this.energyEl = el;
    if (el) this.energyObs.observe(el);
    else this._energyEnd = 0;
  }

  protected updated(changed: PropertyValues): void {
    // a panel of the open room has closed: the keyboard goes on from the button that opened it
    const back = changed.get("_choose") && !this._choose ? ".choose" : changed.get("panelOpen") && !this.panelOpen ? ".name" : null;
    const strip = back && this.roomId ? this.renderRoot.querySelector<Fp3dRoomStrip>("h3d-room-strip") : null;
    if (strip && back) void Promise.resolve(strip.updateComplete).then(() => strip.focusBack?.(back));
    // the panel gives a walk the bar's place (#754)
    if (changed.has("_walk") && !!this._walk !== this.hasAttribute("walking")) {
      this.toggleAttribute("walking", !!this._walk);
      // ... and puts the room's panel away: it lies over the walk's own controls
      this.dispatchEvent(new CustomEvent("walk-change", { detail: !!this._walk }));
    }
    // the elements a skipped render hands hass to: only a render adds or drops one (looked up in a shadow root full of
    // pins on every held state change before, #393)
    this.hassKids = this.renderRoot?.querySelectorAll ? [...this.renderRoot.querySelectorAll(HASS_CHILDREN["components/view3d.ts"].join(","))] : null;
    this.flowLayer = this.flowUp ? this.renderRoot.querySelector<Fp3dFlowLayer>("h3d-flow-layer") : null;
    // a floor that opens shows its resting cables too
    if (this.flowUp && (changed.has("floorId") || changed.has("roomId"))) this.syncDevices(true);
    this.syncBack(changed);
    // the panel's Cards button shows how many are closed (#671)
    if (["_cardList", "_cardsMenu", "holograms", "_layers"].some((k) => changed.has(k))) this.fire("cards-info", { total: this._cardList.length, hidden: this.holoVisible() ? this._cardList.filter((c) => !c.on).length : this._cardList.length });
    this.watchEnergy();
    this.cards?.updated();
    // the device health layer (#619) and the mesh map (#625): their chunks load before the viewer is there too (a
    // switch already on when the view opens: the first update comes before the 3D view has started)
    if (changed.has("health")) this.watchHealth();
    if (changed.has("mesh") || changed.has("plan2d")) this.watchMesh();
    if (changed.has("alarm") || changed.has("plan2d")) this.watchAlarm();
    // the camera wall as a free window (#314): its place and size are put on the element after each render
    this.wallWin?.attach(this.renderRoot.querySelector<HTMLElement>("h3d-camera-wall"));
    // the chrome goes light with the Day look (#85): the shared tokens read the attribute, nested parts inherit it
    if (changed.has("hass") || changed.has("theme") || changed.has("themeEvening") || changed.has("themeNight") || changed.has("styleEntity") || changed.has("_styleOverride") || changed.has("chromeLook")) {
      this.syncChrome();
    }
    if (changed.has("plan2d") && changed.get("plan2d") !== undefined) this.switchViewer();
    if (changed.has("hass") && this.live?.el) this.live.el.hass = this.rawHass;
    if (changed.has("screen") && this.unsubAsk && (this.screen ?? "").trim() !== this.askScreen) this.unwatchAsk();
    if (changed.has("hass") || changed.has("screen")) this.watchAsk();
    // the star menu closes when a room or another floor is chosen (#220)
    if (changed.has("roomId")) this._roomAll = this._scenesOpen = this._choose = false;
    if (this._central && ((changed.has("roomId") && changed.get("roomId") !== undefined) || (changed.has("floorId") && changed.get("floorId") !== undefined))) this._central = false;
    const v = this.viewer;
    if (!v) return;
    // the room was left: the ring on what was looked for in it goes too (#811)
    if (changed.get("roomId") && !this.roomId) v.mark(null);
    // a room or floor chosen elsewhere ends the look through a camera (the view is theirs now)
    if (this._through && (changed.has("roomId") || changed.has("floorId"))) {
      if (this.floorId === this.throughFloor) this.throughFloor = null;
      else this._through = null;
    }
    // however the look through a camera ended, the view gets its own field of view back
    if (changed.has("_through") && !this._through && changed.get("_through")) v.endLook();
    if (changed.has("_through") && !this._through !== !changed.get("_through")) this.dispatchEvent(new CustomEvent("looking", { detail: !!this._through }));
    // new packs, parked cars and the plan itself each rebuild the scene: handed over together (a home switch brings
    // all three), it is built once (#131)
    let startChanged = false;
    let packsNew = false;
    let roomsNew = false;
    // beside the editor's plan an edited floor is modelled in slices (#390)
    (v as { slicedEdits?: boolean }).slicedEdits = this.syncPace > 0;
    v.batch(() => {
      // packs arrive with the building (or after an import): the viewer rebuilds pack furniture
      if (this.shownPacks !== packsVersion()) {
        this.shownPacks = packsVersion();
        v.setPacks([...getPacks()], getPlanRecipes());
        if (this.hass) void syncModules(this.hass, getPacks()).then(() => this.syncDevices(true));
        // vehicles in parking spots come from packs too: look them up again now that the packs are here
        if (this.hass && this.building) v.setParked(parkedVehicles(this.hass, this.building));
        // a feature pack may have arrived with them (energy feature): the cables and modules follow (the sync below)
        packsNew = true;
      }
      if (changed.has("building") && this.building) {
        // an own style changed (#441): setStyle ignores one that looks the same
        v.setStyle(this.effectiveStyle());
        // a new start view (just remembered in the editor) shows right away in the house view
        const start = JSON.stringify(this.startViewOf());
        startChanged = this.shownStartView !== undefined && this.shownStartView !== start;
        this.shownStartView = start;
        v.setStartView(this.startViewOf());
        v.setBuilding(this.viewPlan(this.building));
        // "Fly in from space" switched on (#477): it plays once right away
        this.maybeFlyIn(this.flyinWas === false && !!this.building.settings.flyin);
      } else if ((changed.has("roomCard") || changed.has("surroundings")) && (changed.get("roomCard") !== undefined || changed.get("surroundings") !== undefined) && this.building) {
        // a card made a room card or back (#463): the map comes or goes
        v.setBuilding(this.viewPlan(this.building));
      }
      // other rooms on their own (#500): the scene, the devices and the camera follow (after the batch, see below)
      roomsNew = changed.has("rooms") && changed.get("rooms") !== undefined && !!this.building;
      if (roomsNew && !changed.has("building")) v.setBuilding(this.viewPlan(this.building!));
      if (changed.has("building") || changed.has("packs") || changed.has("petsOn")) void this.syncPets();
      if (changed.has("building") || changed.has("vacuumMaps")) void this.syncVacuums();
      if (changed.has("building")) void this.syncRadar();
      if (changed.has("building")) void this.syncDots();
      if (changed.has("building")) void this.syncIrrigation();
      if (changed.has("building")) this.syncSurfaces();
      if (changed.has("building") || changed.has("packs") || changed.has("ghostOn")) void this.syncGhost();
      if (changed.has("building") || changed.has("ghostOn")) void this.syncSeason();
      if (changed.has("startView") && changed.get("startView") !== undefined) {
        v.setStartView(this.startViewOf());
        if (this.atStart()) v.resetView();
      }
      if (changed.has("building") || changed.has("theme") || changed.has("floorThumbs") || changed.has("packs")) this.scheduleThumbs();
      // with symbols only in rooms, opening or closing a room changes which ones show
      const forced = ["building", "hiddenTypes", "furnitureOn", "markerMode", "heatMode", "flows", "_layers", "alerts", "dimmed", "doorPins", "motionPins", "health", "healthBattery", "healthMinutes", "_phoneStage", "_asked"].some((k) => changed.has(k)) || (this.markerMode === "room" && changed.has("roomId"));
      // time travel: a tick moves the clock even when no replayed state changed – the trail and a camera's
      // detections follow it (one sync per tick at most, and only when they are shown)
      const ticked = this.replayTicked && !!this.replay;
      this.replayTicked = false;
      // boards follow the floor shown and the look (#628)
      const boarded = this.boardsAnywhere && (changed.has("floorId") || changed.has("theme"));
      if (forced || packsNew || roomsNew || changed.has("hass") || ticked || boarded) this.syncDevices(forced || packsNew || roomsNew, ticked && (this.trail || this.detecting));
    });
    if (startChanged && this.atStart()) v.resetView();
    if (changed.has("hass") || changed.has("director")) this.direct();
    if (changed.has("autoOrbit")) v.setAutoOrbit(this.autoOrbit ? 0.06 : 0);
    v.setFitMargin(this._phoneStage ? PHONE_FIT_MARGIN : NO_FIT_MARGIN);
    // what lies over the picture (#813); nothing does while one walks or looks through a camera
    if (!this.roomFree || ["free", "roomId", "clock", "clockWeather", "panelOpen", "furnish", "clean"].some((k) => changed.has(k))) this.roomFree = { free: this.belowCorner() };
    if (changed.has("free")) this.season?.place();
    v.setFree(this.free && (this._walk || this._through) ? { top: 0, right: 0, bottom: 0, left: 0 } : this.roomFree.free);
    // the phone view on a phone (#493): no floor pictures are drawn, so the floors' labels keep the whole width
    if (["phoneView", "_narrowStage", "_phoneStage", "floorTabs"].some((k) => changed.has(k) && changed.get(k) !== undefined)) this.scheduleThumbs();
    if (["_thumbs", "_narrowStage", "_thumbsCompact", "roomId"].some((k) => changed.has(k))) v.setLabelInset(this._thumbs.length && !(this.bar && (this.roomId || this.thumbsSaved !== "0")) ? (this.narrowThumbs ? 136 : 184) : 0);
    // back from a room: the list shows again, with pictures if it had none yet
    if (changed.has("roomId") && !this.roomId && !this._thumbs.length) this.scheduleThumbs(300, true);
    if (changed.has("plan2d") || changed.has("hass") || !this.sceneLabel) {
      const label = translate(this.hass, this.plan2d ? "sr_plan" : "sr_scene");
      if (label !== this.sceneLabel) v.setDescription((this.sceneLabel = label));
    }
    if (changed.has("floorId") || (roomsNew && this.roomId)) v.setFloor(this.floorId);
    if (!this.startSavedDone && this.building) this.applyStartSaved();
    // the host's heatmap switched by hand: a saved view's heatmap gives way
    if (changed.has("heatMode") && changed.get("heatMode") !== undefined && this._layers?.heat != null) this._layers = { ...this._layers, heat: null };
    if ((changed.has("roomId") && (this.roomId || changed.get("roomId"))) || (roomsNew && this.roomId)) v.selectRoom(this.roomId);
    // the house of other rooms, with none open: framed anew
    else if (roomsNew && !changed.has("floorId")) v.resetView();
    if (changed.has("roomId")) this.countQuiet();
    v.setRoomAll?.(this._roomAll);
    if (changed.has("wallMode")) v.setWallMode(this.wallMode);
    if (changed.has("keepView")) v.setKeepView(this.keepView);
    if (changed.has("solo")) v.setSolo(this.solo);
    if (changed.has("angleLock")) v.setAngleLock(this.angleLock);
    if (changed.has("windowSpill")) v.setWindowSpill(this.windowSpill);
    if (changed.has("sunHeight")) v.setSunHeight(this.sunHeight);
    if (changed.has("explode")) v.setExplode(this.explode);
    if (changed.has("rest")) this.fadeChrome();
    if (changed.has("rest")) v.setRest(this.rest);
    if (changed.has("roofOpens")) v.setRoofOpens(this.roofOpens);
    if (changed.has("hideRoof") || roomsNew) v.setHideRoof(this.roofHidden());
    if (changed.has("floorStack")) v.setFloorStack(this.floorStack);
    // a look that follows HA's theme or the sun changes with hass alone (#85: a theme switch moves no watched entity,
    // so waiting for syncDevices left the scene neon under a Day sky); setTheme ignores a look it already shows
    if (changed.has("hass") && !changed.has("theme") && this.followsClock()) {
      const look = this.effectiveTheme();
      v.setStyle(this.effectiveStyle());
      // the floor pictures beside the view are drawn in the look too
      if (look !== shownLook(this.theme, changed.get("hass") as HomeAssistant | undefined, this.building?.settings as StylePlan | undefined, this.cardStyle())) this.scheduleThumbs();
    }
    // the newest setting wins: a style chosen anew for this screen (device, card) ends one set by voice or an action (#442)
    const restyled = (["theme", "themeEvening", "themeNight"] as const).some((k) => changed.has(k) && changed.get(k) !== undefined);
    if (restyled && this._styleOverride) this.setStyleOverride("reset", null);
    if (changed.has("theme") || changed.has("themeEvening") || changed.has("themeNight") || changed.has("styleEntity") || changed.has("_styleOverride")) {
      v.setStyle(this.effectiveStyle());
      // the realistic look's sky and the fog colour follow at once
      if (!changed.has("hass")) this.syncDevices(true);
    }
    if (["zoomStyle", "zoomLate", "zoomScope", "building", "theme"].some((k) => changed.has(k)) || (changed.has("hass") && this.zoomStyle === "house")) this.syncZoom(v);
    if (changed.has("accent")) v.setAccent(this.accent ?? null);
    if (changed.has("surfaceGrab")) v.setSurfaceGrab(this.surfaceGrab ?? null);
    if (changed.has("furnishTypes")) v.setFurnishTypes(this.furnishTypes ?? null);
    if (changed.has("furnish")) {
      v.setFurnishMode(this.furnish);
      this.syncDevices(true);
    }
    // the cards switched on or off: a speaker's pin steps aside only while its card shows (#484)
    else if (["_holoShow", "holograms", "showEnergy"].some((k) => changed.has(k) && changed.get(k) !== undefined)) this.syncDevices(true);
    if (changed.has("selectedFurniture")) v.selectFurniture(this.selectedFurniture);
    if (changed.has("selectedSet")) v.selectFurnitureSet(this.selectedSet ?? []);
    if (changed.has("selectedDevice")) v.setSelectedDevice(this.selectedDevice);
    if (changed.has("_menu") || changed.has("_zoom")) v.setAsked(this._menu?.entity ?? (this._zoom?.startsWith("tv|") ? this._zoom.slice(3) : null));
    if (changed.has("trail") || changed.has("replay")) this.watchTrail();
    if (changed.has("replay")) {
      this.listenReplay();
      if (!this.replay) this._info = null;
    }
    if (changed.has("weather") || changed.has("weatherEntityId")) this.syncDevices(true);
    if (changed.has("quality") && changed.get("quality") !== undefined) {
      v.setQuality(this.quality, true);
      this._low = v.low;
      this.syncSurfaces();
      // a replay ticks as often as the new quality allows
      this.replay?.setQuality(this.quality, v.low);
    }
    if (changed.has("showStats")) v.setStats(this.showStats);
    if (changed.has("building")) this.findIndex = null;
  }

  /** The ids of the items the View hides now; the very same set while nothing changed (the viewer compares it by identity). */
  private hiddenItemSet(b: Building): ReadonlySet<string> {
    const links = this.furnitureLinks;
    const ids = hiddenItemIds(b, this.hiddenTypes, this.furnitureOn, (f) => {
      const e = links?.get(f.id)?.entity ?? f.entity ?? null;
      return e === "none" ? null : e;
    });
    // items an entity's state hides (#338) collapse like the View's hidden kinds: no rebuild; the editor keeps them in sight
    if (!this.furnish && this.hass) for (const id of stateHiddenItems(b, this.hass.states)) ids.add(id);
    const sig = [...ids].sort().join("|");
    if (sig !== this.hiddenIds.sig) this.hiddenIds = { sig, ids };
    return this.hiddenIds.ids;
  }

  /** A pin or lamp of a hidden kind, or of a hidden item. */
  private markerHidden(m: { id: string; furnitureId?: string }, items: ReadonlySet<string>, contacts?: ReadonlySet<string>): boolean {
    if (m.furnitureId && items.has(m.furnitureId)) return true;
    // a contact sensor linked to a door or window shows on the opening itself, not as a pin (#349)
    if (contacts?.has(m.id)) return true;
    const kind = typeOfEntity(m.id);
    return kind !== null && this.hiddenTypes.has(kind);
  }

  /**
   * Send device markers, door/window states, energy cables, people and floor label texts to the viewer
   * when a watched entity changed (or the building). Openings are matched with entities again when
   * the building or the entity registry changes.
   */
  /** Festive roof (#594): in its months or while snow melts, the date and the thaw are looked at every ten minutes. */
  private watchWinter(on: boolean): void {
    if (!on) {
      clearTimeout(this.winterTimer);
      this.winterTimer = undefined;
      return;
    }
    this.winterTimer ??= setTimeout(() => {
      this.winterTimer = undefined;
      this.syncDevices(false, true);
    }, 600_000);
  }

  /**
   * The device health layer (#619) on or off. On: its chunk loads (once), then the pins are drawn again with their
   * badges. Off: nothing of it runs (a wall tablet without the layer pays nothing).
   */
  private watchHealth(): void {
    if (!this.health) {
      clearTimeout(this.healthTimer);
      this.healthTimer = undefined;
      this._healthReport = null;
      this._healthOpen = false;
      return;
    }
    if (this.healthMod) return;
    guardImport(import("./health-panel.ts")).then(
      (mod) => {
        this.healthMod = mod;
        // the pins' badge styles come with the chunk: the 3D view's own stylesheet carries none of it
        mod.addPinStyles(this.renderRoot);
        if (this.health) this.syncDevices(true);
      },
      (err: unknown) => console.error("Home 3D: the device health layer failed to load", err),
    );
  }

  /**
   * The health report for the placed devices (#619), and the badges of their pins; null while the layer is off. A device
   * that is unavailable but not yet for the set minutes is looked at again when it will be.
   */
  private healthNow(hass: HomeAssistant, ids: string[], now: number): Map<string, HealthPin> | null {
    const mod = this.health ? this.healthMod : null;
    clearTimeout(this.healthTimer);
    this.healthTimer = undefined;
    if (!mod) return null;
    // the very same report while the list says the same (a sync runs at every state change): the list does not redraw
    const { report, pins } = mod.healthPass(hass, ids, { battery: this.healthBattery, minutes: this.healthMinutes }, now, this._healthReport);
    // the battery sensors and update entities of the placed devices are watched from now on
    const extra = report.watched.filter((id) => !this.shownStates.has(id));
    if (extra.length) {
      this.watched = [...this.watched, ...extra];
      for (const id of extra) this.shownStates.set(id, hass.states[id]);
    }
    if (report.next !== null && !this.replay) this.healthTimer = setTimeout(() => this.syncDevices(false, true), Math.max(1000, report.next - now + 50));
    this._healthReport = report;
    return pins;
  }

  /** The health layer's button and list (#619), once its chunk is there. */
  private renderHealth() {
    if (!this.health || !this._healthReport || this._walk) return nothing;
    return html`<h3d-health-panel
      .hass=${this.hass}
      .report=${this._healthReport}
      .now=${this.now()}
      .plan=${this.mayEdit && !this.replay ? this.building : null}
      ?open=${this._healthOpen}
      @health-repair=${() => this.openTab("open-settings", "/home_3d#settings/general/plan_faults", "general")}
      @health-open=${(e: CustomEvent<boolean>) => {
        this._healthOpen = e.detail;
        if (e.detail) this._meshOpen = false;
      }}
      @health-show=${(e: CustomEvent<{ entity: string }>) => this.showEntity(e.detail.entity)}
    ></h3d-health-panel>`;
  }

  /**
   * The mesh map (#625) on or off. On (an admin, in 3D): its chunk loads once and its layer reads the networks. Off: the
   * layer goes with its drawing; nothing of it runs (a wall tablet without the layer pays nothing).
   */
  private watchMesh(): void {
    if (!this.mesh || this.plan2d) {
      this.meshLayer?.dispose();
      this.meshLayer = null;
      this._meshOpen = false;
      return;
    }
    if (this.meshLayer || this.meshLoading) return;
    this.meshLoading = true;
    guardImport(import("./mesh-panel.ts")).then(
      (mod) => {
        this.meshLoading = false;
        if (!this.mesh || this.plan2d || this.meshLayer) return;
        this.meshLayer = new mod.MeshLayer(this as never, load3d, () => this._meshTick++);
        this.syncDevices(true);
      },
      (err: unknown) => {
        this.meshLoading = false;
        console.error("Home 3D: the mesh map failed to load", err);
      },
    );
  }

  /**
   * The alarm map (#626) on or off. On: its chunk loads once and its layer works out the report at each device sync and
   * draws in 3D (not on the 2D plan). Off: the layer goes with its drawing; nothing of it runs.
   */
  private watchAlarm(): void {
    this.alarmLayer?.drop();
    if (!this.alarm) {
      this.alarmLayer?.dispose();
      this.alarmLayer = null;
      this._alarmOpen = false;
      return;
    }
    if (this.alarmLayer || this.alarmLoading) return this.syncDevices(true);
    this.alarmLoading = true;
    guardImport(import("./alarm-panel.ts")).then(
      (mod) => {
        this.alarmLoading = false;
        if (!this.alarm || this.alarmLayer) return;
        this.alarmLayer = new mod.AlarmLayer(this as never, load3d, () => this._alarmTick++);
        this.syncDevices(true);
      },
      (err: unknown) => {
        this.alarmLoading = false;
        console.error("Home 3D: the alarm map failed to load", err);
      },
    );
  }

  /** The alarm map's chip, card and banner (#626), once its chunk is there; it stands above the other layers' buttons. */
  private renderAlarm() {
    if (!this.alarmLayer || this._walk) return nothing;
    return html`<h3d-alarm-panel
      .hass=${this.hass}
      .layer=${this.alarmLayer}
      .building=${this.building}
      .tick=${this._alarmTick}
      .stack=${Number(this.health && !!this._healthReport) + Number(!!this.meshLayer)}
      ?open=${this._alarmOpen}
      ?canEdit=${this.mayEdit && !!this.hass?.user?.is_admin}
      @alarm-open=${(e: CustomEvent<boolean>) => (this._alarmOpen = e.detail)}
      @alarm-show=${(e: CustomEvent<{ entity: string }>) => this.showEntity(e.detail.entity)}
      @alarm-settings=${(e: CustomEvent<Building["settings"]["alarm"]>) => this.setPlanSettings({ alarm: e.detail })}
    ></h3d-alarm-panel>`;
  }

  /** The irrigation zones' button and list (#636), once their chunk is there; above the other layers' buttons. */
  private renderIrrigation() {
    if (!this.irrLayer || this._walk) return nothing;
    return html`<h3d-irrigation-panel
      .hass=${this.hass}
      .layer=${this.irrLayer}
      .tick=${this._irrTick}
      .stack=${Number(this.health && !!this._healthReport) + Number(!!this.meshLayer) + Number(!!this.alarmLayer?.report)}
      ?open=${this._irrOpen}
      @irrigation-open=${(e: CustomEvent<boolean>) => (this._irrOpen = e.detail)}
    ></h3d-irrigation-panel>`;
  }

  /** The mesh map's button and list (#625), once its chunk is there. */
  private renderMesh() {
    if (!this.meshLayer || this._walk) return nothing;
    return html`<h3d-mesh-panel
      .hass=${this.hass}
      .layer=${this.meshLayer}
      .tick=${this._meshTick}
      ?open=${this._meshOpen}
      ?above=${this.health && !!this._healthReport}
      @mesh-open=${(e: CustomEvent<boolean>) => {
        this._meshOpen = e.detail;
        if (e.detail) this._healthOpen = false;
      }}
      @mesh-show=${(e: CustomEvent<{ entity: string }>) => this.showEntity(e.detail.entity)}
    ></h3d-mesh-panel>`;
  }

  private syncDevices(force: boolean, timed = false): void {
    // a sync during an update notes no reads (#177): whether a new hass needs one is `watched` (shouldUpdate checks it),
    // and a full sync reads far more states than it shows (the locating goes through all of them)
    if (this.hassWatch.recording) return this.hassWatch.pause(() => this.syncDevices(force, timed));
    const v = this.viewer;
    const full = this.building;
    if (!v || !full || !this.hass) return;
    const hass = this.hass;
    // seasonal and conditional items (#15): one came or went – the viewer gets the plan without the hidden ones
    const before = this.viewedPlan;
    const b = this.viewPlan(full);
    if (b !== before) {
      v.setBuilding(b);
      force = true;
    }
    const icons = this.iconRulesOf(b);
    const cardRules = this.rulesOf(b, "card");
    const settingsRules = this.settingsRules(b);
    // the clock rules once a minute: the items' "When it shows" and the icon and card rules with a time condition (#536,
    // #537); a rule's turn alone redraws the markers and cards, nothing else
    if ((hasTimedRules(full) || icons.timed || cardRules.timed || settingsRules.some(([, r]) => ruleTimed(r))) && !this.replay) this.showTimer ??= setTimeout(() => {
      this.showTimer = undefined;
      const turned = !!this.hass && this.iconRuleSig(this.hass, this.now()) !== this.iconSig;
      this.syncDevices(false, turned);
    }, 60050 - (Date.now() % 60000));
    if (force || !this.openingLinks || this.linkedRegistry !== hass.entities) {
      this.openingLinks = openingEntities(hass, b.floors);
      this.furnitureLinks = furnitureEntities(hass, b.floors);
      // what asks before it switches: the plan and the registry decide it, not the states (found once, not per sync, #389)
      this.confirmSet = confirmEntities(hass, b.floors, b.settings.roof?.windows);
      this.linkedRegistry = hass.entities;
      this.findIndex = null;
      this.alertSrc = this.alerts ? alertSources(hass, b, this.weatherEntityId) : null;
      this.watchHousehold(hass, b);
      this.watched = watchedEntities(hass, b, {
        openings: this.openingLinks,
        furniture: this.furnitureLinks,
        heat: this.heat() !== "none" || this.roomLabels,
        warnings: this.alertSrc ? alertEntities(this.alertSrc) : [],
        weatherEntityId: this.weatherEntityId,
        printers: this.printers ? (linked, binds) => this.printers!.watched(hass, linked, binds) : undefined,
      });
      if (anyModule()) this.watched = [...new Set([...this.watched, ...moduleWatched(this.sceneHost(hass, b))])];
      // the helper that picks the style: its change alone redraws the house (#484)
      const styleHelper = this.styleEntity || b.settings.style_entity;
      if (styleHelper && !this.watched.includes(styleHelper)) this.watched = [...this.watched, styleHelper];
      // festive roof (#594): the fairy lights' own light or switch, and the sun that makes them bright
      const festive = [winterOf(b).roof_entity, "sun.sun"].filter((id): id is string => !!id && !this.watched.includes(id));
      if (festive.length) this.watched = [...this.watched, ...festive];
      // the entities the icon and card rules ask (#536, #537): a change of one judges them again
      const asked = [...icons.list, ...cardRules.list].flatMap((r) => ruleEntities(r.rule, this.ruleSelf(r))).concat(settingsRules.flatMap(([, r, self]) => ruleEntities(r, self)));
      if (asked.length) this.watched = [...new Set([...this.watched, ...asked])];
      force = true;
    }
    let changed = force || timed;
    // only measured values changed (sensor.*: power, temperature …), nothing switched, opened or alarmed
    let sensorsOnly = !changed;
    if (!changed) {
      for (const id of this.watched) {
        if (this.shownStates.get(id) === hass.states[id]) continue;
        changed = true;
        if (!id.startsWith("sensor.")) {
          sensorsOnly = false;
          break;
        }
      }
    }
    // time travel: after a jump doors and blinds stand at once instead of swinging there
    const jump = !!this.replay && this.replay.seek !== this.seenSeek;
    this.seenSeek = this.replay?.seek ?? 0;
    this.seenT = this.replay?.t ?? 0;
    if (!changed) return;
    // beside the editor's plan the states are context only: one sync at most every `syncPace` ms, so the input never
    // waits behind a run of them (#389)
    if (!force && !timed && this.syncPace > 0 && !this.replay) {
      // measured values alone (power, energy …) at most every EDITOR_SENSOR_SYNC_MS there (#393), as on the tablet level
      const wait = pacedSyncDelay(performance.now() - this.lastSync, sensorsOnly ? Math.max(this.syncPace, EDITOR_SENSOR_SYNC_MS) : this.syncPace);
      if (wait > 0) {
        this.sensorTimer ??= setTimeout(() => {
          this.sensorTimer = undefined;
          this.syncDevices(false);
        }, wait);
        return;
      }
    }
    // a change of measured values alone is shown at most once a second, every 2 s on the tablet level (power sensors
    // tick several times a second and each sync redoes markers, light, cables and cards, #131); a switch, door or
    // alarm shows at once
    if (sensorsOnly && !this.replay) {
      const since = performance.now() - this.lastSync;
      const wait = this.rest ? REST_SENSOR_MS - since : sensorSyncDelay(since, this._low);
      if (wait > 0) {
        this.sensorTimer ??= setTimeout(() => {
          this.sensorTimer = undefined;
          this.syncDevices(false);
        }, wait);
        return;
      }
    }
    this.lastSync = performance.now();
    const began = this.showStats ? performance.now() : 0;
    this.shownStates = new Map(this.watched.map((id) => [id, hass.states[id]]));

    // what the modules add to the stage (the pool module: the water, the water in the pipes, the glow of the technical room)
    this.scene = anyModule() ? moduleScene(this.sceneHost(hass, b)) : [];
    // the energy devices' own sensors: no consumers (#43)
    const devices = deviceSensors(b, (f) => this.furnitureLinks?.get(f.id)?.power ?? null);
    const consumers = findConsumers(hass, b, devices);
    const now = this.now();
    const deviceMarkers = buildMarkers(hass, b, now);
    // a camera that saw motion stays red for the set time: the view looks again when the first one turns back
    clearTimeout(this.redTimer);
    this.redTimer = undefined;
    if (!this.replay) {
      const hold = effectSettings(b).camera_seconds * 1000;
      const next = Math.min(...deviceMarkers.filter((m) => m.motion).map((m) => cameraRedUntil(hass, m.id, hold, now) ?? Infinity));
      if (Number.isFinite(next)) this.redTimer = setTimeout(() => this.syncDevices(true), Math.max(50, next - now + 20));
    }
    const furniture = this.furnitureMarkers(hass, b, new Set(deviceMarkers.map((m) => m.id)), new Set(consumers.map((c) => c.powerEntity)));
    consumers.push(...furniture.consumers);
    this.lastConsumers = consumers;
    const summary = energySummary(hass, b, consumers, devices);
    const up = this.flowsOpen() && !!meterPosition(b) && (consumers.length > 0 || [summary.solar, summary.battery, summary.grid].some((w) => w !== null));
    if (up !== this.flowUp) {
      this.flowUp = up;
      this.requestUpdate();
      this.applyTint();
    }
    // a placed power sensor shows its value as state text already, so only devices get a watt badge
    const byDevice = new Map(consumers.filter((c) => c.id !== c.powerEntity).map((c) => [c.id, c.power]));
    const trail = this.trail ? this.trailNow(hass, b) : [];
    const detections = !this.dimmed && this.motionPins ? this.detectionPins(hass, deviceMarkers) : [];
    this.detecting = detections.length > 0;
    // Cars: spots whose car charges there get a card, so their pin steps aside
    const carSpots = new Set(
      b.floors.flatMap((fl) =>
        fl.furniture
          .filter((f) => {
            if (!isLinkedCar(f) || !parkedVehicle(hass, f)) return false;
            const car = carState(hass, f);
            return !cardRests({ car, always: this.cardsAlways.has(`card:car|f:${f.id}`) }) && (f.type === "parking" || hasCarCard(car));
          })
          .map((f) => f.id),
      ),
    );
    // the kinds the View hides (#268, #269): the items collapse in place, their pins and lamps are left out
    const hiddenItems = this.hiddenItemSet(b);
    v.setHiddenItems(hiddenItems);
    const linkedContacts = this.doorPins || this.furnish ? undefined : linkedContactIds(this.openingLinks?.values() ?? []);
    const media = this.mediaPass(hass, b);
    // a TV is told by all its players and its remote, in the plan or not (#833)
    for (const id of media.tvs.flatMap((g) => this.cards?.asks?.(hass, g) ?? []))
      if (!this.shownStates.has(id)) {
        this.watched = [...this.watched, id];
        this.shownStates.set(id, hass.states[id]);
      }
    const placed = this.oneTvPin(hass, media, [...deviceMarkers, ...furniture.markers, ...this.lockMarkers(hass, b)]);
    this.tvPins = media.pins;
    // the device health layer (#619): a badge on the pins of devices that need a look; those pins show in any case
    const badges = this.healthNow(hass, placed.map((m) => m.id), now);
    // the mesh map (#625): its links between the placed devices of the networks
    this.meshLayer?.pass(placed);
    // radar targets (#624): their drawings follow floors the 3D view built anew
    this.radarLayer?.check();
    this.dotsLayer?.check();
    this.irrLayer?.check();
    // the alarm map (#626): its sensors (placed, and the doors' and windows' contacts) watched from now on
    const alarmIds = this.alarmLayer?.pass(placed, this.openingLinks, (id) => this.openingSpot(b, id)) ?? [];
    for (const id of alarmIds)
      if (!this.shownStates.has(id)) {
        this.watched = [...this.watched, id];
        this.shownStates.set(id, hass.states[id]);
      }
    // where a tap can reach (#454): built when a tap needs it
    this.whereInput = { building: b, markers: placed, furnitureTargets: furniture.targets, openingTargets: this.openingTargets() };
    this.whereCache = null;
    // the icon rules (#536), each judged once per sync: a hidden icon only drops the pin, the marker stays, so the
    // item's 3D object keeps its tap, hold and double tap
    const judged = new Map<ItemRule, boolean>();
    // the card rules (#537) too (the card the viewer touched last stays until a touch elsewhere, onCardTouch)
    const cardRuled = new Map<string, boolean>();
    this.iconSig = this.iconRuleSig(hass, now, judged, cardRuled);
    this.cardRuled = cardRuled;
    const hhRuled = !this.cardShown("household");
    if (hhRuled !== this._hhRuled) this._hhRuled = hhRuled;
    if ("namesOn" in v) v.namesOn = this.roomLabels || this.heat() !== "none";
    // a floor with many devices tells its icons apart (#756); the 2D plan has a zoom of its own for that
    const crowded = new Set<string>();
    const all = this.markerMode === "all"; // "All devices" too: from afar they lie on one another; its numbers count the lamps as well
    // the house and a floor show only trouble and what is truly going on (#807)
    const calm = this.markerMode === "auto" && !this.plan2d && !this.furnish;
    const armed = calm && alarmArmed(hass.states, this.alertSrc?.alarms ?? []);
    if (all && !this.plan2d && !this.furnish)
      for (const f of b.floors) if (deviceMarkers.filter((m) => m.floorId === f.id && m.show !== "never").length >= QUIET_FROM) crowded.add(f.id);
    if (crowded.size && "quiet" in v && !v.quiet)
      void import("../viewer/quiet-pins.ts").then((m) => {
        v.quiet ??= new m.QuietLayer((room, n) => translate(this.hass, "pins_more", { room, n }));
        this.syncDevices(true);
      }, () => undefined);
    // what the open room shows of them (#802): worked out for every room, so one that opens has it at once
    const things: RoomThing[] = [];
    const devicePins: DeviceMarker[] = [
      ...placed.filter((m) => !this.markerHidden(m, hiddenItems, linkedContacts)).map((m) => {
        // "without watts" drops the power badge (a plug shows only on / off)
        // below an item's own "running from" watts the standby draw is no badge either (#645)
        const power = m.show === "no_power" || ("energyDevice" in m && m.energyDevice) || ("standby" in m && m.standby) ? null : (byDevice.get(m.id) ?? null);
        // at night (kiosk) colour effects rest
        const marker = { ...m, power: saysPower(hass, m.text, power) ? null : power, powerText: power === null ? undefined : formatPower(hass, power), effect: this.dimmed ? false : m.effect };
        // the own name under the pin: per device, or for every named device (card option marker_names)
        const caption = m.ownName && (m.showName || this.markerNames) ? m.ownName : "";
        // Klang & Kino: while a card floats over the speaker, its pin steps aside (it comes back when the music stops)
        // (only while the cards show at all: else the pin stays, it vanished with no card in its place, #484)
        // so does a printer's (#426) while its card shows (its card says what the pin said)
        const print = m.furnitureId ? this.printers?.cards.get(m.furnitureId) : undefined;
        const printerCard = !!print && !cardRests({ printer: print, always: this.cardsAlways.has(`printer:${m.furnitureId}`) }) && !this.tvHidden.has(`printer:${m.furnitureId}`);
        const asked = this.askedFor(m.id);
        const carded = this.cardsOn() && (((this.keptCard(null, m.id) || this.mediaCardUp(hass, m.id)) && !this.tvHidden.has(this.pairOf.get(m.id)?.ids[0] ?? m.id)) || (!!m.furnitureId && (carSpots.has(m.furnitureId) || printerCard))) && this.cardShown(m.furnitureId ? `f:${m.furnitureId}` : `p:${m.id}`);
        const tvPin = media.pins.get(m.id);
        // a lock at its door asks for its text itself (full): the symbol mode does not take that away
        const rule = this.iconRuleShows(m, judged);
        const quiet = crowded.has(m.floorId);
        // of a crowded floor's devices each has its icon or its part in the number; a lamp or camera in 3D stands for itself
        const listed = quiet && !("fromFurniture" in m) && rule === null && m.show !== "never" && (all || !m.model);
        const in3d = listed || this.showPin(marker, rule);
        const health = badges?.get(m.id);
        // a motion, occupancy or presence sensor sends out waves while it is active, no lamp glow (#648)
        const st = hass.states[m.id];
        const sense = sensesPresence(st);
        // water, smoke, gas or a sensor chosen as an alarm: the red of the warning, no lamp's warm glow
        const danger = alarmTriggered(st) || leakWet(st) || handAlarm(b.settings, st);
        const busy = quiet ? { busy: health ? 4 : (listed || all) && rests(m) ? 0 : urgency(m.id) } : undefined;
        // a phone shows no cards (#799): there the icon stands for the device
        const up = asked || ((!this._phoneStage || this.keptCard(m.furnitureId, m.id)) && (tvPin ? this.cardsOn() && tvPin.card && this.cardShown(tvPin.rule) : carded));
        const pin = !!health || (calm ? !up && calmMark({ st: hass.states[m.id], show: m.show, rule }, armed) > 0 : (this.plan2d ? pinIn2d(marker, this.markerMode, in3d, rule !== null) : in3d) && !up);
        things.push({ st, room: this.zoneOf(m), show: m.show, rule, watts: power, runs: "fromFurniture" in m && m.active && !("energyDevice" in m && m.energyDevice) && m.id.startsWith("sensor."), seen: !!m.motion, carded: up || this.markerMode === "none", badge: !!health });
        return { ...marker, ...busy, pin, full: m.show === "always" || m.full === true, caption, sense, danger, ...health };
      }),
      // Kamera-Cockpit: what a camera detects right now stands in front of it as a pin
      ...detections,
      // trail spots carry a pin with the time of the motion; the same sensor again stacks its pins
      ...trail.map((p, i) => ({
        id: `trail:${i}`,
        floorId: p.floorId,
        roomId: null,
        x: p.x,
        z: p.z,
        y: 0.3 + 0.4 * trail.slice(0, i).filter((q) => q.entity === p.entity).length,
        icon: TRAIL_ICON,
        name: entityName(hass, p.entity),
        text: trailTime(hass, p.time),
        active: false,
        unavailable: false,
        glow: null,
        pin: true,
      })),
      // a module's symbol on its furniture (a technical device it shows); a tap opens the module's card
      ...this.moduleMarkers(b),
    ];
    // many lamps on in one room share one icon, which opens the room's lights (#802); without a menu there is no such place
    const together = this.markerMode === "all" || !this.roomMenu ? new Map<string, number[]>() : lampsTogether(things, (ids) => lightsOnce(hass, ids));
    const lineup = roomLineup(things, this.markerMode === "all", together);
    devicePins.forEach((m, i) => {
      // the trail of a replay shows through every room
      if (m.id.startsWith("trail:")) return;
      m.zone = things[i]?.room ?? this.zoneOf(m);
      m.matter = i < things.length ? lineup[i] : m.pin === false ? undefined : 2;
      // a module's symbol waits in its room while nothing goes on there
      if (calm && m.id.startsWith("module:") && !m.active) m.pin = false;
    });
    const lit = together.size ? new Map(litRooms(hass, b).map((r) => [r.roomId, r.on.length])) : null;
    for (const [room, list] of together) devicePins.push(lampsPin(room, list.map((i) => devicePins[i]!), Math.max(list.length, lit?.get(room) ?? 0), translate(hass, "panel_lights"), iconSvg("light")));
    this.devicePins = devicePins;
    this.temps = new Map([...roomTemps(things)].map(([room, i]) => [room, devicePins[i]!.id]));
    // the power flow has the picture for itself: the devices wait behind it
    v.setDevices(this.flowUp ? devicePins.map((m) => ({ ...m, pin: false, zone: undefined })) : devicePins);
    this.countQuiet();
    // a tap on the item itself does what a tap on its module marker does
    for (const m of this.scene) if (m.kind === "marker" && m.card && m.furnitureId && !furniture.targets.has(m.furnitureId)) furniture.targets.set(m.furnitureId, `module:${m.id}`);
    v.setTrail(trail, this.replay ? this.robotPaths(hass, b) : []);
    // own actions (#6): an item without an entity becomes tappable as "item:<id>"
    this.actionOwners = actionIndex(b.floors, (id) => furniture.targets.get(id), (f) => {
      const e = this.furnitureLinks?.get(f.id)?.entity;
      return e && e !== "none" ? e : null;
    });
    for (const floor of b.floors) for (const f of floor.furniture) if (!furniture.targets.has(f.id) && this.actionOwners.has(`item:${f.id}`)) furniture.targets.set(f.id, `item:${f.id}`);
    // a TV item without an entity opens the view of the TV whose players lie at it (#775)
    for (const tv of media.tvs) if (tv.item && tv.ids[0] && !furniture.targets.has(tv.item.id)) furniture.targets.set(tv.item.id, tv.ids[0]);
    v.setPickTargets(furniture.targets, this.openingTargets());
    v.setScreens(furniture.screens);
    // the printers' rings and lights ease on from here (#425)
    this.printers?.end(furniture.screens, (screens) => this.viewer?.setScreens(screens));
    v.setFridgeDoors(fridgeDoors(hass, b.floors));
    // live parts of pack items (#466) and pack fan blades (#1084): doors, drawers, drums, levels, status lights
    // glowing parts linked to a light take its colour and brightness (#616)
    this.pushLive(v, hass, b);
    // linked rack gear's status LEDs (#119): only colours change in 3D, never the racks' geometry
    v.setRackLeds(rackLedStates(hass, b.floors));
    v.setAwnings(awningStates(hass, b.floors, this.furnitureLinks));
    v.setProjections(this.projectedCameras(hass, b));
    v.setRobots(this.robotInfos(hass, b));
    // roof windows: sash and blind follow their contact and cover like windows do
    const roofWindows = new Map<string, RoofWindowState>();
    const lights = b.settings.roof?.windows ?? [];
    const slopes = this.plan2d && lights.length ? new Map(roofFaces(b).map((f) => [f.key, f])) : null;
    for (const w of lights) {
      const s: RoofWindowState = roofWindowState(hass, w);
      const under = slopes && roofWindowRoom(b, slopes.get(w.face), w);
      if (under) s.plan = { floorId: under.floor.id, points: under.corners.map((p) => [p[0], p[2]] as Vec2) };
      roofWindows.set(w.id, s);
    }
    v.setRoofWindows(roofWindows);
    v.setParked(parkedVehicles(hass, b));
    v.setBinSpots(this.binSpots);
    v.setBinCues(this.binCues);
    const types = new Map(b.floors.flatMap((f) => f.openings.map((o) => [o.id, o.type] as const)));
    const openingStates = new Map([...this.openingLinks!].map(([id, e]) => [id, drawnOpening(hass, e, types.get(id))]));
    v.setOpeningStates(openingStates, jump);
    // the small live effects (#622): leak puddles, event bursts, Assist rings, warning locks at their doors
    this.pushFx(v, this.dimmed ? [] : this.fxSpecs(hass, b, placed, openingStates));
    this.syncEnvFx(hass, b, placed);
    const own = this.alertSrc ? findAlerts(hass, b, this.alertSrc, this.openingLinks!) : [];
    const modulesOn = this.alerts && anyModule();
    const fromModules = modulesOn ? moduleAlerts(this.sceneHost(hass, b)).map((a) => ({ kind: a.kind, entity: a.entity, roomId: a.roomId, floorId: a.floorId, text: a.text, color: a.color, quiet: !a.roomId })) : [];
    const active = [...own, ...fromModules];
    if (this.alertSrc) this.tidySnoozes(b, active, modulesOn);
    // dismissed warnings stay out of the banner, the rooms' pulse, the director and the voice answers (#138)
    this.setAlerts(shownAlerts(active, b.settings));
    // Household: an open fridge door warns once it stood open too long – look again at that moment
    clearTimeout(this.fridgeTimer);
    const fridgeWait = !this.replay ? nextFridgeCheck(b.floors.flatMap((f) => f.furniture), hass) : null;
    if (fridgeWait !== null) this.fridgeTimer = setTimeout(() => this.syncDevices(true), fridgeWait + 500);
    // the floor pictures follow lamps and blinds (not sensors), at most every few seconds
    const lampSig = floorPictureKey([...deviceMarkers, ...furniture.markers], openingStates);
    if (lampSig !== this.thumbSig) {
      const first = this.thumbSig === "";
      this.thumbSig = lampSig;
      if (!first) this.scheduleThumbs(1500);
    }
    // the battery cable ends at the home battery in the plan (older plans: at the placed battery sensor)
    const batteryPlaced =
      b.floors.flatMap((f) => f.furniture.filter((m) => energyRole(m.type) === "home_battery").map((m) => ({ floorId: f.id, x: m.x, z: m.z })))[0] ??
      (b.energy.battery ? b.floors.flatMap((f) => f.placements.filter((p) => p.entity_id === b.energy.battery).map((p) => ({ floorId: f.id, x: p.x, z: p.z })))[0] : null);
    const powers = fieldPowers(hass, b, summary.solar);
    // the holograms: the main one hangs over the chosen (else the biggest) solar field, moved as set up, and
    // every further plant (an inverter with fields of its own, say a balcony plant) gets a card over its field
    const holo = b.settings.roof.hologram ?? DEFAULT_HOLOGRAM;
    const fields = [...(b.settings.roof.solar ?? [])].sort((p, q) => q.rows * q.cols - p.rows * p.cols);
    const strings = b.settings.roof.strings ?? [];
    const inverterOf = (f: SolarField) => (f.string ? strings.find((x) => x.id === f.string)?.inverter : null) ?? null;
    // the house balance and the plant cards: the house view only, or also the floor of their field (#193)
    const plantViews = holo.plant_floor ? ("all" as const) : ("house" as const);
    const anchorOn = (f: SolarField, right: number, up: number, size: number) => {
      const face = fieldFace(b, f);
      if (!face) return null;
      const [fw, fd] = fieldSize(face, f);
      const u = f.u + fw / 2 + right;
      const sv = f.v + fd / 2 + up;
      const { p: c, on } = surfacePoint(face, u, sv);
      const floorId = face.wall?.floorId ?? (face.unbounded ? (b.floors.find((f) => f.elevation === Math.min(...b.floors.map((x) => x.elevation)))?.id ?? b.floors[0].id) : [...b.floors].sort((p, q) => q.elevation - p.elevation)[0].id);
      return { p: [c[0] + on.n[0] * 0.05, c[1] + on.n[1] * 0.05, c[2] + on.n[2] * 0.05] as [number, number, number], floorId, size, roof: true, views: plantViews };
    };
    const anchors: { p: [number, number, number]; floorId: string; size: number; roof: boolean; views: "house" | "all" | "floor"; room?: string | null; near?: number; calm?: boolean }[] = [];
    const cards: HoloCard[] = [];
    const anyEnergy = summary.grid !== null || summary.battery !== null || summary.solar !== null;
    const free = holo.place === "free" && Number.isFinite(holo.x) && Number.isFinite(holo.z);
    const first = summary.solar !== null && !free ? (fields.find((f) => f.id === holo.field) ?? fields[0]) : undefined;
    const mainInverter = first ? inverterOf(first) : null;
    // the plant whose field carries the main card keeps its own card on that field: the main card steps aside
    // (just right of the field) unless the editor moved it by hand
    const shared = !!first && !!mainInverter && !fields.some((f) => f.id !== first.id && inverterOf(f) === mainInverter) && holo.right === 0 && holo.up === 0;
    const sharedRight = (() => {
      if (!shared || !first) return 0;
      const face = fieldFace(b, first);
      return face ? fieldSize(face, first)[0] / 2 + 1.2 : 0;
    })();
    const mainAnchor = first ? anchorOn(first, holo.right + sharedRight, holo.up, holo.size) : null;
    const devicePower = devicePowers(hass, b, this.furnitureLinks);
    const ownSolarIds = b.energy.solar ? [b.energy.solar] : deviceSensors(b, (f) => this.furnitureLinks?.get(f.id)?.power ?? null).solar;
    // today's yield from the same sensors the "now" comes from: the strings when they stand in for the plant's sensor
    const ownSolar = ownSolarIds.map((id) => readPower(hass.states[id])).filter((v): v is number => v !== null);
    const ownSum = ownSolar.length ? ownSolar.reduce((x, y) => x + y, 0) : null;
    const stringIds = (b.settings.roof.strings ?? []).flatMap((st) => (st.entity && st.entity !== "none" ? [st.entity] : []));
    const byStrings = pvWithStrings(ownSum, stringsPower(hass, b)) !== ownSum;
    const solarIds = summary.solar !== null ? (byStrings ? stringIds : ownSolarIds) : [];
    if (mainAnchor) {
      anchors.push(mainAnchor);
      cards.push({ kind: "main", rule: "main", name: translate(hass, "holo_title"), w: null, dayIds: solarIds, battery: null });
    } else if (anyEnergy && free) {
      // placed free in the plan: a point and a height
      let ground = Infinity;
      let topFloor = b.floors[0];
      for (const f of b.floors) {
        if (f.rooms.length) ground = Math.min(ground, f.elevation);
        if (f.rooms.length && (!topFloor.rooms.length || f.elevation + f.height > topFloor.elevation + topFloor.height)) topFloor = f;
      }
      anchors.push({ p: [holo.x!, (Number.isFinite(ground) ? ground : 0) + (holo.height ?? 3), holo.z!], floorId: topFloor.id, size: holo.size, roof: true, views: plantViews });
      cards.push({ kind: "main", rule: "main", name: translate(hass, "holo_title"), w: null, dayIds: solarIds, battery: null });
    } else if (anyEnergy && b.floors.some((f) => f.rooms.length)) {
      // no solar field in the plan (a meter and a battery only): the hologram hangs beside the house
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      let top = 0;
      let topFloor = b.floors[0];
      for (const f of b.floors) {
        for (const r of f.rooms) for (const [x, z] of r.points) {
          x1 = Math.max(x1, x);
          z0 = Math.min(z0, z);
          z1 = Math.max(z1, z);
        }
        if (f.rooms.length && f.elevation + f.height > top) {
          top = f.elevation + f.height;
          topFloor = f;
        }
      }
      anchors.push({ p: [x1 + 0.6, top + 0.4, (z0 + z1) / 2], floorId: topFloor.id, size: holo.size, roof: true, views: plantViews });
      cards.push({ kind: "main", rule: "main", name: translate(hass, "holo_title"), w: null, dayIds: solarIds, battery: null });
    }
    if (summary.solar !== null) {
      const seen = new Set<string>();
      for (const floor of b.floors) {
        for (const inv of floor.furniture.filter((m) => energyRole(m.type) === "inverter")) {
          // plant_card: false hides a plant's card (the editor's switch)
          if (inv.plant_card === false || seen.has(inv.id)) continue;
          seen.add(inv.id);
          // its card hangs on one of its own fields, preferably not the one the main card hangs on
          const own = fields.filter((f) => inverterOf(f) === inv.id);
          const field = (first && inv.id === mainInverter ? own.find((f) => f.id !== first.id) : null) ?? own[0];
          const sensor = this.furnitureLinks?.get(inv.id)?.power ?? null;
          const anchor = field ? anchorOn(field, inv.plant_right ?? 0, inv.plant_up ?? 0, holo.size * 0.85) : null;
          // its PV: its own sensor, or what its strings report when that tells nothing
          const fromStrings = stringsPower(hass, b, inv.id);
          if (!anchor || (!sensor && fromStrings === null)) continue;
          // its battery: the nearest one on the same floor
          const bat = floor.furniture.filter((m) => energyRole(m.type) === "home_battery").sort((p, q) => Math.hypot(p.x - inv.x, p.z - inv.z) - Math.hypot(q.x - inv.x, q.z - inv.z))[0];
          const socRaw = bat?.soc && bat.soc !== "none" ? Number(hass.states[bat.soc]?.state) : NaN;
          anchors.push(anchor);
          cards.push({
            rule: `f:${inv.id}`,
            kind: "plant",
            name: inv.name || furnitureName(hass, inv.type),
            w: Math.max(0, pvWithStrings(sensor ? readPower(hass.states[sensor]) : null, fromStrings) ?? 0),
            dayIds: sensor ? [sensor] : [],
            battery: bat ? { soc: Number.isFinite(socRaw) ? socRaw : null, w: devicePower.get(bat.id) ?? null } : null,
          });
        }
      }
    }
    // device holograms: a small card over every device the editor marked, on its floor, in its room and – unless
    // switched off (#226) – in the house view
    const deviceViews = holo.device_house === false ? ("floor" as const) : ("all" as const);
    for (const floor of b.floors) {
      for (const f of floor.furniture) {
        if (!f.holo) continue;
        const sensor = this.furnitureLinks?.get(f.id)?.power ?? null;
        const c = consumers.find((k) => k.id === f.id);
        if (!sensor && !c) continue;
        // anchors are building coordinates: the floor's elevation plus the device's top on its floor (#151)
        const top = floor.elevation + mountBase(floor, f) + f.h;
        anchors.push({ p: [f.x, top + 0.1, f.z], floorId: floor.id, size: holo.size * 0.7, roof: false, views: deviceViews, room: roomAt(floor, f.x, f.z) });
        cards.push({
          rule: `f:${f.id}`,
          kind: "device",
          name: f.name || furnitureName(hass, f.type),
          w: c?.power ?? (sensor ? readPower(hass.states[sensor]) : null),
          dayIds: sensor ? [sensor] : [],
          battery: null,
        });
      }
      // placed devices too: a smart plug with its power (D178)
      for (const pl of floor.placements) {
        if (!pl.holo) continue;
        const sensor = powerSensorFor(hass, pl.entity_id);
        if (!sensor) continue;
        const top = floor.elevation + (pl.y ?? 0.4) + 0.2;
        anchors.push({ p: [pl.x, top, pl.z], floorId: floor.id, size: holo.size * 0.7, roof: false, views: deviceViews, room: roomAt(floor, pl.x, pl.z) });
        cards.push({ rule: `p:${pl.entity_id}`, kind: "device", name: pl.name || entityName(hass, pl.entity_id), w: readPower(hass.states[sensor]), dayIds: [sensor], battery: null });
      }
    }
    // Klang & Kino: a now-playing card over every speaker or media furniture that plays, rings around it,
    // and lines between the members of a multiroom group
    const sound: SoundSource[] = [];
    {
      const seenMedia = new Set<string>();
      const holoSize = (b.settings.roof.hologram ?? DEFAULT_HOLOGRAM).size;
      const add = (floor: Building["floors"][number], id: string, x: number, z: number, top: number, name: string, tvItem = false, hostId?: string) => {
        const st = hass.states[id];
        if (!st || kindOf(id) !== "media") return;
        if (media.yields.has(id)) return;
        if (seenMedia.has(id)) {
          // a second speaker linked to the same player (a Sonos group or stereo pair known as one entity): it plays
          // along – in the same room the rings stand between them, else it has its own and a line to the first (#475)
          const first = sound.find((x) => x.id === id);
          const at = roomAt(floor, x, z);
          if (first?.floorId === floor.id && at && at === roomAt(floor, first.x, first.z)) [first.x, first.z] = [(first.x + x) / 2, (first.z + z) / 2];
          else if (first) sound.push({ ...first, id: `${id}#${sound.filter((x) => x.id.startsWith(`${id}#`)).length + 2}`, floorId: floor.id, x, z, members: [id] });
          return;
        }
        seenMedia.add(id);
        // a cloud speaker (Alexa, Google) drops out or reports "idle" for a moment between songs:
        // its last card stands in for a short while instead of blinking away
        // (not while travelling in time: the last live card does not belong into the past)
        const graced = this.ro ? undefined : this.mediaGrace.get(id);
        // what it plays: the title, else the app or the source (a receiver on "TV", a speaker on Bluetooth)
        const group = media.of.get(id);
        const told = group ? this.told(hass, group) : null;
        const label = told ? (told.on ? told.title || told.app : "") : group ? tvShows(hass, group.ids, id) : shownOn(st);
        const tv = tvItem || !!group;
        const key = group && this.tvKey(group);
        // it hangs over the TV item, whichever player has it
        if (group?.item) [x, z, top] = [group.item.x, group.item.z, mountBase(floor, group.item) + group.item.h];
        const room = group ? media.rooms.get(group) : roomAt(floor, x, z);
        // a left and a right speaker that play the same are one: their card and their rings stand between them (#830)
        const pair = media.pairs.get(id);
        if (pair) {
          pair.ids.forEach((k) => seenMedia.add(k));
          ({ top } = pair);
          const r = floor.rooms.find((q) => q.id === room);
          if (!r || pointInPolygon([pair.x, pair.z], r.points)) ({ x, z } = pair);
        }
        // its card rule (#537) belongs to the item it hangs over: the furniture, else the placed player
        const rule = hostId ? `f:${hostId}` : `p:${id}`;
        // only what plays has a card by itself; a tap on a TV or a speaker shows its card in any state (#830, #833)
        // (one that was touched, to pause it, stays for this device's hold time, #543)
        const always = this.cardsAlways.size > 0 && this.cardsAlways.has((group && key) || (pair?.ids[0] ?? id));
        const showing = this.mediaLive(hass, id) || (this.cardHeld === rule && !this.furnish && !isUnavailable(st) && !this.mediaQuiet.has(id));
        const ids = group?.ids ?? pair?.ids ?? [id];
        const asked = this.askedFor(id);
        const playing = st.state === "playing";
        const a = st.attributes;
        const vol = typeof a.volume_level === "number" ? Math.min(1, Math.max(0, a.volume_level)) : 0.5;
        const members = Array.isArray(a.group_members) ? (a.group_members as string[]).filter((m) => !ids.includes(m)) : [];
        const source: SoundSource = { id, floorId: floor.id, x, z, level: playing ? 0.3 + 0.7 * vol : 0, playing, members };
        sound.push(source);
        if (!showing && !asked && graced && this.mediaGraced(id, told?.state ?? st.state)) {
          anchors.push(graced.anchor);
          cards.push(graced.card);
          clearTimeout(this.mediaGraceTimer);
          this.mediaGraceTimer = setTimeout(() => this.syncDevices(true), Math.max(500, graced.until - Date.now() + 100));
          return;
        }
        if (!showing) this.mediaGrace.delete(id);
        // a TV that rests stays in the list of the cards, where it can be put away
        if (!showing && !asked && !always && (!tv || (told ? told.away : isUnavailable(st)))) return;
        const anchor = { p: [x, floor.elevation + top + 0.12, z] as [number, number, number], floorId: floor.id, size: holoSize * 0.7, roof: false, views: "all" as const, room, ...(asked ? { near: Infinity } : {}) };
        const card: HoloCard = {
          rule,
          kind: "media",
          name: group ? this.tvName(hass, group) : (pair?.name ?? name),
          w: null,
          dayIds: [],
          battery: null,
          media: {
            id,
            ids: pair?.ids ?? [id],
            title: !told && group && tvRest(hass, id) <= 1 ? "" : label,
            state: told ? told.state : group && tvRest(hass, id) === 0.5 ? "off" : isUnavailable(st) ? "unavailable" : st.state,
            picture: told ? (told.on ? told.picture : null) : showing && typeof a.entity_picture === "string" ? a.entity_picture : null,
            ...(tv ? { tv: true, key } : {}),
            ...(asked ? { asked } : showing ? {} : { rests: true }),
          },
        };
        anchors.push(anchor);
        cards.push(card);
        // (a card of the past does not stand in for a live one afterwards)
        if (showing && !this.ro) this.mediaGrace.set(id, { until: Date.now() + GRACE_MS, card, anchor });
      };
      this.mediaSpots(hass, b, add);
    }
    // Cars: a glass card over the car in its spot, in the same look as the energy and music cards
    {
      const holoSize = (b.settings.roof.hologram ?? DEFAULT_HOLOGRAM).size;
      for (const floor of b.floors) {
        for (const f of floor.furniture) {
          if (!isLinkedCar(f)) continue;
          const vehicle = parkedVehicle(hass, f);
          if (!vehicle) continue;
          const car = carState(hass, f);
          if (!hasCarCard(car)) continue;
          const veh = f.type === "parking" ? vehicleFurniture(f, vehicle) : f;
          const top = mountBase(floor, f) + (veh?.h ?? 1.6);
          anchors.push({ p: [f.x, floor.elevation + top + 0.25, f.z], floorId: floor.id, size: holoSize * 0.7, roof: false, views: "all", room: zoneAt(floor, f.x, f.z) });
          const e = car.entities;
          cards.push({
            rule: `f:${f.id}`,
            kind: "car",
            name: f.name || furnitureName(hass, vehicle),
            w: null,
            dayIds: [],
            battery: null,
            car: {
              spot: f.id,
              soc: car.soc,
              range: car.range,
              rangeUnit: car.rangeUnit,
              chargingW: car.chargingW,
              charging: car.charging,
              locked: car.locked,
              climateOn: car.climateOn,
              lock: e.lock,
              climate: e.climate,
              charge: e.charging && /^(switch|input_boolean)\./.test(e.charging) ? e.charging : null,
            },
          });
        }
      }
    }
    // racks (#120): a glass card over every rack with linked gear, its chosen values
    for (const { anchor, card } of this.rackHolos(hass, b)) {
      anchors.push(anchor);
      cards.push(card);
    }
    // Pool module: living water (light colour, moving with the filter pump, warm shimmer while heating, the cover)
    // and a glass card over every pool with links
    // the modules' water (the pool module: living water, the cover) and their glass cards
    const water: PoolPiece[] = this.scene.filter((p): p is Extract<ScenePiece, { kind: "water" }> => p.kind === "water").map((p) => ({ ...p, level: this.dimmed ? p.level * 0.4 : p.level }));
    v.setPools(water);
    if (anyModule()) {
      const holoSize = (b.settings.roof.hologram ?? DEFAULT_HOLOGRAM).size;
      for (const card of moduleCards(this.sceneHost(hass, b))) {
        const floor = b.floors.find((f) => f.id === card.anchor.floorId);
        if (!floor) continue;
        let p: [number, number, number] | null = null;
        if (card.anchor.areaId) {
          const area = floor.outdoor.find((o) => o.id === card.anchor.areaId);
          if (!area || area.points.length < 3) continue;
          const [cx, cz] = centroid(area.points);
          const y = area.type === "pool" ? poolWaterY(floor, area) : outdoorGround(floor, cx, cz);
          p = [cx, floor.elevation + Math.max(y, 0) + (area.above ? 0.6 : 1.1), cz];
        } else if (card.anchor.furnitureId) {
          const f = floor.furniture.find((m) => m.id === card.anchor.furnitureId);
          if (!f) continue;
          p = [f.x, floor.elevation + mountBase(floor, f) + f.h + 0.25, f.z];
        }
        if (!p) continue;
        anchors.push({ p, floorId: floor.id, size: holoSize * 0.7, roof: false, views: "all" });
        cards.push({ ...(card.anchor.furnitureId ? { rule: `f:${card.anchor.furnitureId}` } : {}), kind: "module", name: card.title, w: null, dayIds: [], battery: null, module: card });
      }
      // a module's small labels (a value at a point) look like the household tags
      for (const tag of this.scene) {
        if (tag.kind !== "tag") continue;
        const floor = b.floors.find((f) => f.id === tag.floorId);
        if (!floor) continue;
        anchors.push({ p: [tag.at[0], floor.elevation + tag.at[1], tag.at[2]], floorId: floor.id, size: holoSize * 0.75, roof: false, views: tag.views ?? "all" });
        cards.push({ kind: "bin", name: tag.sub ?? "", w: null, dayIds: [], battery: null, bin: { lines: [{ color: tag.color ?? "#37e0ff", when: tag.text, name: tag.sub ?? "", soon: true, out: false }], soon: true, icon: null }, tag: true });
      }
    }
    // Household: a small tag on every bin that goes out today or tomorrow (and on a mailbox with post, a thirsty plant)
    {
      const holoSize = (b.settings.roof.hologram ?? DEFAULT_HOLOGRAM).size;
      // bins standing together share one tag, their lines in pickup order (their own tags covered each other)
      // a bin its card rule hides (#537) leaves the shared tag
      for (const g of groupTags(this.binHolos.filter((t) => this.cardShown(`f:${t.id}`)))) {
        const floor = b.floors.find((f) => f.id === g.floorId);
        if (!floor) continue;
        // a small tag sitting on the lid, always there: tiny from afar, a little larger close up
        anchors.push({ p: [g.x, floor.elevation + g.y + 0.04, g.z], floorId: g.floorId, size: holoSize * 0.75, roof: false, views: "all" });
        const lines = g.lines.map((t) => ({ id: t.id, color: t.color, when: t.when, name: t.name, soon: !!t.soon && !t.out, out: !!t.out }));
        cards.push({ kind: "bin", name: g.lines.map((t) => iso(t.name)).join(", "), w: null, dayIds: [], battery: null, bin: { lines, soon: lines.some((l) => l.soon), icon: g.lines.length === 1 ? (g.lines[0].icon ?? null) : null } });
      }
    }
    // 3D printers (#426): a card over each printer, there all the time like a TV's (#281); its ✕ hides it on this
    // device (kept with the TVs' as "printer:<item id>") and a tap on the printer brings it back
    if (this.printers?.cards.size) {
      const holoSize = (b.settings.roof.hologram ?? DEFAULT_HOLOGRAM).size;
      for (const floor of b.floors) {
        for (const f of floor.furniture) {
          const info = this.printers.cards.get(f.id);
          if (!info) continue;
          anchors.push({ p: [f.x, floor.elevation + mountBase(floor, f) + f.h + 0.1, f.z], floorId: floor.id, size: holoSize * 0.7, roof: false, views: "all", room: zoneAt(floor, f.x, f.z) });
          cards.push({ rule: `f:${f.id}`, kind: "printer", name: f.name || furnitureName(hass, f.type), w: null, dayIds: [], battery: null, printer: info });
        }
      }
    }
    v.setSound(sound);
    // walking: only the glass cards of the room one stands in (the others would float through the walls)
    const room = this._walk ? (this.walker?.roomPts ?? null) : null;
    // the list of the Cards button (#671): every card there is now, the closed ones too; the tags are no cards
    const list = cards.filter((c) => c.kind !== "bin" && this.cardShown(c.rule)).map((c) => ({ key: hideKey(c), name: c.name, icon: c.media?.tv ? "▭" : (c.module?.icon ?? CARD_ICONS[c.kind]), when: cardWhen(hideKey(c), this.tvHidden, this.cardsAlways), on: !this.tvHidden.has(hideKey(c)) }));
    if (JSON.stringify(list) !== JSON.stringify(this._cardList)) this._cardList = list;
    // a card its rule hides (#537) or that was closed (#670) goes with its anchor line
    const keep = anchors.map((a, i) => (!this._walk || (!!room && pointInPolygon([a.p[0], a.p[2]], room))) && (!!cards[i].media?.asked || ((cards[i].kind === "bin" || !this.tvHidden.has(hideKey(cards[i]))) && this.cardShown(cards[i].rule))));
    cards.forEach((c, i) => {
      if (this.cardsAlways.has(hideKey(c))) c.always = true;
      // a device's watts are a smudge on the house from afar (#807); a card that plays, prints or was asked for is not
      else if (/^(device|plant|rack|module)$/.test(c.kind)) anchors[i]!.calm = true;
    });
    const shownCards = cards.filter((_, i) => keep[i]);
    // the power flow (#871): its cables, and the points that carry a name, an anchor each behind the cards'
    this.powerNow = { hass, b, consumers, summary, battery: batteryPlaced ?? null, fieldPower: powers, devicePower, named: this.flowNames, meters: metersToday(hass, b, this._meters), roomId: this.roomId, floorId: this.floorId };
    const flow = this.syncFlow(this.powerNow);
    this.holoCount = shownCards.length;
    const shownAnchors = anchors.filter((_, i) => keep[i]);
    // where each card's device stands, for its "show where it is" button (#665): in the order of the cards
    this.holoSpots = shownAnchors.map((a) => (a.roof ? null : { floorId: a.floorId, x: a.p[0], z: a.p[2], y: a.p[1] - b.floors.find((f) => f.id === a.floorId)!.elevation }));
    v.setAnchors([...shownAnchors, ...(flow?.anchors ?? [])]);
    this.cardRooms.clear();
    shownAnchors.forEach((a, i) => a.room && !shownCards[i]!.media && !cardRests(shownCards[i]!) && this.cardRooms.add(a.room));
    if (JSON.stringify(shownCards) !== JSON.stringify(this._holos)) this._holos = shownCards;
    // the zoomed card went (a speaker stopped, the cards were switched off): its zoom view closes; its rule never takes it
    // (cardKept), and a held card's time starts again as when the view is closed by hand (#543)
    if (this._zoom && !this._zoom.startsWith("tv|") && !shownCards.some((c) => zoomKey(c) === this._zoom)) {
      this._zoom = null;
      this.holdAgain();
    }
    this.watchRackSpark();
    // the modules live with their production (at night, and without Pro, they rest)
    v.setSolarLevels(powers && !this.dimmed ? fieldLevels(b, powers) : new Map());
    // the power's cables, else the pool's pipes: they share the viewer's flow layer
    const pool = this.poolPipes(b);
    // a module's lines (pipes, a loop in the ground) flow in the same layer; its surfaces lie over floors and lawns
    const lines = this.scene.filter((p): p is Extract<ScenePiece, { kind: "line" }> => p.kind === "line");
    v.setFlows(this.dimmed ? [] : (flow?.pieces ?? [...pool.flows, ...lineFlows(lines)]));
    v.setPipes(pool.tubes);
    // festive roof (#594): fairy lights along the eaves, snow on the roof (and the lawns while it snows)
    const nowDate = new Date(this.now());
    const winter = !this.replay;
    v.setRoofLights(winter ? roofLightsMode(hass, b, nowDate) : "off", winterOf(b).roof_outline === true);
    const weatherSnow = winter && this.weather ? snowLevel(hass, b, weatherEntity(hass, this.weatherEntityId ?? b.settings.weather_entity), b.settings.weather_effects) : 0;
    v.setRoofSnow(winter ? roofSnowLevel(b, weatherSnow, nowDate) : 0);
    this.watchWinter(winter && (lightSeason(nowDate) || christmasDays(nowDate) || nowDate.getMonth() === 10 || weatherSnow > 0));
    v.setPatches([
      ...this.scene.filter((p): p is Extract<ScenePiece, { kind: "patch" }> => p.kind === "patch").map((p) => ({ floorId: p.floorId, points: p.points, y: p.y, color: p.color, opacity: this.dimmed ? p.opacity * 0.4 : p.opacity, ...(p.glow ? { glow: true } : {}) })),
      ...lawnSnow(b, this.dimmed ? 0 : weatherSnow),
    ]);
    const roomSensors = SHOW_PRESENCE ? personsInRooms(hass, b) : [];
    const roomLevel = released("locate") && personsShown(b) ? [...roomSensors, ...locatedPersons(hass, b, new Set(roomSensors.map((p) => p.id)))] : roomSensors;
    // people as dots (#637): the room-level places tell radar targets apart; a person with a point stands there
    this.dotsLayer?.setRooms(roomLevel);
    const persons = this.dotsLayer && personsShown(b) ? this.dotsLayer.merge(roomLevel) : roomLevel;
    v.setPersonLook(personLook(b) === "pin" ? "pin" : "figure");
    v.setPersons(persons);
    this.lastPersons = persons.map((p) => ({ id: p.id, floorId: p.floorId, roomId: p.roomId }));
    const counts = floorCounts(hass, b, this.openingLinks!, persons);
    // the phone view (#493): the floors' labels carry the name alone, the counts are in its rooms sheet
    v.setFloorInfo(new Map([...counts].map(([id, c]) => [id, this.phoneLabels() ? "" : floorInfoText(hass, c)])));
    // the phone view's list reads what was just worked out (nowInput)
    this.fire("status-change", {});
    // daylight: sun through the windows and a lighter sky
    const sun = hass.states["sun.sun"]?.attributes;
    const elevation = typeof sun?.elevation === "number" ? sun.elevation : null;
    v.setSun(elevation !== null && typeof sun?.azimuth === "number" ? { elevation, azimuth: sun.azimuth } : null);
    // the compass ring's letters: the first letter of each direction in the user's language
    const letter = (k: I18nKey) => translate(hass, k).charAt(0).toUpperCase();
    v.setSunPath(this.rest ? null : this.sunPathToday(hass), [letter("compass_n"), letter("compass_e"), letter("compass_s"), letter("compass_w")], timeStyleOf(hass));
    // the automatic look follows the sun, the theme look this device's HA theme (setTheme ignores a look it already shows)
    if (this.followsClock()) v.setStyle(this.effectiveStyle());
    // the weather outside: clouds darken the sky, rain, snow and fog fall over the plot
    const raw = this.weather && !this.dimmed ? weatherState(hass, weatherEntity(hass, this.weatherEntityId ?? b.settings.weather_entity), b.settings.rain_entity) : null;
    const weather = raw ? limitEffects(raw, b.settings.weather_effects) : null;
    this.cloud = weather?.cloud ?? 0;
    this._sky = (elevation === null ? 0 : Math.min(1, Math.max(0, (elevation + 4) / 16))) * (1 - 0.45 * this.cloud);
    // the realistic look draws the sky the weather entity reports (a new object only when it changed)
    const real = this.effectiveTheme() === "realistic" ? realisticSky(elevation, weather) : null;
    if (JSON.stringify(real) !== JSON.stringify(this._realSky)) this._realSky = real;
    // with the feature on, the viewer always gets the weather (the sun and moon disc shows on clear days too)
    const disc = weather ? weather.sky : (b.settings.weather_effects ?? ["sky"]).includes("sky");
    v.setWeather(this.weather && !this.dimmed ? { ...(weather ?? { rain: 0, snow: 0, fog: 0, cloud: 0, wind: 0 }), sky: this.skyColor(), disc } : null);
    this.watchLightning(!!weather?.lightning);
    this.applyTint();
    this.applyMotion();
    // the cheap rate (#29): the configured entity or daily window; none configured, no badge
    const cheap = cheapRate(b.energy, hass.states, new Date(this.now()));
    if (cheap !== this._cheap) this._cheap = cheap;
    // existing sensors (#323): today's cost from the plan's cost sensors
    const costIds = ratesFromSensors(b.energy) ? [...(b.energy.cost_sensors ?? []), ...(b.energy.earning_sensors ?? [])] : [];
    this.watchCosts(costIds.length ? b.energy : null);
    // (a board and devices that are measured are enough for a figure and its power flow, #871)
    const hasEnergy = (consumers.length > 0 && !!meterPosition(b)) || summary.grid !== null || summary.solar !== null || summary.battery !== null || summary.tariff !== null || cheap !== null || costIds.length > 0;
    // (as they are told: the parts of a sum add up to it, #871)
    const house = hasEnergy ? (powerBalance({ ...this.powerNow!, building: b, consumers: realUsers(hass, b, consumers), read: (id, invert) => readPower(hass.states[id], invert), carSensor: carSensor(hass, b), anywhere: true })?.use.house ?? null) : null;
    const energy = hasEnergy ? { ...agreed(summary), house } : null;
    // a new object would make Lit render again; only changed values do
    if (JSON.stringify(energy) !== JSON.stringify(this._energy)) this._energy = energy;
    const wallboxW = consumers.some((c) => c.wallbox) ? consumers.filter((c) => c.wallbox).reduce((s, c) => s + c.power, 0) : null;
    // several plants (a big roof plant and a balcony plant): each inverter's own power
    const plants = b.floors
      .flatMap((f) => f.furniture.filter((m) => energyRole(m.type) === "inverter"))
      .map((m) => {
        const sensor = this.furnitureLinks?.get(m.id)?.power;
        const w = sensor ? readPower(hass.states[sensor]) : null;
        return w === null ? null : { name: m.name || furnitureName(hass, m.type), w: Math.max(0, w) };
      })
      .filter((p): p is { name: string; w: number } => !!p);
    if (JSON.stringify(plants) !== JSON.stringify(this._plants)) this._plants = plants;
    if (wallboxW !== this._wallboxW) this._wallboxW = wallboxW;
    // the holograms' day curves: the sensors' statistics, fetched now and then while the sun is watched
    this.watchSolarDay([...new Set(cards.flatMap((c) => c.dayIds))]);
    // Energy: today's gas and water use on the house card
    this.watchMeters(b.energy.gas ?? null, b.energy.water ?? null);
    this.watchWireKwh(flow?.wires ?? []);
    if (began) this.syncMs = this.syncMs * 0.8 + (performance.now() - began) * 0.2;
  }

  /** Time travel: follows the replay's ticks (a moved clock renders again; the states come with the hass). */
  private listenReplay(): void {
    this.unlistenReplay?.();
    this.unlistenReplay = null;
    const r = this.replay;
    if (!r || !this.isConnected) return;
    this.seenT = r.t;
    this.seenFocus = r.focusSeq;
    this.unlistenReplay = r.listen(() => {
      if (this.replay !== r) return;
      if (r.focusSeq !== this.seenFocus) {
        this.seenFocus = r.focusSeq;
        if (r.focus) this.showEntity(r.focus, true);
      }
      if (r.t === this.seenT && r.seek === this.seenSeek) return;
      // a fast replay skipped a light that went on and off between two ticks: it flashes
      if (r.pulses.length) this.viewer?.flashDevices(r.pulses);
      this.seenT = r.t;
      // nothing on screen follows the clock: a tick costs nothing (a changed state comes with a new hass)
      if (r.seek === this.seenSeek && !this.trail && !this.detecting && !this._holos.length) return;
      // handled in updated(), after the host has handed over the new hass of the same tick
      this.replayTicked = true;
      this.requestUpdate();
    });
  }

  /**
   * Time travel: shows where an entity is (an event was tapped, or the camera follows the events) – its
   * device, else the room of its window or its area – flying there on its floor.
   */
  private showEntity(entity: string, follow = false): void {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b) return;
    const item = (this.findIndex ??= searchIndex(hass, b)).find((it) => it.entity === entity);
    if (item) {
      this.goTo(item, follow);
      return;
    }
    const area = hass.entities?.[entity]?.area_id ?? hass.devices?.[hass.entities?.[entity]?.device_id ?? ""]?.area_id ?? null;
    for (const floor of b.floors) {
      const opening = floor.openings.find((o) => {
        const l = this.openingLinks?.get(o.id);
        return !!l && [l.contact, l.tilt, l.contact2, l.tilt2, l.cover, l.motor].includes(entity);
      });
      const room = floor.rooms.find((r) => r.points.length >= 3 && (opening ? r.id === opening.room_id : !!area && r.area_id === area));
      if (!room) continue;
      const [x, z] = centroid(room.points);
      this.goTo({ kind: "device", name: room.name, where: "", floorId: floor.id, roomId: room.id, entity, icon: null, x, z, y: 1 }, follow);
      return;
    }
  }

  /** The phone view on a phone-sized stage (#493). */
  private phoneLabels(): boolean {
    return this.phoneView && this._narrowStage;
  }

  /**
   * What the house knows right now, for the phone view's "What's going on?" (#493, now.ts): all of it is already worked
   * out for the 3D view, the household card or the voice answers.
   */
  nowInput(): NowInput | null {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b || !this.openingLinks) return null;
    const located = new Map(this.lastPersons.map((p) => [p.id, p] as const));
    const rooms = new Map(b.floors.flatMap((f) => zonesOf(f).map((r) => [r.id, r.name] as const)));
    const persons = realPersons(hass);
    const people = persons.map((st) => {
      const at = located.get(st.entity_id);
      return { name: entityName(hass, st.entity_id), home: st.state === "home", known: isKnown(st), room: at ? (rooms.get(at.roomId) ?? null) : null, floorId: at?.floorId ?? null, roomId: at?.roomId ?? null };
    });
    const userId = hass.user?.id;
    const me = userId ? persons.find((st) => st.attributes.user_id === userId) : undefined;
    return {
      alerts: this._alerts.map((a) => this.said(hass, b, a)),
      lost: lostSince(hass),
      // the way outside only: an open door between two rooms is no reason to look (#679)
      openings: this.spokenOpenings(hass, b, true),
      unlocked: this.lockMarkers(hass, b)
        .filter((m) => m.active)
        .map((m) => ({ name: cleanName(hass, m.id, { plan: b }), entity: m.id, floorId: m.floorId, roomId: m.roomId })),
      people,
      household: this._household.map((it) => ({ text: it.text, entity: it.entity, hot: !!it.hot })),
      // every lamp once (#808): the sentence, the tile and the list of rooms count the same
      lights: litRooms(hass, b).map((r) => ({ room: r.name, count: r.on.length, on: r.on, floorId: r.floorId, roomId: r.roomId })),
      energy: this._energy ? { consumption: this._energy.house ?? null, solar: this._energy.solar, grid: this._energy.grid, soc: this._energy.soc } : null,
      cars: this.spokenCars(hass, b).map((c) => ({ name: c.name, present: c.present, charging: c.charging, soc: c.soc, floorId: c.floorId })),
      away: !!me && isKnown(me) && me.state !== "home",
      // the device health layer (#619), while it is on
      health: this.healthMod && this._healthReport
        ? this._healthReport.list.map((i) => ({ name: entityName(hass, i.entity), text: this.healthMod!.issueText(hass, i, this.now()), entity: i.entity }))
        : undefined,
      events: this.recentEvents(hass, b),
    };
  }

  /** The plan's event entities that fired in the last minutes (#622), for the "What's going on?" list. */
  private recentEvents(hass: HomeAssistant, b: Building): NonNullable<NowInput["events"]> {
    const now = Date.now();
    return b.floors.flatMap((floor) =>
      floor.placements.flatMap((p) => {
        if (!p.entity_id.startsWith("event.")) return [];
        const st = hass.states[p.entity_id];
        const at = eventAt(st);
        if (!Number.isFinite(at) || now - at > EVENT_RECENT || at > now + 60_000) return [];
        const room = floor.rooms.find((r) => pointInPolygon([p.x, p.z], r.points));
        return [{ entity: p.entity_id, name: entityName(hass, p.entity_id), what: stateText(hass, st), at, floorId: floor.id, roomId: room?.id ?? null }];
      }),
    );
  }

  /** Someone looks through a camera: the screen does not come to rest (#815). */
  busyLooking(): boolean {
    return !!this._through || !!this._walk || !!this.replay || !!this._zoom;
  }

  /** The chrome fades away for the rest and comes back softly after it (#815). */
  private fadeChrome(): void {
    clearTimeout(this.wakeTimer);
    const woke = this.hasAttribute("resting") && !this.rest;
    this.toggleAttribute("resting", !!this.rest);
    this.toggleAttribute("waking", woke);
    if (woke) this.wakeTimer = setTimeout(() => this.toggleAttribute("waking", false), 500);
  }
  private wakeTimer: ReturnType<typeof setTimeout> | undefined;

  /** What a wall at rest asks beside nowInput (#815, rest-state.ts). */
  restFacts(): RestFacts {
    return { items: this._household, bins: this.binHolos, urgent: this._alerts.filter((a) => SAFETY_ALERTS.has(a.kind)).map(alertKey) };
  }

  /** The phone view's house check begins or ends (#493): the glass cards rest meanwhile. */
  quietCards(on: boolean): void {
    this._cardsQuiet = on;
  }

  /** A place of the phone view's list (#493): a window or door seen from inside its room, else the device, else its room. */
  showNow(target: NowTarget): void {
    const b = this.building;
    const spot = target.opening && b ? this.openingSpot(b, target.opening) : null;
    if (spot) {
      const o = b!.floors.flatMap((f) => f.openings).find((x) => x.id === target.opening);
      this.openRoomOf(spot, o?.room_id ?? null);
      this.markThing(target.entity ?? target.opening!, spot);
      return;
    }
    if (target.entity) {
      const before = this.floorId;
      this.showEntity(target.entity);
      // an entity the plan does not know: on to its room
      if (this.findIndex?.some((it) => it.entity === target.entity) || this.floorId !== before) return;
    }
    if (target.floorId) this.jumpTo({ kind: "now", entity: target.entity ?? "", floorId: target.floorId, roomId: target.roomId ?? null });
  }

  /**
   * "Fly in from space" (#477, setting `flyin`, off by default): once per page load, the house view opens with a globe
   * that turns to the home's place (Home Assistant's location, no network call) and dives in while the camera comes
   * down onto the house. Never in the editor or the wall view, on the tablet level, in time travel, in the flat plan or
   * with reduced motion. `force`: the setting was just switched on, play it once now.
   */
  private maybeFlyIn(force = false): void {
    const v = this.viewer;
    const on = !!this.building?.settings.flyin;
    this.flyinWas = on;
    if (!v || !on || (!force && this.flownIn)) return;
    const cfg = this.hass?.config;
    const lat = cfg?.latitude;
    const lon = cfg?.longitude;
    if (
      !flyInAllowed({
        lat,
        lon,
        low: this._low,
        readOnly: this.ro,
        walkable: this.walkable !== false,
        plain: this.plan2d,
        paced: this.syncPace > 0,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      })
    )
      return;
    if (typeof lat === "number" && typeof lon === "number" && v.flyIn(lat, lon)) this.flownIn = true;
  }
  private flownIn = false;
  /** Whether "Fly in from space" was on at the last building update (undefined before the first one). */
  private flyinWas: boolean | undefined;

  /** Now – or, during time travel, the replayed moment. */
  private now(): number {
    return this.replay?.t ?? Date.now();
  }

  /** The time the clocks in the house show: the home's own, or the replayed moment. */
  private clockTime(hass: HomeAssistant): ClockTime {
    const p = clockParts({ now: new Date(this.now()), lang: "en", timeZone: hass.config?.time_zone });
    return { h: p.h, m: p.m, h12: uses12Hours(hass.locale, dateLanguage(hass) ?? "en") };
  }

  /** What the live parts of the pack items show; with a clock in the house its hands move on at every full minute. */
  private pushLive(v: NonNullable<typeof this.viewer>, hass: HomeAssistant, b: Building): void {
    const glowTints = new Map<string, GlowTint>();
    v.setLiveValues(liveValues(b.floors, hass.states, (id) => this.furnitureLinks.get(id)?.entity ?? null, glowTints, this.printers?.reels, this.clockTime(hass)), glowTints);
    clearTimeout(this.handsTimer);
    this.handsTimer = undefined;
    if (this.replay || !b.floors.some((f) => f.furniture.some((i) => i.type.startsWith("pack:") && packItem(i.type)?.parts.some((p) => p.hand || p.digit)))) return;
    this.handsTimer = setTimeout(() => {
      if (this.viewer && this.hass && this.building && this.isConnected) this.pushLive(this.viewer, this.hass, this.building);
    }, 60_050 - (Date.now() % 60_000));
  }

  /** Read-only: the past is shown (time travel), nothing may be switched. */
  private get ro(): boolean {
    return !!this.replay;
  }

  /** Nothing may be switched: the past is shown, or the card only looks (#553). Its controls stay away. */
  private get locked(): boolean {
    return this.ro || this.viewOnly;
  }

  /** Time travel: what the view shows and how it is linked, for the history to fetch and the events. */
  historyEntities(): HistorySpec {
    const b = this.building;
    const hass = this.hass;
    if (!b || !hass) return { entities: [], openings: [], furniture: [], low: this._low };
    const fresh = !this.openingLinks || this.linkedRegistry !== hass.entities;
    const openings = fresh ? openingEntities(hass, b.floors) : this.openingLinks!;
    const furniture = fresh ? furnitureEntities(hass, b.floors) : this.furnitureLinks;
    // the room sensors and the warnings always: the heatmap and the warnings can be switched on while travelling
    const warnings = alertEntities(alertSources(hass, b, this.weatherEntityId));
    const entities = watchedEntities(hass, b, { openings, furniture, heat: true, warnings, weatherEntityId: this.weatherEntityId });
    // Cars: the cars' own trackers (home or away only); a person's tracker is never one of them
    // (the people and trackers a show/hide rule follows are asked for in the request itself, #394)
    const cars = b.floors.flatMap((fl) =>
      fl.furniture
        .filter((f) => f.type === "parking" || (isLinkedCar(f) && !!f.car))
        .flatMap((f) => [typeof f.entity === "string" ? f.entity : null, isLinkedCar(f) ? carEntities(hass, f).tracker : null])
        .filter((id): id is string => !!id && id.startsWith("device_tracker.")),
    );
    return { entities, openings: [...openings], furniture: [...furniture], low: this._low, cars, energy: true, auto: true };
  }

  /** Time travel: a tap shows the device's state at the replayed moment ("on · 60 % · since 07:42"). */
  private showInfo(entity: string, x: number, y: number): void {
    this.closeWindows();
    this._info = { entity, x, y };
    clearTimeout(this.infoTimer);
    this.infoTimer = setTimeout(() => (this._info = null), 4000);
  }

  private renderInfo() {
    const i = this._info;
    if (!i || !this.hass) return nothing;
    const hass = this.hass;
    const st = hass.states[i.entity];
    const text = stateText(hass, st);
    const on = kindOf(i.entity) === "light" && st?.state === "on" && text.endsWith("%") ? `${translate(hass, "state_on")} · ${text}` : text;
    const since = st?.last_changed ? translate(hass, "tt_since", { time: trailTime(hass, Date.parse(st.last_changed)) }) : "";
    return html`<div class="fp3d-swipe fp3d-info" style="left:${i.x}px;top:${i.y}px">
      <span>${entityName(hass, i.entity)}</span>
      <b>${since ? `${on} · ${since}` : on}</b>
    </div>`;
  }

  /**
   * Kamera-Cockpit: a pin in front of every camera for each detection its sensors report right now
   * (a person, a vehicle, an animal, motion – Frigate, UniFi Protect, Reolink and the like), with the time.
   */
  /** Detection sensors this page has seen on (only those linger after dropping back, #299). */
  private readonly detectSeenOn = new Set<string>();

  private detectionPins(hass: HomeAssistant, markers: DeviceMarker[]) {
    const out: (DeviceMarker & { pin: boolean })[] = [];
    // cameras whose detection pins are switched off: only the camera turns red (#267)
    const quiet = new Set(this.building?.floors.flatMap((f) => f.placements.filter((p) => p.detect_pins === false).map((p) => p.entity_id)) ?? []);
    for (const cam of markers) {
      if (!cam.model?.startsWith("camera") || quiet.has(cam.id)) continue;
      // a detection stays as a pin for two minutes after the sensor dropped back (Reolink and the like hold it
      // only for seconds), with the time it was seen – only one this page saw on: after a restart every sensor
      // comes back off with a fresh change time, which is no detection (#299)
      const now = this.now();
      const active = cameraMotionSensors(hass, cam.id).filter((id) => {
        const st = hass.states[id];
        if (!st) return false;
        if (st.state === "on") {
          this.detectSeenOn.add(id);
          return true;
        }
        return st.state === "off" && this.detectSeenOn.has(id) && !!st.last_changed && now - Date.parse(st.last_changed) < DETECT_LINGER_MS;
      });
      // one pin per kind (a person and a car at the same time), the plain motion only when nothing else is seen
      const kinds = new Map<string, string>();
      for (const id of active) {
        const kind = detectionKind(hass, id);
        if (!kinds.has(kind)) kinds.set(kind, id);
      }
      if (kinds.size > 1) kinds.delete("motion");
      const a = ((cam.rotation ?? 0) * Math.PI) / 180;
      const dir: [number, number] = [-Math.sin(a), Math.cos(a)];
      const dome = cam.model === "camera_ceiling";
      let n = 0;
      for (const [kind, id] of kinds) {
        const st = hass.states[id];
        const since = st?.last_changed ? trailTime(hass, Date.parse(st.last_changed)) : "";
        out.push({
          id: `detect:${id}`,
          floorId: cam.floorId,
          roomId: cam.roomId,
          x: cam.x + (dome ? 0 : dir[0] * 1.1),
          z: cam.z + (dome ? 0 : dir[1] * 1.1),
          y: 1.4 + 0.4 * n++,
          icon: DETECT_ICONS[kind] ?? DETECT_ICONS.motion,
          name: entityName(hass, id),
          text: `${translate(hass, `detect_${kind}` as I18nKey)}${since ? ` · ${since}` : ""}`,
          active: true,
          unavailable: false,
          glow: null,
          pin: true,
        });
      }
    }
    return out;
  }

  /** Energy: today's gas and water use (meter unit), fetched every five minutes. */
  private declare _meters: MeterUse | null;
  private meterKey = "";
  private meterTimer?: ReturnType<typeof setInterval>;
  /** Asks for them again: a page that opened behind another one has none yet. */
  private askMeters?: () => Promise<void>;

  private watchMeters(gas: string | null, water: string | null): void {
    const ids = [gas, water].filter((x): x is string => !!x);
    const key = this.replay ? "" : ids.join(",");
    if (key === this.meterKey) return;
    this.meterKey = key;
    clearInterval(this.meterTimer);
    this.meterTimer = undefined;
    if (!key) {
      this._meters = null;
      return;
    }
    const fetch = async () => {
      if (!this.hass || document.hidden) return;
      const got = await fetchTodayChange(this.hass, ids);
      if (this.meterKey !== key || !got) return;
      this._meters = { gas: gas ? (got.get(gas) ?? null) : null, water: water ? (got.get(water) ?? null) : null };
      // the power flow says it too
      if (this.flowUp) this.syncDevices(true);
    };
    this.askMeters = fetch;
    void fetch();
    this.meterTimer = setInterval(() => void fetch(), 300000);
  }

  /**
   * Existing sensors (#323): today's cost (net of export earnings), fetched every five minutes, and again (at most once
   * a minute) when a cost sensor's state changes or one comes or goes.
   */
  private declare _costs: { net: boolean; value: string } | null;
  private costKey = "";
  private costLive = "";
  private costAt = 0;
  private costTimer?: ReturnType<typeof setInterval>;
  private costFetch: (() => Promise<void>) | null = null;

  private watchCosts(energy: EnergySettings | null): void {
    const ids = energy ? [...(energy.cost_sensors ?? []), ...(energy.earning_sensors ?? [])] : [];
    const key = this.replay || !energy ? "" : JSON.stringify([energy.cost_sensors ?? [], energy.earning_sensors ?? []]);
    const live = ids.map((id) => this.hass?.states[id]?.state ?? "").join("|");
    if (key === this.costKey) {
      if (key && live !== this.costLive && (this._costs === null || Date.now() - this.costAt >= 60000)) void this.costFetch?.();
      return;
    }
    this.costKey = key;
    clearInterval(this.costTimer);
    this.costTimer = undefined;
    this.costFetch = null;
    this._costs = null;
    if (!key || !energy) return;
    const fetch = async () => {
      if (!this.hass || document.hidden) return;
      this.costAt = Date.now();
      this.costLive = ids.map((id) => this.hass?.states[id]?.state ?? "").join("|");
      const { fetchCostsToday, costTile } = await import("../energy-rates.ts");
      const got = this.hass ? await fetchCostsToday(this.hass, energy) : null;
      if (this.costKey === key) this._costs = got ? costTile(this.hass, got) : null;
    };
    this.costFetch = fetch;
    void fetch();
    this.costTimer = setInterval(() => void fetch(), 300000);
  }

  /** Today's kWh at the wire ends (#29): fetched every five minutes while the cables show, by power sensor. */
  private declare _cheap: boolean | null;
  private declare _wireKwh: Map<string, number> | null;
  /** How many of the viewer's anchors are glass cards; the power flow's points follow them. */
  private holoCount = 0;
  private wireKey = "";
  private wireTimer?: ReturnType<typeof setInterval>;

  private watchWireKwh(wires: readonly WireEnd[]): void {
    const key = this.replay ? "" : wires.map((w) => `${w.key}=${w.energy ?? ""}`).join(",");
    if (key === this.wireKey) return;
    this.wireKey = key;
    clearInterval(this.wireTimer);
    this.wireTimer = undefined;
    if (!key) {
      this._wireKwh = null;
      return;
    }
    // the first look always (a page opened in the background shows them once it comes up), then while it is seen
    const fetch = async (always = false) => {
      if (!this.hass || (document.hidden && !always)) return;
      const got = await fetchTodayKwh(this.hass, wires);
      if (this.wireKey === key && got) this._wireKwh = got;
    };
    void fetch(true);
    this.wireTimer = setInterval(() => void fetch(), 300000);
  }

  /** The power flow has the house (#871): switched on, with a board to start at and power to show. */
  private flowUp = false;
  private declare _flow: Pick<FlowScene, "gap" | "points" | "rows" | "unset" | "live"> | null;
  /** It was opened here: Back closes it. */
  private declare _flowBack: boolean;
  private flowLayer: Fp3dFlowLayer | null = null;
  private flowNames: readonly DashboardDevice[] | null = null;
  /** The viewer that has its cables' layer. */
  private flowViewer: unknown = null;

  private syncFlow(input: FlowInputs): FlowScene | null {
    const v = this.viewer!;
    v.setFlowQuiet(this.flowUp);
    let flow: FlowScene | null = null;
    if (this.flowsOpen()) {
      if (flowKit) flow = flowKit.flowScene(input);
      if (!flowKit || (this.flowUp && this.flowViewer !== v)) void this.bringFlow(v);
    }
    const said = flow && { gap: flow.gap, points: flow.points, rows: flow.rows, unset: flow.unset, live: flow.live };
    if (JSON.stringify(said) !== JSON.stringify(this._flow)) this._flow = said;
    return flow?.gap ? null : flow;
  }

  /** Its code and its cables' layer, and the names of the Energy dashboard. */
  private async bringFlow(v: NonNullable<typeof this.viewer>): Promise<void> {
    if (this.flowViewer === v) return;
    this.flowViewer = v;
    try {
      const [mod] = await Promise.all([this.plan2d ? null : load3d(), loadFlow()]);
      // (a task each: the screen answers in between)
      const breath = () => new Promise((ok) => setTimeout(ok));
      const names = this.flowNames || !this.rawHass ? null : flowKit!.dashboardDevices(this.rawHass);
      if (mod && v === this.viewer) v.attachFlowCables(new flowKit!.FlowCables(mod.funLib));
      await breath();
      // the ways of the cables are kept for the plan: found in a task of their own, the pass over the house has them ready
      if (this.powerNow && this.flowsOpen()) flowKit!.flowScene(this.powerNow);
      await breath();
      this.syncDevices(true);
      if (!names) return;
      this.flowNames = await names;
      if (!this.flowNames?.length) return;
      await breath();
      this.syncDevices(true);
    } catch (err) {
      this.flowViewer = null;
      console.error("Home 3D: the power flow failed to load", err);
    }
  }

  /** Switched on, and nothing else has the house (a walk, the screen at rest). */
  private flowsOpen(): boolean {
    return this.flowsShown() && !this.dimmed && !this._walk && !this.furnish;
  }

  /** An open floor on which no power is seen to run. */
  private flowNone(): boolean {
    const f = this._flow;
    return !!f && !f.gap && !!this.floorId && !this.roomId && !f.live.includes(this.floorId);
  }

  private readonly cableLines = () => this.viewer?.flowLines() ?? [];

  private renderFlow() {
    if (!this.flowUp || !this._flow || this._flow.gap) return nothing;
    return html`<h3d-flow-layer .hass=${this.hass} .points=${this._flow.points} .floorId=${this.floorId} .roomId=${this.roomId} .kwh=${this._wireKwh} .over=${this.overView} .cables=${this.cableLines} ?plan=${!!this.plan2d} @flow-power=${() => (this._energySheet = true)} @flow-user=${(e: CustomEvent<{ id: string; floorId: string; roomId: string | null }>) => this.showNow({ entity: e.detail.id, floorId: e.detail.floorId, roomId: e.detail.roomId })}></h3d-flow-layer>`;
  }

  /**
   * The pipes of every pool – drawn for everyone; what flows in them (blue, warm after a heating heat pump, brown to
   * the waste drain) a module says (pool module), without one they rest.
   */
  private poolPipes(b: Building): { flows: PipePiece[]; tubes: PipeTube[] } {
    const out: PipePiece[] = [];
    const tubes: PipeTube[] = [];
    const flowing = new Map(this.scene.filter((p): p is Extract<ScenePiece, { kind: "pipeflow" }> => p.kind === "pipeflow").map((p) => [p.areaId, p.flows]));
    for (const { floor, area } of poolAreas(b.floors)) {
      const links = area.pool!;
      if (!links.pipes?.length && !links.joints?.length) continue;
      const ports = links.ports ?? [];
      const flows = new Map(Object.entries(flowing.get(area.id) ?? {}));
      const nodeAt = poolNodeAt(b, floor, area);
      // pipes at the bottom drain run under the pool's floor
      const shape = (path: P3[], p: PoolPipe) => underBasin(path, p, area, floor);
      out.push(...pipePieces(links.pipes ?? [], flows, nodeAt, shape));
      // inlet nozzles: a short spout from the wall into the pool, glowing in the water's colour while water flows
      for (const q of ports) {
        if (q.kind !== "inlet") continue;
        const at = nodeAt(`port:${q.id}`);
        const n = at && poolWallNormal(area, [at.x, at.z]);
        if (!at || !n) continue;
        const feed = (links.pipes ?? []).find((pp) => pp.to === `port:${q.id}`);
        const f = feed ? flows.get(feed.id) : undefined;
        tubes.push({ floorId: floor.id, points: [[at.x + n[0] * 0.03, at.y, at.z + n[1] * 0.03], [at.x - n[0] * 0.09, at.y, at.z - n[1] * 0.09]], radius: 0.035, water: f?.active ? f.color : null, fittings: [] });
      }
      // holes through a wall or the floor: a sleeve from the inside to the outside
      for (const j of links.joints ?? []) {
        if (j.kind !== "wall" && j.kind !== "floor") continue;
        const a = nodeAt(`joint:${j.id}:inside`)!;
        const o = nodeAt(`joint:${j.id}:outside`)!;
        const top = j.kind === "floor" ? 0.03 : a.y;
        tubes.push({ floorId: floor.id, points: [[a.x, top, a.z], [o.x, o.y, o.z]], radius: 0.05, water: null, fittings: [] });
      }
      for (const p of links.pipes ?? []) {
        const points = underBasin(pipePath(p, nodeAt), p, area, floor);
        if (points.length < 2) continue;
        const flow = flows.get(p.id);
        const fittings: PipeTube["fittings"] = [];
        // sleeves where the pipe meets a device or a T-piece
        const len = pathLength(points);
        for (const [node, at] of [
          [p.from, 0.04],
          [p.to, len - 0.04],
        ] as const) {
          const q = node.startsWith("dev:") || node.startsWith("joint:") ? pointAlong(points, at) : null;
          if (q) fittings.push({ kind: "sleeve", p: q.p, dir: q.dir });
        }
        for (const ft of p.fittings ?? []) {
          const q = pointAlong(points, ft.at);
          if (q) fittings.push({ kind: ft.kind, p: q.p, dir: q.dir, open: ft.open !== false });
        }
        tubes.push({ floorId: p.floor_id, points, radius: 0.025, water: flow?.active ? (flow.color ?? PIPE_IDLE) : null, fittings });
      }
    }
    return { flows: out, tubes };
  }

  /** Fetch today's solar statistics every five minutes while there are sensors to watch (none: the curve goes). */
  private watchSolarDay(ids: string[]): void {
    const r = this.replay;
    if (r) {
      // time travel: the replayed day's statistics up to the replayed moment (no fetching)
      clearInterval(this.holoTimer);
      this.holoTimer = undefined;
      const key = `tt|${ids.join(",")}|${Math.floor(r.t / 300000)}`;
      if (key === this.holoIds) return;
      this.holoIds = key;
      this._rows = ids.length ? r.stats(ids, new Date(r.t).setHours(0, 0, 0, 0), r.t + 1) : null;
      return;
    }
    const key = ids.join(",");
    if (key === this.holoIds) return;
    this.holoIds = key;
    clearInterval(this.holoTimer);
    this.holoTimer = undefined;
    if (!ids.length) {
      this._rows = null;
      return;
    }
    const fetch = async () => {
      if (!this.hass || document.hidden) return;
      this.holoFetched = Date.now();
      const rows = await fetchSolarRows(this.hass, ids);
      if (this.holoIds === key) this._rows = rows;
    };
    void fetch();
    // every five minutes, and at once when a wall tablet's screen comes back on after a longer pause
    this.holoTimer = setInterval(() => void fetch(), 300000);
    this.holoRefetch = () => {
      if (Date.now() - this.holoFetched > 300000) void fetch();
    };
  }

  /** A device's card stays away while its device draws less than this (#244). */
  get minCardWatts(): number {
    return (this.building?.settings.roof.hologram ?? DEFAULT_HOLOGRAM).device_min_w ?? 0;
  }

  /**
   * Energy: the glass holograms – the house's balance on the main field and one card per further
   * plant (house view), and the device cards (house and floor view). The viewer hides every card whose
   * anchor is not in view, so every card renders, in the anchors' order.
   */
  private renderHologram() {
    const cards = this.holoTemplates();
    return this._menu || this._zoom ? cards.map((c, i) => (this.restsFor(this._holos[i]!) ? nothing : c)) : cards;
  }

  /** The card of the device whose sheet is open rests (#809): the sheet says all of it, the ring shows where it is. */
  private restsFor(card: HoloCard): boolean {
    const id = this._menu?.entity ?? (this._zoom?.startsWith("tv|") ? this._zoom.slice(3) : null);
    if (!id) return false;
    if (card.media) return card.media.ids.includes(id) || !!this.tvOf.get(id)?.ids.includes(card.media.id);
    if (card.printer) return card.printer.id === (this._menu?.printer ?? this.printers?.taps.get(id)?.item);
    if (card.car) return card.car.spot === this._menu?.car;
    if (card.kind !== "device") return false;
    return card.rule === `p:${id}` || !!this.building?.floors.some((f) => f.furniture.some((it) => it.entity === id && card.rule === `f:${it.id}`));
  }

  private holoTemplates() {
    const e = this._energy;
    // the household tags (bins, post, a thirsty plant) are no energy holograms: they show on their own
    // so are the rack cards (#120): they have their own switch in the dashboard card
    // (the Cards list switches them with the others, #671)
    const racks = this.holoVisible() || (this.holograms === false && !this.viewButtons);
    const tagsOnly = () => this._holos.map((card, i) => (card.kind === "bin" ? this.renderBinCard(card, i) : card.media?.asked ? this.renderMediaCard(card, i) : card.kind === "rack" && racks ? this.renderRackCard(card, i) : nothing));
    // the editor keeps the energy bar off but asks for the holograms in its energy tool
    if (this.flowUp) return this._holos.map((card, i) => (card.media?.asked ? this.renderMediaCard(card, i) : nothing));
    if (!this.cardsOn()) return tagsOnly();
    // in an opened room the energy and device cards come only when switched on ("Device cards in an opened room"); the
    // cards of its TV, speakers, printer and car always (#484, #774)
    if (this.roomId && !(this.building?.settings.roof.hologram ?? DEFAULT_HOLOGRAM).device_room) {
      return this._holos.map((card, i) => (card.kind === "media" ? this.renderMediaCard(card, i) : card.kind === "bin" ? this.renderBinCard(card, i) : card.kind === "rack" ? this.renderRackCard(card, i) : card.kind === "printer" ? this.renderPrinterCard(card, i) : card.kind === "car" ? this.renderCarCard(card, i) : nothing));
    }
    // the plants' cards belong to the house view – with a single floor that floor is the house view (#255)
    const house = this.floorId === null || (this.building?.floors.length ?? 0) <= 1;
    const plants = !!e && (e.solar !== null || e.grid !== null || e.battery !== null) && house;
    return this._holos.map((card, i) => (card.kind === "bin" ? this.renderBinCard(card, i) : plants || !/^(main|plant)$/.test(card.kind) ? this.cardBody(card, i) : nothing));
  }

  /** A glass card by its kind; the zoom view (#541) draws the very same card (zoomDraw), larger. */
  private cardBody(card: HoloCard, i: number) {
    const k = card.kind;
    const e = this._energy;
    return k === "printer" ? this.renderPrinterCard(card, i) : k === "module" ? this.renderModuleCard(card, i) : k === "rack" ? this.renderRackCard(card, i) : k === "car" ? this.renderCarCard(card, i) : k === "media" ? this.renderMediaCard(card, i) : k === "device" ? this.renderDeviceCard(card, i) : e && k !== "bin" ? this.renderHoloCard(card, i, e) : nothing;
  }

  /** True while a card is drawn for the zoom view (#541): it shows unfolded and in full, without its zoom button. */
  private zoomDraw = false;

  /** How big a card is drawn (#763): in the large view with every detail. */
  private sizeOf(card: HoloCard): CardSize {
    return this.zoomDraw ? 2 : card.media?.tv ? 1 : this._phoneStage ? 0 : this.cardSizes.of(card.kind, zoomKey(card));
  }

  /** Small in the house, or as usual again (the large view's button): kept on this device. */
  sizeStep(card: HoloCard): void {
    this.cardSizes.set(card.kind, zoomKey(card), nextSize(this.cardSizes.of(card.kind, zoomKey(card))));
    this.watchRackSpark();
    this.requestUpdate();
  }

  /**
   * The head of every card: its name (a button for the keyboard: a click anywhere on the card does the same,
   * view-cards.ts), what it does now, and the card's own buttons. `say`: what a screen reader hears instead.
   */
  private head(card: HoloCard, sign: string, live: unknown, say = "") {
    const text = html`<span title=${card.name}>${sign} ${card.name}</span>${live}`;
    return html`<div class="fp3d-holo-head">${this.zoomDraw ? html`<span class="fp3d-holo-htext">${text}</span>` : html`<button class="fp3d-holo-htext" aria-label=${say || nothing}>${text}</button>`}${this.cardBtns(card)}</div>`;
  }

  /** A card's own buttons in the house: close, and for a mouse where it is. A click anywhere else opens it large (#799). */
  private cardBtns(card: HoloCard) {
    return this.zoomDraw ? nothing : html`${this.locateBtn(card)}${this.closeBtn(card)}`;
  }

  /** Under the card in its large view: where it is, small in the house, hide. */
  private zoomFoot(card: HoloCard) {
    const t = (k: I18nKey) => translate(this.hass, k);
    const small = this.cardSizes.of(card.kind, zoomKey(card)) === 0;
    return html`<div slot="foot" class="fp3d-zoom-foot">
      ${this.placed(card) ? html`<button class="fp3d-chip" @click=${() => (this.zoomTo(null), this.locate(card))}>${t("holo_locate")}</button>` : nothing}
      <button class="fp3d-chip" aria-pressed=${small ? "true" : "false"} @click=${() => this.sizeStep(card)}>${t("card_small")}</button>
      ${this.ro ? nothing : html`<button class="fp3d-chip" @click=${() => (this.zoomTo(null), this.setCards([hideKey(card)], false))}>${t("room_hide")}</button>`}
    </div>`;
  }

  /** A card's close button (#670); a card of the past (time travel) or of a read-only view keeps none. */
  private closeBtn(card: HoloCard) {
    if (this.ro) return nothing;
    const t = translate(this.hass, "card_close");
    const stop = (e: Event) => e.stopPropagation();
    return html`<button class="fp3d-holo-hide fp3d-holo-close" title=${t} aria-label=${`${card.name}: ${t}`} @click=${(e: Event) => (stop(e), this.setCards([hideKey(card)], false))}>${uiIcon("x")}</button>`;
  }

  /** ✕ on a card that hangs there by itself (view-cards.ts). */
  hideCard(index: number): void {
    const card = this._holos[index];
    if (card) this.setCards([hideKey(card)], false);
  }

  /** What all players of a TV say together (view-cards.ts); null until the cards are there. */
  private told(hass: HomeAssistant, g: TvGroup): ReturnType<NonNullable<typeof this.cards>["told"]> | null {
    return this.cards?.told?.(hass, g) ?? null;
  }

  look(): void {
    if (this.hass) this.syncDevices(true);
    this.requestUpdate();
  }

  /** The TV on or off, by the button on its card. */
  tvPower(id: string): void {
    this.withTv((m) => m.pressPower(this.tvArgs(), id));
  }

  /** Closes or opens floating cards on this device, by hideKey (#670). */
  private setCards(keys: readonly string[], on: boolean): void {
    const was = JSON.stringify([...this.tvHidden]);
    // a TV's card may have been closed under the name of another of its players
    for (const k of keys) for (const id of (on && this.tvOf.get(k)?.ids) || [k]) on ? this.tvHidden.delete(id) : this.tvHidden.add(id);
    if (JSON.stringify([...this.tvHidden]) !== was) writeCardKeys("tv_hidden", this.tvHidden);
    if (this.hass) this.syncDevices(true);
  }

  /** Whether the item or the placed device has a card that always shows (#842). */
  private keptCard(item: string | undefined | null, id: string): boolean {
    const a = this.cardsAlways;
    if (!a.size) return false;
    const tv = this.tvOf.get(id);
    return a.has(tv ? this.tvKey(tv) : (this.pairOf.get(id)?.ids[0] ?? id)) || (!!item && (a.has(`printer:${item}`) || a.has(`card:car|f:${item}`)));
  }

  /** When one card of the Cards list shows (#671, #842). While all cards are off, the one chosen comes alone. */
  private onCardWhen({ key, when }: { key: string; when: CardWhen }): void {
    const on = when !== "never";
    if (on && !this.holoVisible()) {
      this.setCards(this._cardList.map((c) => c.key).filter((k) => k !== key), false);
      this.setHolos(true);
    }
    const was = JSON.stringify([...this.cardsAlways]);
    if (when === "always") this.cardsAlways.add(key);
    else for (const k of this.tvOf.get(key)?.ids ?? [key]) this.cardsAlways.delete(k);
    if (JSON.stringify([...this.cardsAlways]) !== was) writeCardKeys("cards_always", this.cardsAlways);
    this.setCards([key], on);
  }

  /** All floating cards on (the closed ones too) or off (#671). */
  private setAllCards(on: boolean): void {
    if (on) this.setCards([...this.tvHidden], true);
    this.setHolos(on);
  }

  /** The cards of the list as they show: with all of them off none is on. */
  private shownCards(): CardRow[] {
    return this.holoVisible() ? this._cardList : this._cardList.map((c) => ({ ...c, on: false, when: "never" as const }));
  }

  /** The Cards button of a dashboard card's energy row opens and closes the list (#671); the panel has it in its menu. */
  toggleCardsMenu(): void {
    this._cardsMenu = !this._cardsMenu;
  }

  private renderCardsMenu() {
    if (!this._cardsMenu || !this._cardList.length) return nothing;
    need(loadCardsMenu);
    return html`<h3d-cards-menu
      .hass=${this.hass}
      .cards=${this.shownCards()}
      @card-when=${(e: CustomEvent<{ key: string; when: CardWhen }>) => this.onCardWhen(e.detail)}
      @cards-all=${(e: CustomEvent<boolean>) => this.setAllCards(e.detail)}
      @cards-close=${() => (this._cardsMenu = false)}
    ></h3d-cards-menu>`;
  }

  /** Where the device of each card in `_holos` stands (#665); null: on the roof or the whole house. */
  private holoSpots: ({ floorId: string; x: number; z: number; y: number } | null)[] = [];

  /** A card's "show where it is" button (#665): the camera flies to the card's device; not while walking, or for the house's own card. */
  private placed(card: HoloCard): boolean {
    return card.kind !== "main" && !this._walk && !!this.holoSpots[this._holos.indexOf(card)];
  }

  private locateBtn(card: HoloCard) {
    if (!this.placed(card)) return nothing;
    const t = translate(this.hass, "holo_locate");
    const stop = (e: Event) => e.stopPropagation();
    return html`<button class="fp3d-holo-hide fp3d-holo-locate" title=${t} aria-label=${`${card.name}: ${t}`} @click=${(e: Event) => (stop(e), this.locate(card))}><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg></button>`;
  }

  private locate(card: HoloCard): void {
    const spot = this.holoSpots[this._holos.indexOf(card)];
    const floor = this.building?.floors.find((f) => f.id === spot?.floorId);
    if (!spot || !floor) return;
    // the room that is open stays open when the device stands in it; no other room's panel opens for it
    const room = zonesOf(floor).find((r) => r.id === this.roomId);
    const roomId = room && pointInPolygon([spot.x, spot.z], room.points) ? room.id : null;
    this.goPlace(floor.id, roomId);
    // the card floats above its device: aim a little below it
    this.afterPlace(floor.id, roomId, () => this.viewer?.focus(floor.id, spot.x, spot.z, Math.max(0.2, spot.y - 0.35), null));
  }

  /** Opens a card in the zoom view (#541), or closes it (null); a card its rule hid meanwhile goes once it closes. */
  private zoomTo(card: HoloCard | null): void {
    if (card?.media) return this.cards ? this.cards.enlarge(card.media) : this.openDevice(card.media.id);
    this._zoom = card && zoomKey(card);
    if (!card) this._zoomSlot = null;
    if (card?.kind === "main") void this.loadSolarMore();
    this.watchRackSpark();
    // the held card's time starts again once the view closes (#543)
    if (!card) this.holdAgain();
    if (!card && this.hass) this.syncDevices(false, true);
  }

  /** The TV view (#764), from a list or the search, or by a click on a TV (`card`: its card first). Its own tap action goes first (#6), whichever of the TV's players has it. */
  openTv(id: string, card = false): void {
    this.withTv((m) => {
      const owner = m.tvOwners(this.tvArgs(), id).map((o) => this.ownerOf(o)).find((o) => gestureAction(o, "tap"));
      if (owner) this.runOwnAction(gestureAction(owner, "tap")!, owner);
      // a tap on the TV itself shows its card first (#833)
      else if (!card || !this.cards?.ask(id)) this._zoom = `tv|${id}`;
    });
  }

  /** The TVs of a room for its panel (#774), from the panel's own states: each once, with all its players in the plan. */
  roomTvs(hass: HomeAssistant, roomId: string): RoomTv[] {
    const b = this.building;
    if (!b) return [];
    const { tvs, rooms, best } = this.mediaPass(hass, b);
    return tvs.flatMap((g) => {
      const id = best.get(g);
      if (!id || rooms.get(g) !== roomId) return [];
      const now = this.tvNow(hass, id, g.ids);
      const told = this.told(hass, g);
      return [{ id, players: g.ids, name: this.tvName(hass, g), text: now.text, on: told ? told.on : now.active || tvRest(hass, id) > 1, ...(told?.turning ? { turning: told.turning } : {}) }];
    });
  }

  private withTv(run: (m: typeof import("./tv-view.ts")) => void): void {
    guardImport(import("./tv-view.ts")).then((m) => run((this.tv = m)), (err: unknown) => console.error("Home 3D: the TV view failed to load", err));
  }

  private tvArgs() {
    return { hass: this.hass, building: this.building, links: this.furnitureLinks, asks: this.asks, locked: this.locked, past: this.ro, now: this.now() };
  }

  /** The zoom view (#541): the card near full screen, drawn by the 3D view's own card code inside a lazy frame (card-zoom.ts). */
  private renderZoom() {
    if (this._zoom?.startsWith("tv|")) {
      const id = this._zoom.slice(3);
      return this.tv!.renderTv({ ...this.tvArgs(), at: this.whereIs(id), over: this.overView, from: this.growFrom }, id, () => this.zoomTo(null));
    }
    const i = this._zoom ? this._holos.findIndex((c) => zoomKey(c) === this._zoom) : -1;
    if (i < 0) return nothing;
    void import("./card-zoom.ts");
    this.zoomDraw = true;
    const body = this.cardBody(this._holos[i], i);
    const foot = this.zoomFoot(this._holos[i]);
    this.zoomDraw = false;
    return html`<h3d-card-zoom .hass=${this.hass} .label=${this._holos[i].name} @close=${() => this.zoomTo(null)}>${body}${foot}</h3d-card-zoom>`;
  }

  /** Household: a waste bin's small hologram – when it goes out, in the bin's colour. */
  private renderBinCard(card: HoloCard, index: number) {
    const b = card.bin!;
    // light text on a dark plate, the colour only as its edge (blue text on glass was hard to read)
    const one = b.lines.length === 1 ? b.lines[0] : null;
    const label = b.lines.map((l) => `${l.name}: ${l.when}`).join(", ");
    return html`<div class="fp3d-holo fp3d-holo-bin ${b.soon ? "" : "fp3d-holo-later"} ${one?.out ? "fp3d-holo-out" : ""} ${one ? "" : "fp3d-holo-multi"} ${this._low ? "fp3d-holo-plain" : ""} ${card.tag ? "" : "fp3d-holo-tap"}" data-holo=${index} hidden role="note" aria-label=${label} style="--bin:${b.lines[0].color}">
      ${b.icon
        ? html`<span class="fp3d-holo-sym" aria-hidden="true"
            ><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"
              ><path d=${b.icon === "mail" ? "M3.5 6.5h17v11h-17z M3.5 7l8.5 6.5L20.5 7" : "M12 21v-9 M12 12c0-4.5 3-7 8-7 0 4.5-3 7-8 7z M12 14.5c0-3.5-2.4-6-6.5-6 0 3.5 2.4 6 6.5 6z M8 21h8"} /></svg
          ></span>`
        : nothing}
      ${one
        ? html`<div class="fp3d-holo-body"><b>${one.when}</b><span>${one.name}</span></div>`
        : html`<div class="fp3d-holo-body fp3d-holo-lines">
            ${b.lines.map((l) => html`<div data-tag=${l.id ?? nothing} class="fp3d-holo-line ${l.soon ? "" : "fp3d-holo-line-later"} ${l.out ? "fp3d-holo-line-out" : ""}" style="--bin:${l.color}"><b>${l.when}</b><span>${l.name}</span></div>`)}
          </div>`}
    </div>`;
  }

  /** A tag tapped: what the bin, the mailbox or the plant under it knows. */
  tagTap(id: string, x: number, y: number): void {
    const f = this.building?.floors.flatMap((m) => m.furniture).find((m) => m.id === id);
    if (f) this.defaultTap(`hh:${(isLinkedMailbox(f) ? f.entity : f.moisture) ?? ""}#${id}`, x, y);
  }

  /** Cars: the car's card – charge as a bar in its colour, range, charging power, lock and climate buttons. */
  private renderCarCard(card: HoloCard, index: number) {
    const hass = this.hass;
    const t = (k: Parameters<typeof translate>[1]) => translate(hass, k);
    const c = card.car!;
    const open = this.sizeOf(card) > 0;
    const svc = (domain: string, service: string, id: string) => safeCall(hass, domain, service, { entity_id: id });
    const onOff = (id: string, on: boolean) => (id.startsWith("climate.") ? svc("climate", on ? "turn_on" : "turn_off", id) : svc("homeassistant", on ? "turn_on" : "turn_off", id));
    const lockTap = async () => {
      if (!c.lock) return;
      const isLock = c.lock.startsWith("lock.");
      if (c.locked) {
        if (!(await this.ask(t("car_unlock_confirm")))) return;
        if (isLock) svc("lock", "unlock", c.lock);
        else svc("homeassistant", "turn_off", c.lock);
      } else if (isLock) svc("lock", "lock", c.lock);
      else svc("homeassistant", "turn_on", c.lock);
    };
    const col = c.soc === null ? "#37e0ff" : c.soc >= 50 ? "#4dff80" : c.soc >= 20 ? "#ffcc40" : "#ff4d40";
    const lockable = !!c.lock && /^(lock|input_boolean|switch)\./.test(c.lock);
    const climable = !!c.climate && /^(climate|switch|input_boolean)\./.test(c.climate);
    return html`<svg class="fp3d-holo-link" data-holo=${index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
      <div class="fp3d-holo fp3d-holo-dev fp3d-holo-car ${open ? "" : "fp3d-holo-min"} ${this._low ? "fp3d-holo-plain" : ""}" data-holo=${index} hidden role="group" aria-label=${card.name}>
        <div class="fp3d-holo-sheen"></div>
        <div class="fp3d-holo-scan"></div>
        <div class="fp3d-holo-body">
          ${this.head(card, "🚗", html`<span class="fp3d-holo-live">${c.charging ? `⚡ ${t("car_charging_short")}` : c.locked === null ? "" : c.locked ? "🔒" : "🔓"}</span>`)}
          <div class="fp3d-holo-car-main">
            <b style="color:${col}">${c.soc !== null ? `${Math.round(c.soc)} %` : "–"}</b>
            <span>${c.range !== null ? `${formatNumber(hass, c.range, 0)} ${c.rangeUnit}` : ""}${c.charging && c.chargingW ? ` · ${formatPower(hass, c.chargingW)}` : ""}</span>
          </div>
          ${c.soc !== null ? html`<div class="fp3d-holo-car-bar"><i style="width:${Math.max(2, Math.min(100, c.soc))}%;background:${col}"></i></div>` : nothing}
          ${open && !this.locked && (lockable || climable || c.charge)
            ? html`<div class="fp3d-holo-media-controls fp3d-holo-car-controls">
                ${lockable ? html`<button title=${c.locked ? t("car_unlock_btn") : t("car_lock_btn")} @click=${lockTap}>${c.locked ? "🔒" : "🔓"}</button>` : nothing}
                ${climable ? html`<button class=${c.climateOn ? "fp3d-holo-on" : ""} title=${t("car_climate")} @click=${() => onOff(c.climate!, !c.climateOn)}>❄</button>` : nothing}
                ${c.charge ? html`<button class=${c.charging ? "fp3d-holo-on" : ""} title=${t("car_charging")} @click=${() => onOff(c.charge!, !c.charging)}>⚡</button>` : nothing}
              </div>`
            : nothing}
        </div>
      </div>`;
  }

  /** A module's glass card (the pool module: the pool), in the look of the house's own cards. */
  private renderModuleCard(card: HoloCard, index: number) {
    const m = card.module!;
    const open = this.sizeOf(card) > 0;
    const styled = (color?: string) => (color ? `color:${color}` : "");
    // the tablet level and narrow screens leave the minor parts out, unless asked for with "more" on the card (#452)
    const narrow = !this.zoomDraw && (this._low || this.clientWidth < 600);
    const compact = narrow && !this.moduleFull.has(m.id);
    const minors = narrow && [...(m.rows ?? []), ...(m.cells ?? []), ...(m.chain?.items ?? []), ...(m.spark ? [m.spark] : [])].some((x) => x.minor);
    const more = () => {
      if (this.moduleFull.has(m.id)) this.moduleFull.delete(m.id);
      else this.moduleFull.add(m.id);
      try {
        localStorage.setItem(MODULE_FULL_KEY, JSON.stringify([...this.moduleFull]));
      } catch {
        // private window: for this page only
      }
      this.requestUpdate();
    };
    const rows = majorOnly(m.rows, compact);
    const cells = majorOnly(m.cells, compact);
    const chain = m.chain ? majorOnly(m.chain.items, compact) : [];
    const spark = m.spark && m.spark.values.length > 1 && !(compact && m.spark.minor) ? m.spark : null;
    const wide = !!(m.chain || m.cells?.length || m.status);
    return html`<svg class="fp3d-holo-link" data-holo=${index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
      <div class="fp3d-holo fp3d-holo-dev fp3d-holo-mod ${wide ? "fp3d-holo-mod-wide" : ""} ${this.cardPing === m.id ? "fp3d-holo-ping" : ""} ${open ? "" : "fp3d-holo-min"} ${this._low ? "fp3d-holo-plain" : ""}" data-holo=${index} hidden role="group" aria-label=${m.title}>
        <div class="fp3d-holo-sheen"></div>
        <div class="fp3d-holo-scan"></div>
        <div class="fp3d-holo-body">
          ${this.head(card, m.icon, html`<span class="fp3d-holo-live" style=${styled(m.liveColor)}>${m.live ?? ""}</span>`)}
          ${m.status
            ? html`<div class="fp3d-holo-status" style=${m.status.color ? `--st:${m.status.color}` : ""}>
                ${m.status.icon ? html`<i>${m.status.icon}</i>` : nothing}<b>${m.status.text}</b>${m.status.since ? html`<span>${m.status.since}</span>` : nothing}
              </div>`
            : nothing}
          ${m.main
            ? html`<div class="fp3d-holo-car-main fp3d-holo-mod-main">
                <b style=${styled(m.main.color)}>${m.main.text}</b><span>${m.main.sub ?? ""}</span>
                ${m.main.side ? html`<em style=${styled(m.main.side.color)}><b>${m.main.side.text}</b>${m.main.side.sub ? html`<small>${m.main.side.sub}</small>` : nothing}</em>` : nothing}
              </div>`
            : nothing}
          ${open && chain.length
            ? html`<div class="fp3d-holo-chain">
                  ${chain.map((c, i) => html`${i ? html`<s>→</s>` : nothing}<div><small>${c.label}</small><b style=${styled(c.color)}>${c.value}</b></div>`)}
                </div>
                ${m.chain!.note ? html`<div class="fp3d-holo-chain-note" style=${styled(m.chain!.noteColor)}>${m.chain!.note}</div>` : nothing}`
            : nothing}
          ${open
            ? rows.map(
                (r) =>
                  html`<div class="fp3d-holo-mrow"><span>${r.label}</span><b style=${styled(r.color)}>${r.value}</b>${r.at !== undefined
                      ? r.fill
                        ? html`<i class="fp3d-holo-mrow-fill"><s style="width:${r.at}%;background:${r.color ?? "#37e0ff"}"></s></i>`
                        : html`<i><em style="left:${r.at}%;background:${r.color ?? "#37e0ff"};color:${r.color ?? "#37e0ff"}"></em></i>`
                      : html`<i class="fp3d-holo-mrow-none"></i>`}</div>`,
              )
            : nothing}
          ${open && cells.length ? html`<div class="fp3d-holo-cells">${cells.map((c) => html`<div><small>${c.label}</small><b style=${styled(c.color)}>${c.value}</b></div>`)}</div>` : nothing}
          ${open && m.hint ? html`<div class="fp3d-holo-hint" style=${m.hint.color ? `--hint:${m.hint.color}` : ""}>${m.hint.text}</div>` : nothing}
          ${open ? (m.lines ?? []).map((l) => html`<div class="fp3d-holo-mline">${l}</div>`) : nothing}
          ${open && spark ? html`${spark.label ? html`<div class="fp3d-holo-spark-label">${spark.label}</div>` : nothing}${sparkLine(spark.values, spark.color ?? "#ffb347")}` : nothing}
          ${open && m.chips?.length
            ? html`<div class="fp3d-holo-chips">
                ${m.chips.map(
                  (g) => html`<div class="fp3d-holo-mline">${g.title}</div>
                    <div class="fp3d-holo-chip-row">${g.items.map((c) => html`<button class=${c.on ? "fp3d-holo-on" : ""} title=${c.title ?? ""} @click=${() => c.onTap()}>${c.label}</button>`)}</div>`,
                )}
              </div>`
            : nothing}
          ${open && minors ? html`<button class="fp3d-holo-minor-btn" @click=${more}>${translate(this.hass, compact ? "holo_more" : "holo_less")}</button>` : nothing}
          ${open && !this.locked && m.buttons?.length
            ? html`<div class="fp3d-holo-media-controls fp3d-holo-car-controls">${m.buttons.map((bt) => html`<button class=${bt.on ? "fp3d-holo-on" : ""} title=${bt.title ?? ""} @click=${() => bt.onTap()}>${bt.label}</button>`)}</div>`
            : nothing}
        </div>
      </div>`;
  }

  /** A service call from a card was refused: Home Assistant shows the reason as a notice at the bottom. */
  private serviceFailed(service: string, err: unknown): void {
    const why = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : String(err);
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: `${service}: ${why}` }, bubbles: true, composed: true }));
  }

  /** Every media player of the plan in the order they get a card: furniture linked by hand (a wall speaker given the Echo Show), placed devices, furniture that found its player. */
  private mediaSpots(hass: HomeAssistant, b: Building, add: (floor: Floor, id: string, x: number, z: number, top: number, name: string, tvItem?: boolean, hostId?: string) => void): void {
    const furn = (floor: Floor, byHand: boolean) => {
      for (const f of floor.furniture) {
        if ((f.entity != null && f.entity !== "none") !== byHand) continue;
        const e = this.furnitureLinks?.get(f.id)?.entity;
        if (e && kindOf(e) === "media") add(floor, e, f.x, f.z, mountBase(floor, f) + f.h, f.name || entityName(hass, e), isMediaFurniture(f.type), f.id);
      }
    };
    for (const floor of b.floors) furn(floor, true);
    for (const floor of b.floors) for (const pl of floor.placements) if (kindOf(pl.entity_id) === "media") add(floor, pl.entity_id, pl.x, pl.z, pl.y ?? 1.1, pl.name || entityName(hass, pl.entity_id));
    for (const floor of b.floors) furn(floor, false);
  }

  /**
   * The TVs and players of the plan before their icons and cards are drawn (#356, #775): which TV a player is of, the
   * player that speaks for it (the best state), the room it is in, and who gives way to another's card.
   */
  private mediaPass(hass: HomeAssistant, b: Building): MediaPass {
    const tvs = tvGroups(hass, b.floors, this.furnitureLinks);
    const of = new Map(tvs.flatMap((g) => g.ids.map((id) => [id, g] as const)));
    this.tvOf = of;
    const list: MediaCandidate[] = [];
    const speakers: Speaker[] = [];
    const rules = new Map<string, string>();
    this.mediaSpots(hass, b, (floor, id, x, z, top, name, tvItem, hostId) => {
      const st = hass.states[id];
      if (!st || rules.has(id)) return;
      rules.set(id, hostId ? `f:${hostId}` : `p:${id}`);
      const g = of.get(id);
      if (g || tvItem) this.tvs.add(id);
      else speakers.push({ id, floorId: floor.id, room: roomAt(floor, x, z), x, z, top, name });
      const live = !isUnavailable(st);
      const rank = st.state === "playing" && live ? 5 : this.playerLive(hass, id) || this.mediaGraced(id, st.state) ? 4 : !this.ro && (this.mediaGrace.get(id)?.until ?? 0) > Date.now() ? 2 : g ? tvRest(hass, id) : +(!!tvItem && live);
      const fn = st.attributes.friendly_name;
      list.push({ id, floorId: floor.id, x, z, rank, ...(g ? { hostId: `tv${tvs.indexOf(g)}`, hostTv: true } : { name: typeof fn === "string" ? fn.trim().toLowerCase() : undefined }) });
    });
    const yields = losers(list);
    const best = new Map(list.filter((c) => of.has(c.id) && !yields.has(c.id)).map((c) => [of.get(c.id)!, c.id]));
    const rooms = new Map(
      tvs.map((g) => {
        // the players stand in the room; a flat TV's own middle may lie in the wall
        const at = [...g.pins, ...(g.item ? [g.item] : [])].map((p) => roomAt(g.floor, p.x, p.z));
        return [g, at.find((r) => r !== null) ?? null] as const;
      }),
    );
    const near = (a: MediaCandidate, b: MediaCandidate) => a.floorId === b.floorId && a.name === b.name && Math.hypot(a.x - b.x, a.z - b.z) <= GROUP_RADIUS;
    this.twinOf = new Map(list.filter((a) => yields.has(a.id) && a.name).flatMap((a) => list.filter((b) => !yields.has(b.id) && near(a, b)).map((b) => [a.id, b.id] as const)));
    this.pairOf = this.cards?.pairs(hass, speakers.filter((k) => !yields.has(k.id))) ?? new Map();
    return { tvs, of, best, rooms, yields, rules, pins: new Map(), pairs: this.pairOf };
  }

  /** Whether a tap brought the card that stands for this player (#833). */
  private askedFor(id: string): boolean {
    const one = (k: string) => this.twinOf.get(k) ?? k;
    const asked = this._asked && one(this._asked);
    return !!asked && (one(id) === asked || !!(this.tvOf.get(id) ?? this.pairOf.get(one(id)))?.ids.includes(asked));
  }

  /** A TV's one name, on its card, its icon and in its room (#800): the item's own, else that of its first player, never the kind of item. */
  private tvName(hass: HomeAssistant, g: TvGroup): string {
    const id = g.ids[0]!;
    return g.item?.name || g.pins.find((p) => p.entity_id === id)?.name || entityName(hass, id);
  }

  /** The key a TV's card is closed under on this device: one for all its players. */
  private tvKey(g: TvGroup): string {
    return g.ids.find((id) => this.tvHidden.has(id)) ?? g.ids.find((id) => this.cardsAlways.has(id)) ?? g.ids[0]!;
  }

  /** What a TV says for itself: what plays, on, off, or that nothing answers. */
  private tvNow(hass: HomeAssistant, id: string, ids: readonly string[] = [id]): { text: string; active: boolean; unavailable: boolean } {
    const g = this.tvOf.get(id);
    const told = g && this.told(hass, g);
    if (told) return { text: told.text, active: told.on, unavailable: told.away };
    const st = hass.states[id];
    const rest = tvRest(hass, id);
    // a music server's queue that waits says nothing about the TV
    const says = rest === 0 || rest > 1 || this.mediaCardUp(hass, id);
    return { text: says ? (rest > 1 && tvShows(hass, ids, id)) || stateText(hass, st) : translate(hass, "state_off"), active: says && isActive(st), unavailable: rest === 0 };
  }

  /**
   * One TV, one icon (#775): of the icons of a TV's players one stays and tells the TV's state; an icon set to
   * "always" by hand stays as it is. While furnishing each player keeps its own, to be moved.
   */
  private oneTvPin<M extends DeviceMarker & { fromFurniture?: boolean }>(hass: HomeAssistant, media: MediaPass, markers: M[]): M[] {
    if (this.furnish) return markers;
    const change = new Map<M, M>();
    for (const g of media.tvs) {
      const mine = markers.filter((m) => g.ids.includes(m.id));
      const id = media.best.get(g);
      if (!id || !mine.length) continue;
      const own = mine.filter((m) => m.show === "always");
      const rest = mine.filter((m) => m.show !== "always");
      // the TV's own player says it all by itself
      const pin = own.some((m) => !isWay(hass, m.id)) ? undefined : rest.filter((m) => m.show !== "never").sort((p, q) => +!!p.fromFurniture - +!!q.fromFurniture || g.ids.indexOf(p.id) - g.ids.indexOf(q.id))[0];
      // the title that plays, else whose TV it is: the app alone would not say that (#800)
      const now = this.tvNow(hass, id, g.ids);
      const name = this.tvName(hass, g);
      const told = this.told(hass, g);
      if (told ? told.on && !told.title && !told.turning : tvRest(hass, id) > 1.5 && !titleOf(hass.states[id])) now.text = name;
      for (const m of rest) change.set(m, m === pin ? { ...m, ...now, name } : { ...m, show: "never" });
      if (pin) media.pins.set(pin.id, { card: (this.cardsAlways.has(this.tvKey(g)) || this.mediaCardUp(hass, id)) && !this.tvHidden.has(this.tvKey(g)), rule: media.rules.get(id) });
    }
    return change.size ? markers.map((m) => change.get(m) ?? m) : markers;
  }

  /** The card of a TV or a speaker (media-card.ts, with the cards' chunk). */
  private renderMediaCard(card: HoloCard, index: number) {
    return this.cards?.media(card.media!, card.name, index) ?? nothing;
  }

  /** Racks (#120): the card of every rack with linked gear and something to show, hung over the rack's top. */
  private rackHolos(hass: HomeAssistant, b: Building): { anchor: Parameters<FloorplanViewer["setAnchors"]>[0][number]; card: HoloCard }[] {
    const out: { anchor: Parameters<FloorplanViewer["setAnchors"]>[0][number]; card: HoloCard }[] = [];
    if (!this.rackCards) return out;
    const size = (b.settings.roof.hologram ?? DEFAULT_HOLOGRAM).size * 0.7;
    for (const floor of b.floors)
      for (const f of floor.furniture) {
        const slots = f.rack?.slots;
        if (!slots?.length) continue;
        const values = rackCardValues(hass, slots, f.rack?.card?.metrics);
        if (!values.length) continue;
        const top = floor.elevation + mountBase(floor, f) + f.h;
        const names = Object.fromEntries(slots.map((s) => [s.id, s.name || furnitureName(hass, s.type)]));
        out.push({
          anchor: { p: [f.x, top + 0.15, f.z], floorId: floor.id, size, roof: false, views: "all", room: roomAt(floor, f.x, f.z) },
          card: { rule: `f:${f.id}`, kind: "rack", name: f.name || furnitureName(hass, f.type), w: null, dayIds: [], battery: null, rack: { id: f.id, values, names } },
        });
      }
    return out;
  }

  /**
   * The racks voice can answer about (#122): the card's values (the editor's pick), plus the hottest and the online
   * count even when the pick left them out. Computed per spoken sentence, not per frame.
   */
  private spokenRacks(hass: HomeAssistant, b: Building): SpokenRack[] {
    const out: SpokenRack[] = [];
    for (const floor of b.floors) {
      const zones = zonesOf(floor);
      for (const f of floor.furniture) {
        const slots = f.rack?.slots;
        if (!slots?.length) continue;
        const card = rackCardValues(hass, slots, f.rack?.card?.metrics);
        const extra = rackCardValues(hass, slots, [RACK_HOTTEST, RACK_ONLINE]).filter((x) => !card.some((c) => c.key === x.key));
        const zone = zones.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points));
        out.push({
          id: f.id,
          name: f.name || furnitureName(hass, f.type),
          room: zone?.name ?? "",
          names: Object.fromEntries(slots.map((s) => [s.id, s.name || furnitureName(hass, s.type)])),
          values: [...card, ...extra].map((x) => ({ key: x.key, kind: x.kind, slot: x.slot, label: this.rackValueLabel(x), text: this.rackValueText(x), value: x.value, of: x.of })),
        });
      }
    }
    return out;
  }

  /** The statistics the unfolded rack cards' sparklines need. */
  private rackSparkIds(): string[] {
    const ids = this._holos.filter((c) => c.rack && (this.sizeOf(c) > 0 || zoomKey(c) === this._zoom)).flatMap((c) => c.rack!.values.flatMap((v) => v.ids));
    return [...new Set(ids)];
  }

  /**
   * The rack cards' sparklines: fetched when a card unfolds and then at most every five minutes (on a Home Assistant
   * update), never per frame; time travel reads the replayed statistics.
   */
  private watchRackSpark(): void {
    const ids = this.rackSparkIds();
    const r = this.replay;
    const key = r ? `tt|${ids.join(",")}|${Math.floor(r.t / 300000)}` : ids.join(",");
    if (key === this.rackSparkKey && (r || Date.now() - this.rackSparkAt < 300000)) return;
    this.rackSparkKey = key;
    if (!ids.length) {
      this._rackRows = null;
      return;
    }
    if (r) {
      this._rackRows = r.stats(ids, r.t - RACK_SPARK_MS, r.t + 1);
      return;
    }
    if (!this.hass || globalThis.document?.hidden) return;
    this.rackSparkAt = Date.now();
    void fetchRackSpark(this.hass, ids, RACK_SPARK_MS).then((rows) => {
      if (this.rackSparkKey === key) this._rackRows = rows;
    });
  }

  /** A rack card value as text: "2/3" online, a runtime in minutes or hours, else the number with its unit. */
  private rackValueText(v: RackCardValue): string {
    const hass = this.hass;
    if (v.key === RACK_ONLINE) return v.text;
    if (v.value === null) return v.key === RACK_HOTTEST ? "–" : stateText(hass, hass.states[v.key]);
    if (v.kind === "runtime" && /^(s|min|h)$/.test(v.unit)) {
      const min = v.value * (v.unit === "s" ? 1 / 60 : v.unit === "h" ? 60 : 1);
      return min < 120 ? `${Math.round(min)} min` : `${formatNumber(hass, min / 60, 1)} h`;
    }
    const digits = Number.isInteger(v.value) ? 0 : Math.abs(v.value) < 10 ? 2 : 1;
    return `${formatNumber(hass, v.value, digits)}${v.unit ? ` ${v.unit}` : ""}`;
  }

  /** A rack card value's name: what it is ("Load", "Hottest") or, for anything else, the entity's own name. */
  private rackValueLabel(v: RackCardValue): string {
    const hass = this.hass;
    if (v.key === RACK_HOTTEST) return translate(hass, "rack_card_hottest");
    if (v.key === RACK_ONLINE) return translate(hass, "rack_card_online");
    return v.kind === "other" ? entityName(hass, v.key) : translate(hass, `rack_kind_${v.kind}` as I18nKey);
  }

  /**
   * Racks (#120): a rack's glass card, in the energy cards' look. Small it shows the devices online and the first few
   * values, else every value with the device it comes from and its sparkline (the last hours).
   */
  private renderRackCard(card: HoloCard, index: number) {
    const r = card.rack!;
    const open = this.sizeOf(card) > 0;
    const online = r.values.find((v) => v.key === RACK_ONLINE);
    const allOn = !!online && online.value === online.of;
    const values = r.values.filter((v) => v !== online);
    const spark = (v: RackCardValue) => {
      const series = rackSpark(this._rackRows, v);
      return series.length > 1 ? sparkLine(series, v.kind === "temperature" ? "#ffb86b" : v.kind === "battery" ? "#4dff80" : "#7fe8ff") : nothing;
    };
    return html`<svg class="fp3d-holo-link" data-holo=${index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
      <div class="fp3d-holo fp3d-holo-dev fp3d-holo-rack ${open ? "" : "fp3d-holo-min"} ${this._low ? "fp3d-holo-plain" : ""}" data-holo=${index} hidden role="group" aria-label=${card.name}>
        <div class="fp3d-holo-sheen"></div>
        <div class="fp3d-holo-scan"></div>
        <div class="fp3d-holo-body">
          ${this.head(card, "▤", online ? html`<span class="fp3d-holo-live" style="color:${allOn ? RACK_STATUS_COLOURS.online : RACK_STATUS_COLOURS.warning}" title=${this.rackValueLabel(online)}>● ${online.text}</span>` : nothing)}
          ${open
            ? html`<div class="fp3d-rack-card-grid">
                ${values.map(
                  (v) => html`<div class="fp3d-rack-card-row">
                    <span>${this.rackValueLabel(v)}${v.slot ? html`<small>${r.names[v.slot] ?? ""}</small>` : nothing}</span><b>${this.rackValueText(v)}</b>
                    ${spark(v)}
                  </div>`,
                )}
              </div>`
            : html`<div class="fp3d-holo-cells">${values.slice(0, 4).map((v) => html`<div><small>${this.rackValueLabel(v)}</small><b>${this.rackValueText(v)}</b></div>`)}</div>`}
        </div>
      </div>`;
  }

  /** A device's card: its power now, today's consumption and the day curve from its sensor's statistics. */
  private renderDeviceCard(card: HoloCard, index: number) {
    const hass = this.hass;
    const t = (k: Parameters<typeof translate>[1]) => translate(hass, k);
    const open = this.sizeOf(card) > 0;
    const day = this.dayOf(card);
    const curve = day && day.curve.length > 1 ? solarCurvePath(day.curve, day.peak) : null;
    return html`<svg class="fp3d-holo-link" data-holo=${index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
      <div class="fp3d-holo fp3d-holo-dev ${open ? "" : "fp3d-holo-min"} ${this._low ? "fp3d-holo-plain" : ""}" data-holo=${index} hidden role="group" aria-label=${card.name}>
      <div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
        ${this.head(card, "⚡", html`<span class="fp3d-holo-live">${this.replay ? "⏪" : `● ${t("holo_live")}`}</span>`, card.w === null ? "" : `${card.name}: ${formatPower(hass, card.w)}`)}
        <div class="fp3d-holo-big"><b>${formatPower(hass, card.w ?? 0)}</b><span>${t("holo_dev_now")}</span></div>
        ${open && day ? html`<div class="fp3d-holo-sub">${t("holo_today")} <b>${formatNumber(hass, day.kwh, 1)} kWh</b> · ${t("holo_peak")} <b>${formatPower(hass, day.peak)}</b></div>` : nothing}
        ${open && curve
          ? svg`<svg class="fp3d-holo-curve" viewBox="0 0 220 44" width="156" height="30">
              <defs><linearGradient id="fp3dHoloG${index}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7fe8ff" stop-opacity=".5"/><stop offset="1" stop-color="#7fe8ff" stop-opacity="0"/></linearGradient></defs>
              <path d="${curve.area}" fill="url(#fp3dHoloG${index})"/>
              <path d="${curve.line}" fill="none" stroke="#a8f0ff" stroke-width="2"/>
              <circle cx="${curve.endX}" cy="${curve.endY}" r="3.5" fill="#fff" stroke="#7fe8ff" stroke-width="2"/>
              <line x1="0" y1="43.5" x2="220" y2="43.5" stroke="rgba(160,240,255,.35)"/>
            </svg>`
          : nothing}
      </div>
    </div>`;
  }

  /**
   * A 3D printer's card (#426), made like the TV's and the car's: the lazy printer-card.ts element is that card, placed like the others. It follows Home
   * Assistant's states itself: the view does not redraw for a temperature.
   */
  private renderPrinterCard(card: HoloCard, index: number) {
    void import("./printer-card.ts");
    const p = card.printer!;
    const open = this.sizeOf(card) > 0;
    // the element draws its head later, when the large view is no longer being drawn
    const large = this.zoomDraw;
    const head = (sign: string, live: unknown) => {
      this.zoomDraw = large;
      const drawn = this.head(card, sign, live);
      this.zoomDraw = false;
      return drawn;
    };
    return html`<svg class="fp3d-holo-link" data-holo=${index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
      <h3d-printer-card
        class="fp3d-holo fp3d-holo-dev fp3d-holo-printer ${open ? "" : "fp3d-holo-min"} ${this._low ? "fp3d-holo-plain" : ""}"
        data-holo=${index}
        hidden
        role="group"
        aria-label=${card.name}
        .hass=${this.hass}
        .info=${p}
        .name=${card.name}
        ?open=${open}
        ?zoom=${large}
        .slotId=${large ? this._zoomSlot : null}
        .head=${head}
        @printer-camera=${(e: CustomEvent<string>) => openMoreInfo(this, e.detail)}
      ></h3d-printer-card>`;
  }

  /** Today's curve of a card from the fetched statistics of its sensors. */
  private dayOf(card: HoloCard) {
    if (!this._rows || !card.dayIds.length) return null;
    const rows = Object.fromEntries(card.dayIds.filter((id) => this._rows![id]).map((id) => [id, this._rows![id]]));
    return Object.keys(rows).length ? solarDayFromStats(rows, new Date(this.now()), Object.fromEntries(Object.keys(rows).map((id) => [id, this.hass?.states[id]?.attributes.unit_of_measurement as string | undefined]))) : null;
  }

  /** The energy dashboard's forecast and today's production and export, fetched when the solar card grows (cached). */
  async loadSolarMore(): Promise<void> {
    const hass = this.hass;
    if (!hass || this.replay || this.solarMoreLoading || (this._solarMore && Date.now() - this._solarMore.at < SOLAR_MORE_MS)) return;
    this.solarMoreLoading = true;
    try {
      const prefs = solarPrefsInfo(await hass.callWS<EnergyPrefs>({ type: "energy/get_prefs" }).catch(() => null));
      const ids = [...prefs.solar, ...prefs.export];
      const [forecast, change] = await Promise.all([
        prefs.forecast.length ? hass.callWS<SolarForecast>({ type: "energy/solar_forecast" }).catch(() => null) : null,
        ids.length ? fetchTodayChange(hass, ids) : null,
      ]);
      this._solarMore = { at: Date.now(), prefs, forecast, change };
    } finally {
      this.solarMoreLoading = false;
    }
  }

  /** What the grown solar card shows beyond the live figures: today's yield, the forecast and the extra rows. */
  private solarMore(day: SolarDay | null) {
    const m = this.replay ? null : this._solarMore;
    const sum = (ids: string[]) => (m?.change && ids.length ? ids.reduce((s, id) => s + (m.change!.get(id) ?? 0), 0) : null);
    const forecast = m ? forecastSplit(m.forecast, m.prefs.forecast, new Date(this.now())) : null;
    const produced = (m ? sum(m.prefs.solar) : null) ?? day?.kwh ?? null;
    return { forecast, produced, rows: solarMoreRows({ forecast, produced, exported: m ? sum(m.prefs.export) : null }) };
  }

  private renderHoloCard(card: HoloCard, index: number, e: EnergySummary) {
    const hass = this.hass;
    const t = (k: Parameters<typeof translate>[1]) => translate(hass, k);
    const day = this.dayOf(card);
    const main = card.kind === "main";
    const meters = main ? metersToday(hass, this.building, this._meters) : [];
    // the solar card in its third size (#144): what the energy dashboard adds
    const grown = main && this.sizeOf(card) === 2;
    if (grown) void this.loadSolarMore();
    const open = this.sizeOf(card) > 0;
    const more = grown && e.solar !== null ? this.solarMore(day) : null;
    // self-sufficiency right now (D590): without a grid reading it is unknown, not 100 %
    const autarky = main && e.grid !== null && e.consumption !== null && e.consumption > 0 ? Math.round(Math.min(100, Math.max(0, (1 - Math.max(0, e.grid) / e.consumption) * 100))) : null;
    const fcHours = more?.forecast?.hours ?? null;
    const peak = Math.max(day?.peak ?? 0, ...(fcHours ?? [0]));
    const curve = day && day.curve.length > 1 ? solarCurvePath(day.curve, peak) : null;
    const fcPath = fcHours && peak > 0 ? forecastCurvePath(fcHours, peak) : null;
    const nowAt = new Date(this.now());
    const nowX = ((nowAt.getHours() + nowAt.getMinutes() / 60) / 24) * 220;
    const big = main ? (e.solar ?? e.consumption ?? 0) : (card.w ?? 0);
    const bat = main ? (e.battery !== null || e.soc !== null ? { soc: e.soc, w: e.battery } : null) : card.battery;
    return html`<svg class="fp3d-holo-link" data-holo=${index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
      <div
        class="fp3d-holo ${main ? "fp3d-holo-main" : ""} ${open ? "" : "fp3d-holo-min"} ${grown ? "fp3d-holo-grown" : ""} ${this._low ? "fp3d-holo-plain" : ""}"
        data-holo=${index}
        hidden
        role="group"
        aria-label=${card.name}
      >
      <div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
        ${this.head(card, "☀", html`<span class="fp3d-holo-live">${this.replay ? "⏪" : `● ${t("holo_live")}`}</span>`, `${card.name}: ${formatPower(hass, big)}`)}
        <div class="fp3d-holo-big"><b>${formatPower(hass, big)}</b><span>${t(main && e.solar === null ? "holo_house_now" : "holo_pv_now")}</span></div>
        ${open
          ? html`${main && this._plants.length > 1
                ? html`<div class="fp3d-holo-plants">${this._plants.map((p) => html`<span>${p.name}</span><b>${formatPower(hass, p.w)}</b>`)}</div>`
                : nothing}
              ${day
                ? html`<div class="fp3d-holo-sub">${t("holo_today")} <b>${formatNumber(hass, day.kwh, 1)} kWh</b> · ${t("holo_peak")} <b>${formatPower(hass, day.peak)}</b></div>`
                : more?.produced != null
                  ? html`<div class="fp3d-holo-sub">${t("holo_today")} <b>${formatNumber(hass, more.produced, 1)} kWh</b></div>`
                  : nothing}
              ${curve || fcPath
                ? svg`<svg class="fp3d-holo-curve" viewBox="0 0 220 44" width="208" height="38">
                    <defs><linearGradient id="fp3dHoloG${index}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd75a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd75a" stop-opacity="0"/></linearGradient></defs>
                    ${fcPath ? svg`<path class="fp3d-holo-fc" d="${fcPath}" fill="none" stroke="#aee9ff" stroke-width="1.5" stroke-dasharray="3 3"/>` : nothing}
                    ${curve
                      ? svg`<path d="${curve.area}" fill="url(#fp3dHoloG${index})"/>
                          <path d="${curve.line}" fill="none" stroke="#ffe27a" stroke-width="2"/>
                          <circle cx="${curve.endX}" cy="${curve.endY}" r="3.5" fill="#fff" stroke="#ffd75a" stroke-width="2"/>`
                      : nothing}
                    <line x1="0" y1="43.5" x2="220" y2="43.5" stroke="rgba(160,240,255,.35)"/>
                    <line x1="${nowX}" y1="2" x2="${nowX}" y2="43" stroke="rgba(160,240,255,.18)" stroke-dasharray="2 3"/>
                  </svg>`
                : nothing}
              ${fcPath ? html`<div class="fp3d-holo-legend"><span class="fp3d-holo-legend-act">${t("holo_actual")}</span><span class="fp3d-holo-legend-fc">${t("holo_forecast")}</span></div>` : nothing}
              ${more?.rows.length
                ? html`<div class="fp3d-holo-more">
                    ${more.rows.map((r) =>
                      r.key === "self_use"
                        ? html`<div class="fp3d-holo-more-row"><span>${t("holo_self_use")}</span><b>${formatNumber(hass, r.self, 1)} kWh</b></div>
                            <div class="fp3d-holo-more-row"><span>${t("holo_exported")}</span><b>${formatNumber(hass, r.exported, 1)} kWh</b></div>
                            <div class="fp3d-holo-split" title="${r.share} %"><div style="width:${r.share}%"></div></div>`
                        : html`<div class="fp3d-holo-more-row"><span>${t(r.key === "forecast_rest" ? "holo_fc_rest" : "holo_fc_tomorrow")}</span><b>${formatNumber(hass, r.kwh, 1)} kWh</b></div>`,
                    )}
                  </div>`
                : nothing}
              <div class="fp3d-holo-grid">
                ${bat
                  ? html`<div class="fp3d-holo-cell fp3d-holo-bat">
                      ${t("holo_battery")}<br /><b>${bat.soc !== null ? `${Math.round(bat.soc)} %` : formatPower(hass, Math.abs(bat.w ?? 0))}</b>
                      ${bat.w !== null && Math.abs(bat.w) >= 5 ? html`<span>${bat.w < 0 ? "▲" : "▼"} ${formatPower(hass, Math.abs(bat.w))}</span>` : nothing}
                    </div>`
                  : nothing}
                ${main && e.grid !== null
                  ? html`<div class="fp3d-holo-cell ${e.grid < -5 ? "fp3d-holo-exp" : "fp3d-holo-imp"}">
                      ${t("holo_grid")}<br /><b>${formatPower(hass, Math.abs(e.grid))}</b> <span>${Math.abs(e.grid) < 5 ? "" : t(e.grid < 0 ? "energy_grid_export" : "energy_grid_import")}</span>
                    </div>`
                  : nothing}
                ${main && e.consumption !== null ? html`<div class="fp3d-holo-cell fp3d-holo-house">${t("holo_house")}<br /><b>${formatPower(hass, e.house ?? e.consumption)}</b></div>` : nothing}
                ${main && this._wallboxW !== null ? html`<div class="fp3d-holo-cell fp3d-holo-wb">${t("holo_wallbox")}<br /><b>${formatPower(hass, this._wallboxW)}</b></div>` : nothing}
                ${meters.map((m) => html`<div class="fp3d-holo-cell fp3d-holo-${m.kind}">${t(`flow_${m.kind}_today`)}<br /><b>${m.text}</b></div>`)}
              </div>
              ${autarky !== null
                ? html`<div class="fp3d-holo-bar"><div style="width:${autarky}%"></div></div>
                    <div class="fp3d-holo-foot"><span>${t("holo_autarky")}</span><b>${autarky} %</b></div>`
                : nothing}`
          : nothing}
      </div>
    </div>`;
  }

  /**
   * New warnings start the pulse (and a jump to the room when wanted); none stops it. The past's warnings
   * glow without a pulse (no timer while the replay is paused) and are not remembered as seen, so going
   * back to live does not take them for new ones.
   */
  private setAlerts(alerts: Alert[]): void {
    const keys = alerts.map((a) => `${a.kind}:${a.entity}`);
    const fresh = this.ro ? [] : alerts.filter((_, i) => !this.seenAlerts.has(keys[i]));
    if (!this.ro) this.seenAlerts = new Set(keys);
    if (keys.join() !== this._alerts.map((a) => `${a.kind}:${a.entity}`).join()) this._alerts = alerts;
    // only warnings that light rooms pulse (a quiet one shows at the top and needs no timer)
    // (a leak's red floor stays steady until it is dry, #10)
    const pulsing = alerts.some((a) => !a.quiet && a.kind !== "water");
    if (pulsing && !this.alertTimer && !this.ro) this.alertTimer = setInterval(() => !document.hidden && this.applyTint(), this._low ? 200 : 100);
    if ((!pulsing || this.ro) && this.alertTimer) {
      clearInterval(this.alertTimer);
      this.alertTimer = undefined;
    }
    if (!fresh.length) return;
    const s = this.directorSettings();
    if (s?.alerts) {
      const a = fresh[0];
      if (this.directing.offer({ kind: "alert", key: `alert:${a.kind}:${a.entity}`, entity: a.entity }, Date.now(), s.hold ?? HOLD_DEFAULT)) {
        this.directorShow(() => this.jumpTo(a));
        return;
      }
    }
    if (this.alertJump) this.jumpTo(fresh[0]);
  }

  /**
   * Tidying only (#138): an editor's live view takes spent "for now" dismissals (their warning cleared, or fired again)
   * out of the plan. Whether a warning shows never depends on it (shownAlerts compares the activation's start with the
   * dismissal). Never while replaying; a module's warning only while the modules report.
   */
  private tidySnoozes(b: Building, active: Alert[], modulesOn: boolean): void {
    if (this.ro || !this.mayEdit) return;
    const done = clearedSnoozes(b.settings.alert_snoozed, active).filter((s) => modulesOn || HOUSE_ALERTS.has(s.kind));
    if (!done.length) return;
    const gone = new Set(done.map(snoozeKey));
    this.setPlanSettings({ alert_snoozed: (b.settings.alert_snoozed ?? []).filter((s) => !gone.has(snoozeKey(s))) });
  }

  /** Dismiss a banner warning for now or for good (a safety warning: for now only); editors only (#138). */
  private dismiss(a: Alert, forGood: boolean): void {
    const b = this.building;
    if (!b || !this.mayEdit) return;
    this.setPlanSettings(dismissAlert(b.settings, a, forGood, Date.now()));
    this.setAlerts(this._alerts.filter((x) => alertKey(x) !== alertKey(a)));
    this.applyTint();
  }

  /** The live director's settings while it works on this screen (switched on here, Kamera-Cockpit, live, an event on). */
  private directorSettings(): DirectorSettings | null {
    const s = directorOf(this.building);
    return this.director && !this.ro && directorAny(s) ? s : null;
  }

  /**
   * Live director: look for a ring at the door, someone in front of a camera, an appliance that has finished – and
   * show the most important one. Runs on every state change while switched on (cheap: a few entities).
   */
  private direct(): void {
    const s = this.directorSettings();
    const hass = this.hass;
    const b = this.building;
    if (!s || !hass || !b) {
      // switched off: everything forgotten, so switching on again starts from the states of that moment
      if (this.directorSrc) {
        this.directing = new Director();
        this.directorSrc = null;
        clearTimeout(this.directorTimer);
        clearTimeout(this.restTimer);
        this.directorBack = null;
      }
      return;
    }
    const now = Date.now();
    const hold = s.hold ?? HOLD_DEFAULT;
    // the doorbells and cameras' sensors are found once per registry, plan and settings (not on every state change)
    const sig = `${JSON.stringify(s)}|${b.floors.map((f) => f.placements.length).join()}`;
    if (!this.directorSrc || this.directorSrc.registry !== hass.entities || this.directorSrc.building !== b || this.directorSrc.sig !== sig) {
      const placed = [...new Set(b.floors.flatMap((f) => f.placements.map((p) => p.entity_id)))];
      const motion = s.motion ?? "off";
      this.directorSrc = {
        registry: hass.entities,
        building: b,
        sig,
        bells: (s.doorbell ? doorbellEntities(hass, s.doorbell_entity) : []).map((id) => ({ id, camera: doorbellCamera(hass, id, placed, s.doorbell_camera) })),
        motion:
          motion === "off"
            ? []
            : placed
                .filter((id) => id.startsWith("camera."))
                .flatMap((cam) => cameraMotionSensors(hass, cam).filter((sensor) => motion === "all" || detectionKind(hass, sensor) === "person").map((sensor) => ({ sensor, cam }))),
      };
    }
    const shots: Shot[] = [];
    // every source is looked at each time (its last state is remembered), shown or not
    for (const bell of this.directorSrc.bells) {
      if (this.directing.edge(bell.id, hass.states[bell.id], (a, c) => doorbellRang(a, c, now))) {
        shots.push({ kind: "doorbell", key: `bell:${bell.id}`, entity: bell.id, camera: bell.camera });
      }
    }
    // own triggers: an entity that goes on or open, with the camera chosen for it (D615)
    for (const t of s.triggers ?? []) {
      if (!t.entity) continue;
      if (this.directing.edge(`trigger:${t.entity}`, hass.states[t.entity], (a, c) => triggerFired(a, c, now))) {
        shots.push({ kind: "trigger", key: `trigger:${t.entity}`, entity: t.entity, camera: t.camera });
      }
    }
    for (const m of this.directorSrc.motion) {
      if (this.directing.edge(m.sensor, hass.states[m.sensor], (a, c) => a?.state === "off" && c?.state === "on")) {
        shots.push({ kind: "motion", key: `cam:${m.cam}`, entity: m.sensor, camera: m.cam });
      }
    }
    if (s.appliances) {
      for (const [id, a] of this.appliances) if (this.directing.stopped(`app:${id}`, a.running, now)) shots.push({ kind: "appliance", key: `app:${id}`, entity: id });
      // a program that just rested is looked at again once its rest is long enough to count as the end
      clearTimeout(this.restTimer);
      if (this.directing.resting()) this.restTimer = setTimeout(() => this.direct(), 60_000);
    }
    const order: Shot["kind"][] = ["doorbell", "trigger", "motion", "appliance"];
    shots.sort((x, y) => order.indexOf(x.kind) - order.indexOf(y.kind));
    for (const shot of shots) {
      if (!this.directing.offer(shot, now, hold)) continue;
      this.directorShow(() => this.directorGo(shot));
      break;
    }
  }

  /** Show a shot: remember where the view was (once per series of shots), go, and plan the way back. */
  private directorShow(go: () => void): void {
    const v = this.viewer;
    if (!v) return;
    // where to go back to: the view before the first shot; while someone looks through a camera by hand, where that
    // look came from (the camera's own seat is no place to return to, #567)
    if (!this.directorBack) this.directorBack = { floorId: this.floorId, roomId: this.roomId, view: this._through?.back ?? v.getView() };
    v.setAutoOrbit(0);
    // a wall at rest wakes first (#815)
    this.fire("rest-wake", {});
    go();
    clearTimeout(this.directorTimer);
    const cur = this.directing.current;
    if (cur) this.directorTimer = setTimeout(() => this.directorDue(), Math.max(0, cur.until - Date.now()) + 50);
  }

  private directorGo(shot: Shot): void {
    const b = this.building;
    if (!b) return;
    // a camera at the door (or the one that saw someone): look through it, when it is placed in the plan
    if (shot.camera && b.floors.some((f) => f.placements.some((p) => p.entity_id === shot.camera))) {
      const camera = shot.camera;
      // an open room panel would lie over the camera picture: the room closes first (the way back reopens it)
      if (this.roomId) {
        this.fire("room-tap", { floorId: this.floorId, roomId: null });
        setTimeout(() => this.lookThrough(camera), 250);
      } else this.lookThrough(camera);
      return;
    }
    if (shot.kind === "appliance") {
      const a = this.appliances.get(shot.key.slice(4));
      if (a) this.goTo({ kind: "device", name: "", where: "", floorId: a.floorId, roomId: null, entity: a.entity, icon: null, x: a.x, z: a.z, y: 1 }, true);
      return;
    }
    this.showEntity(shot.entity, true);
  }

  /** The shot's time is up: back to where the view was – unless someone took the screen meanwhile. */
  private directorDue(): void {
    const due = this.directing.due(Date.now());
    const back = this.directorBack;
    if (!due) return;
    if (!due.back || !back) {
      this.directorBack = null;
      return;
    }
    if (this._through) {
      this._through = null;
    }
    if (this.floorId !== back.floorId) this.fire("floor-tap", { floorId: back.floorId });
    if (back.roomId) setTimeout(() => this.fire("room-tap", { floorId: back.floorId, roomId: back.roomId }), 60);
    else if (this.roomId && back.floorId) setTimeout(() => this.fire("room-tap", { floorId: back.floorId, roomId: null }), 60);
    setTimeout(() => {
      // the next shot came before the flight back began: the view is its now
      if (this.directing.current) return;
      this.viewer?.flyTo(back.view);
      this.viewer?.setAutoOrbit(this.autoOrbit ? 0.06 : 0);
    }, 400);
    // the place to go back to is kept until the view has arrived there: a shot that comes while it still flies (a
    // motion sensor fires again) would else remember the camera's seat as where the view was (#567)
    setTimeout(() => {
      if (!this.directing.current && this.directorBack === back) this.directorBack = null;
    }, 1400);
  }

  /** Show where a warning is: its floor and room, or the house for an alarm. */
  private jumpTo(a: Alert): void {
    if (!a.floorId) {
      this.fire("floor-tap", { floorId: null });
      return;
    }
    if (this.floorId !== a.floorId) this.fire("floor-tap", { floorId: a.floorId });
    // the host switches the floor first; the room follows once it has rendered
    // (a room that is open already stays open: a second tap would close it, #667)
    if (a.roomId && a.roomId !== this.roomId) setTimeout(() => this.fire("room-tap", { floorId: a.floorId, roomId: a.roomId }), 60);
  }

  private runScene(id: string): void {
    if (this.locked) return;
    safeCall(this.hass, id.split(".")[0], "turn_on", { entity_id: id });
    this._sceneFired = id;
    setTimeout(() => (this._sceneFired = null), 600);
  }

  /** Motion lights its room for the set time (#10); the view looks again when the first of them goes dark. */
  private applyMotion(): void {
    const v = this.viewer;
    const b = this.building;
    const hass = this.hass;
    clearTimeout(this.motionTimer);
    this.motionTimer = undefined;
    if (!v || !b || !hass) return;
    const now = this.now();
    const lit = motionRooms(hass, b, now);
    v.setRoomGlow(lit.rooms);
    // a replay moves its own clock and looks again on every tick
    if (lit.next !== null && !this.replay) this.motionTimer = setTimeout(() => this.applyMotion(), Math.max(50, lit.next - now + 20));
  }

  /**
   * Floor colours of the rooms: the heatmap, the pulsing rooms of warnings ; sent to the viewer only when they changed.
   */
  private applyTint(): void {
    const v = this.viewer;
    const b = this.building;
    const hass = this.hass;
    if (!v || !b || !hass) return;
    let tint: Map<string, [number, number, number]> | null = null;
    const mode = this.heat();
    if (mode !== "none" && mode !== "values") {
      const values = roomValues(hass, b, mode);
      // the legend's "nothing found" line depends on it: render again when that changes
      if (!values.size !== !this.heatValues.size) this.requestUpdate();
      this.heatValues = values;
      tint = new Map([...values].map(([id, value]) => [id, heatColor(mode, value)]));
    }
    this.applyHeatField(v, hass, b, mode);
    this.applyFloorHeat(v, hass, b, mode);
    // "values": the numbers at the room names instead of coloured floors
    const info = new Map<string, string>();
    if (mode === "values") {
      for (const floor of b.floors)
        // outdoor areas acting as rooms show their values too (the garden's temperature, #100)
        for (const room of zonesOf(floor)) {
          const t = roomClimateValue(hass, floor, room, "temperature");
          const h = roomClimateValue(hass, floor, room, "humidity");
          const c = roomClimateValue(hass, floor, room, "co2");
          const parts = [
            t !== null ? `${formatNumber(hass, fromCelsius(hass, t), 1)} ${tempUnit(hass)}` : null,
            h !== null ? `${formatNumber(hass, h, 0)} %` : null,
            c !== null ? `${formatNumber(hass, c, 0)} ppm` : null,
          ].filter((x): x is string => !!x);
          if (parts.length) info.set(room.id, parts.join(" · "));
        }
    } else if (mode !== "none") {
      // coloured floors say their number too: a colour alone is a guess (#810)
      const unit = mode === "temperature" ? tempUnit(hass) : HEAT_SCALES[mode].unit;
      for (const [id, v] of this.heatValues) info.set(id, `${formatNumber(hass, mode === "temperature" ? fromCelsius(hass, v) : v, mode === "temperature" ? 1 : 0)} ${unit}`);
    }
    v.setRoomInfo(info);
    const signs = new Set<string>();
    const warn = (id: string, c: [number, number, number]) => (tint!.set(id, c), signs.add(id));
    if (this._alerts.length) {
      tint ??= new Map();
      const pulse = this.ro ? 1 : 0.55 + 0.45 * Math.sin(performance.now() / 160);
      for (const a of this._alerts) {
        // a warning without a room (a pool's: it is outside) shows at the top only, the rooms stay calm
        if (a.quiet) continue;
        // a leak's floor stays red until it is dry; the others pulse (#10)
        const k = a.kind === "water" ? 1 : pulse;
        const c = alertTint(a).map((x) => x * k) as [number, number, number];
        if (a.roomId) warn(a.roomId, c);
        // a warning of one floor lights that floor's rooms; the house (alarm, power outage) all of them
        else for (const f of b.floors) if (!a.floorId || f.id === a.floorId) for (const r of f.rooms) warn(r.id, c);
      }
    }
    const sig = tint ? [...tint].map(([id, c]) => `${id}${signs.has(id) ? "!" : ""}:${c.map((x) => x.toFixed(2)).join(",")}`).join(";") : "";
    if (sig === this.tintSig) return;
    this.tintSig = sig;
    v.setRoomTint(tint, signs);
  }

  /**
   * Underfloor heating (#664): the floors that heat or cool now. A coloured floor (a heatmap, a warning) keeps its
   * colour. The layer is a chunk of its own, loaded the first time a floor heats.
   */
  private applyFloorHeat(v: ViewerSurface, hass: HomeAssistant, b: Building, mode: HeatMode): void {
    const rooms = mode === "none" || mode === "values" ? heatedFloors(hass, b) : new Map<string, FloorHeatState>();
    if (rooms.size) for (const a of this._alerts) if (!a.quiet && a.roomId) rooms.delete(a.roomId);
    v.setFloorHeat(rooms);
    if (!v.floorHeatWanted() || this.warmthLoading) return;
    this.warmthLoading = true;
    Promise.all([guardImport(import("../viewer/floor-warmth.ts")), load3d()])
      .then(([m, mod]) => this.viewer?.attachFloorHeat(new m.FloorWarmth(mod.funLib)))
      .catch((err) => console.error("Home 3D: the floor heating failed to load", err))
      .finally(() => (this.warmthLoading = false));
  }
  private warmthLoading = false;

  /**
   * The smooth heatmap (#623): per floor a small picture of the values spread between the sensors, handed to the
   * viewer only when a value, the plan or the rooms with a warning change (never per frame); none while it is off.
   */
  private applyHeatField(v: ViewerSurface, hass: HomeAssistant, b: Building, mode: HeatMode): void {
    if (mode === "none" || mode === "values") {
      this.heatSeen = null;
      if (this.heatSig !== "") {
        this.heatSig = "";
        v.setHeatField(null);
      }
      return;
    }
    // rooms with a warning keep their pulsing floor: the field leaves them out
    const skip = this._alerts.filter((a) => !a.quiet && a.roomId).map((a) => a.roomId).join(",");
    // the pulse calls this many times a second with the same states: nothing to look at again
    const seen = this.heatSeen;
    if (seen && seen.hass === hass && seen.b === b && seen.mode === mode && seen.skip === skip && this.heatSig) return;
    // the field's code is a chunk of its own, loaded the first time a heatmap is on: nothing of it while it is off
    const mod = this.heatMod;
    if (!mod) {
      if (!this.heatLoading) {
        this.heatLoading = true;
        void import("../heat-field.ts").then((m) => {
          this.heatMod = m;
          this.heatSeen = null;
          this.applyTint();
        });
      }
      return;
    }
    this.heatSeen = { hass, b, mode, skip };
    const { cell, max } = mod.gridSize(v.low);
    const skipped = new Set(skip ? skip.split(",") : []);
    const floors = b.floors.map((floor) => {
      const samples = floorSamples(hass, floor, mode);
      for (const id of skipped) samples.delete(id);
      return { floor, samples };
    });
    // a new plan (new floor objects) makes the fields again even with the same values
    const plan = b.floors.map((f) => this.heatTag(f)).join(",");
    const sig = `${mode}|${cell}|${plan}|${floors
      .map(({ floor, samples }) => `${floor.id}:${[...samples].map(([id, list]) => `${id}=${list.map((x) => `${x.x.toFixed(2)},${x.z.toFixed(2)},${x.value.toPrecision(4)}`).join("/")}`).join(";")}`)
      .join("|")}`;
    if (sig === this.heatSig) return;
    const fields: HeatField[] = [];
    for (const { floor, samples } of floors) {
      if (!samples.size) continue;
      const key = `${cell},${max}`;
      let kept = this.heatGrids.get(floor);
      if (!kept || kept.key !== key) {
        kept = { key, grid: mod.floorGrid(floor, cell, max) };
        this.heatGrids.set(floor, kept);
      }
      const grid = kept.grid;
      if (!grid) continue;
      const values = mod.heatValues(grid, samples);
      const pixels = mod.heatPixels(grid, values, (x) => heatColor(mode, x));
      fields.push({ floorId: floor.id, x0: grid.x0, z0: grid.z0, width: grid.cols * grid.cell, depth: grid.rows * grid.cell, cols: grid.cols, rows: grid.rows, pixels });
    }
    this.heatSig = sig;
    v.setHeatField(fields.length ? fields : null);
  }

  /**
   * Markers, energy consumers and lit screens of furniture with linked entities. Entities that are
   * placed as devices as well keep their device marker.
   */
  private furnitureMarkers(
    hass: HomeAssistant,
    b: Building,
    taken: Set<string>,
    consumerSensors: Set<string>,
  ): { markers: FurnMarker[]; consumers: Consumer[]; screens: Map<string, ScreenState>; targets: Map<string, string> } {
    const markers: FurnMarker[] = [];
    const consumers: Consumer[] = [];
    const screens = new Map<string, ScreenState>();
    let batSummary: EnergySummary | undefined;
    const targets = new Map<string, string>();
    // devices placed on their own keep their pin; two pieces of furniture on one entity (a copy) each get theirs, like lamps (#688)
    const placed = new Set(taken);
    // Household: what is due now, for the glass card
    const today: HouseholdItem[] = [];
    this.binHolos = [];
    this.binTold.clear();
    this.binSpots = new Map();
    this.binCues = [];
    this.printers?.begin();
    // a module lights furniture of its own (the pool module: the pump while it runs, the heat pump while it heats)
    const glows = new Map(this.scene.filter((p): p is Extract<ScenePiece, { kind: "glow" }> => p.kind === "glow").map((p) => [p.furnitureId, p]));
    // #393, the per-item path: an item whose states, sets and world are as at its last pass is taken as it was; the
    // others are worked out with the states read through `states` below, which notes what they read
    const sets = [taken, placed, consumerSensors];
    let rec: { reads: [string, unknown][]; asked: [ItemSet, string, boolean][]; adds: [ItemSet, string][]; volatile: boolean } | null = null;
    const states = new Proxy(hass.states, {
      get: (t, k) => {
        const v = (t as Record<string | symbol, unknown>)[k];
        if (rec && typeof k === "string") rec.reads.push([k, v]);
        return v;
      },
      has: (t, k) => {
        if (rec && typeof k === "string") rec.reads.push([k, (t as Record<string, unknown>)[k]]);
        return k in t;
      },
      // a pass that walks all states is worked out every time
      ownKeys: (t) => {
        if (rec) rec.volatile = true;
        return Reflect.ownKeys(t);
      },
    });
    const noted = Object.create(hass, { states: { value: states } }) as HomeAssistant;
    // what a set says and what goes into it, noted for the pass
    const asks = (i: ItemSet, k: string) => {
      const r = sets[i].has(k);
      rec?.asked.push([i, k, r]);
      return r;
    };
    const add = (i: ItemSet, k: string) => {
      sets[i].add(k);
      rec?.adds.push([i, k]);
    };
    // the rest of an item's world: the plan, the links, the registry, the language and number format, the packs and
    // the minute (a service or a fridge door due by the clock)
    const env = [b, this.building, this.furnitureLinks, hass.entities, hass.locale, hass.language, hass.config, packsVersion(), Math.floor(this.now() / 60000)];
    const memo = new Map<string, ItemMemo>();
    for (const floor of b.floors) {
      for (const f of floor.furniture) {
        const was = this.itemMemo.get(f.id);
        if (was && was.f === f && was.floor === floor && sameFields(f, was.fv) && was.env.every((x, i) => x === env[i]) && was.reads.every(([k, v]) => hass.states[k] === v) && was.asked.every(([i, k, r]) => sets[i].has(k) === r)) {
          const o = was.out;
          markers.push(...o.markers);
          consumers.push(...o.consumers);
          for (const [k, v] of o.screens) screens.set(k, v);
          if (o.target !== undefined) targets.set(f.id, o.target);
          today.push(...o.today);
          for (const [i, k] of o.adds) sets[i].add(k);
          memo.set(f.id, was);
          continue;
        }
        const m0 = markers.length;
        const c0 = consumers.length;
        const t0 = today.length;
        rec = { reads: [], asked: [], adds: [], volatile: false };
        if (this.itemPass(noted, b, floor, f, glows, markers, consumers, screens, targets, today, asks, add, () => (batSummary ??= energySummary(hass, b, [], deviceSensors(b))), sets)) rec.volatile = true;
        if (!rec.volatile) {
          const scr = [f.id, `${f.id}:vehicle`].flatMap((k): [string, ScreenState][] => (screens.has(k) ? [[k, screens.get(k)!]] : []));
          memo.set(f.id, { f, fv: { ...f }, floor, env, reads: rec.reads, asked: rec.asked, out: { markers: markers.slice(m0), consumers: consumers.slice(c0), screens: scr, target: targets.get(f.id), today: today.slice(t0), adds: rec.adds } });
        }
        rec = null;
      }
    }
    this.itemMemo = memo;
    this.afterItems(hass, b, screens, today, glows);
    return { markers, consumers, screens, targets };
  }

  /**
   * One item's pass of furnitureMarkers: its pin, glow, consumer, tap target and household lines. `asks` and `add` are
   * the shared sets (0 taken, 1 placed, 2 consumerSensors). A pass that hangs on the clock or on more than its own
   * states marks itself `volatile` through `vol` (worked out every sync, #393).
   */
  private itemPass(
    hass: HomeAssistant,
    b: Building,
    floor: Floor,
    f: Furniture,
    glows: Map<string, Extract<ScenePiece, { kind: "glow" }>>,
    markers: FurnMarker[],
    consumers: Consumer[],
    screens: Map<string, ScreenState>,
    targets: Map<string, string>,
    today: HouseholdItem[],
    asks: (i: ItemSet, k: string) => boolean,
    add: (i: ItemSet, k: string) => void,
    batteries: () => EnergySummary,
    raw: Set<string>[],
  ): boolean {
    // clock or many states: worked out every sync
    let v = false;
    {
      {
        const linked = this.furnitureLinks.get(f.id);
        // furniture with a state: a glowing plate on the item while its entity is on, occupied or home;
        // two entities light the halves (left/right of a bed, bottom/top of a bunk bed)
        const faces = this.stateFaces(hass, f);
        if (faces.length) screens.set(f.id, { color: faces[0].color, level: faces[0].level, faces });
        if (isLamp(f.type)) {
          const lamp = this.lampMarker(hass, floor, f, linked?.entity ?? null);
          markers.push(lamp);
          // a ceiling fan with light: its fan gets a pin of its own beside the light (tap: on/off, hold: speed)
          // a pack lamp with fan blades too (#1084)
          const fan = (f.type === "lamp_fan" || packSpinAxis(packItem(f.type))) && f.fan && f.fan !== "none" ? f.fan : null;
          if (fan && !asks(0, fan)) {
            add(0, fan);
            const st = hass.states[fan];
            const a = (f.rotation * Math.PI) / 180;
            const off = Math.min(0.45, f.w * 0.3);
            markers.push({
              id: fan,
              floorId: floor.id,
              roomId: lamp.roomId,
              x: f.x + Math.cos(a) * off,
              z: f.z + Math.sin(a) * off,
              y: lamp.y,
              icon: f.icon ? mdiIcon(f.icon) : iconSvg("fan"),
              name: entityName(hass, fan),
              // its speed while it runs
              text: st && fanSpeed(st) > 0 && typeof st.attributes.percentage === "number" ? `${Math.round(st.attributes.percentage)} %` : st ? stateText(hass, st) : "",
              active: st ? isActive(st) : false,
              unavailable: st ? isUnavailable(st) : false,
              glow: null,
              furnitureId: f.id,
              show: f.marker ?? "always",
              fromFurniture: true,
            });
          }
          return v;
        }
        if (TECH_TYPES.has(f.type)) {
          v = true;
          const pin = this.techItem(hass, floor, f, screens, raw[0]);
          if (pin) {
            markers.push(pin);
            targets.set(f.id, pin.id);
          }
          return v;
        }
        if (GANG_TYPES.has(f.type)) {
          v = true;
          const pin = this.gangItem(hass, floor, f, consumers, screens, raw[2]);
          if (pin) {
            markers.push(pin);
            targets.set(f.id, pin.id);
          }
          return v;
        }
        // a home battery with only its charge, a wallbox with only its status still gets its marker;
        // a parking spot with the car feature data gets one even without a presence sensor
        const glow = glows.get(f.id);
        if (glow) v = true;
        if (glow) screens.set(f.id, { color: glow.color, level: glow.level });
        // Household: a bin glows the evening before its pickup, a mailbox while post lies in it, a plant while it
        // is thirsty
        const plant = (f.type === "plant" || isPackPlant(f.type)) && !!f.moisture && f.moisture !== "none";
        const bin = f.type === "waste_bin" || (itemKind(f.type) === "waste_bin" && (linkedRef(f.bin_source) || linkedRef(f.bin_out)));
        if (bin || isLinkedMailbox(f) || plant) {
          v = true;
          const hh = this.householdState(hass, floor, f);
          if (hh?.screen) screens.set(f.id, hh.screen);
          if (hh?.marker) markers.push(hh.marker);
          // a tap on the bin itself shows its next pickups (on the mailbox or the plant: their sensor)
          const src = bin ? f.bin_source : plant ? f.moisture : f.entity;
          if (typeof src === "string" && src !== "none") targets.set(f.id, `hh:${src}#${f.id}`);
          if (hh?.item) today.push(hh.item);
          if (!plant) return v;
        }
        // a consumable or service due (a filter, salt): a yellow glow on the item
        // a second one (a robot vacuum's dock) is a line of its own on the card
        // a service due by a date: the clock decides
        if (f.service || f.service2) v = true;
        const due = servicesDue(f, hass);
        if (due.length && !screens.has(f.id)) screens.set(f.id, { color: [1, 0.8, 0.2], level: 0.8, faces: [{ part: "top", color: [1, 0.8, 0.2], level: 0.8 }] });
        for (const id of due) {
          const name = f.name || furnitureName(hass, f.type);
          today.push({ icon: "wrench-outline", text: id === f.service ? translate(hass, "hh_service", { name }) : translate(hass, "hh_service2", { name, what: entityName(hass, id) }), entity: id });
        }
        // a fridge door standing open too long: the fridge glows icy blue (the warning shows at the top)
        const fridge = itemKind(f.type) === "fridge" && doorsOf(f).length > 0;
        if (fridge) v = true;
        if (fridge && fridgeOpenTooLong(f, hass)) {
          screens.set(f.id, { color: [0.45, 0.85, 1], level: 1, faces: [{ part: "band", color: [0.45, 0.85, 1], level: 1 }] });
          today.push({ icon: "fridge-alert-outline", text: translate(hass, "hh_fridge_open", { name: f.name || furnitureName(hass, f.type) }), entity: doorsOf(f)[0] ?? null });
        }
        const autoPro = isLinkedCar(f);
        const car = autoPro ? carState(hass, f) : null;
        // Household: a washer with only its time left still gets its pin
        const appliance = runsProgramme(f.type);
        // a car, a washer's time left and its memory of the end, a battery's charge from the house's
        if (autoPro || appliance || energyRole(f.type) === "home_battery") v = true;
        const extraRef = energyRole(f.type) === "home_battery" ? f.soc : energyRole(f.type) === "wallbox" ? f.status : car ? (f.car?.device ?? car.entities.soc) : appliance ? (f.remaining ?? null) : null;
        const extra = extraRef && extraRef !== "none" ? extraRef : null;
        // a battery model shows its charge as four bars (#282): its own sensor, else its inverter's setup, else the house average
        const batCharge = energyRole(f.type) === "home_battery" ? batteryCharge(hass, b, floor.id, f, batteries()) : null;
        if (batCharge) {
          const lit = chargeBars(batCharge.soc);
          screens.set(f.id, {
            color: BAR_RGB.green,
            level: 0.9,
            faces: lit.map((c, i) => ({ part: "charge" as const, index: i, of: CHARGE_BAR_COUNT, color: c ? BAR_RGB[c] : DARK_BAR_RGB, level: c ? 0.9 : 0.15 })),
          });
        }
        // a sensor whose value stands at the symbol (a boiler's water temperature, D619): a pin even without a link
        const extraSensor = f.extra && f.extra !== "none" && hass.states[f.extra] ? f.extra : null;
        // a radiator or hot-water cylinder with a temperature shades from cold blue to warm red with it, its pin
        // tells the temperature (#10)
        const shade = itemShade(hass, b, f);
        const shadeText = shade && shade.sensor !== extraSensor && shade.sensor !== linked?.entity ? `${formatNumber(hass, fromCelsius(hass, shade.celsius), 0)} ${tempUnit(hass)}` : "";
        const extraText = [extraSensor ? stateText(hass, hass.states[extraSensor]) : "", shadeText].filter(Boolean).join(" · ");
        const withExtra = (t: string) => (extraText ? (t ? `${t} · ${extraText}` : extraText) : t);
        const link = linked ?? (extra || extraSensor || shade ? { entity: null, power: null } : undefined);
        if (!link) return v;
        // a battery goes by its charge first: its power sensor is often placed on its own as well
        // a radiator that only has a temperature goes by that sensor: without one here every device after it stayed dark
        const own = energyRole(f.type) === "home_battery" ? (extra ?? link.entity ?? link.power) : (link.entity ?? link.power ?? extra ?? extraSensor);
        const id = own ?? shade?.sensor ?? `item:${f.id}`;
        targets.set(f.id, id);
        const st = link.entity ? hass.states[link.entity] : undefined;
        // the meter's sensor is the grid (+ = import), the battery's can point the other way as well
        const invert = energyRole(f.type) === "meter" ? b.energy.grid_invert && !f.export : energyRole(f.type) === "home_battery" ? b.energy.battery_invert && !f.charge : false;
        let power = link.power ? readPower(hass.states[link.power], invert) : null;
        // separate second sensors: a battery's charging, a meter's export (then the first one is unsigned)
        const second = (energyRole(f.type) === "home_battery" && f.charge && f.charge !== "none" ? f.charge : energyRole(f.type) === "meter" && f.export && f.export !== "none" ? f.export : null) as string | null;
        const secondW = second ? readPower(hass.states[second]) : null;
        if (secondW !== null) power = Math.max(0, power ?? 0) - Math.max(0, secondW);
        // the meter, inverters, panels and batteries have cables of their own: their watts are no load (#43)
        if (link.power && power !== null && isLoad(f.type) && !asks(2, link.power)) {
          add(2, link.power);
          const circuit = f.circuit && f.circuit !== "none" ? f.circuit : undefined;
          const energy = f.energy ?? undefined;
          consumers.push({ id, powerEntity: link.power, floorId: floor.id, x: f.x, z: f.z, power: Math.max(0, power), ...(energyRole(f.type) === "wallbox" ? { wallbox: true, y: mountBase(floor, f) } : {}), circuit, ...(f.board ? { board: f.board } : {}), ...(energy ? { energy } : {}) });
        }
        // an own threshold for appliances behind a smart plug that draw a few watts on standby (null: 10 W)
        const runW = typeof f.run_w === "number" && f.run_w > 0 ? f.run_w : 10;
        // below its own threshold the pin shows only the state, not the standby watts (#645)
        const standby = typeof f.run_w === "number" && f.run_w > 0 && power !== null && power <= f.run_w;
        // a smart plug with a power sensor: the plug is on all day, so the watts say whether the thing behind it runs –
        // by the plug alone it glowed and counted as running on standby, against what "running from (watts)" says
        const metered = isMeteredPlug(link.entity, power);
        const running = (power ?? 0) > runW || (!metered && (st?.state === "on" || st?.state === "running" || (isStatusSensor(st) && isActive(st))));
        // the live director notices a program ending (a washer done) from the same reading
        if (appliance) this.appliances.set(f.id, { floorId: floor.id, x: f.x, z: f.z, entity: link.entity ?? link.power ?? f.id, running });
        // Household: a washer, dryer or dishwasher tells the time left while it runs and "finished" afterwards –
        // until its door opens (or it runs again); from its own state, or remembered from the moment it stopped
        let hhText: string | null = null;
        if (appliance) {
          const left = f.remaining && f.remaining !== "none" ? hass.states[f.remaining] : undefined;
          const min = remainingMinutes(left);
          // without a power sensor it runs while time is left
          const busy = running || (!link.power && !link.entity && (min ?? 0) > 0);
          const doors = doorsOf(f);
          const opened = (t: number) => doors.some((d) => { const ds = hass.states[d]; return !!ds?.last_changed && Date.parse(ds.last_changed) > t; });
          const remembered = this.finished.update(f.id, busy, opened);
          const wait = this.finished.waiting();
          if (wait !== null && !this.finishedTimer)
            this.finishedTimer = setTimeout(() => {
              this.finishedTimer = undefined;
              if (this.isConnected) this.syncDevices(false, true);
            }, wait + 500);
          const name = f.name || (link.entity ? entityName(hass, link.entity) : furnitureName(hass, f.type));
          if (busy) {
            // running by its time left alone: it glows like one that draws power
            if (!running) screens.set(f.id, runGlow(f.type));
            // a time left only while it runs: its plug or status off, or standby power, make it a leftover on the
            // display sensor (after a power cut)
            if (min !== null && !applianceIdle(st, link.power ? power : null, runW)) {
              hhText = translate(hass, "hh_left", { t: remainingText(min) });
              today.push({ icon: "timer-outline", text: `${iso(name)}: ${hhText}`, entity: f.remaining ?? link.entity });
            }
          } else if (isFinishedState(st) || isFinishedState(left) || remembered) {
            hhText = translate(hass, "hh_done");
            screens.set(f.id, { color: [0.35, 1, 0.55], level: 0.9, faces: [{ part: "top", color: [0.35, 1, 0.55], level: 0.9 }] });
            today.push({ icon: "check-circle-outline", text: translate(hass, "hh_finished", { name }), entity: link.entity ?? link.power });
          }
        }
        // Cars: the vehicle in the spot wears a light band in the colour of its charge (brighter while
        // charging) and a warm glow on top while the climate runs; the spot's pin tells charge and range
        if (car && parkedVehicle(hass, f)) {
          const faces: NonNullable<ScreenState["faces"]> = [];
          if (car.soc !== null) {
            const col: [number, number, number] = car.soc >= 50 ? [0.3, 1, 0.5] : car.soc >= 20 ? [1, 0.8, 0.25] : [1, 0.3, 0.25];
            faces.push({ part: "band", color: col, level: car.charging ? 1 : 0.6 });
          }
          // unlocked: head- and taillights glow amber, like the indicators when a car opens
          if (car.locked === false) faces.push({ part: "lights", color: [1, 0.42, 0.02], level: 1 });
          if (car.climateOn) {
            // the cabin glows through the windows: warm while heating (or unknown), cool blue while cooling
            const clim = car.entities.climate ? hass.states[car.entities.climate] : undefined;
            const cooling = !!clim && (clim.attributes.hvac_action === "cooling" || clim.state === "cool");
            faces.push({ part: "cabin", color: cooling ? [0.45, 0.8, 1] : [1, 0.55, 0.22], level: 0.35 });
          }
          if (faces.length) screens.set(carBody(f), { color: faces[0].color, level: faces[0].level, faces });
        }
        // a towel rail glows on the wall behind it, between its bars (#524, #675)
        const onWall = (color: [number, number, number], level: number) => (heatGlow(f.type) === "wall" ? { faces: [{ part: "all" as const, color, level }] } : {});
        const thermostat = !!st && kindOf(st.entity_id) === "climate";
        if (shade?.kind === "radiator") {
          // brighter while it heats
          const a = st && kindOf(st.entity_id) === "climate" ? st.attributes : null;
          const heating = heatSensorOn(hass, f.heat_sensor) ?? (!!a && isActive(st) && a.hvac_action !== "cooling"); // a TRV without hvac_action: below its target (#81)
          const level = heating ? 0.9 : 0.55;
          screens.set(f.id, { color: shade.color, level, shade: true, ...onWall(shade.color, level) });
        } else if (shade?.kind === "tank") {
          // warm above, cooler below, like the water in it
          const s = effectSettings(b);
          const below = tempShade(shade.celsius - 0.3 * (s.tank_hot - s.tank_cold), s.tank_cold, s.tank_hot);
          screens.set(f.id, { color: below, level: 0.8, shade: true, faces: [{ part: "strata", color: below, top: shade.color, level: 0.8 }] });
        } else if (heatGlow(f.type) && (thermostat || f.heat_sensor)) {
          // glows while it heats; brighter the further the room is below its target. A thermostat that does not tell
          // (Tuya's valves report a "work state" sensor instead) is asked through the radiator's own sensor (D637)
          const a = st && kindOf(st.entity_id) === "climate" ? st.attributes : null;
          const heating = heatSensorOn(hass, f.heat_sensor) ?? (!!a && isActive(st) && a.hvac_action !== "cooling"); // a TRV without hvac_action: below its target (#81)
          if (heating) {
            const gap = a && typeof a.temperature === "number" && typeof a.current_temperature === "number" ? a.temperature - a.current_temperature : 1;
            const level = Math.min(1, 0.45 + 0.25 * Math.max(0, gap));
            screens.set(f.id, { color: [1, 0.42, 0.1], level, ...onWall([1, 0.42, 0.1], level) });
          } else if (glows.has(f.id)) screens.delete(f.id); // its own thermostat says it does not heat: a module's glow does not overrule it
        } else if (f.type === "ac_unit" && st && kindOf(st.entity_id) === "climate") {
          const glow = climateModeGlow(st);
          if (glow) screens.set(f.id, glow);
        } else if (appliance && running) {
          screens.set(f.id, runGlow(f.type));
        } else if (f.type === "stove" || isPackCooktop(f.type)) {
          // the burners glow while it cooks (or draws power), faintly while it is ready
          const level = cooktopLevel(st, running);
          if (level > 0) screens.set(f.id, { color: [1, 0.05, 0.01], level, faces: [{ part: "burners", color: [1, 0.05, 0.01], level }] });
        }
        const packed = packItem(f.type);
        const ringed = !!packed && !packed.light && packed.parts.some((p) => p.glow);
        if (st && ringed && kindOf(st.entity_id) === "media" && st.state === "playing" && !hasScreen(f.type)) {
          // Klang & Kino: a speaker without a screen lights its ring in the app's colour while it plays
          const vol = typeof st.attributes.volume_level === "number" ? st.attributes.volume_level : 0.5;
          screens.set(f.id, { color: appColor(st) ?? [0.22, 0.88, 1], level: 0.5 + 0.5 * vol, ring: true, plain: true });
        }
        // a pack's towel rail on a switch alone (no "state from"): it glows warm on the wall behind it while that is
        // on - it has no screen or lamp to light (#524)
        if (st && !thermostat && !faces.length && isPlainTowelRail(f.type) && isActive(st)) {
          screens.set(f.id, { color: [1, 0.55, 0.25], level: 0.85, faces: [{ part: "all", color: [1, 0.55, 0.25], level: 0.85 }] });
        }
        // a roll-down screen driven by a cover moves (pushPackMotion) instead of lighting up while it is "open" (#511)
        if (st && hasScreen(f.type) && !isPackCooktop(f.type) && !(packMotion(f.type) && kindOf(st.entity_id) === "cover")) {
          // a light (an aquarium, a lit panel) glows in its own colour, other entities in the neon cyan
          const lit = kindOf(st.entity_id) === "light" ? lightGlow(st) : null;
          // many TV integrations (Samsung, LG) only report "on", never "playing": on is lit, dimmed
          // an idle player (Music Assistant with nothing queued) is dark unless it is a TV (#584)
          const media = kindOf(st.entity_id) === "media";
          // a display behind a metered smart plug lights by the watts, like the rest of the item
          // a TV is lit as its card and its icon say it, whichever of its players or entities knows (#850)
          const tv = media ? this.tvOf.get(st.entity_id) : undefined;
          const told = tv && this.told(hass, tv);
          const color = media ? ((told ? told.on : mediaScreenLit(st)) ? (appColor(st) ?? [0.22, 0.88, 1]) : null) : lit ? lit.color : displayOn(st, metered, running) ? ([0.22, 0.88, 1] as [number, number, number]) : null;
          const picture = kindOf(st.entity_id) === "media" ? ((st.attributes.entity_picture as string | undefined) ?? null) : null;
          // a TV's Ambilight (glowing strips round its back) shines whenever its screen is lit
          if (color) screens.set(f.id, { color, level: st.state === "playing" ? 1 : 0.6, picture, ring: packAmbilight(f.type) || (ringed && st.state === "playing") });
        }
        // its own "active" colour (#289): over the usual glow while its entity is playing, on or triggered
        const alarmed = !!st && (alarmTriggered(st) || handAlarm(b.settings, st));
        if (st && (f.active_color || alarmed) && (isActive(st) || alarmed || (kindOf(st.entity_id) === "media" && st.state === "on"))) {
          const c = activeGlow(f.active_color || (alarmed ? "#ff3b30" : ""));
          if (c) {
            const was = screens.get(f.id);
            screens.set(f.id, { ...(was ?? { level: 0.8 }), color: c, ...(was?.faces ? { faces: was.faces.map((x) => ({ ...x, color: c })) } : {}) });
          }
        }
        // a 3D printer (#11, #425): its progress ring and chamber light, eased towards its state (printer-live.ts); a tap
        // opens its card (#426) when that is switched on, else its camera; its pin tells the status and the per cents
        // (eased and remembered by the printers' layer: worked out every sync, #393)
        const printer = isPrinterLike(f.type) ? this.printerItem(hass, id, f, link.entity, screens) : null;
        if (isPrinterLike(f.type)) v = true;
        const printText = printer?.text ?? null;
        if (asks(1, id)) return v;
        add(0, id);
        const kind = link.entity ? kindOf(link.entity) : null;
        const at = this.placeOf(floor, f);
        // a pack's heat pump indoor unit (or boiler, buffer tank) with a water_heater entity: its mode and water temperature (#645)
        const boiler = !!st && isPackHeater(f.type) && st.entity_id.startsWith("water_heater.") ? waterHeaterText(hass, st) : null;
        markers.push({
          id,
          floorId: floor.id,
          roomId: at.hold,
          x: f.x,
          z: f.z,
          y: (at.pinY ??= markerHeight(f) + mountBase(floor, f)),
          mid: mountBase(floor, f) + f.h / 2,
          icon: f.icon ? mdiIcon(f.icon) : boiler ? mdiIcon("water-boiler") : link.entity?.startsWith("calendar.") ? mdiIcon("calendar") : iconSvg(kind ?? "switch", st),
          name: f.name || (link.entity ? entityName(hass, link.entity) : furnitureName(hass, f.type)),
          ownName: f.name || undefined,
          showName: !!f.show_name,
          text: withExtra(hhText ??
            (car
              ? this.carText(hass, car, f.type === "parking" && !!st && !PRESENT_STATES.has(st.state.toLowerCase()))
              : energyRole(f.type) === "home_battery"
              ? this.batteryText(hass, extra, power, batCharge && !batCharge.own ? batCharge.soc : null)
              : energyRole(f.type) === "wallbox"
                ? this.wallboxText(hass, extra, power)
                : energyRole(f.type) === "meter"
                  ? this.meterText(hass, power)
                  : boiler
                    ? boiler.text
                    : st && !metered
                    ? (printText || stateText(hass, st))
                    : standby
                      ? translate(hass, "pin_standby")
                      : power !== null
                        ? formatPower(hass, Math.max(0, power))
                        : "")),
          active: hhText ? true : car ? car.charging : boiler ? boiler.on : st && !metered ? isActive(st) : (power ?? 0) > (typeof f.run_w === "number" && f.run_w > 0 ? f.run_w : 5),
          unavailable: st ? isUnavailable(st) : false,
          glow: null,
          // its pin grabs the item when furnishing
          furnitureId: f.id,
          // inverter, battery, wallbox: their own text (watts, charge, status) is always worth a pin
          energyDevice: energyRole(f.type) === "inverter" || energyRole(f.type) === "home_battery" || energyRole(f.type) === "wallbox" || energyRole(f.type) === "meter" || !!car || !!extraSensor || !!shade,
          ...(standby ? { standby } : {}),
          // Cars: the car's charge and range are the point of the pin – shown in full by default
          show: f.marker ?? (car || hhText || printer?.printing ? "always" : undefined),
          fromFurniture: true,
          ...(alarmed ? { alarm: true } : {}),
        });
      }
    }
    return v;
  }

  /** furnitureMarkers after the items: the bin tags, the pinboard and the calendar, boards, pictures, neon signs. */
  private afterItems(hass: HomeAssistant, b: Building, screens: Map<string, ScreenState>, today: HouseholdItem[], glows: Map<string, Extract<ScenePiece, { kind: "glow" }>>): void {
    // the plan may label only the next pickup's bins, or only from some days before; the others keep their tap
    const tagSet = b.settings.household;
    if (tagSet?.bin_next_only || typeof tagSet?.bin_days === "number") {
      const shown = binTagsShown(this.binHolos.filter((t) => !t.icon), { nextOnly: tagSet.bin_next_only, ahead: tagSet.bin_days });
      this.binHolos = this.binHolos.filter((t) => t.icon || shown.has(t.id));
    }
    // two bins of the same kind out on the same day are one line
    // the pinboard (D628): a text helper's lines, one above the other, first in the list
    const notes = b.settings.household?.notes;
    const noteSt = notes && notes !== "none" ? hass.states[notes] : undefined;
    if (noteSt && !isUnavailable(noteSt) && noteSt.state.trim()) {
      const lines = noteSt.state
        .split(/\s*(?:\||\n|;)\s*/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 8);
      today.unshift(...lines.map((text) => ({ icon: "pin-outline", text, entity: notes as string })));
    }
    // today's calendar entries (#457), right under the pinboard
    if (this.dayEvents.length) {
      const pins = today.findIndex((it) => it.icon !== "pin-outline");
      const bins = b.floors.flatMap((fl) => fl.furniture.filter((f) => itemKind(f.type) === "waste_bin"));
      today.splice(pins < 0 ? today.length : pins, 0, ...calendarItems(untoldEvents(this.dayEvents, bins), new Date(), hass.language, undefined, { from: tagSet?.bin_from, word: translate(hass, "bin_tomorrow") }));
    }
    // the same list again is no new state: no second update of the view after every sync (#389)
    const household = today.filter((it, i) => today.findIndex((x) => x.text === it.text) === i);
    if (!sameHousehold(household, this._household)) this._household = household;
    this.cameraScreens = 0;
    // boards (#628): a frame, a TV or a wall tablet linked to a calendar, a to-do list, an image or a camera shows it
    this.boardScreens(hass, b, screens);
    // picture rules: the first rule whose entity is in its state puts its picture on the screen (a Pro feature)
    const fridges = fridgeDoors(hass, b.floors);
    for (const floor of b.floors) {
      for (const f of floor.furniture) {
        if (!f.pictures?.length || !hasScreen(f.type)) continue;
        // a fridge's screen sits on its right door: no picture while that door stands open
        if (f.type === "fridge_smart" && fridges.get(f.id)?.right) continue;
        const rule = rulesInOrder(f.pictures).find((r) => pictureRuleMatches(hass, r));
        if (!rule) continue;
        const picture = this.pictureUrl(rule.image);
        const bg: [number, number, number] = f.screen_bg === "white" ? [0.92, 0.94, 1] : [0.08, 0.08, 0.1];
        if (picture) screens.set(f.id, { color: bg, level: 1, picture, plain: true });
      }
    }
    // neon signs: their own text in tubes, lit with their light or switch (always, with nothing linked)
    for (const floor of b.floors) {
      for (const f of floor.furniture) {
        if (f.type !== "neon_sign") continue;
        const entity = this.furnitureLinks.get(f.id)?.entity ?? null;
        const lit = signLight(f, entity ? hass.states[entity] : undefined, !!entity);
        // with an entity of its own it shows that value (a fuel price, the temperature outside)
        const shown = f.sign_entity ? hass.states[f.sign_entity] : undefined;
        const value = f.sign_entity ? signValue(shown?.state, shown?.attributes?.unit_of_measurement as string | undefined, hass.entities?.[f.sign_entity]?.display_precision, hass.language) : null;
        const picture = neonSignPicture(signLines(f.sign_entity ? signText(f.sign_text, value) : f.sign_text), lit.color, lit.on, lit.level, Math.max(0.05, f.w) / Math.max(0.05, f.h), signFont(f));
        if (picture) screens.set(f.id, { color: [0.015, 0.015, 0.03], level: 1, picture, plain: true });
      }
    }
    // a module's band of light round an item, or its layers (a tank warm above, cool below): on any item, over its own glow
    for (const g of glows.values()) {
      if (g.top) screens.set(g.furnitureId, { color: g.color, level: g.level, faces: [{ part: "strata", color: g.color, top: g.top, level: g.level }] });
      else if (g.band) screens.set(g.furnitureId, { color: g.color, level: g.level, faces: [{ part: "band", color: g.color, level: g.level }] });
    }
    this.watchCameras(this.cameraScreens > 0 || !!this._through || this.projecting);
  }

  /** The calendars and lists the boards on the shown floor read (#628); none without such boards. */
  private boards?: BoardFeed;
  /** Whether the plan has any board at all: a floor change then syncs again (the boards follow the floor shown). */
  private boardsAnywhere = false;
  /** The boards' drawing and reading code (board-draw.ts), once loaded. */
  private boardDraw?: typeof import("../board-draw.ts");
  private boardDrawLoad?: Promise<void>;

  /**
   * Boards (#628): each frame, TV or wall tablet on the floor shown (the whole house: all floors) whose own Device is a
   * calendar, a to-do list, an image or a camera gets its picture, at most BOARD_MAX. Only the Device an admin chose
   * counts, never an automatic pick. A plan without boards stops the feed: no timer, no fetch.
   */
  private boardScreens(hass: HomeAssistant, b: Building, screens: Map<string, ScreenState>): void {
    const linked = (f: Furniture) => (typeof f.entity === "string" && boardSource(f.entity) && isBoardItem(f.type) ? f.entity : null);
    this.boardsAnywhere = b.floors.some((fl) => fl.furniture.some((f) => !!linked(f)));
    const shown = this.floorId ? b.floors.filter((fl) => fl.id === this.floorId) : b.floors;
    const list: { f: Furniture; entity: string; source: BoardSource }[] = [];
    for (const floor of this.boardsAnywhere ? shown : []) {
      for (const f of floor.furniture) {
        const entity = linked(f);
        if (!entity || !hass.states[entity] || list.length >= BOARD_MAX) continue;
        list.push({ f, entity, source: boardSource(entity)! });
      }
    }
    const reads = new Map(list.filter((x) => x.source === "calendar" || x.source === "todo").map((x) => [x.entity, x.source as "calendar" | "todo"]));
    if (!reads.size) {
      this.boards?.stop();
      this.boards = undefined;
    }
    if (!list.length) return;
    // the drawing and reading code is a chunk of its own: loaded with the first board, then the boards sync again
    const draw = this.boardDraw;
    if (!draw) {
      this.boardDrawLoad ??= guardImport(import("../board-draw.ts")).then(
        (m) => {
          this.boardDraw = m;
          this.syncDevices(true);
        },
        () => (this.boardDrawLoad = undefined),
      );
      // an image or a camera needs no drawing: it shows at once
    }
    if (draw && reads.size) {
      this.boards ??= new draw.BoardFeed(
        () => this.hass,
        () => this.syncDevices(true),
      );
      this.boards.show(reads);
    }
    const look = this.effectiveTheme();
    const real = look === "realistic" || look === "day";
    const texts: BoardTexts = {
      today: translate(hass, "bin_today"),
      tomorrow: translate(hass, "bin_tomorrow"),
      allDay: translate(hass, "board_all_day"),
      nothing: translate(hass, "board_nothing"),
      allDone: translate(hass, "board_all_done"),
      more: (n) => translate(hass, "board_more", { n }),
    };
    for (const { f, entity, source } of list) {
      const st = hass.states[entity];
      const frame = isPictureFrame(f.type);
      let picture: string | null = null;
      if (source === "camera") picture = this.pictureUrl(`camera:${entity}`);
      else if (source === "image") {
        const pic = st.attributes.entity_picture;
        picture = typeof pic === "string" && !isUnavailable(st) ? pic : null;
      } else {
        const data = this.boards?.data(entity);
        if (!data || !draw) continue;
        const rows = data.source === "calendar" ? draw.agendaRows(data.events, new Date(this.now()), texts, timeStyleOf(hass)) : draw.todoRows(data.items, texts);
        const style: BoardStyle = !real ? "neon" : frame || f.screen_bg === "white" ? "paper" : "screen";
        picture = draw.drawBoard({ source: data.source, title: entityName(hass, entity), rows, aspect: boardAspect(f), style, texts });
      }
      if (!picture) continue;
      // a frame's printed picture is lit by the room, not a backlight: a little less bright than a screen
      screens.set(f.id, { color: [0.03, 0.03, 0.04], level: frame && real ? 0.8 : 1, picture, plain: true });
    }
  }

  /**
   * Household: fetch the waste calendars' pickups now and every 10 minutes while bins read a calendar; the
   * timer also lets the bins start and stop glowing at their hours (14:00 the day before, noon on the day).
   */
  private watchHousehold(hass: HomeAssistant, b: Building): void {
    const items = b.floors.flatMap((f) => f.furniture).filter((f) => (itemKind(f.type) === "waste_bin" && linkedRef(f.bin_source)) || isLinkedMailbox(f));
    // the calendars chosen for the card (#457) are read through Home Assistant's own calendar API, like the bins'
    const day = householdCalendars(b.settings.household?.calendars);
    const on = (items.length > 0 || day.length > 0) && !this.replay;
    const calendars = on ? wasteCalendars(b.floors) : [];
    const key = `${calendars.join(",")}|${day.join(",")}`;
    if (!on) {
      clearInterval(this.householdTimer);
      this.householdTimer = undefined;
      this.pickupKey = "";
      this.dayEvents = [];
      return;
    }
    const fetch = async (h: HomeAssistant) => {
      const [p, d] = await Promise.all([calendars.length ? fetchPickups(h, calendars) : null, day.length ? fetchDayEvents(h, day) : null]);
      if (p) this.pickups = p;
      this.dayEvents = d ?? [];
      this.syncDevices(true);
    };
    if (key !== this.pickupKey || !this.householdTimer) {
      this.pickupKey = key;
      clearInterval(this.householdTimer);
      this.householdTimer = setInterval(() => !document.hidden && void fetch(this.hass ?? hass), 600_000);
      if (calendars.length || day.length) void fetch(hass);
      else this.dayEvents = [];
    }
  }

  /**
   * Wall switch or socket (D523, D540, #593): every gang lights while its entity is on (a light in its own colour, a
   * socket green, brighter with what it draws); a socket's power sensors count as consumers. One pin for the frame –
   * the same entity may sit on several sockets (two sockets on one relay).
   */
  private gangItem(
    hass: HomeAssistant,
    floor: Floor,
    f: Furniture,
    consumers: Consumer[],
    screens: Map<string, ScreenState>,
    consumerSensors: Set<string>,
  ): (DeviceMarker & { fromFurniture: boolean }) | null {
    const gangs = gangsOf(f);
    const socket = f.type === "wall_socket";
    const faces: NonNullable<ScreenState["faces"]> = [];
    let on = 0;
    let used = 0;
    let watts: number | null = null;
    let reachable = false;
    gangs.forEach((g, i) => {
      const ent = g.entity && g.entity !== "none" ? g.entity : null;
      const pw = g.power && g.power !== "none" ? g.power : null;
      if (!ent && !pw) return;
      used++;
      const st = ent ? hass.states[ent] : undefined;
      const w = pw ? readPower(hass.states[pw]) : null;
      if (pw && w !== null) {
        watts = (watts ?? 0) + Math.max(0, w);
        if (!consumerSensors.has(pw)) {
          consumerSensors.add(pw);
          consumers.push({ id: ent ?? pw, powerEntity: pw, floorId: floor.id, x: f.x, z: f.z, power: Math.max(0, w), circuit: f.circuit && f.circuit !== "none" ? f.circuit : undefined, ...(f.board ? { board: f.board } : {}) });
        }
      }
      if (st && !isUnavailable(st)) reachable = true;
      const active = st ? isActive(st) : (w ?? 0) > 5;
      if (!active) return;
      on++;
      const lit = st && kindOf(st.entity_id) === "light" ? lightGlow(st) : null;
      if (!socket) {
        // a switch's rocker glows softly while what it switches is on: a light in its colour, anything else in the
        // look's accent colour
        faces.push({ part: "gang", index: i, of: gangs.length, color: lit ? lit.color : [0.22, 0.88, 1], level: 0.5, accent: !lit });
        return;
      }
      const color: [number, number, number] = lit ? lit.color : [0.35, 1, 0.55];
      faces.push({ part: "gang", index: i, of: gangs.length, color, level: w !== null ? Math.min(1, 0.55 + w / 1500) : 0.8 });
    });
    if (faces.length) screens.set(f.id, { color: faces[0].color, level: faces[0].level, faces });
    if (!used) return null;
    const ids = gangEntities(f);
    const first = ids[0] ?? null;
    const st = first ? hass.states[first] : undefined;
    const room = floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points));
    const power = watts as number | null;
    // the pin stands over the plate where the 3D view draws it (on the wall face, under a low wall's top, #593)
    const at = placeWallPlate(this.floorWalls(floor), f, floor.height, mountBase(floor, f));
    return {
      id: `gangs:${f.id}`,
      floorId: floor.id,
      roomId: room?.id ?? null,
      x: at.x,
      z: at.z,
      y: f.h + 0.2 + at.y,
      icon: mdiIcon(f.icon || (socket ? "power-socket-de" : "light-switch")),
      name: f.name || (ids.length === 1 && first ? entityName(hass, first) : furnitureName(hass, f.type)),
      ownName: f.name || undefined,
      showName: !!f.show_name,
      // several gangs: how many are on (and what they draw together)
      text: used > 1 ? `${on}/${used}${power !== null ? ` · ${formatPower(hass, power)}` : ""}` : power !== null ? formatPower(hass, power) : st ? stateText(hass, st) : "",
      active: on > 0,
      unavailable: !!first && !reachable,
      glow: null,
      power: power ?? undefined,
      furnitureId: f.id,
      show: f.marker ?? undefined,
      fromFurniture: true,
    };
  }

  /**
   * Wi-Fi access point (D582): its LED ring blue while it is online, red when it is gone, and its clients on the pin
   * (which then shows by itself). Water heater: it glows warm while it heats and tells its water temperature.
   */
  private techItem(hass: HomeAssistant, floor: Floor, f: Furniture, screens: Map<string, ScreenState>, taken: Set<string>): (DeviceMarker & { fromFurniture: boolean; energyDevice?: boolean }) | null {
    const ref = (v: EntityRef | undefined) => (typeof v === "string" && v !== "none" ? v : null);
    const main = ref(f.entity);
    const st = main ? hass.states[main] : undefined;
    const room = floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points));
    const base = {
      floorId: floor.id,
      roomId: room?.id ?? null,
      x: f.x,
      z: f.z,
      ownName: f.name || undefined,
      showName: !!f.show_name,
      glow: null,
      furnitureId: f.id,
      fromFurniture: true,
    };
    if (f.type === "wifi_ap") {
      const clientsId = ref(f.clients);
      const cs = clientsId ? hass.states[clientsId] : undefined;
      const n = cs && Number.isFinite(Number(cs.state)) ? Math.round(Number(cs.state)) : null;
      // without a status entity the clients sensor tells whether it is there
      const online = main ? apOnline(st) : cs ? apOnline(cs) : null;
      if (online !== null) {
        const color: [number, number, number] = online ? [0.25, 0.6, 1] : [1, 0.25, 0.2];
        screens.set(f.id, { color, level: 0.85, faces: [{ part: "apring", color, level: 0.85 }] });
      }
      const id = main ?? clientsId;
      if (!id || taken.has(id)) return null;
      taken.add(id);
      return {
        ...base,
        id,
        y: mountBase(floor, f) - (f.variant === "wall" ? -f.h - 0.2 : 0.3),
        icon: mdiIcon(f.icon || "access-point"),
        name: f.name || entityName(hass, id),
        text: online === false ? translate(hass, "ap_offline") : n !== null ? translate(hass, "ap_clients", { n }) : st ? stateText(hass, st) : "",
        active: online === true,
        unavailable: online === false,
        // gone: its pin shows by itself
        show: f.marker ?? (online === false ? "always" : undefined),
        energyDevice: n !== null,
      };
    }
    // water heater: heating by its action, a switch that is on, or the power it draws
    const pw = ref(f.power);
    const watts = pw ? readPower(hass.states[pw]) : null;
    const runW = typeof f.run_w === "number" && f.run_w > 0 ? f.run_w : 30;
    // behind a metered smart plug the watts decide, not the plug
    const { heating, on } = waterHeating(st, watts, runW);
    if (on) screens.set(f.id, { color: [1, 0.45, 0.15], level: heating ? 0.9 : 0.3, faces: [{ part: "band", color: [1, 0.45, 0.15], level: heating ? 0.9 : 0.3 }] });
    const tempId = ref(f.water_temp);
    const ts = tempId ? hass.states[tempId] : undefined;
    const temp = ts && Number.isFinite(Number(ts.state)) ? Number(ts.state) : typeof st?.attributes.current_temperature === "number" ? (st.attributes.current_temperature as number) : null;
    const unit = (ts?.attributes.unit_of_measurement as string | undefined) ?? "°C";
    const id = main ?? tempId ?? pw;
    if (!id || taken.has(id)) return null;
    taken.add(id);
    return {
      ...base,
      id,
      y: mountBase(floor, f) + f.h + 0.25,
      icon: mdiIcon(f.icon || "water-boiler"),
      name: f.name || (main ? entityName(hass, main) : furnitureName(hass, f.type)),
      text: temp !== null ? `${formatNumber(hass, Math.round(temp))} ${unit}${heating ? " · 🔥" : ""}` : st ? stateText(hass, st) : "",
      active: heating,
      unavailable: st ? isUnavailable(st) : false,
      power: watts ?? undefined,
      show: f.marker ?? undefined,
      // its temperature is worth a pin
      energyDevice: temp !== null,
    };
  }

  /** The walls of a floor as the 3D view builds them (kept per floor object). */
  private floorWalls(floor: Floor): Wall[] {
    let walls = this.wallCache.get(floor);
    if (!walls) {
      const s = this.building?.settings;
      walls = generateWalls(floor.rooms, { exterior: s?.wall_exterior ?? 0.24, interior: s?.wall_interior ?? 0.12 }, floor.walls ?? []).walls;
      this.wallCache.set(floor, walls);
    }
    return walls;
  }

  private wallCache = new WeakMap<Floor, Wall[]>();

  /** A wall switch's or socket's menu: one button per gang, tapped it switches that gang. */
  /** The ✕ of a small window on a device. */
  private shut(close: () => void) {
    return html`<button class="fp3d-info-x" aria-label=${translate(this.hass, "close")} title=${translate(this.hass, "close")} @click=${close}>✕</button>`;
  }

  private renderGangMenu() {
    const m = this._gangMenu;
    const hass = this.hass;
    const f = m && this.building?.floors.flatMap((x) => x.furniture).find((x) => x.id === m.furnitureId);
    if (!m || !hass || !f || this.viewOnly) return nothing;
    const socket = f.type === "wall_socket";
    const close = () => (this._gangMenu = null);
    return html`<div class="fp3d-menu-backdrop" @click=${close}></div>
      <div class="fp3d-swipe fp3d-info fp3d-gang-menu" style="left:${m.x}px;top:${m.y}px">
        <span class="fp3d-info-head">${f.name || furnitureName(hass, f.type)}${this.shut(close)}</span>
        ${gangsOf(f).map((g, i) => {
          const id = g.entity && g.entity !== "none" ? g.entity : null;
          const st = id ? hass.states[id] : undefined;
          const w = g.power && g.power !== "none" ? readPower(hass.states[g.power]) : null;
          const label = `${socket ? "🔌" : "▭"} ${i + 1} · ${id ? entityName(hass, id) : "–"}`;
          return html`<button class="fp3d-chip ${st && isActive(st) ? "fp3d-gang-on" : ""}" ?disabled=${!id || (st ? isUnavailable(st) : true)}
            @click=${async () => {
              const to = st && isActive(st) ? "off" : "on";
              if (id && this.may(id) === "sheet") return this.openDevice(id);
              if (id && (await this.confirmFor(id, to))) void switchUndo(hass, [id], to, { from: this, name: planName(this.building, id) });
            }}>${label}${st ? html` <small>${stateText(hass, st)}${w !== null ? ` · ${formatPower(hass, Math.max(0, w))}` : ""}</small>` : nothing}</button>`;
        })}
      </div>`;
  }

  /** Household: how a bin or a mailbox shows now – its glow and its pin (with the days to the pickup, "post"). */
  private householdState(hass: HomeAssistant, floor: Floor, f: Furniture): { screen?: ScreenState; marker?: DeviceMarker & { fromFurniture: boolean }; item?: HouseholdItem } | null {
    if (itemKind(f.type) === "waste_bin") {
      const src = typeof f.bin_source === "string" && f.bin_source !== "none" ? f.bin_source : null;
      const due = src ? binDue(f, hass, this.pickups, new Date(), { from: this.building?.settings.household?.bin_from, until: this.building?.settings.household?.bin_until }) : null;
      // a bin marked out stands at its kerb spot (#142); not while furnishing, where it is moved by hand
      const place = this.furnish ? null : binPlace(f, !!due?.glow, binOut(f, hass));
      if (place?.kerb) this.binSpots.set(f.id, place.at);
      const [bx, bz] = place?.at ?? [f.x, f.z];
      if (!due || !src) return null;
      const text = due.days === 0 ? translate(hass, "bin_today") : due.days === 1 ? translate(hass, "bin_tomorrow") : translate(hass, "bin_in_days", { n: due.days });
      const col = binShine(f);
      const label = f.name || translate(hass, `bin_kind_${f.bin_kind ?? "rest"}` as Parameters<typeof translate>[1]);
      // a tag on the bin in its colour: when it goes out ("Tomorrow", "in 3 days"); today and tomorrow stand out.
      // A bin that is out already (its own switch) is done: "put out ✓", no longer glowing
      const out = binOut(f, hass);
      const hex = `#${col.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
      const when = out ? translate(hass, "bin_out_done") : text;
      this.binHolos.push({ id: f.id, floorId: floor.id, x: bx, z: bz, y: mountBase(floor, f) + f.h, r: Math.max(f.w, f.d) / 2, name: label, color: hex, when, soon: due.days <= 1 && !out, days: due.days, out });
      // due and still in: a dashed line on the ground to its kerb spot ("take me out")
      if (place?.cue) this.binCues.push({ floorId: floor.id, from: [f.x, f.z], to: place.cue, skip: Math.max(f.w, f.d) / 2 + 0.1, color: hex });
      // bins that go out with the same collection are one line
      const same = `${src}|${due.summary}|${due.days}|${out}`;
      const told = this.binTold.has(same);
      this.binTold.add(same);
      return {
        // the evening before and on the morning of its collection the bin shines, until it is out
        screen: due.glow && !out ? { color: col, level: 1, faces: [{ part: "lid", color: col, level: 1 }, { part: "band", color: col, level: 0.9 }] } : undefined,
        item: due.days <= 1 && !told ? { icon: out ? "check-circle-outline" : "trash-can-outline", text: `${label}: ${when}`, entity: src, hot: due.glow && !out } : undefined,
      };
    }
    if (!isLinkedMailbox(f)) {
      // a plant: thirsty – an orange band and a small hologram asking for water
      const thirsty = plantThirsty(f, hass);
      const orange: [number, number, number] = [1, 0.55, 0.12];
      const name = f.name || furnitureName(hass, f.type);
      if (!thirsty) return null;
      this.binHolos.push({ id: f.id, floorId: floor.id, x: f.x, z: f.z, y: mountBase(floor, f) + f.h, r: Math.max(f.w, f.d) / 2, name, color: "#ff8c1f", when: translate(hass, "hh_thirsty"), soon: true, days: -1, icon: "plant" });
      return {
        screen: { color: orange, level: 0.9, faces: [{ part: "band", color: orange, level: 0.9 }] },
        item: { icon: "watering-can-outline", text: translate(hass, "hh_plant", { name }), entity: (f.moisture as string) ?? null, hot: true },
      };
    }
    const flag = typeof f.entity === "string" && f.entity !== "none" ? f.entity : null;
    if (!flag) return null;
    const post = mailboxPost(f, hass);
    const amber: [number, number, number] = [1, 0.62, 0.15];
    // post: the box glows and a small hologram says so
    if (post) this.binHolos.push({ id: f.id, floorId: floor.id, x: f.x, z: f.z, y: mountBase(floor, f) + f.h, r: Math.max(f.w, f.d) / 2, name: f.name || furnitureName(hass, f.type), color: "#ffb547", when: translate(hass, "mailbox_post"), soon: true, days: -1, icon: "mail" });
    return {
      screen: post ? { color: amber, level: 1, faces: [{ part: "top", color: amber, level: 1 }, { part: "band", color: amber, level: 0.8 }] } : undefined,
      item: post ? { icon: "email-alert-outline", text: f.name ? `${iso(f.name)}: ${translate(hass, "mailbox_post")}` : translate(hass, "mailbox_post"), entity: flag, hot: true } : undefined,
    };
  }

  /** Time travel: each running robot's way through the rooms it cleaned so far (their centres, in order). */
  private robotPaths(hass: HomeAssistant, b: Building): { floorId: string; points: [number, number][] }[] {
    const r = this.replay;
    if (!r) return [];
    const out: { floorId: string; points: [number, number][] }[] = [];
    for (const floor of b.floors) {
      const rooms = floor.rooms.filter((room) => room.points.length >= 3);
      for (const f of floor.furniture) {
        if (!isRobotVacuum(f.type)) continue;
        const entity = this.furnitureLinks?.get(f.id)?.entity ?? null;
        if (!entity) continue;
        const names = r.robotRooms(entity, robotRoomSensor(hass, entity, f.room_sensor));
        const points: [number, number][] = [];
        for (const name of names) {
          const room = roomNamed(hass, rooms, name);
          const c = room ? (centroid(room.points) as [number, number]) : null;
          const last = points[points.length - 1];
          if (c && (!last || last[0] !== c[0] || last[1] !== c[1])) points.push([c[0], c[1]]);
        }
        if (points.length) out.push({ floorId: floor.id, points });
      }
    }
    return out;
  }

  /** The trail's spots right now: history rows plus the sensors that are on. */
  private trailNow(hass: HomeAssistant, b: Building) {
    const now = this.now();
    const sources = trailSources(hass, b);
    // time travel: the rows come from the replayed history, up to the replayed moment
    const rows = this.replay ? this.replay.rows(sources.map((s) => s.entity), now - TRAIL_WINDOW_MS, now) : this.trailRows;
    const live = sources.map((s) => {
      const st = hass.states[s.entity];
      return { entity: s.entity, state: st?.state, lastChanged: st?.last_changed ? Date.parse(st.last_changed) : undefined };
    });
    return trailPoints(sources, trailEvents(rows, live, now), now);
  }

  /** While the trail is shown, the sensors' history of the last half hour is fetched, again every minute. */
  private watchTrail(): void {
    clearInterval(this.trailTimer);
    this.trailTimer = undefined;
    // time travel brings its own rows (see trailNow)
    if (!this.trail || this.replay) {
      this.trailRows = {};
      this.syncDevices(true);
      return;
    }
    const fetch = async () => {
      const hass = this.hass;
      const b = this.building;
      if (!hass || !b || document.hidden) return;
      const ids = trailSources(hass, b).map((s) => s.entity);
      if (!ids.length) return;
      try {
        const rows = await hass.callWS<Record<string, HistoryRow[]> | null>({
          type: "history/history_during_period",
          start_time: new Date(Date.now() - TRAIL_WINDOW_MS).toISOString(),
          entity_ids: ids,
          minimal_response: true,
          no_attributes: true,
          significant_changes_only: false,
        });
        this.trailRows = rows ?? {};
      } catch {
        this.trailRows = {};
      }
      this.syncDevices(true);
    };
    void fetch();
    this.trailTimer = setInterval(() => void fetch(), 60000);
  }

  /** While a screen shows a camera, its snapshot is fetched again every few seconds (slower on the tablet level). */
  /** Lab prototype: cameras placed in the plan whose current picture is cast onto it. */
  private projecting = false;

  private projectedCameras(hass: HomeAssistant, b: Building): { id: string; url: string }[] {
    const out: { id: string; url: string }[] = [];
    // the camera projection is a parked prototype: its own switch ("?fp3d_projection=1"), not the lab's
    if (projectionOn()) {
      const ids = new Set(b.floors.flatMap((f) => f.placements.map((p) => p.entity_id)).filter((id) => kindOf(id) === "camera"));
      for (const id of ids) {
        const st = hass.states[id];
        const picture = st?.attributes.entity_picture as string | undefined;
        if (!picture || isUnavailable(st)) continue;
        out.push({ id, url: picture.startsWith("data:") ? picture : `${picture}${picture.includes("?") ? "&" : "?"}fp3d=${this.cameraTick}` });
      }
    }
    this.projecting = out.length > 0;
    return out;
  }

  private watchCameras(on: boolean): void {
    if (on && !this.cameraTimer) {
      this.cameraTimer = setInterval(() => {
        if (document.hidden) return;
        this.cameraTick++;
        this.syncDevices(true);
        if (this._through) this.requestUpdate();
      }, this._low ? 10000 : 5000);
    } else if (!on && this.cameraTimer) {
      clearInterval(this.cameraTimer);
      this.cameraTimer = undefined;
    }
  }

  /** A picture rule's image as a URL: http(s) as is, a camera's current snapshot, a stored image as a data URL (fetched once). */
  private pictureUrl(image: string): string | null {
    if (/^https?:\/\//.test(image)) return image;
    if (image.startsWith("camera:")) {
      const st = this.hass.states[image.slice(7)];
      const picture = st?.attributes.entity_picture as string | undefined;
      if (!picture || isUnavailable(st)) return null;
      this.cameraScreens++;
      return picture.startsWith("data:") ? picture : `${picture}${picture.includes("?") ? "&" : "?"}fp3d=${this.cameraTick}`;
    }
    const cached = this.pictureUrls.get(image);
    if (!cached.fetch) return cached.url;
    this.pictureUrls.set(image, null);
    const home = this.home;
    fetchImage(this.hass, image, home).then(
      (url) => {
        // the home changed meanwhile: this picture is not of the home shown any more
        if (home !== this.home) return;
        this.pictureUrls.set(image, url);
        this.syncDevices(true);
      },
      () => undefined,
    );
    return null;
  }

  /**
   * Furniture a robot vacuum drives around: what stands on the floor of the room (cabinets, sofas,
   * beds, appliances). It drives under tables, desks, chairs and stools, over rugs and under anything
   * hung on the wall.
   */
  private robotObstacles(floor: Building["floors"][number], room: [number, number][]): [number, number][][] {
    const OPEN_BELOW = new Set(["rug", "worktop", "table", "table_round", "coffee_table", "chair", "office_chair", "stool", "bar_stool", "bench", "desk", "robot_vacuum", "parking", "stairwell", "radiator", "ac_unit", "tv_wall", "kitchen_wall", "led_strip", "neon_sign"]);
    return floor.furniture
      .filter((m) => {
        if (OPEN_BELOW.has(m.type) || (m.type.startsWith("lamp_") && m.type !== "lamp_floor" && m.type !== "lamp_uplight")) return false;
        if (m.h < 0.04 || mountBase(floor, m) > 0.12) return false;
        const item = packItem(m.type);
        if (item && (item.hole || /table|desk|chair|stool|bench|rug|carpet|mat$/.test(m.type))) return false;
        return pointInPolygon([m.x, m.z], room) || furnitureFootprint(m).some((p) => pointInPolygon(p, room));
      })
      .map((m) => furnitureFootprint(m));
  }

  /** Robot vacuums (docks with a vacuum entity): where they rest and what they do. */
  private robotInfos(hass: HomeAssistant, b: Building): RobotInfo[] {
    const out: RobotInfo[] = [];
    for (const floor of b.floors) {
      for (const f of floor.furniture) {
        if (isRobotMower(f.type)) {
          out.push(this.mowerInfo(hass, floor, f));
          continue;
        }
        if (!isRobotVacuum(f.type)) continue;
        const entity = this.furnitureLinks.get(f.id)?.entity ?? null;
        const state = entity ? hass.states[entity]?.state : undefined;
        const mode: RobotInfo["mode"] =
          vacuumCleaning(state) ? "cleaning" : state === "returning" ? "returning" : state === "error" ? "error" : state === "docked" || !state ? "docked" : "idle";
        // the robot rests in front of its dock, facing away from it
        const a = (f.rotation * Math.PI) / 180;
        // a pack's dock: its own robot (taken out of the dock's model) rests where the model has it and drives (#645)
        const pack = isPackType(f.type);
        const off = f.d * (pack ? packRobotCentre(packItem(f.type)) : 0.14);
        const rest: [number, number] = [f.x - Math.sin(a) * off, f.z + Math.cos(a) * off];
        // the room the robot reports (a "current room" sensor), else the room of its dock. A robot with maps of several
        // floors reports rooms of a floor it was carried to: it cleans there, unless that floor has a dock of its own
        // for the same vacuum (#521)
        const drawn = (fl: Building["floors"][number]) => ({ id: fl.id, rooms: fl.rooms.filter((r) => r.points.length >= 3) });
        const rooms = drawn(floor).rooms;
        const docked = new Set(b.floors.filter((fl) => fl !== floor && fl.furniture.some((m) => isRobotVacuum(m.type) && (this.furnitureLinks.get(m.id)?.entity ?? null) === entity)).map((fl) => fl.id));
        const reported = mode === "cleaning" && entity ? robotRoomAcross(hass, b.floors.map(drawn), floor.id, entity, robotRoomSensor(hass, entity, f.room_sensor), docked) : null;
        const on = (reported && b.floors.find((fl) => fl.id === reported.floor.id)) || floor;
        const room = reported?.room ?? rooms.find((r) => pointInPolygon(rest, r.points));
        const obstacles = mode === "cleaning" && room ? this.robotObstacles(on, room.points) : [];
        out.push({ id: f.id, floorId: on.id, rest, restHeading: -a, mode, room: room?.points ?? null, roomId: room?.id ?? null, obstacles, ...(pack ? { model: { type: f.type, w: f.w, d: f.d, h: f.h } } : {}) });
      }
    }
    return out;
  }

  /**
   * A robot mower's dock (#605): its `lawn_mower` entity's state; while it mows it drives lanes over the lawn by its
   * dock (a lawn area of the plan, else a lawn item from the library) around the furniture, beds and ponds on it.
   */
  private mowerInfo(hass: HomeAssistant, floor: Floor, f: Furniture): RobotInfo {
    const entity = this.furnitureLinks.get(f.id)?.entity ?? null;
    const mode = mowerMode(entity ? hass.states[entity]?.state : undefined);
    const a = (f.rotation * Math.PI) / 180;
    const off = f.d * packRobotCentre(packItem(f.type));
    const rest: [number, number] = [f.x - Math.sin(a) * off, f.z + Math.cos(a) * off];
    const areas = (floor.outdoor ?? []).filter((o) => o.type === "lawn" && o.points.length >= 3);
    const items = floor.furniture.filter((m) => /^lawn|^grass|meadow/.test(packInfo(m.type)?.family ?? ""));
    const lawns: { id: string; points: Vec2[] }[] = [...areas.map((o) => ({ id: o.id, points: o.points })), ...items.map((m) => ({ id: m.id, points: furnitureFootprint(m) }))];
    const points = lawnFor(rest, lawns.map((l) => l.points));
    const lawn = points ? lawns.find((l) => l.points === points)! : null;
    const obstacles = mode === "cleaning" && lawn
      ? [
          // what stands on it (flat lawn items are no obstacle: robotObstacles leaves out items under 4 cm)
          ...this.robotObstacles(floor, lawn.points),
          // beds, ponds, paths and terraces lying in the lawn
          ...(floor.outdoor ?? []).filter((o) => o.type !== "lawn" && o.points.length >= 3 && pointInPolygon(centroid(o.points) as Vec2, lawn.points)).map((o) => o.points),
        ]
      : [];
    return { id: f.id, floorId: floor.id, rest, restHeading: -a, mode, room: lawn?.points ?? null, roomId: lawn?.id ?? null, obstacles, model: { type: f.type, w: f.w, d: f.d, h: f.h } };
  }

  /** Home battery: "64 % · ▲ 1,5 kW" (▲ charging, ▼ discharging; its power sensor counts discharging positive). */
  private batteryText(hass: HomeAssistant, soc: string | null, power: number | null, systemSoc: number | null = null): string {
    const v = soc ? Number(hass.states[soc]?.state) : Number.NaN;
    const parts: string[] = [];
    if (Number.isFinite(v)) parts.push(`${formatNumber(hass, v, 0)} %`);
    // no sensor of its own: the inverter's system average, labelled as such (#282)
    else if (systemSoc !== null) parts.push(`${formatNumber(hass, systemSoc, 0)} % ${translate(hass, "battery_system_avg")}`);
    if (power !== null && Math.abs(power) >= 10) parts.push(`${power < 0 ? "▲" : "▼"} ${formatPower(hass, Math.abs(power))}`);
    return parts.join(" · ");
  }

  /** Wallbox: "charging · 11 kW", "plugged in" or its power, from a status sensor (on/off or a state such as charging). */
  /** The meter: what the house draws from the grid, or feeds into it. */
  private meterText(hass: HomeAssistant, power: number | null): string {
    if (power === null) return "";
    if (Math.abs(power) < 5) return formatPower(hass, 0);
    return `${translate(hass, power < 0 ? "energy_grid_export" : "energy_grid_import")} ${formatPower(hass, Math.abs(power))}`;
  }

  /** The charger that this device is, for its sheet: its words as a line of their own. */
  private chargerOf(id: string): SheetArgs["charger"] {
    const hass = this.rawHass;
    for (const f of this.building?.floors.flatMap((x) => x.furniture) ?? []) {
      if (energyRole(f.type) !== "wallbox" || this.whereInput?.furnitureTargets.get(f.id) !== id) continue;
      const power = this.furnitureLinks.get(f.id)?.power ?? null;
      const status = f.status && f.status !== "none" ? f.status : null;
      const watts = power ? readPower(hass?.states[power]) : null;
      const text = hass ? this.wallboxText(hass, status, watts) : "";
      return { text: text.charAt(0).toLocaleUpperCase(hass?.language) + text.slice(1), on: (watts ?? 0) > 50 || chargerStatus(String(hass?.states[status ?? ""]?.state ?? "")).charging, from: [status, power] };
    }
    return undefined;
  }

  private wallboxText(hass: HomeAssistant, status: string | null, power: number | null): string {
    const st = status ? hass.states[status] : undefined;
    const raw = String(st?.state ?? "").toLowerCase();
    // whole words: "not_charging", "ready_to_charge" or "charger_free" are no charging, "disconnected" no car
    const read = chargerStatus(raw);
    const charging = (power ?? 0) > 50 || read.charging;
    const plugged = st?.entity_id.startsWith("binary_sensor.") ? raw === "on" : read.plugged;
    const label = charging ? translate(hass, "wallbox_charging") : plugged ? translate(hass, "wallbox_plugged") : st && !isUnavailable(st) && !st.entity_id.startsWith("binary_sensor.") ? stateText(hass, st) : "";
    const watts = power !== null && power > 50 ? formatPower(hass, power) : "";
    return [label, watts].filter(Boolean).join(" · ");
  }

  /** The glowing faces of an item with a state entity (none while nothing is on). */
  private stateFaces(hass: HomeAssistant, f: Furniture): NonNullable<ScreenState["faces"]> {
    const out: NonNullable<ScreenState["faces"]> = [];
    // the second state only counts beside a first one: the editor hides it once the first is "none" (#645)
    const refs: [EntityRef | undefined, "all" | "left" | "right" | "top" | "bottom"][] = f.state_entity && f.state_entity !== "none" && f.state_entity2 && f.state_entity2 !== "none"
      ? [
          [f.state_entity, f.state_split === "top_bottom" ? "bottom" : "left"],
          [f.state_entity2, f.state_split === "top_bottom" ? "top" : "right"],
        ]
      : [[f.state_entity, "all"]];
    for (const [ref, part] of refs) {
      if (!ref || ref === "none") continue;
      const st = hass.states[ref];
      if (!st || isUnavailable(st)) continue;
      const on = isActive(st) || st.state === "home" || st.state === "occupied" || st.state === "on";
      if (!on) continue;
      const lit = kindOf(ref) === "light" ? lightGlow(st) : null;
      out.push({ part, color: lit ? lit.color : [1, 0.71, 0.28], level: lit ? lit.level : 0.85 });
    }
    return out;
  }

  /** Cars: the pin text of a parking spot – charge, range, charging power, lock; "away · zone" when the car is out. */
  private carText(hass: HomeAssistant, car: CarState, absent: boolean): string {
    const t = (k: Parameters<typeof translate>[1]) => translate(hass, k);
    if (absent || car.away !== null) {
      const where = car.away ? ` · ${car.away}` : "";
      return `${t("car_away")}${where}`;
    }
    const parts: string[] = [];
    if (car.soc !== null) parts.push(`${formatNumber(hass, car.soc, 0)} %`);
    if (car.range !== null) parts.push(`${formatNumber(hass, car.range, 0)} ${car.rangeUnit}`);
    if (car.charging) parts.push(car.chargingW !== null ? `⚡ ${formatPower(hass, car.chargingW)}` : `⚡ ${t("car_charging_short")}`);
    else if (car.plugged) parts.push(`🔌`);
    if (car.locked !== null) parts.push(car.locked ? "🔒" : "🔓");
    return parts.join(" · ");
  }

  /** The ceiling height on a floor at a point: the floor height, a room's own ceiling (#30), or lower under a roof slope (#168). */
  private ceilingAt(floor: Building["floors"][number], x: number, z: number): number {
    // a room with a ceiling of its own (#30)
    const own = floor.rooms.find((r) => r.ceiling_height && r.points.length >= 3 && pointInPolygon([x, z], r.points))?.ceiling_height;
    // a room may reach above the floor's height (a vaulted living room open to the roof, #379)
    const room = own || floor.height;
    const b = this.building;
    if (!b || !activeSections(b).some((sec) => sectionCutsBelow(sec, floor.elevation + room) && sectionAbove(sec, floor.elevation))) return room;
    const under = roofUnderAt(b, x, z, floor.elevation);
    return under === null ? room : Math.max(0.5, Math.min(room, under - floor.elevation));
  }

  /**
   * Where an item sits on its floor (#393): its room, its pin's height, a lamp's heights. The plan and the packs alone
   * decide it, so it is worked out once per plan (the floor, the item and the building as they are), not per sync.
   */
  private placeOf(floor: Floor, f: Furniture): ItemPlace {
    const packs = packsVersion();
    let m = this.placeMemo.get(floor);
    if (!m || m.from !== this.building || m.packs !== packs) {
      m = { from: this.building, packs, at: new Map() };
      this.placeMemo.set(floor, m);
    }
    let p = m.at.get(f.id);
    if (!p || p.f !== f || !sameFields(f, p.fv)) m.at.set(f.id, (p = { f, fv: { ...f }, hold: roomHolding(floor, f.x, f.z)?.id ?? null }));
    return p;
  }

  /** A lamp's model, room and heights on its floor (lampMarker): the plan alone decides them. */
  private lampPlace(floor: Floor, f: Furniture, inRoom: boolean): LampPlace {
    const item = packItem(f.type);
    const model = LAMP_MODEL[f.type] ?? item?.light ?? "floor";
    // a height above the floor set by hand wins (a table lamp on a shelf, a floor lamp on a platform);
    // an LED strip outside the house counts from the ground there (a path light flush with the lawn)
    const base0 = model === "strip" && !inRoom
      ? outdoorGround(floor, f.x, f.z) + (f.mount_y ?? 0)
      : f.mount_y != null && !item
      ? f.mount_y
      : item || model === "wall" || model === "strip"
      ? mountBase(floor, f)
      : model === "table"
        ? surfaceHeight(floor, f.x, f.z, f.h)
        : model === "bollard" || model === "garden"
          ? outdoorGround(floor, f.x, f.z)
          : 0;
    const room = floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points));
    // under a sloped roof the ceiling is the roof's underside: lamps hung from it follow the slope (#168)
    const ceiling = this.ceilingAt(floor, f.x, f.z);
    const hung = (item ? item.mount === "ceiling" : ["ceiling", "downlight", "spot", "panel", "pendant", "fan"].includes(model)) && f.mount_y == null;
    const slopeDrop = hung ? floor.height - ceiling : 0;
    const base = item && hung ? Math.max(0, base0 - slopeDrop) : base0;
    // a spot lowered by hand hangs from its own "ceiling" (under a wall cabinet, #311)
    const top = LIFT_SPOTS.has(f.type) && f.mount_y != null ? Math.min(floor.height, f.mount_y + spotDepth(f.type, f.h)) : Math.abs(slopeDrop) > 0.01 ? ceiling : undefined;
    const H = top ?? floor.height;
    // pack lamps: the marker sits above the lamp (below it when it hangs from the ceiling)
    const y = item
      ? item.mount === "ceiling"
        ? Math.max(0.5, base - 0.15)
        : base + f.h + 0.2
      : {
      ceiling: H - 0.3,
      downlight: H - 0.25,
      spot: H - 0.35,
      panel: H - 0.25,
      pendant: Math.max(0.6, H - f.h - 0.25),
      fan: Math.max(0.6, H - f.h - 0.25),
      floor: base + f.h + 0.25,
      uplight: base + f.h + 0.25,
      table: base + f.h + 0.2,
      wall: base + f.h + 0.2,
      strip: f.upright ? base + f.w + 0.15 : Math.max(0.3, base - 0.2),
      bollard: base + f.h + 0.25,
      garden: base + f.h + 0.25,
    }[model as "floor"];
    // where its ring stands while it is open: a hanging one's shade at the lower end, not its cord (#887)
    const hangs = item ? item.mount === "ceiling" : ["ceiling", "downlight", "spot", "panel", "pendant", "fan"].includes(model);
    const mid = hangs ? (item ? base : Math.max(0.4, H - f.h)) + Math.min(0.12, f.h / 2) : base + (model === "strip" && !f.upright ? 0 : f.h / 2);
    return { model, roomId: room?.id ?? null, base, top, y, mid, lightY: item ? (item.mount === "ceiling" ? base : base + f.h * 0.85) : undefined };
  }

  /** A lamp: its 3D model glows with the linked light and is tapped directly. */
  private lampMarker(hass: HomeAssistant, floor: Building["floors"][number], f: Furniture, entity: string | null): DeviceMarker & { fromFurniture: boolean } {
    const st = entity ? hass.states[entity] : undefined;
    const at = this.placeOf(floor, f);
    const { model, roomId, base, top, y, mid, lightY } = (at.lamp ??= this.lampPlace(floor, f, !!at.hold));
    const item = packItem(f.type);
    return {
      // a lamp without a light keeps a key of its own (it is drawn, but not tappable)
      id: entity ?? `lamp:${f.id}`,
      floorId: floor.id,
      roomId,
      x: f.x,
      z: f.z,
      y,
      mid,
      icon: iconSvg("light"),
      name: f.name || (entity ? entityName(hass, entity) : furnitureName(hass, f.type)),
      text: st ? stateText(hass, st) : "",
      active: st ? isActive(st) : false,
      unavailable: st ? isUnavailable(st) : false,
      glow: st ? scaleGlow(onlyColor(lightGlow(st, f.color_entity && f.color_entity !== "none" ? hass.states[f.color_entity] : undefined), f.only_color), f.glow_scale) : null,
      lamp: model as DeviceMarker["lamp"],
      rotation: f.rotation,
      mirror: !!f.mirror,
      colors: f.colors,
      materials: f.materials,
      roll: f.tilt ?? 0,
      upright: !!f.upright,
      rise: f.rise ?? 0,
      // a ceiling fan's blades turn with its fan entity (D606)
      // (negative in reverse, the winter mode, #622)
      fanSpeed: model === "fan" ? fanTurn(f.fan && f.fan !== "none" ? hass.states[f.fan] : undefined) : undefined,
      size: [f.w, f.d, f.h],
      base,
      top,
      pickable: !!entity,
      furnitureId: f.id,
      pack: item ? f.type : null,
      lightY,
      // a running colour effect – not a "mode" some integrations report as their effect (LocalTuya: "white",
      // "colour"; others "manual", "default", an empty one)
      effect: !!st && st.state === "on" && typeof st.attributes.effect === "string" && !/^(none|off|solid|static|normal|white|colou?r|rgb|manual|default|-|)$/i.test(st.attributes.effect.trim()),
      variant: f.variant,
      show: f.marker ?? undefined,
      fromFurniture: true,
    };
  }

  /**
   * Marker rule: "important" leaves out devices that their 3D object stands for (lamps, a TV that is
   * off) and keeps devices without an object (sensors, heating, switches) and values (watts, the app).
   */
  /** Whether a symbol stands in the room (or outdoor area) open now. */
  private inOpenRoom(m: DeviceMarker): boolean {
    return !!this.roomId && this.zoneOf(m) === this.roomId;
  }

  /** The room or outdoor area a symbol belongs to: its room, else the one it stands in. */
  private zoneOf(m: DeviceMarker): string | null {
    if (m.roomId) return m.roomId;
    const floor = this.building?.floors.find((f) => f.id === m.floorId);
    return (floor && zonesOf(floor).find((r) => r.points.length >= 3 && pointInPolygon([m.x, m.z], r.points))?.id) ?? null;
  }

  /** The device that tells each room's temperature, for the room's line. */
  private temps = new Map<string, string>();
  private roomTemp(id: string): string {
    // as the list of rooms and the tiles say it
    const floor = this.building?.floors.find((f) => f.rooms.some((r) => r.id === id));
    const c = floor && this.hass && this.temps.has(id) ? roomClimateValue(this.hass, floor, floor.rooms.find((r) => r.id === id)!, "temperature") : null;
    if (c !== null) return `${formatNumber(this.hass!, fromCelsius(this.hass!, c), 1)} ${tempUnit(this.hass!)}`;
    const st = this.hass?.states[this.temps.get(id) ?? ""];
    if (!st || !this.hass) return "";
    const v = Number(st.attributes.current_temperature ?? st.state);
    return `${formatNumber(this.hass, v, 1)} ${st.attributes.unit_of_measurement ?? tempUnit(this.hass)}`;
  }

  /** The symbols of the last sync, and how many of the open room's are quiet (its chip, #802). */
  private devicePins: DeviceMarker[] = [];
  private countQuiet(): void {
    const n = this.roomId && !this.flowUp ? this.devicePins.filter((m) => m.zone === this.roomId && m.matter === 0).length : 0;
    if (n !== this._roomRest) this._roomRest = n;
  }

  /**
   * The icon (#536) or card (#537) rules of the plan by furniture id and by placed entity, and whether one of them has
   * a time condition; found again only when the plan changes.
   */
  private rulesOf(b: Building, which: "icon" | "card"): RuleIndex {
    const had = this.ruleIndex[which];
    if (had?.from === b) return had;
    const list = itemRules(b, which);
    const index: RuleIndex = {
      from: b,
      list,
      furniture: new Map(list.filter((r) => r.kind === "furniture").map((r) => [r.key, r])),
      placements: new Map(list.filter((r) => r.kind === "placement").map((r) => [r.key, r])),
      timed: rulesTimed(b, which),
    };
    this.ruleIndex[which] = index;
    return index;
  }

  private iconRulesOf(b: Building): RuleIndex {
    return this.rulesOf(b, "icon");
  }

  private ruleIndex: Partial<Record<"icon" | "card", RuleIndex>> = {};
  /** What the icon and card rules said at the last sync (#536, #537): the minute timer redraws only when one turned. */
  private iconSig = "";
  /** What each card rule says at the last sync (#537), by card key ("f:<id>", "p:<entity>", "main", "household"). */
  private cardRuled = new Map<string, boolean>();
  /** The card the viewer last touched (#537): its rule does not take it away until the viewer moves on. */
  private cardHeld: string | null = null;

  /** The entity "this item" means in a rule (#535): a placed device's own, a furniture item's linked one or its power sensor (none: null). */
  private ruleSelf(r: ItemRule): string | null {
    const links = r.kind === "furniture" ? this.furnitureLinks?.get(r.key) : undefined;
    const e = r.kind === "placement" ? r.item.entity_id : (links?.entity ?? (r.item.entity && r.item.entity !== "none" ? r.item.entity : null) ?? links?.power ?? null);
    return e && e !== "none" ? e : null;
  }

  /** The rules the plan's settings give the main solar card and "Today in the household" (#537), with what "this item" is there. */
  private settingsRules(b: Building): [key: string, rule: ShowRule | null | undefined, self: string | null][] {
    return [
      ["main", b.settings.roof.hologram?.card_rule, b.settings.roof.hologram?.card_rule?.conditions?.length ? mainSolarSensor(b, (f) => this.furnitureLinks?.get(f.id)?.power ?? null) : null],
      ["household", b.settings.household?.card_rule, null],
    ];
  }

  /**
   * What each icon and card rule says now, as one text (judged into `judged` and `cards`, so a sync asks each rule once).
   */
  private iconRuleSig(hass: HomeAssistant, now: number, judged = new Map<ItemRule, boolean>(), cards = new Map<string, boolean>()): string {
    const at = new Date(now);
    let sig = "";
    for (const r of this.ruleIndex.icon?.list ?? []) {
      const shows = ruleShows(r.rule, this.ruleSelf(r), hass.states, at);
      judged.set(r, shows);
      sig += shows ? "1" : "0";
    }
    for (const r of this.ruleIndex.card?.list ?? []) {
      const shows = ruleShows(r.rule, this.ruleSelf(r), hass.states, at);
      cards.set(`${r.kind === "furniture" ? "f" : "p"}:${r.key}`, shows);
      sig += shows ? "1" : "0";
    }
    const b = this.ruleIndex.card?.from;
    if (b)
      for (const [key, rule, self] of this.settingsRules(b)) {
        if (!rule?.conditions?.length) continue;
        const shows = ruleShows(rule, self, hass.states, at);
        cards.set(key, shows);
        sig += shows ? "1" : "0";
      }
    return sig;
  }

  /**
   * Whether a card's rule lets it show (#537): the editor shows every card; the card the viewer touched last stays.
   * `key`: the card's item ("f:<id>", "p:<entity>") or "main" / "household"; none: no rule.
   */
  private cardShown(key: string | undefined): boolean {
    return !key || this.furnish || this.cardKept(key) || this.cardRuled.get(key) !== false;
  }

  /**
   * The one place that says which cards a rule may not take away now (#537, #541, #543): the card the viewer touched
   * last (until a touch elsewhere or this device's hold time without a touch on it: onCardTouch, holdAgain, letGo) and the
   * card open in the zoom view (until it closes). Change the hold here.
   */
  private cardKept(key: string): boolean {
    return key === this.cardHeld || (!!this._zoom && this._holos.some((c) => c.rule === key && zoomKey(c) === this._zoom));
  }

  /**
   * A touch on a glass card or "Today in the household" holds that card (#537): its rule does not take it away while
   * the viewer uses it. A touch anywhere else lets it go, and a card its rule hides meanwhile goes then.
   */
  private onCardTouch = (e: Event): void => {
    let key: string | null = null;
    for (const n of e.composedPath() as { getAttribute?: (a: string) => string | null; classList?: DOMTokenList }[]) {
      const at = n.getAttribute?.("data-holo");
      if (at != null) {
        const card = this._holos[Number(at)];
        // (a card that a tap brought stays until it is closed)
        key = card?.media?.asked ? null : (card?.rule ?? null);
        break;
      }
      if (n.classList?.contains("fp3d-hh")) {
        key = "household";
        break;
      }
    }
    if (key === this.cardHeld) return this.holdAgain();
    const was = this.cardHeld;
    this.cardHeld = key;
    this.holdAgain();
    if (was && this.goesNow(was)) this.syncDevices(false, true);
  };

  /** Whether a card goes when nothing holds it any more: its rule hides it, or its player plays no more. */
  private goesNow(key: string): boolean {
    return this.cardRuled.get(key) === false || this._holos.some((c) => c.rule === key && c.media && c.media.state !== "playing");
  }

  private holdTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Starts the held card's time again (#543): after this device's hold time (card-times.ts, read each time) without a
   * touch on the card, it obeys its rule again (letGo).
   */
  private holdAgain(): void {
    clearTimeout(this.holdTimer);
    if (this.cardHeld) this.holdTimer = setTimeout(() => this.letGo(), cardHoldMs(devicePref(CARD_HOLD_KEY)));
  }

  /** The held card's time ran out (#543): it follows its rule again. Open in the zoom view it stays; its time starts again when the view closes (zoomTo). */
  private letGo(): void {
    const was = this.cardHeld;
    if (!was || this._holos.some((c) => c.rule === was && zoomKey(c) === this._zoom)) return;
    this.cardHeld = null;
    if (this.goesNow(was)) this.syncDevices(false, true);
  }

  /** Whether the item's icon rule lets the marker's icon show (#536); null: no rule (or the editor, which shows every item). */
  private iconRuleShows(m: { id: string; furnitureId?: string }, judged: Map<ItemRule, boolean>): boolean | null {
    const icons = this.ruleIndex.icon;
    if (this.furnish || !icons) return null;
    const r = m.furnitureId ? icons.furniture.get(m.furnitureId) : icons.placements.get(m.id);
    return r ? (judged.get(r) ?? null) : null;
  }

  /**
   * Whether the marker shows its icon (pin). `rule`: what the item's icon rule says (#536), null for none. The icon
   * setting decides whether the item may have an icon (Hide: never), the rule decides when, in place of the automatic choice.
   */
  private showPin(m: DeviceMarker & { fromFurniture?: boolean; energyDevice?: boolean }, rule: boolean | null = null): boolean {
    // while furnishing every placed device has a pin to grab it by
    if (this.furnish && !m.fromFurniture) return true;
    // the device's own setting wins over the marker mode (except "none", which hides every marker)
    if (m.show === "never" || this.markerMode === "none") return false;
    if (rule !== null) return rule && (this.markerMode !== "room" || this.inOpenRoom(m));
    if (m.show === "always" || this.markerMode === "all") return true;
    // only in rooms: none in the house and floor views, in an open room every symbol of that room (D477)
    if (this.markerMode === "room") return this.inOpenRoom(m);
    if (m.lamp || m.model) return false;
    const kind = kindOf(m.id);
    if (kind === "light") return false;
    if (m.fromFurniture) return (m.power ?? 0) >= 1 || (kind === "media" && m.active) || (!!m.energyDevice && !!m.text);
    return true;
  }

  /** Tapping a window opens its blind (or contact); a door or garage door its cover or contact. */
  private openingTargets(): Map<string, string> {
    const out = new Map<string, string>();
    for (const [id, e] of this.openingLinks ?? []) {
      // a door with a smart lock (and no drive) offers to lock or unlock it (#682); a garage door driven by a pulse
      // switch or button presses it (#677): both go through the opening itself
      if ((e.lock && !e.cover) || isPulseDrive(e.cover)) {
        out.set(id, `opening:${id}`);
        continue;
      }
      // a window with a motor and a blind has two things to move: its sheet shows both (public #7)
      const target = e.motor && e.cover ? `opening:${id}` : (e.motor ?? e.cover ?? e.contact ?? e.tilt);
      if (target) out.set(id, target);
    }
    return out;
  }

  /** Pictures of the floors, drawn a moment after the plan or the look changed (once, not per frame). */
  private scheduleThumbs(delay = 600, asked = false): void {
    clearTimeout(this.thumbTimer);
    const turn = ++this.thumbTurn;
    const floors = this.building?.floors.filter((f) => f.rooms.length).length ?? 0;
    // folded to names: the last pictures stay for the next unfolding, which then shows them at once; none is drawn
    if (this.bar && this.thumbsSaved !== "0") return;
    if (!this.floorThumbs || floors < 2 || this.phoneLabels() || this.tabsMode()) {
      // already empty: no new array, no second update after every sync (#389)
      if (this._thumbs.length) this._thumbs = [];
      return;
    }
    // at most every few seconds, however often lamps change (the tablet level waits longer)
    const wait = asked ? delay : Math.max(delay, this.thumbsAt + (this._low ? 8000 : 4000) - Date.now());
    const draw = () => {
      // at night (kiosk) the pictures are drawn once and then rest
      if (!this.viewer || (this.dimmed && this._thumbs.length)) return;
      // a hidden tab draws nothing; the pictures follow once it shows again
      if (document.hidden || (this.bar && this.roomId)) {
        // nor does an open room: the rest of the house is not drawn then
        this.scheduleThumbs(3000);
        return;
      }
      // a new look still compiling, a new home still coming in: the pictures follow right after (#131)
      if (this.viewer.busy()) {
        this.thumbTimer = setTimeout(draw, 300);
        return;
      }
      // their shaders first, in the background: nothing holds still while they are made
      const warm = this.viewer.warmThumbnails();
      if (warm) {
        void warm.then(() => {
          if (turn === this.thumbTurn) draw();
        });
        return;
      }
      this.thumbsAt = Date.now();
      this._thumbs = this.viewer.floorThumbnails(this.narrowThumbs ? 104 : 150, this.narrowThumbs ? 78 : 112);
    };
    this.thumbTimer = setTimeout(draw, wait);
  }

  /** The floors as tabs, not as pictures (#548): a floor switcher with two floors or more, not the phone view. */
  private tabsMode(): boolean {
    const floors = this.building?.floors.filter((f) => f.rooms.length).length ?? 0;
    return this.floorThumbs && floors > 1 && !this.phoneView && !this.bar && (this.floorTabs ?? this._phoneStage);
  }

  /** The tabs show now: not while the view's things are hidden or while walking. */
  private tabsShown(): boolean {
    return this.tabsMode() && !this.clean && !this._walk;
  }

  /** The top left column with the floor tabs (#548); the energy values, the heat legend and a clock at the top stand in it. */
  private renderTabs(inside: unknown) {
    need(loadFloorTabs);
    const b = this.building!;
    const floors = b.floors
      .filter((f) => f.rooms.length)
      .sort((x, y) => y.elevation - x.elevation)
      .map((f) => ({ id: f.id, name: f.name }));
    return html`<h3d-floor-tabs .floors=${floors} .floorId=${this.floorId} .single=${this.plan2d && !!this.floorId} .house=${translate(this.hass, "all_floors")} .shortHouse=${translate(this.hass, "holo_house")} .label=${translate(this.hass, "floors")}>${inside}</h3d-floor-tabs>`;
  }

  private get narrowThumbs(): boolean {
    return this._narrowStage;
  }

  private renderThumbs() {
    // the panel's list is there at once, its pictures follow (#821)
    // in the panel an open room has its own way back to the house, and needs the place
    if (!this.building || !this.floorThumbs || (this.bar && this.roomId) || (!this.bar && !this._thumbs.length)) return nothing;
    // the highest floor on top
    const order = this.building.floors.filter((f) => f.rooms.length).sort((a, b) => b.elevation - a.elevation);
    if (order.length < 2) return nothing;
    const pics = new Map(this._thumbs.map((t) => [t.floorId, t.url]));
    // the panel's list starts with the names alone
    const names = this._thumbsCompact || (this.bar && this.thumbsSaved !== "0");
    const fold = () => {
      this._thumbsCompact = !names;
      this.thumbsSaved = this._thumbsCompact ? "1" : "0";
      // the panel's list starts folded without the property saying so: the first tap changes the saved choice alone
      this.requestUpdate("_thumbsCompact", names);
      try {
        localStorage.setItem("home3d.thumbs_compact", this.thumbsSaved);
      } catch {
        // private mode: the choice lasts for this page only
      }
      // the list opens in this frame, with the last pictures or their empty places; new ones come after it
      this.scheduleThumbs(this._thumbs.length ? 600 : 50, true);
    };
    return html`<nav data-goes class="fp3d-thumbs ${this.narrowThumbs ? "fp3d-thumbs-small" : ""} ${names ? "fp3d-thumbs-compact" : ""}" aria-label=${translate(this.hass, "floors")}>
      <button class="fp3d-thumbs-fold" title=${translate(this.hass, names ? "thumbs_show" : "thumbs_fold")} aria-label=${translate(this.hass, names ? "thumbs_show" : "thumbs_fold")} @click=${fold}>${names ? "▸" : "◂"}</button>
      <button class="fp3d-thumb fp3d-thumb-house" aria-pressed=${this.floorId === null} @click=${() => this.fire("floor-tap", { floorId: null })}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 11l9-7 9 7M5 10v10h14V10" /></svg>
        <span>${translate(this.hass, "all_floors")}</span>
      </button>
      ${order.map(
        (f) => html`<button class="fp3d-thumb" aria-pressed=${this.floorId === f.id} @click=${() => this.fire("floor-tap", { floorId: f.id })}>
          ${names ? nothing : pics.has(f.id) ? html`<img src=${pics.get(f.id)!} alt="" />` : html`<i></i>`}
          <span>${f.name}</span>
        </button>`,
      )}
    </nav>`;
  }

  /** Long press: Home Assistant's more-info of the device, like other HA cards (#82); an own hold action wins. */
  private onDeviceHold(entityId: string, x: number, y: number): void {
    const owner = this.ownerOf(entityId);
    const own = gestureAction(owner, "hold");
    if (own) return this.runOwnAction(own, owner!);
    if (entityId.startsWith("item:")) return;
    if (entityId.startsWith("opening:")) return this.onOpeningTap(entityId.slice(8), x, y, true);
    // a wall switch or socket: the quick menu of its one entity, else the frame's menu
    if (entityId.startsWith("gangs:")) {
      const f = this.building?.floors.flatMap((m) => m.furniture).find((m) => m.id === entityId.slice(6));
      const ids = f ? gangEntities(f) : [];
      if (ids.length === 1) this.onDeviceHold(ids[0], x, y);
      else this.onDeviceTap(entityId, x, y);
      return;
    }
    if (this.ro) {
      this.onDeviceTap(entityId, x, y);
      return;
    }
    if (this.carOf(entityId)) return this.openDevice(entityId);
    // a lamp opens its sheet (a tap switches it); every other device, whose tap opens the sheet, its more-info; pins
    // without one entity behind them do what a tap does
    if (tapSwitches(entityId) && !this.viewOnly && this.hass?.states[entityId]) return this.openDevice(entityId);
    const target = holdTarget(entityId);
    if (target) openMoreInfo(this, target);
    else this.onDeviceTap(entityId, x, y);
  }

  /** Swipe up or down on a lamp (brightness) or a blind (position). */
  private onDeviceSwipe(entityId: string, phase: "start" | "move" | "end", dy: number, x: number, y: number): boolean {
    // a window with a motor and a blind: the swipe moves the blind, as on every window
    const both = entityId.startsWith("opening:") ? this.openingLinks?.get(entityId.slice(8)) : undefined;
    if (both?.motor && both.cover) entityId = both.cover;
    const st = this.hass?.states[entityId];
    if (this.locked) return false;
    if (phase === "start") {
      // a device of another room is not swiped either (#454): a tap opens its room
      if (this.elsewhere(entityId)) return false;
      // devices that ask before switching are not moved by a swipe (it turns the view instead)
      if (!st || isUnavailable(st) || this.may(entityId) !== "free") return false;
      const kind = kindOf(entityId);
      if (kind === "light" && lightAbilities(st).dim) {
        const pct = st.state === "on" ? Math.round((brightnessOf(st.attributes) ?? 255) / 2.55) : 0;
        this._swipe = { entity: entityId, kind: "light", start: pct, value: pct, x, y };
        this.swipeFar = 0;
        return true;
      }
      if (kind === "cover" && coverPositionable(st)) {
        // a cover between two steps reports fractions; the bubble shows whole per cent
        const pos = Math.round(st.attributes.current_position as number);
        this._swipe = { entity: entityId, kind: "cover", start: pos, value: pos, x, y };
        this.swipeFar = 0;
        return true;
      }
      return false;
    }
    const s = this._swipe;
    if (!s || s.entity !== entityId) return false;
    if (phase === "move") {
      // a tap with a shaky finger is no swipe: the first pixels move nothing, or a blind tapped on a phone started
      // to run (#1208)
      this.swipeFar = Math.max(this.swipeFar, Math.abs(dy));
      // the whole range over about 220 pixels; up = brighter / blind up
      const value = swipeValue(s.start, dy);
      if (value !== s.value) this._swipe = { ...s, value };
      // a lamp follows the finger, at most a few calls per second; a blind gets one position when the finger lifts:
      // its motor cannot follow, every step in between was queued and it kept moving for a long while
      const now = performance.now();
      if (s.kind === "light" && value !== s.start && now - this.swipeSent > 350) {
        this.swipeSent = now;
        this.applySwipe();
      }
    } else {
      clearTimeout(this.swipeTimer);
      if (swipeWasTap(this.swipeFar)) {
        // it never left the spot: that was a tap
        this._swipe = null;
        this.onDeviceTap(entityId, x, y);
        return true;
      }
      // a swipe back to where it began sends nothing
      if (s.value !== s.start) this.applySwipe();
      this.swipeTimer = setTimeout(() => (this._swipe = null), 700);
    }
    return true;
  }

  private applySwipe(): void {
    const s = this._swipe;
    if (!s || !this.hass) return;
    if (s.kind === "light") {
      if (s.value <= 0) safeCall(this.hass, "light", "turn_off", { entity_id: s.entity });
      else safeCall(this.hass, "light", "turn_on", { entity_id: s.entity, brightness_pct: s.value });
    } else safeCall(this.hass, "cover", "set_cover_position", { entity_id: s.entity, position: s.value });
  }

  /** Fly to a search result: rooms are selected, devices shown on their floor and flashing. */
  goTo(item: SearchItem, follow = false): void {
    this._find = null;
    if (item.kind === "room") {
      this.fire("room-tap", { floorId: item.floorId, roomId: item.roomId });
      return;
    }
    // time travel and the live director follow events by themselves: the camera flies near the thing, nothing opens
    if (follow) this.flyNear(item);
    else this.openRoomOf(item, item.roomId);
    // on a phone its sheet says the name and the state, and a plate would cover half the small room
    if (item.entity) this.markThing(item.entity, item, item.name, !follow && this._phoneStage);
    if (item.entity && !follow) this.openFound(item.entity);
  }

  /** The camera close to a thing on its whole floor. */
  private flyNear(item: SearchItem): void {
    if (this.floorId !== item.floorId || (this.roomId && this.roomId !== item.roomId)) this.fire("floor-tap", { floorId: item.floorId });
    // after the host has switched the floor (its own camera flight starts first)
    setTimeout(() => this.viewer?.focus(item.floorId, item.x, item.z, item.y, item.entity), 120);
  }

  /**
   * A thing somebody chose (the search, a warning, a list) shows in its room, opened and framed as by a tap on the room
   * (#811): one sees where it is, and its sheet closes to an open room. Outside every room: its floor, whole.
   */
  private openRoomOf(at: { floorId: string; x: number; z: number }, roomId: string | null): void {
    const floor = this.building?.floors.find((f) => f.id === at.floorId);
    if (!floor) return;
    const room = zonesOf(floor).some((r) => r.id === roomId) ? roomId : zoneAt(floor, at.x, at.z);
    if (room) {
      if (this.roomId !== room) this.fire("room-tap", { floorId: floor.id, roomId: room });
    } else if (this.floorId !== floor.id || this.roomId) this.fire("floor-tap", { floorId: floor.id });
    else this.resetView();
  }

  /** What was searched for opens (#811), once the house has turned to it: its sheet, a camera's large picture. */
  private openFound(id: string): void {
    const still = this.building;
    setTimeout(() => {
      if (this.building !== still || !this.isConnected || !this.hass?.states[id] || this.viewOnly) return;
      this.openDevice(id);
    }, 700);
  }

  /** The thing somebody asked to see stands out with its name and state, the other marks step aside (#806, spot-mark.ts). */
  private markThing(entity: string, at: { floorId: string; x: number; y: number; z: number }, own?: string, bare = false): void {
    setTimeout(() => {
      // (the power flow has its name and watts there already, and the ring would lie on them)
      if (this.flowUp) return;
      const hass = this.hass;
      const st = hass?.states[entity];
      // the plan's own name wins; a friendly name from the module becomes one for people (names.ts)
      const name = st ? cleanName(hass!, entity, { plan: this.building }) : (own ?? "");
      const thing = { floorId: at.floorId, x: at.x, y: at.y, z: at.z, name: bare ? "" : name, state: st && !bare ? stateText(hass, st) : "", warn: matters(st, null) >= 2 };
      this.viewer?.mark(thing);
    }, 160);
  }

  /** Household: the bin tapped – its kind and its next pickups ("Tomorrow", "Thu 23.10."). */
  private renderBinInfo() {
    const i = this._binInfo;
    const hass = this.hass;
    const f = i && this.building?.floors.flatMap((x) => x.furniture).find((m) => m.id === i.furnitureId);
    if (!i || !hass || !f) return nothing;
    const next = binNext(f, hass, this.pickups);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const when = (d: Date) => {
      const days = Math.round((d.getTime() - today.getTime()) / 86400_000);
      return days === 0 ? translate(hass, "bin_today") : days === 1 ? translate(hass, "bin_tomorrow") : d.toLocaleDateString(dateLanguage(hass), { weekday: "short", day: "numeric", month: "numeric" });
    };
    const label = f.name || translate(hass, `bin_kind_${f.bin_kind ?? "rest"}` as Parameters<typeof translate>[1]);
    // "put out": a tap switches the bin's own helper (a nightly automation switches it back)
    const out = binOut(f, hass);
    const toggle = (e: Event) => {
      e.stopPropagation();
      if (typeof f.bin_out === "string") void toggleEntity(hass, f.bin_out);
    };
    return html`<div class="fp3d-swipe fp3d-info fp3d-bin-info" role="dialog" aria-label=${label} style="left:${i.x}px;top:${i.y}px">
      <span class="fp3d-info-head">🗑 ${label}${this.shut(() => (this._binInfo = null))}</span>
      ${next.length
        ? next.map((p) => html`<b>${when(p.day)}${p.summary && p.summary !== label ? html` <small>· ${p.summary}</small>` : nothing}</b>`)
        : html`<b>${translate(hass, "bin_none")}</b>`}
      ${binOutToggleable(f) && !this.locked
        ? html`<button class="fp3d-bin-out ${out ? "fp3d-bin-out-on" : ""}" aria-pressed=${out} @click=${toggle}>${out ? translate(hass, "bin_out_done") : translate(hass, "bin_out_mark")}</button>`
        : out
          ? html`<small>${translate(hass, "bin_out_done")}</small>`
          : nothing}
    </div>`;
  }

  /** Household: the glass card "Today in the household" – what is due, tapped it opens the entity. */
  private renderHousehold() {
    // a phone has it in "What's going on?" (#754): there it would lie on the clock
    if (!this._household.length || !this.householdCard || this.panelOpen || this._hhRuled || (this.bar && this._phoneStage)) return nothing;
    const fold = () => {
      this._hhFolded = !this._hhFolded;
      writeFlag("home3d.hhFolded", this._hhFolded);
    };
    return html`<div class="fp3d-hh ${this._hhFolded ? "fp3d-hh-folded" : ""}">
      <button class="fp3d-hh-head" aria-expanded=${!this._hhFolded} @click=${fold}>🏠 ${translate(this.hass, "hh_title")} <b>${this._household.length}</b></button>
      ${this._hhFolded
        ? nothing
        : this._household.map(
            (it) => html`<button class="fp3d-hh-row ${it.hot ? "fp3d-hh-hot" : ""}" ?disabled=${!it.entity} @click=${() => it.entity && (this.ro ? this.showInfo(it.entity, 0, 0) : openMoreInfo(this, it.entity))}>
              <span class="fp3d-hh-icon"><ha-icon icon=${`mdi:${it.icon}`} style="--mdc-icon-size:18px"></ha-icon></span><span>${it.text}</span>
            </button>`,
          )}
    </div>`;
  }

  /** Date and time in a corner (D631), kept current every half minute while shown. */
  /** The scene for the last list built: when none of these changed the list is the same (#195). */
  private sceneList: { states: unknown; building: unknown; floorId: string | null; alerts: unknown; list: FloorSummary[] } | null = null;
  private sceneLabel = "";

  /**
   * The rooms as text (#195): per floor the room, its lights, temperature and warnings, hidden until it takes the focus.
   * A button there opens the room like a tap on it. The canvas and the plan point at it in their label.
   */
  private renderRoomList() {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b || this._walk) return nothing;
    const c = this.sceneList;
    if (!c || c.states !== hass.states || c.building !== b || c.floorId !== this.floorId || c.alerts !== this._alerts) {
      this.sceneList = { states: hass.states, building: b, floorId: this.floorId, alerts: this._alerts, list: sceneSummary(hass, b, this._alerts, this.floorId) };
    }
    const floors = this.sceneList!.list;
    if (!floors.length) return nothing;
    return html`<nav class="fp3d-sr-rooms" aria-label=${translate(hass, "sr_rooms")}>
      ${floors.map(
        (f) => html`<section aria-label=${f.name}>
          <ul>
            ${f.rooms.map(
              (r) => html`<li><button type="button" @click=${() => this.fire("room-tap", { floorId: r.floorId, roomId: r.roomId })}>${roomSentence(hass, r)}</button></li>`,
            )}
          </ul>
        </section>`,
      )}
    </nav>`;
  }

  private renderClock() {
    // a phone keeps the bottom for the view bar, a walk for its stick (#351): the clock is at the top then
    // (a phone shows the time itself, and the bar's first row the temperature: no clock in the picture there, #813)
    const pos = this.bar && this._phoneStage ? "off" : this.bar && this._walk && this.clock !== "off" ? "tl" : this.clock;
    // in a card not while walking, and not with a room panel open: the clock and the weather would cover the room (#352).
    // In the panel the clock always shows (#754)
    if (!pos || pos === "off" || !this.hass || ((this._walk || this.panelOpen) && !this.bar)) {
      if (this.clockTimer) {
        clearInterval(this.clockTimer);
        this.clockTimer = undefined;
      }
      return nothing;
    }
    const look = this.clockLook ?? CLOCK_LOOK;
    // ticks every second while seconds show, else twice a minute
    const every = look.seconds ? 1000 : 30000;
    if (this.clockTimer && this.clockEvery !== every) clearInterval(this.clockTimer), (this.clockTimer = undefined);
    this.clockEvery = every;
    this.clockTimer ??= setInterval(() => (this._clockTick = Date.now()), every);
    const clock = renderClock(pos, { now: new Date(this.now()), lang: dateLanguage(this.hass) ?? "en", timeZone: this.hass.config?.time_zone, locale: this.hass.locale }, look);
    // the weather tile beside it (#333): its code loads when the option is on, its forecast on the first tap
    // (looking for it goes through all states: noted as reads, every state change would draw the view again, #754)
    const hass = this.hass;
    const wx = this.clockWeather ? this.hassWatch.pause(() => weatherEntity(hass, this.weatherEntityId ?? this.building?.settings?.weather_entity)) : null;
    if (!wx) return clock;
    need(loadWeatherTile);
    return html`<div class="fp3d-clockrow fp3d-clock-${pos}">${clock}<h3d-weather-tile .hass=${this.hass} .entity=${wx} .look=${look} ?light=${this.hasAttribute("light")}></h3d-weather-tile></div>`;
  }

  /** A phone's floors over the whole house: `free` counts one half of their width (view-bar.ts, covered). */
  private get floorsPart(): number {
    return this._phoneStage && !this.floorId ? 2 : 1;
  }

  /** The house could not be drawn: what that means, and "Try again"; the bar and the lists go on working. */
  private renderFailed() {
    need(loadTrouble);
    const { hint, text } = this._error!;
    // between the panel's rows, beside its floors: nothing lies over the button
    const f = this.free;
    const side = f ? Math.max(f.left, f.right) * this.floorsPart : 0;
    const at = f ? `inset:${f.top}px ${f.right ? side : 0}px ${f.bottom}px ${f.left ? side : 0}px` : "";
    return html`<h3d-draw-failed style=${at} .hass=${this.hass} .hint=${hint} .text=${text} @draw-again=${() => this.switchViewer()}></h3d-draw-failed>`;
  }

  /** A warning in words, with where "Show" goes. */
  private said(hass: HomeAssistant, b: Building, a: Alert): SaidAlert {
    return { kind: a.kind, text: alertText(hass, b, a), detail: alertDetail(hass, b, a), entity: a.entity, floorId: a.floorId, roomId: a.roomId, ...(a.opening ? { opening: a.opening } : {}) };
  }

  /** The one line about what is wrong (#811), where no state row says it (alertsInBar). It lies over the top row: nothing moves. */
  private renderAlerts() {
    const b = this.building;
    const hass = this.hass;
    if (!b || !hass || this.alertsInBar || this.replay) return nothing;
    // the alarm map shows its own panel's alarm with the sensor that set it off (#626)
    const alerts = this._alerts.filter((a) => !this.alarmLayer || !a.kind.startsWith("alarm") || a.entity !== this.alarmLayer.panel);
    const lost = this.ro ? null : lostSince(hass);
    if (!alerts.length && lost === null) return nothing;
    need(loadTrouble);
    // a panel beside the house (a room's, a device's on a wall tablet): the line stands in what is left, below the clock
    const f = this.free;
    const beside = f && !this._phoneStage && Math.max(f.left, f.right) > BESIDE ? `left:${f.left + 12}px;right:${f.right + 12}px;--row-top:${(this.belowCorner() ?? f).top + 8}px` : "";
    return html`<h3d-alert-row
      ?beside=${!!beside}
      style=${beside}
      .hass=${hass}
      .line=${alertLine(alerts.map((a) => this.said(hass, b, a)))}
      .lost=${lost === null ? null : formatTime(lost, timeStyleOf(hass))}
      .may=${this.mayEdit}
      .safety=${SAFETY_ALERTS}
      @alert-show=${(e: CustomEvent<SaidAlert>) => this.showAlert(e.detail)}
      @alert-dismiss=${(e: CustomEvent<{ alert: SaidAlert; good: boolean }>) => {
        const a = this._alerts.find((x) => x.kind === e.detail.alert.kind && x.entity === e.detail.alert.entity);
        if (a) this.dismiss(a, e.detail.good);
      }}
    ></h3d-alert-row>`;
  }

  /** "Show" of a warning: the window or door, else the device in its room, else the room, else the whole house. */
  showAlert(a: NowTarget): void {
    if (a.opening || this.findItem(a.entity)) this.showNow(a);
    else this.jumpTo({ kind: "now", entity: a.entity ?? "", floorId: a.floorId ?? null, roomId: a.roomId ?? null });
  }

  private findItem(entity: string | null | undefined): SearchItem | undefined {
    const hass = this.hass;
    const b = this.building;
    return hass && b && entity ? (this.findIndex ??= searchIndex(hass, b)).find((it) => it.entity === entity) : undefined;
  }

  /** "Choose what shows" (#802) for the open room; also from its menu (the hosts pass on `choose-icons`). */
  chooseIcons(): void {
    if (this.roomId && this.mayEdit) this._choose = true;
  }

  /** The plan's own entry behind a symbol: an item or a placed device. */
  private markerOwner(b: Building, m: { id: string; furnitureId?: string }): { marker?: MarkerShow | null } | undefined {
    for (const f of b.floors) {
      const at = m.furnitureId ? f.furniture.find((x) => x.id === m.furnitureId) : f.placements.find((x) => x.entity_id === m.id);
      if (at) return at;
    }
    return undefined;
  }

  private renderChoose() {
    const b = this.building;
    const room = b?.floors.flatMap((f) => zonesOf(f)).find((r) => r.id === this.roomId);
    if (!this._choose || !b || !room) return nothing;
    need(loadRoomChoose);
    const hass = this.hass!;
    const show = (m: DeviceMarker) => this.markerOwner(b, m)?.marker ?? null;
    const mine = this.devicePins.filter((m) => m.zone === room.id && this.markerOwner(b, m));
    const rows: ChooseRow[] = [];
    const tvs = new Set<TvGroup>();
    for (const m of mine) {
      const g = this.tvOf.get(m.id);
      if (!g) rows.push({ id: m.id, name: m.name, text: m.text, icon: m.icon, show: show(m) });
      else if (!tvs.has(g)) {
        // a TV has one row whatever is chosen (#858): for the player that has its icon, else for its first one
        tvs.add(g);
        const all = mine.filter((x) => g.ids.includes(x.id)).sort((x, y) => g.ids.indexOf(x.id) - g.ids.indexOf(y.id));
        const always = all.filter((x) => show(x) === "always");
        const one = always.find((x) => !isWay(hass, x.id)) ?? all.find((x) => this.tvPins.has(x.id)) ?? always[0] ?? all[0]!;
        rows.push({ id: one.id, name: one.name, text: this.tvNow(hass, one.id, g.ids).text, icon: one.icon, show: show(one) });
      }
    }
    // called as in the room's list (names.ts); the plan's own names stay
    const own = (id: string) => {
      const g = this.tvOf.get(id);
      return (g && (g.item?.name || g.pins.find((p) => p.entity_id === g.ids[0])?.name)) || this.devicePins.find((m) => m.id === id)?.ownName;
    };
    const names = cleanNames(hass, rows.map((r) => r.id), { room: room.name, own });
    rows.forEach((r) => (r.name = names.get(r.id) ?? r.name));
    rows.sort((x, y) => x.name.localeCompare(y.name));
    return html`<h3d-room-choose
      .hass=${this.hass}
      .room=${room.name}
      .rows=${rows}
      @choose-close=${() => (this._choose = false)}
      @choose=${(e: CustomEvent<{ id: string; show: MarkerShow | null }>) => {
        const { id, show: to } = e.detail;
        // "Never" is for all players of a TV, else the next one takes the icon; "Always" on one that is only a way to it too
        const others = to === "never" || (to && isWay(hass, id)) ? (this.tvOf.get(id)?.ids ?? []) : [];
        const change = mine.filter((m) => m.id === id || (others.includes(m.id) && show(m) !== "never"));
        if (change.length) this.changePlan((plan) => change.forEach((m) => Object.assign(this.markerOwner(plan, m) ?? {}, { marker: m.id === id ? to : "never" })));
      }}
    ></h3d-room-choose>`;
  }

  /** The line of the open room (#803): its name, ✕, scenes and scripts (#801) and its quiet devices (#802). */
  private renderStrip() {
    const b = this.building;
    if (!this.roomId || !b || !this.hass || this.furnish || (this.clean && !this.phoneView) || this._walk) return nothing;
    // a phone's room menu covers the lower half and has all of it
    if (this.panelOpen && this._narrowStage) return nothing;
    const room = b.floors.flatMap((f) => zonesOf(f)).find((r) => r.id === this.roomId);
    if (!room) return nothing;
    need(loadRoomStrip);
    const area = room.area_id ? this.hass.areas?.[room.area_id]?.name : undefined;
    // a panel or a device's sheet beside the house: the line stands in what is left, under the room
    const f = this._phoneStage ? null : this.free;
    const scenes = this.scenes && !this.locked && !this.panelOpen ? areaEntities(this.hass, room.area_id).filter((id) => kindOf(id) === "scene" || kindOf(id) === "script") : [];
    return html`<h3d-room-strip
      style=${f && Math.max(f.left, f.right) > BESIDE ? `left:${f.left}px;right:${f.right}px` : ""}
      .hass=${this.hass}
      .room=${room.name || area || ""}
      .note=${this.roomTemp(room.id)}
      .choose=${this.mayEdit && !this.locked}
      .menu=${this.roomMenu}
      .menuOpen=${this.panelOpen}
      .scenes=${scenes.map((id) => ({ id, name: entityName(this.hass, id, area) }))}
      .fired=${this._sceneFired}
      .open=${this._scenesOpen}
      .rest=${this._roomRest}
      .all=${this._roomAll}
      @scenes-open=${(e: CustomEvent<boolean>) => (this._scenesOpen = e.detail)}
      @scene-run=${(e: CustomEvent<{ id: string }>) => this.runScene(e.detail.id)}
      @choose-icons=${() => this.chooseIcons()}
      @room-all=${(e: CustomEvent<boolean>) => (this._roomAll = e.detail)}
    ></h3d-room-strip>`;
  }

  /**
   * Fun pack "pets": while it is unlocked and switched on, the animals live in the house (their bundle loads then);
   * a new plan (the floors are built anew) hands them over again.
   */
  private async syncPets(): Promise<void> {
    const b = this.building;
    const v = this.viewer;
    const on = b?.settings.pets?.on !== false && this.petsOn !== false;
    const list = on ? (b?.settings.pets?.list ?? []) : [];
    // the fun pack also brings fish to the pets pack's aquariums
    const fish = on && !!b?.floors.some((f) => f.furniture.some((m) => /:aquarium(_large)?$/.test(m.type)));
    if (!v || !b || this.plan2d || (!list.length && !fish)) {
      this.pets?.dispose();
      this.pets = null;
      this.petsFor = null;
      return;
    }
    // a stair of the Stair Kit tells its own way up: without it the pets never leave their floor
    const kit = !this.kitWay && b.floors.some((f) => f.furniture.some((m) => packInfo(m.type)?.kit?.id === "stairs"));
    if (this.pets && !kit) {
      if (this.petsFor !== b) {
        this.petsFor = b;
        this.pets.update(b, list);
      }
      return;
    }
    if (this.petsLoading) return;
    this.petsLoading = true;
    try {
      if (kit) {
        const failed = (err: unknown) => (console.error("Home 3D: the stairs failed to load", err), { kitWay: () => null });
        this.kitWay = (await guardImport(import("../viewer/walk-kit-stairs.ts")).catch(failed)).kitWay;
        // pets that are here already, and what changed meanwhile
        this.petsFor = null;
        if (this.pets) return;
      }
      const [fun, mod, walk] = await Promise.all([loadFun(), load3d(), loadWalk()]);
      if (!this.viewer || this.plan2d || this.pets) return;
      this.petsFor = this.building;
      this.pets = fun.startPets({
        lib: mod.funLib,
        FloorMap: walk.FloorMap,
        viewer: this.viewer as never,
        building: this.building!,
        pets: this.building?.settings.pets?.on !== false && this.petsOn !== false ? (this.building?.settings.pets?.list ?? []) : [],
        night: () => this.hass?.states["sun.sun"]?.state === "below_horizon",
        base: (floor, f) => mountBase(floor, f),
        surface: (floor, x, z) => surfaceHeight(floor, x, z),
        stairWay: (f) => this.kitWay?.(f) ?? null,
        cut: (floor) => (this.wallMode === "cut" ? Math.min(floor.cut_height, floor.height) : null),
        // roaming pets (#337): where the server puts them, for the home shown (time travel's read-only hass refuses it)
        hass: () => (this.replay ? undefined : this.hass),
        home: () => this.home,
        closedDoors: () => {
          const out = new Set<string>();
          const states = this.hass?.states ?? {};
          for (const f of this.building?.floors ?? []) for (const o of f.openings) if (o.type === "door" && o.contact && states[o.contact]?.state === "off") out.add(o.id);
          return out;
        },
      });
    } catch (err) {
      console.error("Home 3D: the pets failed to load", err);
    } finally {
      this.petsLoading = false;
      // (they were here before the stair)
      if (this.pets && !this.petsFor) void this.syncPets();
    }
  }

  private dropVacuums(): void {
    this.vacuums?.dispose();
    this.vacuums = null;
    this.vacuumsFor = null;
  }

  /**
   * Robot vacuum maps (#350): while the plan has some and the View's switch is on, their chunk draws them on the floors
   * (three.js from the 3D bundle); a new plan hands them over again. Off, or none: nothing is loaded or kept.
   */
  private async syncVacuums(): Promise<void> {
    const b = this.building;
    if (!this.viewer || !b || this.plan2d || this.vacuumMaps === false || !b.settings.vacuum_maps?.some((m) => m.show !== false)) return this.dropVacuums();
    if (this.vacuums) {
      if (this.vacuumsFor !== b) this.vacuums.update((this.vacuumsFor = b));
      return;
    }
    if (this.vacuumsLoading) return;
    this.vacuumsLoading = true;
    try {
      const [chunk, mod] = await Promise.all([import("../vacuum-maps.ts"), load3d()]);
      if (!this.viewer || this.plan2d || this.vacuums || !this.building) return;
      this.vacuumsFor = this.building;
      this.vacuums = chunk.startVacuumMaps({ lib: mod.funLib, viewer: this.viewer as never, building: this.building, hass: this.rawHass });
      // the switch or the plan may have changed while it loaded
      void this.syncVacuums();
    } catch (err) {
      console.error("Home 3D: the vacuum maps failed to load", err);
    } finally {
      this.vacuumsLoading = false;
    }
  }

  /**
   * Smoke and CO haze, valves, mist, water heaters, water and gas flow (#627): their chunk (env-fx.ts, three.js from the
   * 3D bundle) loads only for a 3D plan with such a device; without one nothing is loaded or kept.
   */
  private syncEnvFx(hass: HomeAssistant, b: Building, placed: readonly DeviceMarker[]): void {
    const v = this.viewer;
    const want = !this.plan2d && !!v && placed.some((m) => envKind(hass.states[m.id]));
    if (this.envFx && (!want || this.envFx.viewer !== v)) {
      this.envFx.dispose();
      this.envFx = null;
    }
    this.envPlaced = want ? placed : null;
    if (this.envFx) return this.envFx.set(hass, b, placed, this.dimmed);
    if (!want || this.envLoading) return;
    this.envLoading = true;
    Promise.all([guardImport(import("../env-fx.ts")), load3d()])
      .then(([chunk, mod]) => {
        // the viewer or the plan may have changed while it loaded: the newest devices are drawn
        if (v === this.viewer && this.envPlaced && this.rawHass && this.building && !this.envFx) (this.envFx = new chunk.EnvFx(mod.funLib, v as never)).set(this.rawHass, this.building, this.envPlaced, this.dimmed);
      })
      .catch((err) => console.error("Home 3D: room effects", err))
      .finally(() => (this.envLoading = false));
  }

  /**
   * Roof, facade and floor patterns (#635): their chunk (viewer/surface-fx.ts, three.js from the 3D bundle) loads only
   * for a plan with a patterned material and never on the tablet level, which draws their colours flat.
   */
  private syncSurfaces(): void {
    if (!this.viewer?.surfaceFxWanted() || this.surfacesLoading) return;
    this.surfacesLoading = true;
    Promise.all([guardImport(import("../viewer/surface-fx.ts")), load3d()])
      .then(([m, mod]) => this.viewer?.attachSurfaceFx(new m.SurfaceFx(mod.funLib)))
      .catch((err) => console.error("Home 3D: the surface patterns failed to load", err))
      .finally(() => (this.surfacesLoading = false));
  }
  private surfacesLoading = false;

  private dropRadar(): void {
    this.radarLayer?.dispose();
    this.radarLayer = null;
  }

  /**
   * mmWave radar targets and zones (#624): while the plan has a radar (a placed device with `radar` set), their chunk
   * draws them in 3D (three.js from the 3D bundle) or on the 2D plan. None: nothing is loaded or kept.
   */
  private async syncRadar(): Promise<void> {
    const b = this.building;
    const v = this.viewer;
    if (!v || !b || !b.floors.some((f) => f.placements.some((p) => p.radar))) return this.dropRadar();
    if (this.radarLayer) return this.radarLayer.update(b);
    if (this.radarLoading) return;
    this.radarLoading = true;
    try {
      const [chunk, lib] = await Promise.all([guardImport(import("../radar-layer.ts")), this.plan2d ? null : load3d().then((m) => m.funLib)]);
      // (the plan may have changed while it loaded: the layer starts with the newest)
      if (v === this.viewer && this.building) this.radarLayer = chunk.startRadars({ lib, viewer: v, building: this.building, hass: this.rawHass });
    } catch (err) {
      console.error("Home 3D: radar layer", err);
    }
    this.radarLoading = false;
    // the viewer changed while it loaded (2D and 3D switched): the new one is served now
    if (v !== this.viewer) void this.syncRadar();
  }

  private dropIrrigation(): void {
    this.irrLayer?.dispose();
    this.irrLayer = null;
  }

  /**
   * Irrigation zones (#636): while the plan has zones, their chunk tints them by state in 3D or on the 2D plan, throws
   * the water while they run and offers the list to run and stop them. None: nothing is loaded or kept.
   */
  private async syncIrrigation(): Promise<void> {
    const b = this.building;
    const v = this.viewer;
    if (!v || !b || !b.settings.irrigation?.zones?.length) return this.dropIrrigation();
    if (this.irrLayer) return this.irrLayer.update(b);
    if (this.irrLoading) return;
    this.irrLoading = true;
    try {
      const [chunk, lib] = await Promise.all([guardImport(import("./irrigation-panel.ts")), this.plan2d ? null : load3d().then((m) => m.funLib)]);
      if (v === this.viewer && this.building) this.irrLayer = chunk.startIrrigation({ lib, viewer: v, building: this.building, hass: this.rawHass, changed: () => this._irrTick++ });
    } catch (err) {
      console.error("Home 3D: irrigation zones", err);
    }
    this.irrLoading = false;
    if (v !== this.viewer) void this.syncIrrigation();
  }

  private dropDots(): void {
    this.dotsLayer?.dispose();
    this.dotsLayer = null;
  }

  /**
   * People as dots at their real position (#637): while an admin opted someone in (Settings → People), their chunk
   * reads the trackers, distances and radar targets and eases each person to their point (3D or the 2D plan). None
   * opted in: nothing is loaded, read or kept.
   */
  private async syncDots(): Promise<void> {
    const b = this.building;
    const v = this.viewer;
    if (!v || !b || !b.settings.person_dots?.people?.some((p) => p.on === true)) return this.dropDots();
    if (this.dotsLayer) return this.dotsLayer.update(b);
    if (this.dotsLoading) return;
    this.dotsLoading = true;
    try {
      const [chunk, lib] = await Promise.all([guardImport(import("../person-dots-layer.ts")), this.plan2d ? null : load3d().then((m) => m.funLib)]);
      if (v === this.viewer && this.building)
        this.dotsLayer = chunk.startPersonDots({
          lib,
          viewer: v,
          building: this.building,
          hass: this.rawHass,
          // the pin or figure follows the eased dot, frame by frame (3D; the 2D plan's dot carries the initials)
          onMove: (id, floorId, x, z, alpha) => (this.viewer as { movePerson?: (id: string, f: string, x: number, z: number, a: number) => void } | null)?.movePerson?.(id, floorId, x, z, alpha),
          onChange: () => this.dotsChanged(),
        });
    } catch (err) {
      console.error("Home 3D: person dots", err);
    }
    this.dotsLoading = false;
    if (v !== this.viewer) void this.syncDots();
    else this.dotsChanged();
  }

  /** Who stands at a point changed: the markers and floor counts follow (once per task, not per frame). */
  private dotsChanged(): void {
    if (this.dotsQueued) return;
    this.dotsQueued = true;
    void nextTask().then(() => {
      this.dotsQueued = false;
      if (this.viewer && this.isConnected) this.syncDevices(false);
    });
  }

  /** Fun pack "Halloween": on the days of Halloween (#702) and with the ghost switched on, it floats through the house now and then. */
  private async syncGhost(): Promise<void> {
    clearTimeout(this.ghostTimer);
    const b = this.building;
    // the house-wide easter eggs switch (#139) wins over everything: cards and wall tablets follow it too
    const may = !!b && b.settings.easter_eggs !== false && b.settings.halloween?.ghost !== false && this.ghostOn !== false;
    const on = may && isHalloween(b.settings.seasons, undefined, b.settings.season_dates, b.settings.season_rules);
    // a screen that stays open looks again every hour: Halloween may start or end at an hour of its own
    if (may && this.viewer && !this.plan2d) this.ghostTimer = setTimeout(() => void this.syncGhost(), 36e5 - (Date.now() % 36e5) + 5000);
    if (!this.viewer || this.plan2d || !on) {
      this.ghost?.dispose();
      this.ghost = null;
      return;
    }
    if (this.ghost) {
      this.ghost.update(b);
      return;
    }
    if (this.ghostLoading) return;
    this.ghostLoading = true;
    try {
      const [fun, mod] = await Promise.all([loadFun(), load3d()]);
      if (!this.viewer || this.plan2d || this.ghost || !this.building) return;
      this.ghost = fun.startGhost({
        lib: mod.funLib,
        viewer: this.viewer as never,
        building: this.building,
        night: () => this.hass?.states["sun.sun"]?.state === "below_horizon",
      });
    } catch (err) {
      console.error("Home 3D: the ghost failed to load", err);
    } finally {
      this.ghostLoading = false;
    }
  }

  /**
   * Seasonal themes (#239): on a UK holiday the view gets a glow, a greeting and a light effect (a lazy bundle, only
   * loaded on such a day). The house-wide easter eggs switch and the holiday's own switch (Fun) turn it off; a card
   * that leaves the ghost out leaves this out too. Wakes again after midnight on a screen that stays open.
   */
  private async syncSeason(): Promise<void> {
    clearTimeout(this.seasonTimer);
    const b = this.building;
    const on = !!b && !!this.viewer && b.settings.easter_eggs !== false && this.ghostOn !== false && !!seasonNow(b.settings.seasons, undefined, b.settings.season_dates, b.settings.season_rules);
    if (!on) {
      this.season?.dispose();
      this.season = null;
      // not a holiday today: look again after midnight
      if (b && this.viewer && b.settings.easter_eggs !== false) {
        const d = new Date();
        this.seasonTimer = setTimeout(() => void this.syncSeason(), new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 5).getTime() - d.getTime());
      }
      return;
    }
    if (this.season) {
      this.season.refresh();
      return;
    }
    if (this.seasonLoading) return;
    this.seasonLoading = true;
    try {
      const fun = await loadFun();
      const stage = this.renderRoot.querySelector<HTMLElement>(".fp3d-stage");
      if (!this.viewer || this.season || !stage) return;
      this.season = fun.startSeason({
        host: stage,
        now: () => (this.building?.settings.easter_eggs === false || this.ghostOn === false ? null : seasonNow(this.building?.settings.seasons, undefined, this.building?.settings.season_dates, this.building?.settings.season_rules)),
        text: (key, vars) => translate(this.hass, key as I18nKey, vars),
        low: () => this._low,
        turning: () => !!this.viewer?.cameraBusy(),
        effect: () => this.building?.settings.season_effect,
        avoid: () => [
          ...stage.querySelectorAll<HTMLElement>(TOP_CONTROLS_SELECTOR),
          // with the view bar the clock is at the very top (#754)
          ...(this.bar ? stage.querySelectorAll<HTMLElement>(".fp3d-clock, .fp3d-corner > *, .fp3d-walk-top, .fp3d-walk-hint") : []),
          // (the "Demo" chip of a wide window stands in the same place)
          ...[...(this.overView?.() ?? [])].filter((e): e is HTMLElement => !!e?.matches(".fp3d-demo-chip")),
        ],
        cards: () => [...stage.querySelectorAll<HTMLElement>(".fp3d-holo")],
        from: () => this.free?.top ?? 0,
        // (a phone: beside its floors)
        beside: () => (this._phoneStage && this.free && !this.panelOpen ? this.floorsPart * (this.free.right - this.free.left) : this.bar && this.panelOpen && stage.clientWidth > 700 && (stage.clientWidth > 1000 || stage.clientWidth > stage.clientHeight) ? 374 : 0),
      });
    } catch (err) {
      console.error("Home 3D: the seasonal theme failed to load", err);
    } finally {
      this.seasonLoading = false;
    }
  }

  /** The walk through the house at eye height: its screen parts and its camera load now (components/walk-view.ts, #765). */
  private async startWalk(): Promise<void> {
    const can = () => !!this.building && !!this.viewer && !this._walk && !this.plan2d;
    if (!can()) return;
    const [maps, m] = await Promise.all([loadWalk(), guardImport(import("./walk-view.ts"))]);
    if (!can() || !this.isConnected) return;
    this.walker = new m.WalkView(this as unknown as WalkHost, maps.FloorMap);
    await this.walker.start();
  }

  /** Ends the walk if one is on (Back, #351); false when there was none. */
  endWalk(): boolean {
    if (!this._walk) return false;
    this.stopWalk();
    return true;
  }

  private stopWalk(): void {
    this.walker?.stop();
    this.walker = null;
  }

  private renderWalk() {
    if (!this.walkable || this.ro || this.plan2d || !this.building || !this.hass) return nothing;
    if (this._walk) return this.walker?.render() ?? nothing;
    if (this.bar) return nothing;
    const t = (k: I18nKey) => translate(this.hass, k);
    return html`<button class="fp3d-walk-btn" title=${t("walk_start")} aria-label=${t("walk_start")} @click=${() => void this.startWalk()}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.5" r="1.8" /><path d="m9 20 2.5-6 2.5 2.5V21M7.5 11l3-3.5 3.5 1.5 2 3.5M11.5 14l1-5" /></svg>
      <span class="fp3d-walk-label">${t("walk_title")}</span>
    </button>`;
  }

  /** Search opens with the field focused, ready for typing (#259, V04); the phone view opens it from More (#493). */
  openFind(): void {
    this._find = "";
  }

  /** Search closes back to its button (#259). */
  private closeFind(): void {
    this._find = null;
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(".fp3d-find-btn")?.focus());
  }

  private renderFind() {
    const b = this.building;
    // the panel's view bar has the search (#754)
    if (!b || !this.hass || this.bar) return nothing;
    if (this._find === null) {
      return html`<button class="fp3d-find-btn" title=${translate(this.hass, "find")} aria-label=${translate(this.hass, "find")} @click=${() => this.openFind()}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      </button>`;
    }
    need(loadFind);
    return html`<h3d-find .hass=${this.hass} .building=${b} .plain=${this.viewOnly || this.locked} @find-close=${() => this.closeFind()} @find-pick=${(e: CustomEvent<SearchItem>) => this.goTo(e.detail)}></h3d-find>`;
  }

  /**
   * The star: a small menu for the floor shown (or the whole house) with all lights on / off, all blinds
   * up / down and the house's favourites (#145). House-wide actions want a second tap.
   */
  private renderCentral() {
    const b = this.building;
    const hass = this.hass;
    if (!b || !hass || !this.central || this._find !== null || this.locked) return nothing;
    const t = (k: I18nKey, vars?: Record<string, string | number>) => translate(hass, k, vars);
    const star = html`<button
      class="fp3d-central-btn ${this._central ? "fp3d-central-on" : ""}"
      title=${t("central")}
      aria-label=${t("central")}
      aria-expanded=${this._central}
      @click=${() => {
        this._central = !this._central;
      }}
    >
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
    </button>`;
    if (!this._central) return this.bar ? nothing : star;
    const favorites = (b.settings.favorites ?? []).filter((id) => hass.states[id]);
    const own = this.buttons ?? b.settings.buttons ?? [];
    const sheets = anyModule() ? moduleMenuSheets(this.sceneHost(hass, b)) : [];
    return html`${this.bar ? nothing : star}
      <div class="fp3d-central" role="dialog" aria-label=${t("central")}>
        <span class="fp3d-info-head"><b>${t("central_favorites")}</b>${this.shut(() => (this._central = false))}</span>
        ${sheets.length
          ? html`<div class="fp3d-central-favs">
              ${sheets.map(
                (sh) => html`<button class="fp3d-chip" @click=${() => {
                  this._central = false;
                  this._sheet = { id: sh.id, floorId: null, roomId: null };
                }}><span aria-hidden="true">${sh.icon}</span> ${sh.title}</button>`,
              )}
            </div>`
          : nothing}
        ${favorites.length
          ? html`<div class="fp3d-central-favs">
              ${favorites.map((id) => {
                const [domain, service] = favoriteCall(id);
                const st = hass.states[id];
                const on = domain === "homeassistant" && st?.state === "on";
                return html`<button
                  class="fp3d-chip"
                  aria-pressed=${on || this._sceneFired === id}
                  ?disabled=${isUnavailable(st)}
                  @click=${() => {
                    safeCall(hass, domain, service, { entity_id: id });
                    this._sceneFired = id;
                    setTimeout(() => (this._sceneFired = null), 600);
                  }}
                >
                  ${entityName(hass, id)}
                </button>`;
              })}
            </div>`
          : own.length
            ? nothing
            : html`<p class="fp3d-central-hint">${t(this.mayEdit ? "central_no_favorites" : "central_no_favorites_viewer")}</p>
                ${this.mayEdit && !this.noSettings
                  ? html`<button class="fp3d-btn fp3d-central-link" @click=${() => {
                      this._central = false;
                      this.openTab("open-settings", "/home_3d#settings", "favourites");
                    }}>${t("central_open_favorites")} ›</button>`
                  : nothing}`}
        ${own.length
          ? html`<div class="fp3d-central-favs">
              ${own.map(
                (btn) => html`<button
                  class="fp3d-chip fp3d-own-btn"
                  aria-pressed=${ownButtonOn(hass, btn)}
                  @click=${(e: Event) => {
                    runButton(hass, e.currentTarget as HTMLElement, btn, (error) => translate(hass, "service_failed", { error }));
                    if (btn.action !== "service") this._central = false;
                  }}
                >
                  ${btn.icon ? html`<ha-icon .icon=${btn.icon.startsWith("mdi:") ? btn.icon : `mdi:${btn.icon}`}></ha-icon>` : nothing}${btn.label}
                </button>`,
              )}
            </div>`
          : nothing}
      </div>`;
  }

  /** Whether a player has something to show for itself (#830): it plays, or a TV shows an app or an input. Paused, idle and off have not. */
  private playerLive(hass: HomeAssistant, id: string): boolean {
    const st = hass.states[id];
    // "on" with an app or an input is all that many TVs ever say while a film plays (#800)
    return !!st && kindOf(id) === "media" && !isUnavailable(st) && (st.state === "playing" || (st.state === "on" && tvInUse(st) && !!shownOn(st)));
  }

  /** Whether it has a card by itself: a TV as all its players say together (one says "on" while another has paused the film). */
  private mediaLive(hass: HomeAssistant, id: string): boolean {
    const g = this.tvOf.get(id);
    const told = g && this.told(hass, g);
    const live = told ? told.on && (told.state === "playing" || told.state === "buffering" || (told.state === "on" && !!(told.title || told.app))) : this.playerLive(hass, id);
    if (!live) this.mediaQuiet.delete(id);
    const quiet = this.mediaQuiet.has(id);
    if (quiet) this.mediaGrace.delete(id);
    return live && !quiet;
  }

  /** A cloud speaker between two songs keeps its card for a moment; one that was paused or switched off does not. */
  private mediaGraced(id: string, state: string | undefined): boolean {
    return !this.ro && (this.mediaGrace.get(id)?.until ?? 0) > Date.now() && !/^(paused|off|standby)$/.test(state ?? "");
  }

  private mediaCardUp(hass: HomeAssistant, id: string): boolean {
    const g = this.tvOf.get(id);
    return this.mediaLive(hass, id) || this.mediaGraced(id, (g && this.told(hass, g))?.state ?? hass.states[id]?.state);
  }

  /** Players whose card was put away after a tap had brought it: until they play the next time. */
  readonly mediaQuiet = new Set<string>();

  /** The eye: one tap hides every bar and overlay so only the stage remains, the next brings them back. */
  /** Zoom and pan buttons (#297), for the 3D view and the 2D plan; not in the clean view, in a walk or beside the room panel. */
  private renderViewNav() {
    if (!this.navButtons || this.clean || this._walk || this.panelOpen || !this.hass) return nothing;
    need(loadViewNav);
    return html`<h3d-view-nav class="fp3d-vnav" ?turn=${!this.plan2d} .t=${(k: string) => translate(this.hass, k as I18nKey)} @nav=${(e: CustomEvent<NavAction>) => this.viewer?.navigate(e.detail)}></h3d-view-nav>`;
  }

  private renderEye() {
    // while the search is open its field takes the eye's place (#220)
    if (this.bar && !this.clean) return nothing;
    if (!this.cleanButton || !this.hass || (this._find !== null && !this.clean)) return nothing;
    const label = translate(this.hass, this.clean ? "controls_show" : "controls_hide");
    return html`<button
      class="fp3d-eye ${this.clean ? "fp3d-eye-clean" : ""} ${this.bar ? "fp3d-eye-bar" : ""}"
      title=${label}
      aria-label=${label}
      aria-pressed=${this.clean}
      data-own-pointer
      @click=${() => this.dispatchEvent(new CustomEvent("clean-toggle", { bubbles: true, composed: true }))}
    >
      ${this.clean
        ? svg`<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 6a9.8 9.8 0 0 1 9 6 9.8 9.8 0 0 1-9 6 9.8 9.8 0 0 1-9-6 9.8 9.8 0 0 1 9-6m0 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8m0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4" /></svg>`
        : svg`<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M2.4 3.8 3.8 2.4l17.8 17.8-1.4 1.4-3.3-3.3A10.5 10.5 0 0 1 12 19a9.8 9.8 0 0 1-9-6 10.3 10.3 0 0 1 3.6-4.3L2.4 3.8M12 7a4 4 0 0 1 4 4c0 .5-.1 1-.3 1.5l-5.2-5.2c.5-.2 1-.3 1.5-.3m-4 4a4 4 0 0 0 5.5 3.7l-5.2-5.2c-.2.5-.3 1-.3 1.5m4-7a9.8 9.8 0 0 1 9 6 10 10 0 0 1-2.6 3.6l-1.4-1.4A8 8 0 0 0 18.8 12 8 8 0 0 0 9.6 7.2L8 5.6A10.3 10.3 0 0 1 12 4" /></svg>`}
    </button>`;
  }

  /** Voice control: the microphone button and what was heard or answered. */
  private renderMic() {
    const hass = this.hass;
    if (!this.voice || !hass || this.locked || this._walk) return nothing;
    const v = this._voice;
    const busy = v?.phase === "wait" || v?.phase === "listen";
    const label = translate(hass, "voice_button");
    const left = this.cleanButton && !(this._find !== null && !this.clean) ? (this.clean ? 56 : 100) : 56;
    if (this.bar) return v ? html`<div class="fp3d-mic-say ${v.phase === "error" ? "fp3d-mic-err" : ""}" role="status">${v.text}</div>` : nothing;
    return html`<button class="fp3d-mic ${v?.phase === "listen" ? "fp3d-mic-on" : ""}" style="left:${left}px" title=${label} aria-label=${label} ?disabled=${busy} @click=${() => void this.onMic()}>
        ${svg`<svg viewBox="0 0 24 24" width="28" height="28"><path fill="currentColor" d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3m7 9c0 3.5-2.6 6.4-6 6.9V21h-2v-3.1c-3.4-.5-6-3.4-6-6.9h2a5 5 0 0 0 10 0h2Z" /></svg>`}
      </button>
      ${v ? html`<div class="fp3d-mic-say ${v.phase === "error" ? "fp3d-mic-err" : ""}" style="left:${left}px">${v.text}</div>` : nothing}`;
  }

  /** What the microphone heard or the view answered, shown next to the button for a moment. */
  private sayVoice(phase: "wait" | "listen" | "done" | "error", text: string): void {
    this._voice = { phase, text };
    clearTimeout(this.voiceTimer);
    if (phase === "done" || phase === "error") this.voiceTimer = setTimeout(() => (this._voice = null), phase === "error" ? 9000 : 6000);
  }

  /**
   * A sentence from Assist (a satellite, the Assist dialog, an automation): handled like one from the microphone,
   * but without Assist as the fallback (it asked). The answer goes back to Assist, which speaks it where it was asked;
   * the view speaks only when the service asked for it.
   */
  private async onAsk(ask: Ask): Promise<void> {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b) return;
    // a sentence for one screen: only the view with that name (a view without a name stays out of it)
    const mine = (this.screen ?? "").trim().toLowerCase();
    if (ask.screen && ask.screen.trim().toLowerCase() !== mine) return;
    // a locating answer: fly into its room, or tour the rooms of everyone at home (nobody waits for an answer)
    if (ask.show_rooms) {
      if (!ask.admins_only || hass.user?.is_admin) void this.showRooms(b, ask.show_rooms);
      return;
    }
    let answer: string | null = null;
    try {
      const v = await loadVoice();
      answer = await this.handleSentence(hass, b, v, ask.text, ask.speak);
      if (answer === null) this.sayVoice("error", translate(hass, "voice_none"));
    } catch (err) {
      this.sayVoice("error", translate(hass, "voice_error", { msg: String((err as Error)?.message ?? err) }));
    }
    try {
      await answerAsk(hass, ask.ask_id, answer ?? "", answer !== null);
    } catch {
      // the question is gone (answered by another view, or its asker waited no longer)
    }
  }

  /** One spoken sentence: a place to show ("Show the living room") is shown, anything else goes to Assist. */
  private async onMic(): Promise<void> {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b || this._voice?.phase === "wait" || this._voice?.phase === "listen") return;
    clearTimeout(this.voiceTimer);
    const say = (phase: "wait" | "listen" | "done" | "error", text: string) => this.sayVoice(phase, text);
    say("wait", "…");
    this.tourToken++;
    this._tourStop = null;
    // the audio context starts here, on the tap itself: made later (after loading) Android WebViews keep it mute (#579)
    let started: AudioContext | undefined;
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      started = new Ctx();
      void started.resume();
    } catch {
      started = undefined;
    }
    try {
      const v = await loadVoice();
      const text = await v.listenOnce(hass, () => say("listen", translate(hass, "voice_listen")), voicePipeline(), started);
      if (!text) {
        say("error", translate(hass, "voice_none"));
        return;
      }
      if ((await this.handleSentence(hass, b, v, text, true)) !== null) return;
      say("wait", `“${text}” …`);
      const answer = await v.converse(hass, text);
      say("done", answer ? `“${text}” – ${answer}` : `“${text}”`);
    } catch (err) {
      const e = err as { name?: string; message?: string };
      const key =
        e?.message === "no_pipeline"
          ? "voice_no_pipeline"
          : e?.message === "silent"
            ? "voice_silent"
            : e?.name === "NotAllowedError" || e?.name === "SecurityError" || !window.isSecureContext
              ? "voice_denied"
              : null;
      say("error", key ? translate(hass, key) : translate(hass, "voice_error", { msg: String(e?.message ?? e?.name ?? err) }));
    }
  }

  /**
   * One sentence, from the microphone or from Assist: a place or device to show is shown, a question is answered by
   * the modules. Returns what was answered (for Assist to speak) or null when the sentence is not Home 3D's.
   * `speak`: the view speaks the answer itself (false when a satellite asked: it speaks).
   */
  private async handleSentence(hass: HomeAssistant, b: Building, v: Awaited<ReturnType<typeof loadVoice>>, text: string, speak: boolean): Promise<string | null> {
    const say = (phase: "wait" | "listen" | "done" | "error", t: string) => this.sayVoice(phase, t);
    // "style cozy", "reset the style": this view's style (#442)
    const styled = this.replay ? null : v.styleCommand(text, styleNames(hass));
    const id = styled ? this.setStyleOverride(styled.id ?? "reset", null) : null;
    if (styled && id !== null) {
      const said = id ? translate(hass, "style_set", { name: styleName(hass, id) }) : translate(hass, "style_reset");
      say("done", `“${text}” – ${said}`);
      if (speak) void v.speak(hass, said, voicePipeline());
      return said;
    }
    const { devices, items } = this.spokenDevices(hass, b, v.SYNONYMS);
    const place = v.showTarget(text, b, devices, (r) => (r.area_id ? hass.areas?.[r.area_id]?.name : null));
    if (place) {
      const name = place.kind === "house" ? translate(hass, "all_floors") : place.kind === "cameras" ? translate(hass, "camera_wall_title") : place.name;
      say("done", `“${text}” → ${name}`);
      this.directing.touch(Date.now());
      if (place.kind === "cameras") {
        this.dispatchEvent(new CustomEvent("camera-wall-open", { bubbles: true, composed: true }));
      } else if (place.kind === "device") {
        const item = items.get(place.id);
        // a camera is looked through (Kamera-Cockpit), any other device shown where it stands
        if (place.camera && place.entity) this.lookThrough(place.entity);
        else if (item) this.goTo(item);
      } else if (place.kind === "house") this.fire("floor-tap", { floorId: null });
      else if (place.kind === "floor") this.fire("floor-tap", { floorId: place.floorId });
      else {
        if (this.floorId !== place.floorId) this.fire("floor-tap", { floorId: place.floorId });
        setTimeout(() => this.fire("room-tap", { floorId: place.floorId, roomId: place.roomId }), 60);
      }
      return translate(hass, "voice_showing", { name });
    }
    // a rack question ("how hot is the rack?", "what's the UPS battery?"): answered from the rack card's values
    const racks = this.spokenRacks(hass, b);
    const rackSaid = racks.length ? v.rackAnswer(text, racks, (key, vars) => translate(hass, key as I18nKey, vars)) : null;
    if (rackSaid) {
      say("done", `“${text}” – ${rackSaid.text}`);
      this.directing.touch(Date.now());
      const item = items.get(`furniture:${rackSaid.rackId}`);
      if (item) this.goTo(item);
      if (speak) void v.speak(hass, rackSaid.text, voicePipeline());
      return rackSaid.text;
    }
    // who and what is where: locating answers first (the same answer Assist gets) and flies there
    const located = await hass
      .callWS<{ text: string; rooms: string[]; admins_only: boolean } | null>({ type: "home_3d/locate/ask", text, language: hass.language })
      .catch(() => null);
    if (located) {
      say("done", `“${text}” – ${located.text}`);
      if (located.rooms.length && (!located.admins_only || hass.user?.is_admin)) void this.showRooms(b, located.rooms);
      if (speak) void v.speak(hass, located.text, voicePipeline());
      return located.text;
    }
    // a module of the house answers (registered in code): what to say and what to show
    const host = this.moduleHost(hass, b, v.SYNONYMS, (s) => v.showTarget(s, b, devices, (r) => (r.area_id ? hass.areas?.[r.area_id]?.name : null)));
    const own = await moduleVoice(text, host);
    if (own) {
      say("done", own.text ? `“${text}” – ${own.text}` : `“${text}”`);
      this.directing.touch(Date.now());
      if (own.highlight?.length) this.viewer?.flashDevices(own.highlight);
      const f = own.focus;
      const spoken = own.spoken ?? own.text ?? "";
      if (own.tour?.length) {
        // the intro is spoken first, then the tour speaks at its stops
        const talk = speak && own.speak !== false ? (t: string) => v.speak(hass, t, voicePipeline()) : null;
        const intro = own.spoken ?? own.text;
        if (intro && talk) await talk(intro);
        void this.runTour(own.tour, b, items, talk);
        return spoken;
      }
      if (f?.roomId && f.floorId) {
        if (this.floorId !== f.floorId) this.fire("floor-tap", { floorId: f.floorId });
        setTimeout(() => this.fire("room-tap", { floorId: f.floorId, roomId: f.roomId }), 60);
      } else if (f?.floorId && !f.entity && !f.furnitureId) this.fire("floor-tap", { floorId: f.floorId });
      else if (f?.entity || f?.furnitureId) {
        const item = items.get(f.entity ?? `furniture:${f.furnitureId}`);
        if (item) this.goTo(item);
      }
      if (own.text && own.speak !== false && speak) void v.speak(hass, own.text, voicePipeline());
      return spoken;
    }
    return null;
  }

  /**
   * What can be shown by voice: every piece of furniture (with or without an entity) by its own name, its kind, its
   * entity's name and everyday words for it ("TV", "telly"); placed devices by their name – each with its room.
   * `items` says where each of them is, for the flight there.
   */
  private spokenDevices(hass: HomeAssistant, b: Building, synonyms: Record<string, string[]>): { devices: Shown[]; items: Map<string, SearchItem>; spoken: SpokenDevice[] } {
    const index = (this.findIndex ??= searchIndex(hass, b));
    const roomName = new Map(b.floors.flatMap((f) => zonesOf(f).map((r) => [r.id, r.name] as const)));
    const devices: Shown[] = [];
    const spoken: SpokenDevice[] = [];
    const items = new Map<string, SearchItem>();
    for (const it of index) if (it.kind === "device" && it.entity) items.set(it.entity, it);
    const ofFurniture = new Set<string>();
    for (const floor of b.floors) {
      const zones = zonesOf(floor);
      for (const f of floor.furniture) {
        if (UNSPOKEN.has(f.type)) continue;
        const link = this.furnitureLinks.get(f.id);
        const entity = link?.entity ?? link?.power ?? null;
        const id = entity ?? `furniture:${f.id}`;
        const zone = zones.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points));
        const kindName = furnitureName(hass, f.type);
        const names = [f.name, ...(f.aliases ?? []), kindName, entity ? entityName(hass, entity) : null, ...(synonyms[f.type] ?? synonyms[itemKind(f.type)] ?? [])].filter((n): n is string => !!n);
        const name = f.name || (entity ? entityName(hass, entity) : kindName);
        devices.push({ id, entity, name, names, room: zone?.name ?? "", camera: !!entity && kindOf(entity) === "camera" });
        const plant = (f.type === "plant" || isPackPlant(f.type)) && !!f.moisture && f.moisture !== "none";
        // the time left only while the appliance runs (not a leftover on its display sensor)
        const idle = applianceIdle(link?.entity ? hass.states[link.entity] : undefined, link?.power ? readPower(hass.states[link.power]) : null, typeof f.run_w === "number" && f.run_w > 0 ? f.run_w : 10);
        const remaining = typeof f.remaining === "string" && f.remaining !== "none" && !idle ? remainingMinutes(hass.states[f.remaining]) : null;
        spoken.push({ id, entity, name, names, room: zone?.name ?? "", floorId: floor.id, roomId: zone?.id ?? null, power: link?.power ?? null, type: f.type, remaining, thirsty: plant ? plantThirsty(f, hass) : null });
        if (entity) ofFurniture.add(entity);
        else items.set(id, { kind: "device", name, where: "", floorId: floor.id, roomId: zone?.id ?? null, entity: null, icon: null, x: f.x, z: f.z, y: Math.min(floor.height - 0.3, Math.max(0.5, f.h)) });
      }
    }
    const placed = new Map(b.floors.flatMap((fl) => fl.placements.map((p) => [p.entity_id, p] as const)));
    for (const [entity, it] of items) {
      if (ofFurniture.has(entity) || entity.startsWith("furniture:")) continue;
      const room = (it.roomId && roomName.get(it.roomId)) || "";
      const pl = placed.get(entity);
      const names = [pl?.name, ...(pl?.aliases ?? []), it.name].filter((n): n is string => !!n);
      devices.push({ id: entity, entity, name: it.name, names, room, camera: kindOf(entity) === "camera" });
      spoken.push({ id: entity, entity, name: it.name, names, room, floorId: it.floorId, roomId: it.roomId, power: null, type: "device" });
    }
    return { devices, items, spoken };
  }

  /**
   * The small live effects of the placed devices and the doors' locks (#622, live-fx.ts): a puddle at a wet leak
   * sensor (spreading from when it turned wet), an event entity's last event (the viewer bursts at a new one), an Assist
   * satellite's step, a lock that is jammed or locked while its door stands open (a pulse on the frame by its latch).
   */
  /**
   * The live effects to the viewer. Their 3D code (viewer/fx-view.ts) is a lazy chunk (run 26 speed): it loads the first
   * time the plan has an effect to show, so a wall tablet without leak sensors, events, Assist satellites or smart locks
   * never fetches or runs it. The specs asked for while it loads are handed over once it is there.
   */
  private pushFx(v: ViewerSurface, specs: FxSpec[]): void {
    this.fxWanted = specs;
    if (v.hasLiveFx() || !specs.length) {
      v.setLiveFx(specs);
      return;
    }
    if (this.fxLoading) return;
    this.fxLoading = true;
    Promise.all([guardImport(import("../viewer/fx-view.ts")), load3d()])
      .then(([m, mod]) => {
        const now = this.viewer;
        if (!now || now.hasLiveFx()) return;
        now.attachLiveFx(new m.LiveFx(mod.funLib));
        now.setLiveFx(this.fxWanted);
      })
      .catch((err) => console.error("Home 3D: the live effects failed to load", err))
      .finally(() => (this.fxLoading = false));
  }

  private fxSpecs(hass: HomeAssistant, b: Building, placed: readonly DeviceMarker[], openings: ReadonlyMap<string, ReturnType<typeof openingState>>): FxSpec[] {
    const out: FxSpec[] = [];
    const seen = new Set<string>();
    for (const m of placed) {
      const st = hass.states[m.id];
      if (!st || seen.has(m.id)) continue;
      seen.add(m.id);
      const y = m.y ?? 1;
      if (leakWet(st)) {
        const since = Date.parse(st.last_changed ?? "");
        out.push({ kind: "leak", id: m.id, floorId: m.floorId, x: m.x, z: m.z, since: Number.isFinite(since) ? since : Date.now() });
      } else if (m.id.startsWith("event.")) {
        const at = eventAt(st);
        if (Number.isFinite(at)) out.push({ kind: "event", id: m.id, floorId: m.floorId, x: m.x, y, z: m.z, at, colour: eventColour(st) });
      } else if (m.id.startsWith("assist_satellite.")) {
        const stage = assistStage(st);
        if (stage) out.push({ kind: "assist", id: m.id, floorId: m.floorId, x: m.x, y, z: m.z, stage });
      }
    }
    for (const floor of b.floors) {
      for (const o of floor.openings) {
        const look = openings.get(o.id)?.lock;
        const lock = this.openingLinks?.get(o.id)?.lock;
        if (!lock || !lockWarns(look)) continue;
        // on the frame at the latch, where the bolt goes, a little into the room off the wall's middle (the spot stands
        // 0.2 m into it), clear of a thick outer wall
        const spot = this.openingSpot(b, o.id, "latch");
        if (!spot) continue;
        const into = 0.26 - 0.2;
        out.push({ kind: "lock", id: `lock:${o.id}`, floorId: floor.id, x: spot.x + Math.sin(spot.theta) * into, y: o.sill + Math.min(1.05, o.height * 0.5) + 0.12, z: spot.z + Math.cos(spot.theta) * into, theta: spot.theta, look: look! });
      }
    }
    return out;
  }

  /** The smart locks of the doors (D636): a pin at each door that has one, red while it is unlocked; a tap locks or unlocks. */
  private lockMarkers(hass: HomeAssistant, b: Building): (DeviceMarker & { fromFurniture: boolean })[] {
    const out: (DeviceMarker & { fromFurniture: boolean })[] = [];
    for (const floor of b.floors) {
      for (const o of floor.openings) {
        const lock = this.openingLinks?.get(o.id)?.lock;
        if (!lock) continue;
        // on a double door the lock sits on the main leaf, not on the seam between the leaves (#645)
        const spot = this.openingSpot(b, o.id, true);
        if (!spot) continue;
        const st = hass.states[lock];
        out.push({
          id: lock,
          floorId: floor.id,
          roomId: o.room_id,
          x: spot.x,
          z: spot.z,
          y: Math.min(spot.y + 0.35, 1.5),
          icon: iconSvg("lock"),
          name: entityName(hass, lock),
          text: st ? stateText(hass, st) : "",
          active: !!st && (st.state === "unlocked" || st.state === "open" || st.state === "unlocking"),
          unavailable: !st || isUnavailable(st),
          glow: null,
          full: true,
          fromFurniture: false,
        });
      }
    }
    return out;
  }

  /**
   * Where an opening of the plan is: the middle of its frame at the height of its middle, and from which side to
   * look at it – from inside its room (null: not drawn).
   */
  private openingSpot(b: Building, openingId: string, lock: boolean | "latch" = false): { floorId: string; x: number; z: number; y: number; theta: number; depth: number } | null {
    for (const floor of b.floors) {
      const o = floor.openings.find((x) => x.id === openingId);
      if (!o) continue;
      const host = openingHost(o, floor.rooms, floor.walls ?? []);
      if (!host) return null;
      const pts = host.room.points;
      const p = pts[host.edge];
      const q = pts[(host.edge + 1) % pts.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const d = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
      // the room lies to the left of the edge when its outline runs counter-clockwise, else to the right
      const left = signedArea(pts) > 0 !== freeOpeningTurned(o, floor.rooms, floor.walls ?? [], b.settings.wall_interior);
      const n = left ? [-d[1], d[0]] : [d[1], -d[0]];
      // the offset is the opening's centre; a lock sits on its leaf (on a double door the main leaf), seen from the
      // room "right" is (n.z, -n.x) like in the 3D build, so the hinge side follows the outline's direction
      let along = o.offset;
      if (lock) {
        const startIsLeft = d[0] * n[1] - d[1] * n[0] > 0;
        const hingeAtStart = (o.hinge === "left") === startIsLeft;
        // "latch": the frame's edge where the bolt goes (#622), else the lock on the leaf
        along = o.offset - o.width / 2 + (lock === "latch" ? latchAlong(o, hingeAtStart) : lockAlong(o, hingeAtStart));
      }
      const [x, z] = pointOnRoomEdge(host.room, host.edge, along);
      // how far the room reaches in front of the opening: the nearest of its edges a ray along n meets
      let depth = Infinity;
      for (let i = 0; i < pts.length; i++) {
        if (i === host.edge) continue;
        const a = pts[i];
        const e = [pts[(i + 1) % pts.length][0] - a[0], pts[(i + 1) % pts.length][1] - a[1]];
        const det = e[0] * n[1] - e[1] * n[0];
        if (Math.abs(det) < 1e-9) continue;
        const reach = (e[0] * (a[1] - z) - e[1] * (a[0] - x)) / det;
        const on = (n[0] * (a[1] - z) - n[1] * (a[0] - x)) / det;
        if (reach > 0.05 && on >= 0 && on <= 1) depth = Math.min(depth, reach);
      }
      // the camera stands on the room side: its horizontal offset from the target points along n
      return { floorId: floor.id, x: x + n[0] * 0.2, z: z + n[1] * 0.2, y: Math.max(0.5, o.sill + o.height / 2), theta: Math.atan2(n[0], n[1]), depth };
    }
    return null;
  }

  /**
   * A tour (a module's answer): the view flies to each stop – an open window, a running appliance – and stays
   * there a moment before the next. A tap on the house, or the next spoken sentence, ends it.
   */
  /** Flies into the given plan rooms one after another (one room: just there); a touch stops the tour. */
  private async showRooms(b: Building, roomIds: string[]): Promise<void> {
    const stops = roomIds
      .map((roomId) => ({ roomId, floorId: b.floors.find((f) => f.rooms.some((r) => r.id === roomId))?.id }))
      .filter((s): s is { roomId: string; floorId: string } => !!s.floorId)
      .slice(0, 8);
    if (!stops.length) return;
    const token = ++this.tourToken;
    clearTimeout(this.tourTimer);
    this._tourStop = null;
    this.directing.touch(Date.now());
    const stage = this.renderRoot.querySelector(".fp3d-stage");
    const stop = () => {
      this.tourToken++;
      clearTimeout(this.tourTimer);
    };
    stage?.addEventListener("pointerdown", stop, { once: true });
    const wait = (ms: number) => new Promise<void>((r) => (this.tourTimer = setTimeout(r, ms)));
    for (const [i, s] of stops.entries()) {
      if (token !== this.tourToken) break;
      if (this.floorId !== s.floorId) {
        this.fire("floor-tap", { floorId: s.floorId });
        await wait(150);
      }
      if (token !== this.tourToken) break;
      // a tap on the open room would close it
      if (this.roomId !== s.roomId) this.fire("room-tap", { floorId: s.floorId, roomId: s.roomId });
      this.directing.touch(Date.now());
      if (i < stops.length - 1) await wait(4000);
    }
    stage?.removeEventListener("pointerdown", stop);
  }

  private async runTour(stops: NonNullable<VoiceAnswer["tour"]>, b: Building, items: Map<string, SearchItem>, speak: ((text: string) => Promise<boolean>) | null): Promise<void> {
    const token = ++this.tourToken;
    clearTimeout(this.tourTimer);
    const spots = stops
      .map((s) => {
        if (s.openingId) {
          const spot = this.openingSpot(b, s.openingId);
          return spot ? { ...spot, entity: null as string | null, say: s.say, inside: true } : null;
        }
        const item = items.get(s.entity ?? `furniture:${s.furnitureId}`);
        return item ? { floorId: item.floorId, x: item.x, z: item.z, y: item.y, theta: undefined as number | undefined, depth: Infinity, entity: item.entity, say: s.say, inside: false } : null;
      })
      .filter((s): s is NonNullable<typeof s> => !!s)
      .slice(0, 8);
    if (!spots.length) return;
    const stage = this.renderRoot.querySelector(".fp3d-stage");
    const stop = () => {
      this.tourToken++;
      clearTimeout(this.tourTimer);
      this._tourStop = null;
    };
    stage?.addEventListener("pointerdown", stop, { once: true });
    const wait = (ms: number) => new Promise<void>((r) => (this.tourTimer = setTimeout(r, ms)));
    for (const [i, s] of spots.entries()) {
      if (token !== this.tourToken) break;
      // what this stop is stands in the picture while the view is there (in a large house the flight alone does not tell)
      this._tourStop = s.say ? { text: s.say, step: spots.length > 1 ? `${i + 1} / ${spots.length}` : "" } : null;
      if (this.floorId !== s.floorId) {
        this.fire("floor-tap", { floorId: s.floorId });
        await wait(150);
      }
      if (token !== this.tourToken) break;
      // an opening is looked at from inside its room, from above and far enough back that the room around it tells
      // which one it is. In a room less deep than the camera stands back it would look at the back of the opposite
      // wall: there it looks more from above instead (#554, NeonPlan 3D 4.0.3)
      const flat = Math.min(1, Math.max(0.3, (s.depth - 0.4) / 6.5));
      this.viewer?.focus(s.floorId, s.x, s.z, s.y, s.entity, s.inside ? { radius: 6.5, phi: Math.min(0.72, Math.asin(flat)), theta: s.theta } : undefined);
      await wait(900);
      if (token !== this.tourToken) break;
      // the words of this stop are spoken here, and the next stop waits for them
      const spoken = s.say && speak ? await speak(s.say) : false;
      if (token !== this.tourToken) break;
      await wait(spoken ? 1200 : 2600);
    }
    if (token === this.tourToken) this._tourStop = null;
    stage?.removeEventListener("pointerdown", stop);
  }

  /** The plan's doors, windows, garage doors and roof windows by their entities, each with its room's name (`outside`: only
   * those that lead out of the house). */
  private spokenOpenings(hass: HomeAssistant, b: Building, outside = false): SpokenOpening[] {
    const out: SpokenOpening[] = [];
    const t = (k: Parameters<typeof translate>[1]) => translate(hass, k);
    for (const floor of b.floors) {
      const rooms = new Map(zonesOf(floor).map((r) => [r.id, r.name] as const));
      for (const o of floor.openings) {
        const e = this.openingLinks?.get(o.id);
        if (!e || (outside && !leadsOutside(floor, o))) continue;
        const kind = o.type === "garage" ? "garage" : o.type === "door" ? "door" : "window";
        // open as the 3D view shows it: the sash or door turned, a garage door up; tilted on its own
        const s = openingState(hass, e, o.type);
        const open = openingOpen(s, o.type);
        const tilted = !open && (s.tilt > 0.02 || s.tilt2 > 0.02);
        for (const id of [e.contact, e.contact2, e.cover, e.motor, e.tilt, e.tilt2]) {
          if (id && id !== "none") out.push({ id: o.id, entity: id, kind, name: t(`opening_${o.type}`), room: rooms.get(o.room_id) ?? "", floorId: floor.id, roomId: o.room_id, open, tilted });
        }
      }
    }
    const windows = b.settings.roof?.windows ?? [];
    const faces = windows.length ? new Map(roofFaces(b).map((f) => [f.key, f])) : null;
    for (const w of windows) {
      // the same state as the 3D view: a window motor opens it too (#712 – motor roof windows counted as shut)
      const s = roofWindowState(hass, w);
      const open = s.open > 0.02;
      const tilted = !open && s.tilt > 0.02;
      const ids = [w.window, w.contact, w.cover, w.tilt].filter((id): id is string => !!id && id !== "none");
      // its room: the area of its sensor in Home Assistant, else the room under it (a roof over two floors put every
      // roof window on the top floor without a room, #783, #712)
      const byArea = ids
        .map((id) => entityAreaId(hass, id))
        .filter((a): a is string => !!a)
        .map((a) => b.floors.flatMap((f) => f.rooms.filter((r) => r.area_id === a).map((r) => ({ floor: f, room: r }))))
        .find((hits) => hits.length === 1)?.[0];
      const under = byArea ? null : roofWindowRoom(b, faces?.get(w.face), w);
      const floor = byArea?.floor ?? under?.floor ?? b.floors[b.floors.length - 1];
      const room = byArea?.room ?? (under ? floor?.rooms.find((r) => r.id === under.roomId) : undefined);
      for (const id of ids) out.push({ id: w.id, entity: id, kind: "roof_window", name: w.name || t("roof_window"), room: room?.name ?? "", floorId: floor?.id ?? "", roomId: room?.id ?? null, open, tilted });
    }
    return out;
  }

  /** What a module may ask: the house, its devices, the host's own matching of a spoken device, the consumers. */
  /** The host a module that draws gets: the plan, the stage's state and the services to change the plan. */
  private sceneHost(hass: HomeAssistant, b: Building): ModuleHost {
    return this.moduleHost(hass, b, {}, () => null);
  }

  private moduleHost(hass: HomeAssistant, b: Building, synonyms: Record<string, string[]>, find: (sentence: string) => { kind: string; id?: string } | null): ModuleHost {
    // the devices by name are costly: only when a module asks (the voice modules do, the stage ones rarely)
    let spokenList: SpokenDevice[] | null = null;
    const spoken = () => (spokenList ??= this.spokenDevices(hass, b, synonyms).spoken);
    const host: ModuleHost = {
      api: 1,
      hass: () => this.hass,
      building: () => this.building,
      language: () => hass.language || "en",
      devices: () => spoken(),
      findDevice: (sentence) => {
        const hit = find(sentence);
        return hit?.kind === "device" && hit.id ? (spoken().find((d) => d.id === hit.id) ?? null) : null;
      },
      dimmed: () => this.dimmed,
      canEdit: () => this.mayEdit,
      updateBuilding: (mutate) => this.changePlan(mutate),
      callService: (domain, service, data) => (this.hass ? (safeCall(this.hass, domain, service, data ?? {}), Promise.resolve()) : Promise.resolve()),
      newId: (prefix) => uid(prefix),
      waterLevel: (floorId, areaId) => {
        const floor = this.building?.floors.find((f) => f.id === floorId);
        const area = floor?.outdoor.find((o) => o.id === areaId);
        if (!floor || !area || area.type !== "pool") return null;
        return { y: poolWaterY(floor, area), floorY: poolFloorY(floor, area) };
      },
      groundAt: (floorId, x, z) => {
        const floor = this.building?.floors.find((f) => f.id === floorId);
        return floor ? outdoorGround(floor, x, z) : 0;
      },
      refresh: () => {
        this.requestUpdate();
        // the stage and the cards come from the module: ask it again (once, however often it asks)
        this.moduleTimer ??= setTimeout(() => {
          this.moduleTimer = undefined;
          this.syncDevices(false, true);
        }, 50);
      },
      plan: pipePlanner,
      openings: () => this.spokenOpenings(hass, b),
      energy: () => (this._energy ? { consumption: this._energy.consumption, solar: this._energy.solar, grid: this._energy.grid, battery: this._energy.battery, soc: this._energy.soc } : null),
      consumers: () =>
        [...this.lastConsumers]
          .map((c) => ({ id: c.id, entity: c.powerEntity, name: spoken().find((d) => d.entity === c.id || d.power === c.powerEntity)?.name ?? entityName(hass, c.id), watts: c.power }))
          .sort((x, y) => y.watts - x.watts),
      household: () => this._household.map((it) => ({ text: it.text, entity: it.entity, hot: !!it.hot })),
      alerts: () => this.spokenAlerts(hass, b),
      cars: () => this.spokenCars(hass, b),
      pools: () => modulePools(host),
      weather: () => weatherEntity(hass, this.weatherEntityId ?? b.settings.weather_entity),
      listen: async (onListening) => {
        try {
          const v = await loadVoice();
          const text = await v.listenOnce(hass, onListening, voicePipeline());
          return text.trim() || null;
        } catch {
          return null;
        }
      },
      notify: (text) => this.showNote(text),
      occupied: () => this.occupiedRooms(hass, b),
      speakers: () => this.planSpeakers(hass, b),
    };
    return host;
  }

  /** A short note at the bottom of the view for a few seconds. */
  private showNote(text: string): void {
    this._note = text;
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => (this._note = null), 3500);
  }

  /** The rooms someone is in: the people shown, and rooms whose presence, occupancy or motion sensor is on. */
  private occupiedRooms(hass: HomeAssistant, b: Building): { floorId: string; roomId: string }[] {
    const out = new Map<string, { floorId: string; roomId: string }>();
    for (const p of this.lastPersons) if (p.roomId) out.set(p.roomId, p);
    for (const floor of b.floors) {
      for (const room of floor.rooms) {
        if (out.has(room.id) || !room.area_id) continue;
        const busy = areaEntities(hass, room.area_id).some((id) => {
          const st = hass.states[id];
          return id.startsWith("binary_sensor.") && st?.state === "on" && ["presence", "occupancy", "motion"].includes(String(st.attributes.device_class));
        });
        if (busy) out.set(room.id, { floorId: floor.id, roomId: room.id });
      }
    }
    return [...out.values()];
  }

  /** The media players of the plan, placed as a device or linked to a piece of furniture, each with its room. */
  private planSpeakers(hass: HomeAssistant, b: Building): { entity: string; name: string; floorId: string; roomId: string | null; furnitureId?: string; at?: [number, number]; top?: number }[] {
    const out: { entity: string; name: string; floorId: string; roomId: string | null; furnitureId?: string; at?: [number, number]; top?: number }[] = [];
    const seen = new Set<string>();
    for (const floor of b.floors) {
      const roomAt = (x: number, z: number) => floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([x, z], r.points))?.id ?? null;
      for (const pl of floor.placements) {
        if (!pl.entity_id.startsWith("media_player.") || seen.has(pl.entity_id) || !hass.states[pl.entity_id]) continue;
        seen.add(pl.entity_id);
        out.push({ entity: pl.entity_id, name: entityName(hass, pl.entity_id), floorId: floor.id, roomId: roomAt(pl.x, pl.z), at: [pl.x, pl.z], top: pl.y ?? 1.1 });
      }
      for (const f of floor.furniture) {
        const id = f.entity;
        if (!id || !id.startsWith("media_player.") || seen.has(id) || !hass.states[id]) continue;
        seen.add(id);
        out.push({ entity: id, name: entityName(hass, id), floorId: floor.id, roomId: roomAt(f.x, f.z), furnitureId: f.id, at: [f.x, f.z], top: mountBase(floor, f) + f.h });
      }
    }
    return out;
  }

  /** What modules offer in a room's panel (📢 …): its buttons. */
  roomSheets(roomId: string): { id: string; icon: string; title: string }[] {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b || this.ro || !anyModule()) return [];
    const floor = b.floors.find((f) => f.rooms.some((r) => r.id === roomId));
    if (!floor) return [];
    return moduleRoomSheets(this.sceneHost(hass, b), { floorId: floor.id, roomId }).map((sh) => ({ id: sh.id, icon: sh.icon, title: sh.title }));
  }

  /** Opens a module's sheet for a room (from its panel). */
  openRoomSheet(roomId: string, id: string): void {
    const floor = this.building?.floors.find((f) => f.rooms.some((r) => r.id === roomId));
    this._sheet = { id, floorId: floor?.id ?? null, roomId };
  }

  /** The open sheet as its module describes it now (its choice may have changed). */
  private currentSheet(hass: HomeAssistant, b: Building): ModuleSheet | null {
    const sh = this._sheet;
    if (!sh) return null;
    const host = this.sceneHost(hass, b);
    const list = sh.roomId && sh.floorId ? moduleRoomSheets(host, { floorId: sh.floorId, roomId: sh.roomId }) : moduleMenuSheets(host);
    return list.find((x) => x.id === sh.id) ?? null;
  }

  private renderSheet() {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b || !this._sheet) return nothing;
    const sheet = this.currentSheet(hass, b);
    if (!sheet) return nothing;
    const t = (k: I18nKey) => translate(hass, k);
    // opened from a room's panel: the room's name in the head
    const room = this._sheet.roomId ? b.floors.flatMap((f) => f.rooms).find((r) => r.id === this._sheet!.roomId) : undefined;
    const close = () => (this._sheet = null);
    const run = async (job: () => void | Promise<void>) => {
      close();
      try {
        await job();
      } catch (err) {
        console.warn("Home 3D: module sheet failed", err);
      }
    };
    const send = () => {
      const input = this.renderRoot.querySelector<HTMLInputElement>(".fp3d-sheet-input");
      const text = input?.value.trim();
      if (text && sheet.input) void run(() => sheet.input!.onSubmit(text));
    };
    const mic = async () => {
      const input = this.renderRoot.querySelector<HTMLInputElement>(".fp3d-sheet-input");
      if (!input) return;
      input.placeholder = t("sheet_listening");
      const host = this.sceneHost(hass, b);
      const text = await host.listen?.(() => (input.placeholder = t("sheet_listening")));
      input.placeholder = sheet.input?.placeholder ?? "";
      if (text) input.value = text;
      else this.showNote(t("sheet_mic_failed"));
    };
    return html`<div class="fp3d-sheet-backdrop" @click=${close}></div>
      <div class="fp3d-sheet" role="dialog" aria-label=${sheet.title}>
        <header>
          <b><span aria-hidden="true">${sheet.icon}</span> ${sheet.title}${room ? ` · ${iso(room.name)}` : ""}</b>
          <button class="fp3d-sheet-x" aria-label=${t("close")} @click=${close}>✕</button>
        </header>
        ${sheet.choice
          ? html`<div class="fp3d-sheet-choice">
              ${sheet.choice.options.map(
                (o) => html`<button class="fp3d-chip" aria-pressed=${o.id === sheet.choice!.value} @click=${() => {
                  sheet.choice!.set(o.id);
                  this.requestUpdate();
                }}>${o.label}</button>`,
              )}
            </div>`
          : nothing}
        ${sheet.chips?.length
          ? html`<div class="fp3d-sheet-chips">${sheet.chips.map((c) => html`<button class="fp3d-sheet-chip" @click=${() => void run(() => c.onTap())}>${c.label}</button>`)}</div>`
          : nothing}
        ${sheet.input
          ? html`<div class="fp3d-sheet-row">
              <input class="fp3d-sheet-input" placeholder=${sheet.input.placeholder} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && send()} />
              ${sheet.input.mic
                ? html`<button class="fp3d-btn fp3d-sheet-mic" title=${t("sheet_mic")} aria-label=${t("sheet_mic")} @click=${() => void mic()}>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
                  </button>`
                : nothing}
              <button class="fp3d-btn fp3d-primary" @click=${send}>${sheet.input.button}</button>
            </div>`
          : nothing}
        ${sheet.lines?.length ? html`<div class="fp3d-sheet-lines">${sheet.lines.map((l) => html`<p>${l}</p>`)}</div>` : nothing}
        ${this.mayEdit && modulesWithSettings().length
          ? html`<button class="fp3d-sheet-gear" @click=${() => {
              // the sentences and speakers are set on the extension's card on the Extensions tab (#248)
              close();
              this.openTab("open-extensions", "/home_3d");
            }}>${t("ext_module_settings")} ›</button>`
          : nothing}
      </div>`;
  }

  /** The plan as the 3D view shows it (#15): the same object while the same items are hidden, so the viewer does not rebuild. */
  private viewPlan(b: Building): Building {
    const plan = this.roomsPlanOf(this.shownPlanOf(b));
    // a room card shows the house alone, without the neighbourhood from the map (#463: that belongs to the house view)
    if (!this.noMapView() || !plan.settings.surroundings) return (this.viewedPlan = plan);
    if (this.noMap?.from !== plan) this.noMap = { from: plan, plan: { ...plan, settings: { ...plan.settings, surroundings: null } } };
    return (this.viewedPlan = this.noMap.plan);
  }

  /** The plan cut down to the rooms shown on their own (#500); the same object while the plan and the rooms stay. */
  private roomsPlanOf(plan: Building): Building {
    const ids = shownRoomIds(plan, this.rooms);
    if (!ids.length) return plan;
    const key = ids.join(",");
    if (this.roomsCut?.from !== plan || this.roomsCut.key !== key) this.roomsCut = { from: plan, key, plan: roomsOnly(plan, ids) };
    return this.roomsCut.plan;
  }

  /** No roof: the host's choice, or some rooms on their own (#500: a roof section over them reaches over hidden rooms). */
  private roofHidden(): boolean {
    return this.hideRoof || shownRoomIds(this.building, this.rooms).length > 0;
  }

  /** The plan cut down to `rooms`, what it was cut from and the rooms (#500). */
  private roomsCut: { from: Building; key: string; plan: Building } | null = null;

  /** A room card (#463) or a card with `surroundings: false` (#492) draws the house without the map. */
  private noMapView(): boolean {
    return this.roomCard || !this.surroundings;
  }

  /** What viewPlan gave last (a sync hands the viewer a plan only when it is another one). */
  private viewedPlan: Building | null = null;

  /** The plan without its map, for a room card (#463), and the plan it was made from. */
  private noMap: { from: Building; plan: Building } | null = null;

  /** Whether the view draws the neighbourhood from the map, so it names OpenStreetMap (#463). */
  private mapShown(): boolean {
    return !!this.building?.settings.surroundings?.on && !this.noMapView() && !shownRoomIds(this.building, this.rooms).length;
  }

  private shownPlanOf(b: Building): Building {
    const now = new Date(this.replay?.t ?? Date.now());
    // the editor keeps hidden items in sight; noted as shown, so the next sync knows it is the same plan (#389: without
    // it every sync beside the editor handed the plan over again and rebuilt the scene, on every power reading)
    if (this.furnish) {
      if (this.shownPlan?.from !== b || this.shownPlan.plan !== b) this.shownPlan = { from: b, hidden: "", plan: b };
      return b;
    }
    const hidden = this.hass ? planHiddenItems(b, this.hass.states, now).join("|") : "";
    if (this.shownPlan?.from !== b || this.shownPlan.hidden !== hidden) this.shownPlan = { from: b, hidden, plan: hidden && this.hass ? shownBuilding(b, this.hass.states, now) : b };
    return this.shownPlan.plan;
  }

  /** Whether this user may change the plan here (editors only, never while replaying). */
  private get mayEdit(): boolean {
    return (this.canEdit ?? !!this.hass?.user?.is_admin) && !this.ro;
  }

  /** Changes the plan's settings from the ⚙ menu and saves them (editors only). */
  private setPlanSettings(patch: Partial<Building["settings"]>): void {
    this.changePlan((next) => Object.assign(next.settings, patch));
  }

  /** Change the plan and save it (editors only). The host (panel, card) takes the change as `plan-change` (#149): it
   * saves it from the revision it shows and makes it again on a newer plan when someone else saved meanwhile. Without
   * a host that takes it, it is saved here the same way (#363). */
  private changePlan(change: (b: Building) => void): void {
    const cur = this.building;
    if (!cur || !this.hass || !this.mayEdit) return;
    if (!this.dispatchEvent(new CustomEvent("plan-change", { detail: { change }, cancelable: true }))) return;
    const next = structuredClone(cur);
    change(next);
    this.building = next;
    // no host: the same controller the hosts use sends the base revision and makes the change again after a conflict (#363)
    this.planSaver ??= new FallbackPlanSaver(
      (plan) => (this.building = plan),
      (err) => this.serviceFailed("home_3d/building/save", err),
    );
    this.planSaver.change(this.hass, this.home, change).catch((err) => this.serviceFailed("home_3d/building/save", err));
  }
  private planSaver?: FallbackPlanSaver;

  /**
   * Another tab of the panel (#248: Settings for the central menu's link, Extensions for a module sheet's): the panel
   * opens it; a dashboard card has no panel around it, so it goes to the panel's page.
   */
  private openTab(event: "open-settings" | "open-extensions", url: string, section: string | null = null): void {
    const asked = new CustomEvent(event, { detail: { section, id: null }, bubbles: true, composed: true, cancelable: true });
    if (this.dispatchEvent(asked)) {
      haNavigate(url);
    }
  }

  // ------------------------------------------------------------------------------------------ racks (#115)

  /** Show a rack's front view (a tap on it in 2D or 3D; the 2D / 3D bundle draws it, so the main bundle stays small), on a tapped gear's details (#119). */
  private showRackView(furnitureId: string, draw: RackDraw, slot: string | null = null): void {
    this._rackView = { id: furnitureId, draw, slot };
  }

  private closeRackView(): void {
    this._rackView = null;
  }

  /** The open rack: its item, or undefined when none is open or it is gone. */
  private rackViewItem(): Furniture | undefined {
    const open = this._rackView;
    return open ? this.building?.floors.flatMap((fl) => fl.furniture).find((o) => o.id === open.id) : undefined;
  }

  /** The open rack's front view; null when none is open or the rack is gone. Drawn once per rack, name, language and LED colours. */
  private rackViewOf(): RackView | null {
    const open = this._rackView;
    const f = this.rackViewItem();
    if (!open || !f) return null;
    const lang = this.hass?.language ?? "en";
    const name = f.name || furnitureName(this.hass, f.type);
    // the LEDs (#119): a state change redraws the open view only when a colour changes
    const status = new Map((f.rack?.slots ?? []).map((s) => [s.id, this.hass ? slotStatus(this.hass, s) : null]));
    const key = JSON.stringify([open.id, name, lang, [...status]]);
    if (this.rackViewMemo?.key !== key || this.rackViewMemo.draw !== open.draw) {
      const el = open.draw((s, item) => s.name || packItemName(item, lang), name, (s) => status.get(s.id) ?? null);
      this.rackViewMemo = { key, draw: open.draw, view: { ...el, name } };
    }
    return this.rackViewMemo.view;
  }

  /** A tap in the front view on gear (its slot id, from the drawing's data-slot): its details (#119). */
  private tapRackDrawing(slot: string | null): void {
    if (this._rackView && slot) this._rackView = { ...this._rackView, slot };
  }

  /** HA's more-info for one of the gear's entities (#119). */
  private openRackEntity(id: string): void {
    openMoreInfo(this, id);
  }

  /** The chosen gear's details (#119): its status and its linked entities with their states, each opening more-info. Read-only for everyone. */
  private renderRackDetail(hass: HomeAssistant, f: Furniture) {
    const slot = f.rack?.slots.find((s) => s.id === this._rackView?.slot);
    if (!slot) return nothing;
    const t = (k: I18nKey) => translate(hass, k);
    const status = slotStatus(hass, slot);
    const ids = slotEntities(slot);
    const name = slot.name || furnitureName(hass, slot.type);
    return html`<section class="fp3d-rack-detail">
      <b>${status ? html`<i class="fp3d-rack-led" style="background:${RACK_STATUS_COLOURS[status]}"></i>` : nothing}${name}${status ? html` · ${t(`rack_status_${status}`)}` : nothing}</b>
      ${ids.length
        ? ids.map((id) => html`<button class="fp3d-rack-entity" @click=${() => this.openRackEntity(id)}><span>${entityName(hass, id)}</span><span>${stateText(hass, hass.states[id])}</span></button>`)
        : html`<p>${t("rack_unlinked")}</p>`}
    </section>`;
  }

  /** The rack's front view over the plan: readable on a wall tablet, scrolls when the rack is tall; tap gear for its details (#119). */
  private renderRackView() {
    const hass = this.hass;
    const view = hass ? this.rackViewOf() : null;
    const f = this.rackViewItem();
    if (!hass || !view || !f) return nothing;
    const close = () => this.closeRackView();
    const tap = (e: Event) => this.tapRackDrawing((e.target as Element | null)?.closest?.("[data-slot]")?.getAttribute("data-slot") ?? null);
    return html`<div class="fp3d-sheet-backdrop" @click=${close}></div>
      <div class="fp3d-sheet fp3d-rack-view" role="dialog" aria-label=${view.name}>
        <header>
          <b>▤ ${view.name}</b>
          <button class="fp3d-sheet-x" aria-label=${translate(hass, "close")} @click=${close}>✕</button>
        </header>
        <p class="fp3d-rack-view-used">${translate(hass, "rack_front_view")} · ${translate(hass, "rack_used", { used: view.used, u: view.u })}</p>
        ${this.renderRackDetail(hass, f)}
        <div class="fp3d-rack-view-box" @click=${tap}>${unsafeHTML(view.svg)}</div>
      </div>`;
  }

  private renderNote() {
    return this._note ? html`<div class="fp3d-note" role="status">${this._note}</div>` : nothing;
  }

  private renderTourStop() {
    const s = this._tourStop;
    return s ? html`<div class="fp3d-tour-stop" role="status">${s.step ? html`<span class="fp3d-tour-step">${s.step}</span>` : nothing}${s.text}</div>` : nothing;
  }

  private spokenAlerts(hass: HomeAssistant, b: Building): SpokenAlert[] {
    const rooms = new Map(b.floors.flatMap((f) => zonesOf(f).map((r) => [r.id, r.name] as const)));
    return this._alerts.map((a) => ({ kind: a.kind, entity: a.entity, name: entityName(hass, a.entity), ...(a.text ? { text: a.text } : {}), room: a.roomId ? (rooms.get(a.roomId) ?? null) : null, floorId: a.floorId, roomId: a.roomId }));
  }

  /** Cars: every parking spot with a car, as its card shows it. */
  private spokenCars(hass: HomeAssistant, b: Building): SpokenCar[] {
    const out: SpokenCar[] = [];
    for (const floor of b.floors) {
      for (const f of floor.furniture) {
        if (!isLinkedCar(f)) continue;
        const vehicle = parkedVehicle(hass, f);
        const car = carState(hass, f);
        const st = car.entities.tracker ? hass.states[car.entities.tracker] : undefined;
        const present = !!vehicle && !(st && !PRESENT_STATES.has(st.state.toLowerCase()));
        out.push({ name: f.name || (vehicle ? furnitureName(hass, vehicle) : furnitureName(hass, "car")), spot: f.id, floorId: floor.id, present, away: car.away, soc: car.soc, range: car.range, rangeUnit: car.rangeUnit, charging: car.charging, chargingW: car.chargingW, plugged: car.plugged, locked: car.locked });
      }
    }
    return out;
  }

  private renderSwipe() {
    const s = this._swipe;
    if (!s || !this.hass) return nothing;
    const off = s.kind === "light" && s.value <= 0;
    return html`<div class="fp3d-swipe" style="left:${s.x}px;top:${s.y}px">
      <span>${entityName(this.hass, s.entity)}</span>
      <b>${off ? translate(this.hass, "swipe_off") : `${s.value} %`}</b>
      <i><em style="height:${s.value}%"></em></i>
    </div>`;
  }

  /** Look through a placed camera: the view flies into it and its live picture lies over the 3D view. */
  lookThrough(entityId: string): void {
    const v = this.viewer;
    const b = this.building;
    // the 2D plan has no camera to look through (its camera pictures open from the menu)
    if (!v || !b || this.ro || this.plan2d) return;
    const floorId = b.floors.find((f) => f.placements.some((p) => p.entity_id === entityId))?.id;
    if (!floorId) return;
    this._menu = null;
    if (!this._through) this._through = { entity: entityId, back: v.getView(), ready: false };
    else this._through = { ...this._through, entity: entityId, ready: false };
    this.watchCameras(true);
    // another floor first opens (its own flight must not win over ours)
    const wait = this.floorId === floorId ? 0 : 300;
    if (wait) {
      this.throughFloor = floorId;
      this.fire("floor-tap", { floorId });
    }
    setTimeout(() => {
      if (this._through?.entity === entityId && !this.viewer?.lookThrough(entityId)) this._through = null;
    }, wait);
    // the picture comes when the flight has arrived, also when it was loaded before
    setTimeout(() => {
      if (this._through?.entity === entityId) this._through = { ...this._through, ready: true };
    }, wait + 950);
  }

  private endThrough(): void {
    const t = this._through;
    if (!t) return;
    this._through = null;
    // the stream player goes with the look
    if (this.live?.id === t.entity) this.live = null;
    this.viewer?.endLook();
    this.viewer?.flyTo(t.back);
  }

  /** Loads the wall and its window logic once; it attaches to the wall element after the next render. */
  private loadWallWin(): void {
    if (this.wallWin || this.wallWinLoading) return;
    this.wallWinLoading = true;
    void Promise.all([import("../float-window.ts"), import("./camera-wall-view.ts")]).then(([m]) => {
      this.wallWin = new m.WallWindow(() => !!matchMedia?.(PHONE_MEDIA).matches);
      this.requestUpdate();
    });
  }

  /** One of the view's own windows lies over the wall of cameras. */
  private wallHid = false;

  /** The camera wall (#810, camera-wall-view.ts): it draws its own pictures, and a tap on one opens Home Assistant's own view of it (#844). */
  private renderCameraWall() {
    if (!this.cameraWall || !this.hass || !this.building || this.ro) return nothing;
    this.loadWallWin();
    const close = () => this.dispatchEvent(new CustomEvent("camera-wall-close", { bubbles: true, composed: true }));
    return html`<h3d-camera-wall
      ?hidden=${this.wallUnder || this.wallHid}
      .hass=${this.hass}
      .building=${this.building}
      .win=${this.wallWin}
      .every=${this._low ? 10 : 5}
      @wall-close=${close}
      @wall-house=${(e: CustomEvent<string>) => {
        close();
        // where it stands: marked in its room, without a sheet over the house
        const at = this.findItem(e.detail);
        if (!at) return this.showNow({ entity: e.detail });
        this.openRoomOf(at, at.roomId);
        this.markThing(e.detail, at, at.name);
      }}
    ></h3d-camera-wall>`;
  }

  /** A camera's live stream (live-camera.ts), made once per camera. Null while it loads or without Home Assistant's player: the snapshot stays. */
  private liveFor(id: string): HTMLElement | null {
    if (this.live?.id !== id) {
      const mine: NonNullable<typeof this.live> = (this.live = { id, el: null });
      import("../live-camera.ts")
        .then((m) => m.liveCamera(this.hass, id))
        .then((el) => {
          mine.el = el;
          if (this.live === mine) this.requestUpdate();
        })
        .catch(() => undefined);
    }
    return this.live!.el;
  }

  private renderThrough() {
    const t = this._through;
    if (!t || !this.hass) return nothing;
    const st = this.hass.states[t.entity];
    const picture = st?.attributes.entity_picture as string | undefined;
    const src = picture && !isUnavailable(st) ? (picture.startsWith("data:") ? picture : `${picture}${picture.includes("?") ? "&" : "?"}fp3d=${this.cameraTick}`) : null;
    // the live stream when it is switched on (D589), the still until the player is there or when it fails
    const stream = this.building?.settings.director?.live ? this.liveFor(t.entity) : null;
    const t9n = (k: I18nKey, v?: Record<string, string | number>) => translate(this.hass, k, v);
    const own = this.building?.floors.flatMap((f) => f.placements).find((p) => p.entity_id === t.entity)?.name;
    const name = cleanName(this.hass, t.entity, { own });
    // a tap beside the picture closes it, like every window over the house (#798)
    const beside = (e: MouseEvent) => e.target === e.currentTarget && this.endThrough();
    return html`<div class="fp3d-through" style="--fp3d-blend:${this._blend}" role="group" aria-label=${name} @click=${beside}>
      <div class="fp3d-through-pic ${stream ? "" : "fp3d-through-still"} ${t.ready ? "" : "fp3d-through-wait"}">
        ${!t.ready ? nothing : stream ? html`<div class="fp3d-through-img fp3d-through-live">${stream}</div>` : src ? html`<img class="fp3d-through-img" src=${src} alt="" @error=${pictureGone} @load=${pictureHere} />` : nothing}
        <button class="fp3d-through-x" title=${t9n("through_back")} aria-label=${t9n("through_back")} @click=${() => this.endThrough()}>${uiIcon("x")}</button>
      </div>
      <div class="fp3d-through-bar">
        <span class="fp3d-through-name"><b title=${name}>${name}</b><span class="h3d-still">${stream ? "● Live" : t9n("camera_still", { s: this._low ? 10 : 5 })}</span></span>
        <label class="fp3d-through-blend">
          <span>${t9n("through_blend")}</span>
          <input type="range" min="0" max="100" .value=${String(Math.round(this._blend * 100))} @input=${(e: Event) => (this._blend = Number((e.target as HTMLInputElement).value) / 100)} />
        </label>
        <button class="fp3d-through-full" title=${t9n("through_full_hint")} aria-label=${t9n("through_full")} @click=${() => this.throughFull(t.entity)}>${uiIcon("expand")}</button>
      </div>
    </div>`;
  }

  /**
   * The camera's picture on the whole screen (idea from dlavrantonis' fork); where the browser cannot (old tablet
   * WebViews), Home Assistant's own camera view opens instead – it also has the sound.
   */
  private throughFull(entity: string): void {
    const el = this.renderRoot.querySelector(".fp3d-through-img") as (HTMLElement & { requestFullscreen?: () => Promise<void> }) | null;
    if (el && typeof el.requestFullscreen === "function") el.requestFullscreen().catch(() => openMoreInfo(this, entity));
    else openMoreInfo(this, entity);
  }

  /** A camera's picture beside the mouse; `kept`: it stays until its own button closes it. */
  private openPopup(entity: string, x: number, y: number, kept = false): void {
    // closed a moment ago, and the mouse is back on the camera below it: it does not come up again at once
    if (!kept && performance.now() < this.popupRest) return;
    clearTimeout(this.popupTimer);
    need(loadDevicePopup);
    this._popup = { entity, x, y, hover: !kept };
  }

  /** No preview until then (ms, performance.now): the visitor has just closed one. */
  private popupRest = 0;

  /** The mouse left the camera: its preview goes, unless the mouse goes onto the preview itself (#918). */
  private leavePopup(): void {
    clearTimeout(this.popupTimer);
    if (this._popup?.hover) this.popupTimer = setTimeout(() => this._popup?.hover && (this._popup = null), POPUP_LEAVE_MS);
  }

  /** A mouse over a camera's pin (#284): after a short moment its live picture floats beside it; leaving closes it (and the stream). */
  private onPinOver = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse" || this.ro) return;
    const pin = (e.target as Element | null)?.closest?.(".fp3d-dev[data-entity]") as HTMLElement | null;
    const id = pin?.dataset.entity;
    if (!pin || !id || popupKind(id) !== "camera") return;
    clearTimeout(this.popupTimer);
    this.popupTimer = setTimeout(() => {
      const stage = this.renderRoot.querySelector(".fp3d-stage") as HTMLElement | null;
      if (!stage || !this.hass?.states[id] || !this.cards?.previewFor(id)) return;
      const r = pin.getBoundingClientRect();
      const h = stage.getBoundingClientRect();
      this.openPopup(id, r.left + r.width / 2 - h.left, r.top - h.top);
    }, 250);
  };

  /** The mouse resting on a camera drawn as a model (#273 #284, it has no pin): its live picture floats beside it, as over a pin. */
  private onModelHover(id: string | null, x: number, y: number): void {
    if (this.ro) return;
    const camera = !!id && popupKind(id) === "camera" && !!this.hass?.states[id];
    // leaving a model (onto its pin too) closes only what the model opened: a pin's own preview stays
    if (this.modelHover) {
      if (this._popup?.entity === this.modelHover) this.leavePopup();
      else clearTimeout(this.popupTimer);
      this.modelHover = null;
    }
    if (!camera || !id) return;
    this.modelHover = id;
    this.popupTimer = setTimeout(() => {
      if (this.cards?.previewFor(id)) this.openPopup(id, x, y - 12);
    }, 250);
  }

  /** The camera model the mouse rests on (its preview is the model's, not a pin's). */
  private modelHover: string | null = null;

  private onPinOut = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse") return;
    const pin = (e.target as Element | null)?.closest?.(".fp3d-dev[data-entity]");
    if (!pin || pin.contains(e.relatedTarget as Node | null)) return;
    this.leavePopup();
  };

  private renderPopup() {
    const p = this._popup;
    if (!p || !this.hass || this.ro) return nothing;
    const stage = this.renderRoot.querySelector(".fp3d-stage") as HTMLElement | null;
    const pos = popupPosition(p.x, p.y, 320, 230, stage?.clientWidth ?? 800, stage?.clientHeight ?? 600);
    return html`<h3d-device-popup style="left:${pos.left}px;top:${pos.top}px" ?low=${this._low} ?kept=${!p.hover} .hass=${this.rawHass} .entity=${p.entity} @pointerenter=${() => p.hover && clearTimeout(this.popupTimer)} @pointerleave=${() => this.leavePopup()} @close=${() => ((this._popup = null), (this.popupRest = performance.now() + POPUP_REST_MS))}></h3d-device-popup>`;
  }

  whereIs(id: string): Where | null {
    this.whereCache ??= this.whereInput && buildWhere(this.whereInput);
    return this.whereCache?.get(id)?.[0] ?? null;
  }

  /** A window's motor and its blind, by name, for the sheet that shows both. */
  private partsOf(opening: string | undefined): SheetArgs["parts"] {
    const e = opening ? this.openingLinks?.get(opening) : undefined;
    return e?.motor && e.cover ? [{ id: e.motor, name: translate(this.hass, "opening_window") }, { id: e.cover, name: translate(this.hass, "window_blind") }] : undefined;
  }

  /** The sheet of a device (#809); a chunk of its own. */
  private renderMenu() {
    const m = this._menu;
    const b = this.building;
    if (!m || !this.hass || !b || this.ro) return nothing;
    need(loadDeviceSheet);
    const info = m.printer ? this.printers?.cards.get(m.printer) : undefined;
    const args: SheetArgs = {
      entity: m.entity,
      building: b,
      at: this.whereIs(m.entity),
      items: this.whereInput?.furnitureTargets,
      ask: this.may(m.entity) !== "free",
      noLook: this.plan2d,
      viewOnly: this.viewOnly,
      pulse: m.pulse,
      car: m.car,
      printer: info && { info, details: (hass) => this.printers!.details(hass, info) },
      pair: this.pairOf.get(m.entity),
      parts: this.partsOf(m.opening),
      motor: [...(this.openingLinks?.values() ?? [])].some((e) => e.motor === m.entity),
      charger: m.car ? undefined : this.chargerOf(m.entity),
    };
    return html`<h3d-device-sheet
      .hass=${this.rawHass}
      .args=${args}
      .over=${this.overView}
      .from=${this.growFrom}
      @close=${() => (this._menu = null)}
      @part=${(e: CustomEvent<string>) => (this._menu = { ...m, entity: e.detail })}
      @camera-look=${(e: CustomEvent<{ entity: string }>) => {
        this._menu = null;
        this.lookThrough(e.detail.entity);
      }}
      @open-card=${() => this.zoomTo(this._holos.find((c) => c.printer?.id === m.printer) ?? null)}
    ></h3d-device-sheet>`;
  }

  /** A module's markers as device pins: its symbol on the item (or at its point), its state under it. */
  private moduleMarkers(b: Building): DeviceMarker[] {
    const out: DeviceMarker[] = [];
    for (const m of this.scene) {
      if (m.kind !== "marker") continue;
      const floor = b.floors.find((f) => f.id === m.floorId);
      const f = m.furnitureId ? floor?.furniture.find((x) => x.id === m.furnitureId) : undefined;
      if (!floor || (!f && !m.at)) continue;
      const [x, z] = f ? [f.x, f.z] : (m.at as [number, number]);
      const path = markerPath(m.path);
      const emoji = markerEmoji(m.emoji);
      out.push({
        id: `module:${m.id}`,
        floorId: floor.id,
        roomId: floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([x, z], r.points))?.id ?? null,
        x,
        z,
        y: m.y ?? (f ? mountBase(floor, f) + f.h * 0.6 : 1.2),
        icon: emoji
          ? `<span style="font-size:18px;line-height:1" aria-hidden="true">${emoji}</span>`
          : path
            ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
            : "",
        name: m.name,
        text: m.text ?? "",
        active: !!m.active && !this.dimmed,
        unavailable: false,
        glow: m.color && m.active && !this.dimmed ? { color: m.color, level: 1 } : null,
        pin: true,
        full: true,
        ...(f ? { furnitureId: f.id } : {}),
      });
    }
    return out;
  }

  /** A module marker tapped: its card unfolds and lights up for a moment, the view flies to the item; or its sheet opens. */
  private openModuleCard(markerId: string): void {
    const m = this.scene.find((p): p is Extract<ScenePiece, { kind: "marker" }> => p.kind === "marker" && p.id === markerId);
    if (!m) return;
    if (m.sheet) {
      this.openRoomSheet(m.sheet.roomId, m.sheet.id);
      return;
    }
    if (m.card) {
      const card = this._holos.find((c) => c.module?.id === m.card);
      if (card && !this.sizeOf(card)) this.sizeStep(card);
      this.cardPing = m.card;
      clearTimeout(this.cardPingTimer);
      this.cardPingTimer = setTimeout(() => {
        this.cardPing = null;
        this.requestUpdate();
      }, 2600);
      this.requestUpdate();
    }
    const floor = this.building?.floors.find((f) => f.id === m.floorId);
    const f = floor?.furniture.find((x) => x.id === m.furnitureId);
    if (floor && f) this.viewer?.focus(floor.id, f.x, f.z, mountBase(floor, f) + f.h * 0.6, `module:${m.id}`);
  }

  /** A tap on a device or item: its own tap / double-tap action (#6), else what it does by its kind. */
  private onDeviceTap(entityId: string, x = 0, y = 0): void {
    if (lampsRoom(entityId)) return this.fire("room-lights", null);
    // "switch devices only in the opened room" (#454): a device of another room opens that room and switches nothing
    const other = this.elsewhere(entityId);
    // (in a walk one goes there, #767)
    if (other) return this.walker?.at ? this.walker.goTo(other.roomId) : void this.fire("room-tap", { floorId: other.floorId, roomId: other.roomId });
    const owner = this.ownerOf(entityId);
    if (!owner) return this.defaultTap(entityId, x, y);
    const double = gestureAction(owner, "double_tap");
    this.taps.tap(
      entityId,
      !!double,
      () => {
        const own = gestureAction(owner, "tap");
        if (own) this.runOwnAction(own, owner);
        else this.defaultTap(entityId, x, y);
      },
      () => double && this.runOwnAction(double, owner),
    );
  }

  /**
   * A mouse's click beside a device's controls: on another room it closes them and opens that room in one go. A device
   * there is not switched. Beside the house, in the garden and on another floor it closes the controls alone (#836).
   */
  private onBeside(at: Beside): void {
    const controls = this._menu?.entity ?? (this._zoom?.startsWith("tv|") ? this._zoom.slice(3) : null);
    const open = controls ?? this._asked;
    if (!open || this._walk || this.furnish) return;
    const hit = this.viewer?.under(at.x, at.y);
    const to = hit && ("entity" in hit ? this.whereIs(hit.entity) : hit);
    const from = this.roomId ?? this.whereIs(open)?.roomId;
    if (!to?.roomId || to.roomId === from || (this.floorId && to.floorId !== this.floorId)) return;
    const { floorId, roomId } = to;
    const floor = this.building?.floors.find((f) => f.id === floorId);
    if (!floor?.rooms.some((r) => r.id === roomId)) return;
    at.go = () => {
      // something over them (a list to choose from) was closed instead: they stay, and so does the room
      if (controls ? this._menu || this._zoom : this._asked) return;
      this.fire("room-tap", { floorId, roomId, tap: true });
    };
  }

  private whereInput: WhereInput | null = null;
  private whereCache: WhereIndex | null = null;

  /** Where a tap on this device goes instead (#454): its room, when this device keeps the setting on and it lies elsewhere. */
  private elsewhere(entityId: string): Where | null {
    // in a walk the room one stands in is the open one
    const { roomId, floorId } = this.walker?.at ?? this;
    if (this.furnish || !roomId || !tapInRoomOn() || !this.whereInput) return null;
    this.whereCache ??= buildWhere(this.whereInput);
    return elsewhere(this.whereCache, entityId, roomId, true, floorId);
  }

  /**
   * The own actions of a device: the plan's, with the gestures the card's `device_actions` sets on top (#648). The past
   * (time travel) shows no own actions at all, and a card that only looks leaves out those that switch something.
   */
  private ownerOf(entityId: string): ActionOwner | undefined {
    if (this.ro) return undefined;
    const owner = this.actionOwners.get(entityId);
    if (!this.deviceActions) return owner;
    return withDeviceActions(owner, this.deviceActions, entityId, {
      viewOnly: this.viewOnly,
      asks: this.asks,
      question: (id) => translate(this.hass, "confirm_switch", { name: entityName(this.hass, id) }),
    });
  }

  /** Run an own action; one that asks first asks in the app's own dialog. */
  private runOwnAction(action: ItemAction, owner: ActionOwner): void {
    const hass = this.hass;
    if (!hass) return;
    // a card that only looks asks nothing and switches nothing; its links still open (#553)
    if (this.viewOnly && (action.action === "toggle" || action.action === "perform_action")) return;
    // the owner's own switch on a tap wins
    const on = action.target || owner.entity;
    if (action.action === "toggle" && !action.confirm && on && (/^(light|switch|input_boolean|fan)\./.test(on) || this.may(on) !== "free")) {
      // a plug that must stay on is switched in its sheet only
      if (this.may(on) === "sheet") return this.openDevice(on);
      const to = hass.states[on]?.state === "on" ? "off" : "on";
      return void this.confirmFor(on, to).then((yes) => yes && this.hass && switchUndo(this.hass, [on], to, { from: this, name: planName(this.building, on) }));
    }
    void runItemAction(action, owner.entity, {
      callService: (domain, service, data) => (safeCall(hass, domain, service, data), Promise.resolve()),
      // the device's own sheet; a hold, and "All settings" in it, open Home Assistant's dialog
      moreInfo: (id) => {
        if (id !== owner.entity || !this.building?.floors.some((f) => f.placements.some((p) => p.entity_id === id))) openMoreInfo(this, id);
        else if (this.tvs.has(id)) this._zoom = `tv|${id}`;
        else this.openDevice(id);
      },
      camera: (id) => this.openDevice(id),
      navigate: (path) => {
        haNavigate(path);
      },
      openUrl: (url) => void window.open(url, "_blank", "noopener,noreferrer"),
      ownHost: location.host,
      externalText: (host) => translate(hass, "action_external_ask", { host }),
      confirm: (text) => this.ask(text ?? translate(hass, "action_confirm_default", { name: owner.entity ? entityName(hass, owner.entity) : translate(hass, "action_this_item") })),
    }).catch((err: unknown) => this.showNote(translate(hass, "action_failed", { error: err instanceof Error ? err.message : String(err) })));
  }

  /** A yes / no question in the app's own dialog (#59); true for yes. */
  private ask(text: string, ok = translate(this.hass, "action_confirm_ok")): Promise<boolean> {
    return askConfirm(text, { ok, cancel: translate(this.hass, "cancel") });
  }

  /** Whether a device may be switched from an icon (may-switch.ts), with the name the plan gives it. */
  private may(id: string): MaySwitch {
    return maySwitch(this.hass, id, this.asks, planName(this.building, id));
  }

  /** Asks first for devices marked so ("ask before switching"). */
  private async confirmFor(id: string, to: "on" | "off"): Promise<boolean> {
    if (this.viewOnly) return false;
    if (this.may(id) === "free") return true;
    // the question says what will happen, its button too: "Turn off Heating rack?"
    const verb = translate(this.hass, to === "on" ? "tv_on" : "tv_off");
    return this.ask(translate(this.hass, "ds_ask", { verb, name: cleanName(this.hass!, id, { plan: this.building }) }), verb);
  }

  /**
   * A 3D printer in a sync (#425): its ring, light, tap and card by the printers' chunk, and its pin's text; null while
   * the chunk loads (it loads now, once, and the view syncs again when it is there).
   */
  private printerItem(hass: HomeAssistant, tap: string, f: Furniture, linked: string | null, screens: Map<string, ScreenState>): { text: string; printing: boolean } | null {
    const t = (key: I18nKey) => translate(hass, key);
    if (this.printers) return isPrinter(f.type) ? this.printers.item(hass, tap, f, linked, screens, t) : this.printers.unit(hass, tap, f, linked, t);
    if (!this.printersLoading) {
      this.printersLoading = true;
      guardImport(import("../printer-live.ts"))
        .then((m) => {
          this.printers ??= new m.PrinterLive();
          if (this.hass) this.syncDevices(true);
        })
        .catch((err) => console.error("Home 3D: the printers failed to load", err))
        .finally(() => (this.printersLoading = false));
    }
    return null;
  }

  /** What a tap does by the device's kind (no own action). */
  private defaultTap(entityId: string, x = 0, y = 0): void {
    // an item that is only tappable for its own actions (no tap action of its own)
    if (entityId.startsWith("item:")) return;
    // trail pins and lamps without a light are drawn, but nothing of Home Assistant stands behind them
    if (entityId.startsWith("trail:") || entityId.startsWith("lamp:")) return;
    if (entityId.startsWith("module:")) return this.openModuleCard(entityId.slice(7));
    if (entityId.startsWith("opening:")) return this.onOpeningTap(entityId.slice(8), x, y, false);
    if (this.tvs.has(entityId)) return this.openTv(entityId, true);
    if (kindOf(entityId) === "media" && this.cards?.ask(entityId)) return;
    // a wall switch or socket: one entity is switched right away, several open the frame's menu
    if (entityId.startsWith("gangs:")) {
      const fid = entityId.slice(6);
      const f = this.building?.floors.flatMap((x) => x.furniture).find((x) => x.id === fid);
      if (!f) return;
      const ids = gangEntities(f);
      if (ids.length === 1) return this.onDeviceTap(ids[0], x, y);
      if (ids.length > 1) {
        this._gangMenu = { furnitureId: fid, x, y };
        return;
      }
      // only power sensors: their details
      const pw = gangsOf(f).find((g) => g.power && g.power !== "none")?.power;
      if (pw) {
        if (this.ro) this.showInfo(pw, x, y);
        else openMoreInfo(this, pw);
      }
      return;
    }
    // Household: a bin shows its next pickups; a mailbox's or a plant's pin opens its sensor
    if (entityId.startsWith("hh:")) {
      const [id, furnitureId] = entityId.slice(3).split("#");
      const bin = this.building?.floors.flatMap((f) => f.furniture).find((f) => f.id === furnitureId && itemKind(f.type) === "waste_bin");
      if (bin) {
        this._binInfo = { furnitureId, x, y };
      } else if (this.ro) this.showInfo(id, x, y);
      else openMoreInfo(this, id);
      return;
    }
    if (this.ro) {
      const b = this.building;
      const grid = b ? (b.energy.grid ?? deviceSensors(b, (f) => this.furnitureLinks?.get(f.id)?.power ?? null).grid) : null;
      const id = entityId === "grid" ? grid : entityId.startsWith("detect:") ? entityId.slice(7) : entityId;
      if (id) this.showInfo(id, x, y);
      return;
    }
    // the street end of the grid cable opens the grid sensor: the balance's, else the meter's (#223)
    if (entityId === "grid") {
      const b = this.building;
      const sensor = b ? (b.energy.grid ?? deviceSensors(b, (f) => this.furnitureLinks?.get(f.id)?.power ?? null).grid) : null;
      if (sensor) openMoreInfo(this, sensor);
      return;
    }
    // a detection pin opens its sensor
    if (entityId.startsWith("detect:")) {
      openMoreInfo(this, entityId.slice(7));
      return;
    }
    // a 3D printer whose card is hidden brings it back (#426); else it shows its camera's picture (#11)
    const printer = this.printers?.taps.get(entityId);
    if (printer?.card && this.tvHidden.has(`printer:${printer.item}`)) this.setCards([`printer:${printer.item}`], true);
    if (printer && !this.viewOnly) {
      const info = this.printers!.cards.get(printer.item);
      if (info && !info.unit) return void (this._menu = { entity: entityId, printer: printer.item });
      // a filament unit on its own shows its reels on its card
      const shown = this._holos.find((c) => c.printer?.id === printer.item);
      if (shown && this.cardsOn()) return this.zoomTo(shown);
    }
    if (printer?.camera) return this.openDevice(printer.camera);
    // only a lamp switches on a tap; every other device opens its sheet
    if (tapSwitches(entityId) && this.hass) void this.switchLamp(entityId);
    else this.openDevice(entityId);
  }

  /** A tap on a lamp: on or off, with "Undo" over the bar for a few seconds; one marked so asks first. */
  private async switchLamp(id: string): Promise<void> {
    const to = this.hass?.states[id]?.state === "on" ? "off" : "on";
    if ((await this.confirmFor(id, to)) && this.hass) void switchUndo(this.hass, [id], to, { from: this, name: planName(this.building, id) });
  }

  /** Opens the sheet of a device (#809), from a tap in the picture, a list or the search; a TV's has its remote in it. */
  openDevice(id: string): void {
    if (this.ro) return this.showInfo(id, 0, 0);
    if (this.tvs.has(id)) return this.openTv(id);
    // a card that only looks shows a camera, no switches (#553)
    if (this.viewOnly && popupKind(id) !== "camera") return openMoreInfo(this, id);
    this._menu = { entity: id, car: this.carOf(id) };
  }

  /** The parked car that an entity belongs to: its sheet has the lock, the climate and the charging together. */
  private carOf(id: string): string | undefined {
    if (!this.hass) return undefined;
    for (const floor of this.building?.floors ?? [])
      for (const f of floor.furniture) {
        if (!isLinkedCar(f)) continue;
        if ([f.entity, f.car?.device, ...Object.values(carState(this.hass, f).entities)].includes(id)) return f.id;
      }
    return undefined;
  }

  /**
   * A tap on a door with a smart lock opens the lock's sheet (#682), on a garage door driven by a pulse switch or button
   * the drive's (#677); a long press opens the drive's details.
   */
  private onOpeningTap(openingId: string, x: number, y: number, hold: boolean): void {
    const e = this.openingLinks?.get(openingId);
    if (!e || !this.hass) return;
    if (e.lock && !e.cover) {
      if (this.ro) this.showInfo(e.lock, x, y);
      else this.openDevice(e.lock);
      return;
    }
    const drive = e.motor ?? e.cover;
    if (!drive) return;
    if (this.ro) {
      this.showInfo(e.contact ?? drive, x, y);
      return;
    }
    if (hold) {
      openMoreInfo(this, drive);
      return;
    }
    const st = this.hass.states[drive];
    if (!st || isUnavailable(st)) {
      openMoreInfo(this, drive);
      return;
    }
    this._menu = e.motor ? { entity: drive, opening: openingId } : { entity: drive, pulse: true };
  }

  /** The chrome and the glass cards go light or high contrast with the style shown (the cards are darker glass on a bright house, #86 #1126). */
  private syncChrome(): void {
    const look = this.chromeLook ?? this.effectiveTheme();
    this.toggleAttribute("light", lightChrome(look));
    this.toggleAttribute("contrast", contrastChrome(look));
  }

  /** The look shown: the chosen one, by the sun for "auto" (Day above the horizon, Neon below), by the HA theme for "theme". */
  private effectiveTheme(): Theme {
    return this.effectiveStyle().base;
  }

  /** The zoom style (#456): the one asked for, resolved (the house's plan gives one by the time of day); never Realistic. */
  private zoomDef(): StyleDef | null {
    const id = this.zoomStyle;
    if (!id || this.plan2d) return null;
    const s = styleById(id === "house" ? shownStyle("house", this.hass, this.building?.settings as StylePlan | undefined) : id);
    return s && s.base !== "realistic" ? s : null;
  }

  /** The zoom style, how late and where, to the 3D viewer (the 2D plan has none). */
  private syncZoom(v: ViewerSurface): void {
    const z = v as Partial<Pick<FloorplanViewer, "setZoomStyle" | "setZoomLate" | "setZoomScope">>;
    z.setZoomLate?.(zoomLateOf(this.zoomLate));
    z.setZoomScope?.(this.zoomScope === "room" ? "room" : "all");
    z.setZoomStyle?.(this.zoomDef());
  }

  /** The zoom style's background over the style's own, as far as the blend has come (every room only, #456). */
  private zoomBgShown(): boolean {
    return this.zoomScope !== "room" && !!this.zoomDef() && !backdropCss(this.building?.settings.backdrop);
  }
  private renderZoomBg() {
    const near = this.zoomBgShown() ? this.zoomDef() : null;
    if (!near) return nothing;
    const stage = STAGE[near.base] ?? STAGE.neon;
    const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * this._sky)).join(",")})`;
    const bg = near.bg ? `linear-gradient(180deg, ${near.bg[0]} 0%, ${near.bg[1]} 100%)` : `radial-gradient(ellipse at 50% 35%, ${mix(stage.night[0], stage.day[0])}, ${mix(stage.night[1], stage.day[1])} 72%)`;
    return html`<div class="fp3d-zoom-bg" aria-hidden="true" style="opacity:${this.zoomM};background:${bg}"></div>`;
  }

  /** The style shown (#436): the chosen one, or the one the sun, the HA theme or the house's plan gives now. */
  private effectiveStyle(): StyleDef {
    if (this._stylePreview) return this._stylePreview;
    return styleById(shownStyle(this.theme, this.hass, this.building?.settings as StylePlan | undefined, new Date(), this.cardStyle())) ?? styleById("neon")!;
  }

  /**
   * The styles dialog's try-out (#441): shows a style (a built-in one, an own one or a draft not yet saved) in the house
   * for as long as the dialog is open; null puts the style of the screen back. Never stored.
   */
  previewStyle(style: StyleDef | null): void {
    this._stylePreview = style;
    // the try-out of a bright style puts the dark glass on the cards too (#1126)
    this.syncChrome();
    this.viewer?.setStyle(this.effectiveStyle());
    if (this.viewer) this.syncDevices(true);
    // its background is drawn by the page, not by the viewer (#838)
    this.requestUpdate();
  }

  /** A style pack was added, updated or removed (#783): the look shown may be one of its styles. */
  private readonly stylesChanged = (): void => {
    this.previewStyle(this._stylePreview);
    if (this.viewer) this.syncZoom(this.viewer);
    this.scheduleThumbs();
    this.requestUpdate();
  };
  private unhearStyles?: () => void;

  /** The card's evening and night styles and helper entity (#439), with the names a helper's state may use. */
  private cardStyle(): CardStyle | null {
    const override = liveOverride(this._styleOverride, Date.now());
    if (!this.themeEvening && !this.themeNight && !this.styleEntity && !override) return null;
    // the entity's state is matched against localised names only while one is set
    const names = this.styleEntity ? styleNames(this.hass) : {};
    return { evening: this.themeEvening, night: this.themeNight, entity: this.styleEntity, names, override };
  }

  /** Whether the style shown changes with hass alone: it follows the HA theme, the sun or the house plan, or the card names evening and night styles or a helper. */
  private followsClock(): boolean {
    return this.theme === "auto" || this.theme === "theme" || this.theme === "house" || !!this.themeEvening || !!this.themeNight || !!this.styleEntity;
  }

  /**
   * Whether the view stands where the start view applies: the house, or (in a plan with one floor, which is always the
   * one shown) that floor with no room open. There a changed start view moved nothing (#558, NeonPlan 3D 4.0.3).
   */
  private atStart(): boolean {
    return this.floorId === null || (this.building?.floors.length === 1 && !this.roomId);
  }

  /** The start view: the card's own, else the one remembered in the editor. */
  private startViewOf(): StartView | null {
    return this.startView ?? this.building?.settings.start_view ?? null;
  }

  /** The camera as it stands (for "remember this view as the start"). */
  currentView(): StartView | null {
    return this.viewer?.currentView() ?? null;
  }

  resetView(): void {
    this._through = null;
    this.viewer?.resetView();
  }

  private fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /** Every floating card on or off: the panel keeps its own setting (`holograms`), a dashboard card this view's. */
  private setHolos(on: boolean): void {
    // a saved view's layer gives way: the switch turns what shows
    if (this._layers?.holograms != null) this._layers = { ...this._layers, holograms: null };
    if (this.holograms !== null) return this.fire("holos-set", on);
    this._holoShow = on;
    setPref("holos", on ? "1" : "0");
  }

  private holoVisible(): boolean {
    return this._layers?.holograms ?? this.holograms ?? this._holoShow;
  }

  /** Whether the glass cards show at all (the card's options and the holograms switch) (#484). */
  private cardsOn(): boolean {
    return (this.showEnergy || !!this.holograms) && this.holoVisible() && !this._cardsQuiet && !this.flowUp;
  }

  /** Fold the energy row down to the Consumption tile, or unfold it again (#348). */
  private toggleEnergyFold(): void {
    this._energyFold = !this._energyFold;
    try {
      localStorage.setItem("home3d.energy_fold", this._energyFold ? "1" : "0");
    } catch {
      // private mode: the choice lasts for this page only
    }
  }

  /** The power flow on or off (#871): the card's own choice of this screen, the panel's, or a saved view's until now. */
  private setFlow(on: boolean): void {
    if (this._layers?.flows != null) this._layers = { ...this._layers, flows: null };
    this._flowBack = on;
    if (this.flows === null) {
      this._flows = on;
      setPrefQuietly("flows", on ? "1" : "0");
    } else this.dispatchEvent(new CustomEvent("flows-set", { detail: on }));
    // the first time its code comes first, and the house is gone through once with it, not before it as well
    const v = this.viewer;
    if (on && v && !this.flowViewer) void this.bringFlow(v);
    else this.syncDevices(true);
  }

  /** The own chips of the header bar (#621): live state with its unit, a tap opens Home Assistant's more-info. */
  private renderOwnChips() {
    return chipViews(this.hass, this.building?.energy).map(
      (c) => html`<button type="button" class="fp3d-energy-item fp3d-energy-tile fp3d-energy-chip ${c.missing ? "fp3d-energy-chip-missing" : ""} fp3d-energy-chip-${c.level}" data-level=${c.level} data-entity=${c.entity} title=${`${c.label}: ${c.value}`} @click=${() => openMoreInfo(this, c.entity)}>
        <span>${c.icon ? html`<ha-icon icon=${`mdi:${c.icon}`}></ha-icon>` : nothing}<i>${c.label}</i></span><b>${c.value}</b>
      </button>`,
    );
  }

  /** The house's power now, one value per source: the tiles, and the view bar's line. */
  energyItems(): { cls: string; label: string; value: string }[] {
    const e = energyChipsHidden(this.building?.energy) ? null : this._energy;
    const t = (k: Parameters<typeof translate>[1]) => translate(this.hass, k);
    const items: { cls: string; label: string; value: string }[] = [];
    if (!e) return items;
    // the car stands apart in the sheet that this opens (#871)
    const uses = e.house ?? e.consumption;
    if (uses !== null) items.push({ cls: "total", label: t("energy_consumption"), value: formatPower(this.hass, uses) });
    if (e.grid !== null) {
      const exporting = e.grid < 0;
      items.push({ cls: exporting ? "export" : "grid", label: t(exporting ? "energy_grid_export" : "energy_grid_import"), value: formatPower(this.hass, Math.abs(e.grid)) });
    }
    if (e.solar !== null) items.push({ cls: "solar", label: t("energy_solar"), value: formatPower(this.hass, e.solar) });
    if (e.battery !== null || e.soc !== null) {
      const parts = [e.battery !== null ? formatPower(this.hass, Math.abs(e.battery)) : null, e.soc !== null ? `${Math.round(e.soc)} %` : null].filter(Boolean);
      items.push({ cls: "battery", label: t("energy_battery"), value: parts.join(" · ") });
    }
    if (e.tariff) items.push({ cls: "tariff", label: t("energy_tariff"), value: `${formatNumber(this.hass, e.tariff.value, 3)} ${e.tariff.unit}`.trim() });
    if (this._costs) items.push({ cls: "cost", label: t(this._costs.net ? "energy_cost_net_today" : "energy_cost_today"), value: this._costs.value });
    return items;
  }

  /* ----- the panel's view bar (#754): what it shows of this view and starts, in place of the corners' own buttons ----- */

  /** Closes what is open over the house (the panel opens something of its own, #761). */
  closeWindows(): void {
    this.cards?.windows.closeAll();
  }

  /** What a tap on the power figure opens: the flow through the house, then (or in a home without a consumer unit) the sheet. */
  private flowNext(): boolean {
    return !this.flowsShown() && !!this.building && !!meterPosition(this.building);
  }

  barInfo(): BarInfo {
    const st = this._stats;
    return {
      energy: this.showEnergy ? this.energyItems() : [],
      flow: this.flowNext(),
      flows: this.flowThere() ? this.flowsShown() : null,
      heat: this.heatChosen(),
      saved: this.viewer?.savedAt,
      walk: !!this.walkable && !this.ro && !this.plan2d,
      walkable: !!this.walkable && !this.ro,
      walking: !!this._walk,
      mic: !!this.voice && !this.locked,
      cardList: this.shownCards(),
      canSave: !this.plan2d && !this.replay && this.viewTools && this.mayEdit && !this.viewOnly,
      stats: this.showStats && st ? this.statsText(st) : "",
      centralOpen: this._central,
      central: !!this.central && !this.locked,
      modules: anyModule(),
      weather: !!this.renderRoot?.querySelector?.("h3d-weather-tile"),
      cheap: this.showEnergy && !!this._cheap,
      chips: this.showEnergy && this._phoneStage ? chipViews(this.hass, this.building?.energy) : [],
    };
  }

  barDo(what: string, value: string | null): void {
    if (what === "walk") void this.startWalk();
    else if (what === "mic") void this.onMic();
    else if (what === "save-view") this.viewTool((m, h) => m.saveView(h));
    else if (what === "central") this._central = !this._central;
    else if (what === "cards-all") this.setAllCards(value === "1");
    else if (what === "card" && value) this.onCardWhen(readCardChoice(value));
    // the first screen's tiles (#813): a camera in Home Assistant's own view (#844), any other device as its own card
    else if (what === "camera" && value) openMoreInfo(this, value);
    else if (what === "device" && value) this.openDevice(value);
    else if (what === "alert-dismiss" && value) {
      const d = JSON.parse(value) as { kind: string; entity: string };
      const a = this._alerts.find((x) => x.kind === d.kind && x.entity === d.entity);
      if (a) this.dismiss(a, false);
    } else if (what === "energy") this.flowNext() ? this.setFlow(true) : (this._energySheet = true);
    // (a tile of the first screen, view-parts.ts)
    else if (what === "flows") this.setFlow(value === "1");
    else if (what === "layer-off" && this._layers) this._layers = { ...this._layers, [value!]: null };
    else if (what === "saved-view") {
      const v = this.building && viewsOf(this.building).find((x) => x.id === value);
      if (v) this.pickView(v);
    }
  }

  /** The house's power in words, and what uses it now (#810, energy-sheet.ts). */
  private renderEnergySheet() {
    const hass = this.hass;
    const b = this.building;
    const e = this._energy;
    if (!this._energySheet || !hass || !b || !e) return nothing;
    need(loadEnergySheet);
    const main = this._holos.find((c) => c.kind === "main");
    return html`<h3d-energy-sheet
      .hass=${this.rawHass}
      .summary=${e}
      .building=${b}
      .consumers=${this.lastConsumers}
      .known=${this.powerNow}
      .meters=${metersToday(this.rawHass, b, this._meters)}
      .today=${!!main}
      .flow=${!this.flowsShown()}
      .over=${this.overView ?? null}
      @sheet-close=${() => (this._energySheet = false)}
      @energy-user=${(ev: CustomEvent<string>) => {
        this._energySheet = false;
        this.showNow({ entity: ev.detail });
      }}
      @energy-flow=${() => {
        this._energySheet = false;
        this.setFlow(true);
      }}
      @energy-today=${() => {
        this._energySheet = false;
        if (main) this.zoomTo(main);
      }}
    ></h3d-energy-sheet>`;
  }

  private statsText(st: NonNullable<typeof this._stats>): string {
    const t = (k: I18nKey, vars?: Record<string, string | number>) => translate(this.hass, k, vars);
    return [
      st.fps ? t("stats_fps", { fps: st.fps, ms: st.worstMs }) : t("stats_idle"),
      ...st.busy.map((b) => t(`stats_busy_${b}` as I18nKey)),
      t("stats", { calls: st.calls, tris: st.triangles.toLocaleString() }),
      t(st.low ? "stats_low" : "stats_full", { r: formatNumber(this.hass, st.pixelRatio, 2) }),
      ...(this.syncMs ? [`sync ${formatNumber(this.hass, this.syncMs, 1)} ms`] : []),
    ].join(" · ");
  }

  /**
   * With the view bar the top left corner is one row (#754, #813): the clock, the cheap rate, the own chips and the heat map's
   * scale. Nothing lies over anything there. The house's power is the bar's (#813).
   */
  private renderCorner() {
    const clock = this.renderClock();
    if (this._walk) return html`<div class="fp3d-corner">${clock}</div>`;
    const inside = this.clock === "tl" || this._phoneStage;
    return html`${inside ? nothing : clock}
      <div class="fp3d-corner">
        ${inside ? clock : nothing}
        ${this.clean
          ? nothing
          : html`${this.roomId || !this.showEnergy || this._phoneStage
              ? nothing
              : html`<div class="fp3d-own">
                  ${this._cheap ? html`<div class="fp3d-energy-item fp3d-energy-cheap" role="status"><b>${translate(this.hass, "home_cheap")}</b></div>` : nothing}
                  ${this.renderOwnChips()}
                </div>`}
            ${this.renderLegend()}`}
      </div>`;
  }

  private renderEnergy() {
    if (this.roomId || !this.showEnergy) return nothing;
    const own = this.renderOwnChips();
    const e = energyChipsHidden(this.building?.energy) ? null : this._energy;
    if (!e && !own.length) return nothing;
    const t = (k: Parameters<typeof translate>[1]) => translate(this.hass, k);
    const items = this.energyItems();
    // a tap on any tile folds the row to Consumption (the first tile when there is none) and a tap again unfolds it (#348)
    const foldable = items.length > 1;
    const folded = foldable && this._energyFold;
    const shown = folded ? items.slice(0, 1) : items;
    // the two switches wrap as one pair, side by side (#551)
    const flows = this.flows === null;
    const holos = this.holograms === null && this._cardList.length > 0;
    return html`<div class="fp3d-energy" aria-live="off">
      ${e && this._cheap && !folded ? html`<div class="fp3d-energy-item fp3d-energy-cheap" role="status"><span>${t("cheap_rate")}</span><b>${t("cheap_rate_now")}</b></div>` : nothing}
      ${shown.map((i) =>
        foldable
          ? html`<button type="button" class="fp3d-energy-item fp3d-energy-tile fp3d-energy-${i.cls} fp3d-energy-fold" aria-expanded=${!folded} title=${t(folded ? "energy_unfold" : "energy_fold")} @click=${() => this.toggleEnergyFold()}>
              <span>${i.label}</span><b>${i.value}</b>
            </button>`
          : html`<div class="fp3d-energy-item fp3d-energy-tile fp3d-energy-${i.cls}">
              <span>${i.label}</span><b>${i.value}</b>
            </div>`,
      )}
      ${own}
      ${flows || holos
        ? html`<div class="fp3d-flow-pair">${flows
            ? html`<button class="fp3d-energy-item fp3d-flow-toggle" aria-pressed=${this.flowsShown()} title=${t("flows_hint")} aria-label=${t("flows")} @click=${() => this.setFlow(!this.flowsShown())}>
        <span>${t("flows")}</span><b>${uiIcon("flow")}</b>
      </button>`
            : nothing}${holos
            ? html`<button class="fp3d-energy-item fp3d-flow-toggle fp3d-cards-btn" aria-pressed=${this.holoVisible() && this._cardList.some((c) => c.on)} aria-haspopup="dialog" aria-expanded=${this._cardsMenu} title=${t("cards_hint")} aria-label=${t("cards_btn")} @click=${() => this.toggleCardsMenu()}>
        <span>${t("cards_btn")}</span><b>${uiIcon("holo")}</b>
      </button>`
            : nothing}</div>`
        : nothing}
    </div>`;
  }

  private renderLegend() {
    if (this.flowsOpen() && this._flow)
      return html`<h3d-flow-key
        class="fp3d-legend"
        .hass=${this.hass}
        .rows=${this._flow.rows}
        .gap=${this._flow.gap}
        .unset=${this._flow.unset}
        ?none=${this.flowNone()}
        ?phone=${this._phoneStage}
        ?past=${!!this.replay}
        ?off=${this.bar || this.flows === null}
        ?edit=${this.bar && this.mayEdit}
        @flow-off=${() => this.setFlow(false)}
        @flow-power=${() => (this._energySheet = true)}
      ></h3d-flow-key>`;
    const heat = this.heat();
    // the scale is there while floors have its colour (#822): an open room without such a sensor has none
    // a phone's view of the whole house has no scale: its roof lies on the colours, unless the floors stand apart (#851)
    // (no room has a sensor: nothing is coloured. Only a colour somebody chose says so, temperature comes by itself)
    if (heat === "none" || heat === "values" || (this.bar && this._phoneStage && !this.floorId && !this.explode && (this.building?.floors.length ?? 0) > 1) || (this.bar && heat === "temperature" && !this.heatValues.size) || (this.roomId && !this.heatValues.has(this.roomId)) || (this._phoneStage && !this.bar && this.heatValues.size)) return nothing;
    need(loadHeatScale);
    const { stops, unit } = HEAT_SCALES[heat];
    return html`<h3d-heat-scale
      class="fp3d-legend"
      .hass=${this.hass}
      .mode=${heat}
      .stops=${stops.map(([v]) => v)}
      .unit=${unit}
      .gradient=${heatGradient(heat)}
      ?empty=${!this.heatValues.size}
      ?off=${this.bar}
      ?phone=${this._phoneStage}
      @heat-off=${() => this._layers && (this._layers = { ...this._layers, heat: null })}
    ></h3d-heat-scale>`;
  }

  /** The sky colour behind the house right now (night: deep blue-black, day: lighter and bluer, clouds in between). */
  /** The sun's way today at the home's place (worked out once a day), null without latitude and longitude. */
  private sunPathToday(hass: HomeAssistant): SunPath | null {
    const lat = hass.config?.latitude;
    const lon = hass.config?.longitude;
    if (typeof lat !== "number" || typeof lon !== "number") return null;
    const key = `${new Date().toDateString()},${lat},${lon}`;
    if (this.sunPathKey !== key) {
      this.sunPathKey = key;
      this.sunPathCache = sunPath(Date.now(), lat, lon);
    }
    return this.sunPathCache;
  }

  private skyColor(): [number, number, number] {
    // the realistic look's fog takes the horizon's colour
    if (this.effectiveTheme() === "realistic" && this._realSky) return this._realSky.horizon;
    // a style's own stage: the fog takes the colour of its gradient's top
    const bg = this.effectiveStyle().bg?.[0];
    if (bg && /^#[0-9a-f]{6}$/i.test(bg)) return [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16)) as [number, number, number];
    const stage = STAGE[this.effectiveTheme()] ?? STAGE.neon;
    const sky = this._sky;
    return stage.night[0].map((v, i) => Math.round(v + (stage.day[0][i] - v) * sky)) as [number, number, number];
  }

  /** While a storm is reported the stage flashes now and then. */
  private watchLightning(on: boolean): void {
    if (!on) {
      clearTimeout(this.flashTimer);
      this.flashTimer = undefined;
      return;
    }
    if (this.flashTimer) return;
    const next = () => {
      this.flashTimer = setTimeout(() => {
        if (!document.hidden) {
          this._flash = true;
          setTimeout(() => (this._flash = false), 140);
        }
        next();
      }, 5000 + Math.random() * 9000);
    };
    next();
  }

  protected render() {
    const sky = this._sky;
    const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * sky)).join(",")})`;
    const stage = STAGE[this.effectiveTheme()] ?? STAGE.neon;
    // an own background (colour, gradient, picture) replaces the look's sky
    const real = this.effectiveTheme() === "realistic" ? this._realSky : null;
    const rgb = (c: readonly number[]) => `rgb(${c.join(",")})`;
    const bg = this.effectiveStyle().bg;
    const own = backdropCss(this.building?.settings.backdrop) ?? (real ? `linear-gradient(180deg, ${rgb(real.top)} 0%, ${rgb(real.horizon)} 62%, ${rgb(real.ground)} 100%)` : bg ? `linear-gradient(180deg, ${bg[0]} 0%, ${bg[1]} 100%)` : null);
    const pinK = this.pinSize === "small" ? 0.8 : this.pinSize === "large" ? 1.25 : 1;
    // the floor tabs (#548) take the top left; a clock at the top stands under them
    const tabs = this.tabsShown();
    const topClock = this.clock === "tl" || this.clock === "tr";
    const strip = this.renderStrip();
    const style = `${this._energyEnd ? `--fp3d-energy-end:${this._energyEnd}px;` : ""}--fp3d-pin-k:${pinK};--fp3d-room-scale:${labelScale(this.building?.settings)};--fp3d-sky:${mix(stage.night[0], stage.day[0])};--fp3d-ground:${mix(stage.night[1], stage.day[1])}${own ? `;background:${own}` : ""}`;
    return html`<div
      @touchstart=${this.keepTouch}
      @touchmove=${this.keepTouch}
      @touchend=${this.keepTouch}
      @pointerover=${this.onPinOver}
      @pointerdown=${{ handleEvent: this.onCardTouch, capture: true }}
      @pointerout=${this.onPinOut}
      class="fp3d-stage ${this.roomId ? "fp3d-in-room" : ""} ${this._phoneStage ? "fp3d-phone-stage" : ""} ${this.roomLabels ? "" : "fp3d-no-room-names"} ${this.pulse && !this._low ? "fp3d-pulse" : ""} ${this._low ? "fp3d-low" : ""} ${this.panelOpen ? "fp3d-panel-open" : ""} ${this.controlsRight ? "fp3d-side-right" : ""} ${this._through ? "fp3d-through-on" : ""} ${this._flash ? "fp3d-flash" : ""} ${this.replay ? "fp3d-replay" : ""} ${this.zoomBgShown() ? "fp3d-zoom-on" : ""} ${this.bar ? "fp3d-with-bar" : ""} ${tabs ? "fp3d-tabs-on" : ""}"
      style=${style}
    >
      ${this.renderZoomBg()}
      ${this._error ? this.renderFailed() : nothing} ${this.bar ? this.renderCorner() : tabs ? this.renderTabs([this.renderEnergy(), this.renderLegend(), topClock ? this.renderClock() : nothing]) : this.clean ? nothing : this.renderEnergy()} ${this.renderHologram()} ${this.renderFlow()} ${this.clean || tabs || this.bar ? nothing : this.renderLegend()}
      ${this.phoneView && this.clean && this._find !== null && !this._walk ? html`<div class="fp3d-find-up">${this.renderFind()}</div>` : nothing}
      ${(tabs && topClock) || this.bar ? nothing : this.renderClock()} ${this.renderAlerts()} ${this.renderEnergySheet()} ${this.clean ? nothing : this.renderHealth()} ${this.clean ? nothing : this.renderMesh()} ${this.clean ? nothing : this.renderAlarm()} ${this.clean ? nothing : this.renderIrrigation()} ${this.clean || this._walk ? nothing : html`${this.renderHousehold()} ${this.renderThumbs()} ${this.renderViews(strip !== nothing)} ${this.renderFind()} ${this.renderCentral()}`} ${strip} ${this.renderChoose()} ${this.clean ? nothing : this.renderWalk()} ${this.renderSwipe()} ${this.renderInfo()} ${this.renderBinInfo()} ${this.renderGangMenu()} ${this.renderThrough()} ${this.renderCameraWall()} ${this.renderSheet()} ${this.renderRackView()} ${this.renderCardsMenu()} ${this.renderNote()} ${this.renderTourStop()}
      ${this.renderMenu()} ${this.renderPopup()} ${this.renderViewNav()} ${this.renderEye()} ${this.renderRoomList()}
      ${this.renderMic()}
      ${this.mapShown() ? html`<a class="fp3d-osm-credit" href=${OSM_COPYRIGHT} target="_blank" rel="noopener noreferrer">${OSM_ATTRIBUTION}</a>` : nothing}
      ${this.pivotMark && !this._walk ? html`<span class="fp3d-pivot" aria-hidden="true"></span>` : nothing}
      ${this._micProbe && this.hass ? html`<h3d-mic-probe .hass=${this.rawHass} .building=${this.building} @close=${() => ((this._micProbe = false), micProbeDone())}></h3d-mic-probe>` : nothing}
      ${this.showStats && this._stats && !this.bar ? html`<span class="fp3d-stats">${this.statsText(this._stats)}</span>` : nothing}
    </div>${this.renderZoom()}`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        display: block;
        position: relative;
        min-height: 200px;
      }
      /* a tag: light text on a solid dark plate, the bin's colour as its edge and a soft glow (coloured text – a
         blue paper bin's – was hard to read) */
      .fp3d-holo.fp3d-holo-bin {
        min-width: 0;
        width: auto;
        padding: 0;
        border-radius: 8px;
        pointer-events: none;
        border: 1.5px solid color-mix(in srgb, var(--bin) 85%, white);
        border-left-width: calc(6px * var(--fp3d-pin-k, 1));
        background: rgba(9, 13, 22, 0.94);
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        box-shadow: 0 0 16px color-mix(in srgb, var(--bin) 50%, transparent), 0 2px 6px rgba(0, 0, 0, 0.5);
        color: #f5f8ff;
        text-shadow: none;
      }
      .fp3d-holo-bin.fp3d-holo-tap {
        pointer-events: auto;
        cursor: pointer;
      }
      /* the tags of bins, mailboxes and plants follow the symbol size like the pins' labels (#645) */
      .fp3d-holo-bin .fp3d-holo-body {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0;
        padding: calc(4px * var(--fp3d-pin-k, 1)) calc(10px * var(--fp3d-pin-k, 1));
        white-space: nowrap;
      }
      .fp3d-holo.fp3d-holo-later {
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
        border-color: color-mix(in srgb, var(--bin) 60%, #3a4252);
      }
      .fp3d-holo-bin b {
        font-size: calc(19px * var(--fp3d-pin-k, 1));
        font-weight: 700;
        line-height: 1.15;
        color: #ffffff;
      }
      .fp3d-holo-later b {
        font-weight: 600;
        color: #dfe5f0;
      }
      .fp3d-holo-bin span {
        font-size: calc(13px * var(--fp3d-pin-k, 1));
        line-height: 1.2;
        color: #cfd7e6;
      }
      /* put out already: a calm green edge, no glow */
      .fp3d-holo.fp3d-holo-out {
        border-color: #4ddf7a;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
      }
      .fp3d-holo-out b,
      .fp3d-holo-line-out b {
        color: #a8ffc2;
      }
      /* bins standing together: one plate, one line each in pickup order with its own colour edge */
      .fp3d-holo.fp3d-holo-bin.fp3d-holo-multi {
        border-color: rgba(190, 205, 230, 0.55);
        border-left-width: 1.5px;
      }
      .fp3d-holo-bin .fp3d-holo-lines {
        align-items: stretch;
        gap: calc(3px * var(--fp3d-pin-k, 1));
        padding: calc(5px * var(--fp3d-pin-k, 1)) calc(9px * var(--fp3d-pin-k, 1)) calc(5px * var(--fp3d-pin-k, 1)) calc(6px * var(--fp3d-pin-k, 1));
      }
      .fp3d-holo-line {
        display: flex;
        align-items: baseline;
        gap: calc(7px * var(--fp3d-pin-k, 1));
        border-left: calc(5px * var(--fp3d-pin-k, 1)) solid var(--bin);
        padding-left: calc(6px * var(--fp3d-pin-k, 1));
      }
      .fp3d-holo-line b {
        font-size: calc(16px * var(--fp3d-pin-k, 1));
      }
      .fp3d-holo-line-later b {
        font-weight: 600;
        color: #dfe5f0;
      }
      .fp3d-holo-line-later {
        border-left-color: color-mix(in srgb, var(--bin) 65%, #3a4252);
      }
      /* a mailbox's or a plant's tag from afar: a round symbol (the text comes back close up) */
      .fp3d-holo-sym {
        display: none;
      }
      .fp3d-holo.fp3d-holo-bin.fp3d-holo-far {
        border-radius: 50%;
        border-width: 2px;
      }
      .fp3d-holo-far .fp3d-holo-body {
        display: none;
      }
      .fp3d-holo-far .fp3d-holo-sym {
        display: flex;
        align-items: center;
        justify-content: center;
        width: calc(34px * var(--fp3d-pin-k, 1));
        height: calc(34px * var(--fp3d-pin-k, 1));
        color: #ffffff;
      }
      .fp3d-holo-far .fp3d-holo-sym svg {
        width: 62%;
        height: 62%;
      }
      .fp3d-holo-link[style*="--bin"] line,
      .fp3d-holo-link[style*="--bin"] circle {
        stroke: var(--bin);
      }
      .fp3d-gang-menu {
        display: flex;
        flex-direction: column;
        gap: 6px;
        z-index: 6;
      }
      .fp3d-gang-menu {
        pointer-events: auto;
      }
      .fp3d-gang-menu .fp3d-chip {
        text-align: left;
      }
      .fp3d-info-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .fp3d-info-x {
        width: 36px;
        height: 36px;
        margin: -6px -8px -6px 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: inherit;
        font-size: 14px;
        cursor: pointer;
      }
      .fp3d-gang-menu .fp3d-gang-on {
        border-color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
      }
      .fp3d-gang-menu small {
        opacity: 0.7;
      }
      .fp3d-pivot {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 22px;
        height: 22px;
        margin: -11px 0 0 -11px;
        border: 1.5px solid color-mix(in srgb, var(--fp3d-accent, #37e0ff) 75%, transparent);
        border-radius: 50%;
        pointer-events: none;
        z-index: 2;
      }
      .fp3d-pivot::before,
      .fp3d-pivot::after {
        content: "";
        position: absolute;
        background: color-mix(in srgb, var(--fp3d-accent, #37e0ff) 75%, transparent);
      }
      .fp3d-pivot::before {
        left: 50%;
        top: -6px;
        bottom: -6px;
        width: 1.5px;
        margin-left: -0.75px;
      }
      .fp3d-pivot::after {
        top: 50%;
        left: -6px;
        right: -6px;
        height: 1.5px;
        margin-top: -0.75px;
      }
      /* two classes: the info bubbles' own rule (.fp3d-swipe, further down) lets taps through to the house and
         would win over a single class – this bubble has a button (#793) */
      .fp3d-swipe.fp3d-bin-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        cursor: pointer;
        pointer-events: auto;
      }
      .fp3d-swipe.fp3d-bin-info .fp3d-bin-out {
        pointer-events: auto;
      }
      .fp3d-bin-info small {
        opacity: 0.7;
        font-weight: 400;
      }
      .fp3d-bin-info .fp3d-bin-out {
        margin-top: 6px;
        min-height: 44px;
        padding: 7px 14px;
        border-radius: 999px;
        border: 1px solid var(--fp3d-line);
        background: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
        color: var(--fp3d-text);
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .fp3d-bin-info .fp3d-bin-out-on {
        border-color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
      }
      .fp3d-hh {
        position: absolute;
        right: 12px;
        top: 58px;
        z-index: 3;
        width: min(250px, calc(100% - 24px));
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 6px;
        border-radius: 14px;
        background: var(--fp3d-s-chrome, rgba(10, 18, 34, 0.72));
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 28%, transparent);
        backdrop-filter: blur(8px);
        box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
      }
      .fp3d-hh-folded {
        width: auto;
      }
      .fp3d-hh button {
        font: inherit;
        color: inherit;
        background: none;
        border: 0;
        text-align: left;
        cursor: pointer;
        border-radius: 9px;
      }
      .fp3d-hh-head {
        font-size: 12px;
        font-weight: 600;
        padding: 3px 6px;
        opacity: 0.9;
      }
      .fp3d-hh-head b {
        margin-left: 4px;
        color: var(--fp3d-accent, #37e0ff);
      }
      .fp3d-hh-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        padding: 5px 6px;
      }
      .fp3d-hh-row:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.06);
      }
      .fp3d-hh-row:disabled {
        cursor: default;
      }
      .fp3d-hh-hot .fp3d-hh-icon {
        color: #ffb547;
      }
      .fp3d-hh-icon {
        flex: none;
        display: inline-flex;
        color: var(--fp3d-accent, #37e0ff);
      }
      /* the saved views (#620): a row of buttons at the bottom, above the line of the open room when it shows */
      .fp3d-views {
        position: absolute;
        left: 60px;
        right: 60px;
        bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px;
        z-index: 2;
        pointer-events: none;
      }
      .fp3d-views-up {
        bottom: calc(52px + var(--fp3d-bottom-inset, 0px));
      }
      /* a room's panel lies over the right side: the bar comes back when it closes */
      .fp3d-panel-open .fp3d-views {
        display: none;
      }
      .fp3d-views .fp3d-chip {
        pointer-events: auto;
      }
      .fp3d-views .fp3d-chip-icon {
        min-width: 34px;
        padding-inline: 8px;
      }
      .fp3d-view-edit {
        display: inline-flex;
        gap: 2px;
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-dev-found {
          animation: none;
        }
      }
      .fp3d-stage {
        position: absolute;
        inset: 0;
        overflow: hidden;
        container-type: size;
        container-name: fp3d;
        background: radial-gradient(ellipse at 50% 35%, var(--fp3d-sky, var(--fp3d-bg2)), var(--fp3d-ground, var(--fp3d-bg)) 72%);
        transition: background 2s ease;
      }
      /* the zoom style's background (#456): under the canvas, over the stage's own (the stage isolates its layers then) */
      .fp3d-stage.fp3d-zoom-on {
        isolation: isolate;
      }
      .fp3d-zoom-bg {
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
      }
      /* the wall at rest (#815): only the picture stays, everything over it fades away and back */
      :host([waking]) .fp3d-stage > :not(.fp3d-canvas, .fp3d-sky, .fp3d-zoom-bg) {
        transition: opacity 0.4s ease-out, visibility 0s;
      }
      :host([resting]) .fp3d-stage > :not(.fp3d-canvas, .fp3d-sky, .fp3d-zoom-bg) {
        opacity: 0 !important;
        visibility: hidden !important;
        transition: opacity 1.4s ease, visibility 0s 1.4s;
      }
      :host([resting]) .fp3d-stage ~ * {
        display: none;
      }
      .fp3d-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
        touch-action: none;
        cursor: grab;
      }
      .fp3d-canvas:focus-visible {
        outline: 2px solid var(--fp3d-accent, #37e0ff);
        outline-offset: -3px;
      }
      /* the rooms as text (#195): hidden until the keyboard reaches them, then a small panel at the top left */
      .fp3d-sr-rooms {
        position: absolute;
        left: 12px;
        top: 12px;
        z-index: 7;
        max-height: calc(100% - 24px);
        max-width: min(420px, calc(100% - 24px));
        overflow: auto;
        padding: 6px;
        border-radius: 10px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text, #e6f0ff);
      }
      .fp3d-sr-rooms:not(:focus-within) {
        width: 1px;
        height: 1px;
        padding: 0;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .fp3d-sr-rooms ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .fp3d-sr-rooms button {
        display: block;
        width: 100%;
        min-height: 36px;
        padding: 4px 10px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .fp3d-sr-rooms button:focus-visible {
        outline: 2px solid var(--fp3d-accent, #37e0ff);
      }
      .fp3d-canvas:active {
        cursor: grabbing;
      }
      .fp3d-labels {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      /* the box a label moves in (label-box.ts) */
      .fp3d-at {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      .fp3d-at-front {
        z-index: 3;
      }
      .fp3d-pin-info {
        display: grid;
        gap: 1px;
        text-align: center;
      }
      .fp3d-pin-info small {
        font-size: calc(14px * var(--fp3d-room-scale, 1));
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-pin {
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: auto;
        font: 600 12.5px var(--fp3d-title-font);
        color: var(--fp3d-text);
        background: var(--fp3d-chrome);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        padding: 5px 10px;
        cursor: pointer;
        white-space: nowrap;
        backdrop-filter: blur(6px);
        box-shadow: var(--fp3d-shadow);
      }
      /* the house's size of the room names (#458) */
      .fp3d-pin[data-room] {
        font-size: calc(12.5px * var(--fp3d-room-scale, 1));
        padding: calc(5px * var(--fp3d-room-scale, 1)) calc(10px * var(--fp3d-room-scale, 1));
        border-radius: calc(10px * var(--fp3d-room-scale, 1));
      }
      .fp3d-pin-floor {
        display: grid;
        justify-items: start;
        gap: 1px;
        padding: 8px 14px;
        border-radius: 12px;
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
        border-color: transparent;
        box-shadow: 0 0 22px color-mix(in srgb, var(--fp3d-accent) 28%, transparent);
      }
      .fp3d-pin-floor b {
        font: 700 15px var(--fp3d-title-font);
        letter-spacing: -0.01em;
      }
      .fp3d-pin-floor span {
        font: 500 12px var(--fp3d-font);
        opacity: 0.78;
      }
      .fp3d-dev {
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px;
        border-radius: 999px;
        border: 1px solid var(--fp3d-line);
        background: var(--fp3d-chrome);
        color: var(--fp3d-muted);
        /* the symbol size (small 0.8, normal 1, large 1.25) scales the pin from inside, not its position */
        font: 600 calc(12px * var(--fp3d-pin-k, 1)) var(--fp3d-font);
        cursor: pointer;
        white-space: nowrap;
        backdrop-filter: blur(6px);
        touch-action: manipulation;
        -webkit-user-select: none;
        user-select: none;
        transition: opacity 0.2s ease;
      }
      .fp3d-turning .fp3d-dev,
      .fp3d-turning .fp3d-pin {
        backdrop-filter: none;
        transition: none;
      }
      .fp3d-turning .fp3d-at {
        will-change: transform;
      }
      .fp3d-dev-icon {
        display: grid;
        place-items: center;
        width: calc(24px * var(--fp3d-pin-k, 1));
        height: calc(24px * var(--fp3d-pin-k, 1));
        border-radius: 50%;
        background: rgba(91, 124, 255, 0.14);
      }
      .fp3d-dev-icon svg {
        width: calc(18px * var(--fp3d-pin-k, 1));
        height: calc(18px * var(--fp3d-pin-k, 1));
      }
      .fp3d-dev[data-entity^="trail:"] {
        padding: 2px 4px 2px 2px;
        font-size: 11px;
        border-color: color-mix(in srgb, var(--fp3d-accent) 50%, transparent);
      }
      .fp3d-dev[data-entity^="trail:"] .fp3d-dev-icon {
        color: #37e0ff;
      }
      .fp3d-dev[data-entity^="trail:"] .fp3d-dev-text {
        display: inline;
      }
      .fp3d-dev-text {
        display: none;
        padding-right: 6px;
        color: var(--fp3d-text);
        font-variant-numeric: tabular-nums;
        max-width: 160px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* the devices of a room that are not worth an icon each from far away (#756) */
      .fp3d-more {
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: auto;
        min-width: calc(30px * var(--fp3d-pin-k, 1));
        padding: calc(4px * var(--fp3d-pin-k, 1)) calc(7px * var(--fp3d-pin-k, 1));
        border: 0;
        border-radius: 999px;
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 78%, transparent);
        color: var(--fp3d-text);
        font: 600 calc(12px * var(--fp3d-pin-k, 1)) / 1.3 var(--fp3d-font);
        font-variant-numeric: tabular-nums;
        cursor: pointer;
      }
      .fp3d-more:focus-visible {
        outline: 2px solid var(--fp3d-accent);
      }
      /* the number is small to leave the room in sight; the finger has more */
      .fp3d-more::after {
        content: "";
        position: absolute;
        inset: -9px -7px;
      }
      .fp3d-dev-watt:empty {
        display: none;
      }
      .fp3d-dev-watt {
        padding: 1px 6px 1px 0;
        color: #37e0ff;
        font-variant-numeric: tabular-nums;
        font-weight: 700;
      }
      .fp3d-dev-on .fp3d-dev-watt {
        color: #2a1a00;
      }
      .fp3d-person {
        position: absolute;
        left: 0;
        top: 0;
        width: 30px;
        height: 30px;
        pointer-events: auto;
      }
      .fp3d-person-tap {
        cursor: pointer;
      }
      .fp3d-person-face {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        background: var(--fp3d-pc, #ff5fd2);
        color: #fff;
        font: 700 12px var(--fp3d-font);
        box-shadow:
          0 0 0 2px color-mix(in srgb, var(--fp3d-pc, #ff5fd2) 55%, transparent),
          0 0 18px var(--fp3d-pc, #ff5fd2);
      }
      .fp3d-person img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .fp3d-person-figure {
        width: auto;
        height: auto;
      }
      .fp3d-person-figure .fp3d-person-face {
        display: none;
      }
      .fp3d-person-figure .fp3d-person-tag {
        position: static;
        display: block;
        transform: none;
      }
      .fp3d-person-tag {
        position: absolute;
        left: 50%;
        top: calc(100% + 4px);
        transform: translateX(-50%);
        padding: 1px 7px;
        border-radius: 8px;
        background: rgba(8, 14, 28, 0.82);
        border: 1px solid color-mix(in srgb, var(--fp3d-pc, #ff5fd2) 60%, transparent);
        color: #fff;
        font: 600 11px var(--fp3d-font);
        white-space: nowrap;
      }
      .fp3d-person[hidden] {
        display: none;
      }
      .fp3d-no-room-names .fp3d-pin:not(.fp3d-pin-info) {
        display: none !important;
      }
      /* names off, the temperature view on: the number alone stands in its room (#810) */
      .fp3d-no-room-names .fp3d-pin-info {
        font-size: 0;
        gap: 0;
      }
      .fp3d-zoom-foot {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
      }
      .fp3d-with-bar :is(.fp3d-mic-say, .fp3d-central) {
        left: 50%;
        right: auto;
        transform: translateX(-50%);
        bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
      }
      .fp3d-with-bar .fp3d-hh {
        top: 12px;
      }
      .fp3d-with-bar .fp3d-clock-tr ~ .fp3d-hh {
        top: 92px;
      }
      .fp3d-with-bar .fp3d-central {
        z-index: 6;
        background: var(--fp3d-chrome-solid);
      }
      .fp3d-corner {
        position: absolute;
        z-index: 1;
        left: 12px;
        top: max(calc(10px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px))), calc(var(--vb-top, 0px) + 8px));
        display: flex;
        flex-wrap: wrap;
        align-items: stretch;
        gap: 8px;
        max-width: min(680px, calc(100% - 24px));
        pointer-events: none;
      }
      /* one row: the clock, the weather, the cheap rate, the own values; the heat map's scale under it */
      .fp3d-corner > .fp3d-legend {
        flex-basis: 100%;
      }
      .fp3d-corner:has(> h3d-flow-key[phone]) {
        width: calc(100% - 24px);
      }
      /* under the time travel's clock */
      .fp3d-corner:has(> h3d-flow-key[phone][past]) {
        top: calc(84px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
      }
      .fp3d-corner .fp3d-energy-item {
        align-content: center;
      }
      .fp3d-corner .fp3d-energy-cheap {
        border-left: 0;
        padding: 0 14px;
      }
      .fp3d-corner > :is(.fp3d-clock, .fp3d-clockrow, .fp3d-legend) {
        position: static;
      }
      .fp3d-with-bar .fp3d-clock-tr {
        top: calc(10px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
      }
      .fp3d-with-bar :is(.fp3d-clock-bl, .fp3d-clock-br) {
        bottom: calc(12px + var(--fp3d-bottom-inset, 0px));
      }
      /* beside an open room's panel */
      @container fp3d (min-width: 701px) and (orientation: landscape) {
        .fp3d-with-bar.fp3d-panel-open :is(.fp3d-clock-tr, .fp3d-clock-br) {
          right: 428px;
        }
      }
      .fp3d-own {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .fp3d-own:empty,
      .fp3d-corner:empty {
        display: none;
      }
      /* tablet level: blur over the canvas and glowing shadows are expensive on weak GPUs */
      .fp3d-stage.fp3d-low {
        transition: none;
      }
      .fp3d-low .fp3d-pin,
      .fp3d-low .fp3d-dev,
      .fp3d-low .fp3d-dev-on,
      .fp3d-low .fp3d-energy-item,
      .fp3d-low .fp3d-find-btn,
      .fp3d-low .fp3d-swipe,
      .fp3d-low .fp3d-thumb {
        backdrop-filter: none;
        box-shadow: none;
        transition: none;
      }
      .fp3d-low .fp3d-holo-link line,
      .fp3d-low .fp3d-holo-link circle,
      .fp3d-low .fp3d-holo-curve {
        filter: none;
      }
      .fp3d-thumbs {
        position: absolute;
        left: 12px;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: calc(100% - 140px);
        overflow-y: auto;
        scrollbar-width: none;
        z-index: 2;
      }
      /* no shadow: the list scrolls, which would cut it to a grey box behind the buttons (#840) */
      .fp3d-thumb {
        position: relative;
        display: grid;
        padding: 0;
        width: 150px;
        border: 1px solid var(--fp3d-line);
        border-radius: 14px;
        background: color-mix(in srgb, var(--fp3d-chrome) 70%, transparent);
        color: var(--fp3d-text);
        cursor: pointer;
        overflow: hidden;
        font: inherit;
        opacity: 0.72;
        transition: opacity 0.15s, border-color 0.15s;
      }
      .fp3d-thumb:hover,
      .fp3d-thumb[aria-pressed="true"] {
        opacity: 1;
      }
      .fp3d-thumb[aria-pressed="true"] {
        border-color: var(--fp3d-accent);
        box-shadow: inset 0 0 0 1px var(--fp3d-accent);
      }
      .fp3d-thumb :is(img, i) {
        display: block;
        width: 100%;
        aspect-ratio: 4 / 3;
      }
      .fp3d-thumb span {
        position: absolute;
        left: 8px;
        bottom: 6px;
        font-size: 12px;
        font-weight: 600;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
      }
      .fp3d-thumbs-fold {
        align-self: flex-start;
        width: 26px;
        height: 22px;
        padding: 0;
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        font-size: 11px;
        cursor: pointer;
      }
      /* folded: plain floor buttons with their names, no pictures (D177) */
      .fp3d-thumbs-compact .fp3d-thumb {
        padding: 6px 10px;
        min-width: 0;
      }
      .fp3d-thumbs-compact .fp3d-thumb span {
        position: static;
        background: none;
        padding: 0;
      }
      .fp3d-thumb-house {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
      }
      .fp3d-thumb-house span {
        position: static;
        text-shadow: none;
      }
      .fp3d-thumbs-small .fp3d-thumb {
        width: 104px;
      }
      /* the panel's one list of floors (#821): always at this side, solid, a finger's size, between what view-places.ts
         finds above and below it */
      .fp3d-with-bar .fp3d-thumbs {
        inset-inline: 12px auto;
        top: var(--fp3d-list-y, 50%);
        max-height: var(--fp3d-list-h, calc(100% - 230px));
        gap: 6px;
        overscroll-behavior: contain;
      }
      .fp3d-with-bar .fp3d-thumb {
        flex: none;
        width: 156px;
        min-height: 44px;
        background: var(--fp3d-chrome-solid);
        opacity: 1;
        text-align: start;
      }
      .fp3d-with-bar .fp3d-thumb-house {
        align-items: center;
      }
      .fp3d-with-bar .fp3d-thumb span {
        font-size: min(0.9375rem, 22px);
        line-height: 1.2;
        text-shadow: none;
        overflow-wrap: anywhere;
      }
      .fp3d-with-bar .fp3d-thumbs-compact .fp3d-thumb {
        width: auto;
        max-width: clamp(168px, 11rem, 200px);
        align-items: center;
        padding: 6px 14px;
      }
      .fp3d-with-bar .fp3d-thumb[aria-pressed="true"] {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
      }
      .fp3d-with-bar .fp3d-thumb[aria-pressed="true"] span {
        text-shadow: none;
      }
      .fp3d-with-bar .fp3d-thumb:has(img, i) span {
        inset-inline: 0;
        bottom: 0;
        padding: 5px 10px;
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 88%, transparent);
        color: var(--fp3d-text);
        text-shadow: none;
      }
      .fp3d-with-bar .fp3d-thumbs-fold {
        flex: none;
        width: 44px;
        height: 44px;
        border-radius: 14px;
        background: var(--fp3d-chrome-solid);
        font-size: 22px;
        line-height: 1;
      }
      .fp3d-with-bar .fp3d-thumbs-fold:dir(rtl) {
        scale: -1 1;
      }
      /* at the top right, clear of the floor pictures and the switch rows (a card moves it beside its own buttons) */
      .fp3d-walk-btn {
        position: absolute;
        z-index: 3;
        top: 12px;
        right: var(--fp3d-walk-right, 12px);
        height: 38px;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 0 14px 0 10px;
        font: inherit;
        font-weight: 700;
        font-size: 14px;
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 45%, transparent);
        border-radius: 13px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        cursor: pointer;
      }
      /* an open room panel lies over it: a sheet dragged up to the corner keeps its close button (#562) */
      .fp3d-panel-open .fp3d-walk-btn {
        z-index: 1;
      }
      /* opened from the phone view's More (#493): above its bar and its status line */
      .fp3d-find-up {
        display: contents;
        --fp3d-bottom-inset: calc(124px + var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)));
      }
      .fp3d-find-btn {
        position: absolute;
        left: 12px;
        bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        border: 0;
        border-radius: 13px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        cursor: pointer;
      }
      /* the editor's first steps lie there (toolbar.ts renderStart) */
      :host([data-start]) :is(.fp3d-find-btn, .fp3d-central-btn) {
        display: none;
      }
      /* the star sits above the search button, its menu opens above it */
      .fp3d-central-btn {
        position: absolute;
        left: 12px;
        bottom: calc(56px + var(--fp3d-bottom-inset, 0px));
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        border: 0;
        border-radius: 13px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        cursor: pointer;
        z-index: 3;
      }
      .fp3d-central-on {
        color: var(--fp3d-accent);
      }
      .fp3d-central {
        position: absolute;
        left: 12px;
        bottom: calc(104px + var(--fp3d-bottom-inset, 0px));
        width: min(320px, calc(100% - 24px));
        max-height: calc(100% - 140px);
        overflow-y: auto;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        backdrop-filter: blur(10px);
        z-index: 4;
      }
      .fp3d-central > b {
        font-size: 12px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        opacity: 0.7;
      }
      .fp3d-sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .fp3d-central-favs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .fp3d-own-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .fp3d-own-btn ha-icon {
        --mdc-icon-size: 18px;
      }
      .fp3d-central-hint {
        margin: 0;
        font-size: 13px;
        opacity: 0.7;
      }
      .fp3d-low .fp3d-central {
        backdrop-filter: none;
      }
      /* the map's attribution (#463): small, in the bottom right corner */
      .fp3d-osm-credit {
        position: absolute;
        right: 8px;
        bottom: calc(3px + var(--fp3d-bottom-inset, 0px));
        z-index: 3;
        font-size: 10px;
        line-height: 1.2;
        color: var(--fp3d-muted, rgba(200, 210, 230, 0.75));
        opacity: 0.8;
        text-decoration: none;
      }
      .fp3d-osm-credit:hover,
      .fp3d-osm-credit:focus-visible {
        opacity: 1;
        text-decoration: underline;
      }
      /* the eye sits beside the search button; alone in the corner once the view is clean */
      .fp3d-eye {
        position: absolute;
        left: 56px;
        bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
        width: 36px;
        height: 36px;
        display: grid;
        place-items: center;
        padding: 0;
        border-radius: 50%;
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 35%, transparent);
        background: var(--fp3d-s-chrome, rgba(8, 16, 34, 0.7));
        color: var(--fp3d-text);
        cursor: pointer;
        z-index: 4;
      }
      /* the clock in a corner of the view (view settings / card option clock) */
      .fp3d-clock {
        position: absolute;
        /* the lowest layer over the scene: panels, menus and pop-ups cover it (#313) */
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        padding: 8px 14px;
        border-radius: 14px;
        background: rgba(4, 16, 24, 0.55);
        color: var(--fp3d-text);
        line-height: 1.1;
        pointer-events: none;
        backdrop-filter: blur(6px);
      }
      .fp3d-clock b {
        font-size: 30px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.02em;
      }
      .fp3d-clock span {
        font-size: 13px;
        color: var(--fp3d-muted);
      }
      .fp3d-clock .fp3d-dial {
        width: 96px;
        height: 96px;
        align-self: center;
      }
      .fp3d-clock .fp3d-dial .s {
        stroke: var(--fp3d-accent);
      }
      /* Day (#260, V06): the dark box under dark text was unreadable; the clock takes the Day surface with dark text */
      :host([light]) .fp3d-clock {
        background: rgba(255, 255, 255, 0.88);
        color: #0f1c2e;
        box-shadow: 0 4px 14px rgba(20, 40, 80, 0.18);
      }
      :host([light]) .fp3d-clock span {
        color: #3d4d63;
      }
      /* at the top it sits under the energy strip and the walk button */
      /* the clock with the weather tile beside it (#333): the row takes the clock's corner, the clock sits in it */
      .fp3d-clockrow {
        position: absolute;
        z-index: 1;
        display: flex;
        align-items: stretch;
        gap: 8px;
        pointer-events: none;
      }
      .fp3d-clockrow > .fp3d-clock {
        position: static;
      }
      .fp3d-clock-tr.fp3d-clockrow,
      .fp3d-clock-br.fp3d-clockrow {
        flex-direction: row-reverse;
      }
      /* at the top it sits under the energy strip and the walk button */
      .fp3d-clock-tl {
        top: 64px;
        left: 12px;
      }
      .fp3d-clock-tr {
        top: 64px;
        right: 12px;
      }
      .fp3d-clock-bl {
        bottom: calc(66px + var(--fp3d-bottom-inset, 0px));
        left: 12px;
      }
      .fp3d-clock-br {
        bottom: calc(66px + var(--fp3d-bottom-inset, 0px));
        right: 12px;
      }
      .fp3d-mic {
        position: absolute;
        bottom: calc(6px + var(--fp3d-bottom-inset, 0px));
        /* a big target: it is tapped from across the room, often with a thumb */
        width: 52px;
        height: 52px;
        touch-action: manipulation;
        display: grid;
        place-items: center;
        padding: 0;
        border-radius: 50%;
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 35%, transparent);
        background: var(--fp3d-s-chrome, rgba(8, 16, 34, 0.7));
        color: var(--fp3d-text);
        cursor: pointer;
        z-index: 4;
      }
      .fp3d-mic-on {
        color: #ff5a6a;
        border-color: #ff5a6a;
        box-shadow: 0 0 12px rgba(255, 90, 106, 0.7);
      }
      .fp3d-mic-say {
        position: absolute;
        bottom: calc(66px + var(--fp3d-bottom-inset, 0px));
        max-width: min(420px, calc(100% - 80px));
        padding: 6px 12px;
        border-radius: 14px;
        background: var(--fp3d-s-chrome, rgba(8, 16, 34, 0.85));
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 35%, transparent);
        color: var(--fp3d-text);
        font-size: 14px;
        z-index: 4;
      }
      .fp3d-mic-err {
        border-color: rgba(255, 90, 106, 0.7);
      }
      .fp3d-eye-clean {
        left: 12px;
      }
      /* the panel's: the one way back, so it is a button one sees at once (#825) */
      .fp3d-stage .fp3d-eye-bar {
        left: 12px;
        bottom: calc(12px + var(--fp3d-bottom-inset, 0px));
        width: 56px;
        height: 56px;
        border: 1px solid var(--fp3d-line);
        border-radius: 50%;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
      }
      .fp3d-eye-bar svg {
        width: 30px;
        height: 30px;
      }
      .fp3d-stage.fp3d-side-right .fp3d-eye-bar {
        left: auto;
        right: 12px;
      }
      .fp3d-swipe {
        position: absolute;
        transform: translate(-50%, calc(-100% - 28px));
        display: grid;
        grid-template-columns: auto auto;
        align-items: center;
        gap: 2px 12px;
        padding: 8px 12px;
        border-radius: 14px;
        background: var(--fp3d-chrome);
        box-shadow: var(--fp3d-shadow);
        pointer-events: none;
        white-space: nowrap;
        z-index: 4;
      }
      /* time travel: the clock sits at the top centre, the warnings below it */
      .fp3d-replay > h3d-alert-row {
        top: 74px;
      }
      /* the time bar takes the bottom: the heat legend moves up under the energy values */
      .fp3d-replay .fp3d-legend {
        bottom: auto;
        top: 62px;
      }
      .fp3d-replay .fp3d-energy {
        max-width: calc(50% - 96px);
        flex-wrap: nowrap;
        overflow-x: auto;
        scrollbar-width: none;
        pointer-events: auto;
      }
      .fp3d-replay .fp3d-energy > * {
        flex: none;
      }
      @container fp3d (max-width: 700px) {
        .fp3d-replay .fp3d-energy {
          top: 68px;
          max-width: calc(100% - 24px);
        }
        .fp3d-replay > h3d-alert-row,
        .fp3d-replay .fp3d-legend {
          top: 116px;
        }
      }
      .fp3d-info {
        grid-template-columns: auto;
        z-index: 5;
      }
      .fp3d-swipe.fp3d-info b {
        font-size: 15px;
      }
      .fp3d-swipe span {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-swipe b {
        grid-row: 2;
        font: 700 22px var(--fp3d-title-font);
      }
      .fp3d-swipe i {
        grid-row: 1 / 3;
        grid-column: 2;
        position: relative;
        width: 10px;
        height: 44px;
        border-radius: 5px;
        background: rgba(127, 127, 127, 0.25);
        overflow: hidden;
      }
      .fp3d-swipe em {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        background: var(--fp3d-warm);
      }
      .fp3d-menu-backdrop {
        position: absolute;
        inset: 0;
        z-index: 5;
      }
      /* a module's sheet and the ⚙ settings: a glass box in the middle, over a dim backdrop */
      .fp3d-sheet-backdrop {
        position: absolute;
        inset: 0;
        z-index: 7;
        background: rgba(4, 8, 16, 0.35);
      }
      .fp3d-sheet {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: min(440px, calc(100% - 24px));
        max-height: calc(100% - 40px);
        overflow-y: auto;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px 16px 16px;
        border: 1px solid var(--fp3d-line);
        border-radius: 18px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        backdrop-filter: blur(12px);
        z-index: 8;
      }
      .fp3d-sheet.fp3d-rack-view {
        width: auto;
        max-width: calc(100% - 24px);
        min-width: min(320px, calc(100% - 24px));
      }
      .fp3d-rack-view-used {
        margin: 0;
        font-size: 14px;
        opacity: 0.8;
      }
      .fp3d-rack-view-box {
        overflow: auto;
        min-height: 0;
      }
      .fp3d-rack-detail {
        display: grid;
        gap: 4px;
        margin: 0 0 8px;
      }
      .fp3d-rack-detail p {
        margin: 0;
        opacity: 0.75;
      }
      .fp3d-rack-led {
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 3px;
        margin-right: 6px;
      }
      .fp3d-rack-entity {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 6px 8px;
        border: 0;
        border-radius: 8px;
        background: var(--fp3d-s-chrome, rgba(255, 255, 255, 0.06));
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .fp3d-rack-view-box .fp3d-el-gear {
        cursor: pointer;
      }
      .fp3d-rack-view-box svg {
        display: block;
        margin: 0 auto;
        max-width: none;
      }
      .fp3d-sheet header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 16px;
      }
      .fp3d-sheet-x {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid var(--fp3d-line);
        background: transparent;
        color: inherit;
        cursor: pointer;
      }
      .fp3d-sheet-choice,
      .fp3d-sheet-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .fp3d-sheet-chip {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 12px;
        border: 1px solid var(--fp3d-line);
        background: color-mix(in srgb, var(--fp3d-accent, #37e0ff) 10%, transparent);
        color: inherit;
        font: inherit;
        font-size: 14px;
        cursor: pointer;
      }
      .fp3d-sheet-chip:hover {
        border-color: var(--fp3d-accent, #37e0ff);
      }
      .fp3d-sheet-row {
        display: flex;
        gap: 6px;
      }
      .fp3d-sheet-input {
        flex: 1;
        min-width: 0;
        min-height: 38px;
        padding: 0 10px;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line);
        background: rgba(0, 0, 0, 0.18);
        color: inherit;
        font: inherit;
      }
      .fp3d-sheet-lines p {
        margin: 0;
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      .fp3d-sheet-gear {
        align-self: flex-start;
        border: 0;
        background: none;
        color: var(--fp3d-muted);
        font: inherit;
        font-size: 13px;
        padding: 4px 0;
        cursor: pointer;
      }
      .fp3d-sheet-gear:hover {
        color: var(--fp3d-accent);
      }
      /* a tour's stop: what the view is looking at, large enough to read from across the room */
      .fp3d-tour-stop {
        position: absolute;
        left: 50%;
        top: calc(64px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
        transform: translateX(-50%);
        width: max-content;
        max-width: calc(100% - 32px);
        box-sizing: border-box;
        padding: 10px 18px;
        border-radius: 14px;
        background: var(--fp3d-chrome);
        border: 1px solid var(--fp3d-accent);
        color: var(--fp3d-text);
        font-size: 18px;
        font-weight: 600;
        text-align: center;
        box-shadow: var(--fp3d-shadow);
        z-index: 9;
        pointer-events: none;
      }
      .fp3d-tour-step {
        margin-right: 10px;
        font-size: 13px;
        font-weight: 400;
        opacity: 0.7;
      }
      .fp3d-note {
        position: absolute;
        left: 50%;
        bottom: calc(80px + var(--fp3d-bottom-inset, 0px));
        transform: translateX(-50%);
        max-width: calc(100% - 32px);
        padding: 8px 14px;
        border-radius: 999px;
        background: var(--fp3d-chrome);
        border: 1px solid var(--fp3d-line);
        color: var(--fp3d-text);
        font-size: 13px;
        box-shadow: var(--fp3d-shadow);
        z-index: 9;
        pointer-events: none;
      }
      /* a camera's picture over the house (#798): on an upright stage the whole picture with the house above and below it,
         on a wide one it fills the stage as the camera sees it */
      .fp3d-through {
        position: absolute;
        inset: 0;
        z-index: 7;
        box-sizing: border-box;
        padding: 8px 0 calc(var(--fp3d-bottom-inset, 0px) + 12px);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
      }
      .fp3d-through-pic {
        position: relative;
        flex: 0 1 auto;
        width: 100%;
        min-height: 60px;
        display: flex;
        justify-content: center;
      }
      .fp3d-through-wait {
        aspect-ratio: 16 / 9;
      }
      .fp3d-through-x,
      .fp3d-through-full {
        width: 44px;
        height: 44px;
        padding: 0;
        display: grid;
        place-items: center;
        flex: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 50%;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        cursor: pointer;
      }
      .fp3d-through-x {
        position: absolute;
        top: 8px;
        inset-inline-end: 8px;
        z-index: 1;
        box-shadow: var(--fp3d-shadow);
      }
      .fp3d-through :is(button, input):focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .fp3d-flash::after {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 3;
        background: rgba(225, 238, 255, 0.4);
        pointer-events: none;
      }
      .fp3d-through-img {
        display: block;
        width: 100%;
        height: auto;
        max-height: 100%;
        object-fit: contain;
        border-radius: 12px;
        opacity: var(--fp3d-blend);
      }
      .fp3d-through-live {
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }
      .fp3d-through-live > * {
        width: 100%;
        --ha-card-background: transparent;
        --ha-card-border-width: 0;
        --ha-card-box-shadow: none;
      }
      .fp3d-through-img:fullscreen {
        opacity: 1;
        object-fit: contain;
        background: #000;
      }
      .fp3d-through-bar {
        flex: none;
        box-sizing: border-box;
        width: min(560px, calc(100% - 24px));
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 4px 12px;
        padding: 10px 12px 10px 18px;
        border-radius: 22px;
        background: var(--fp3d-chrome);
        backdrop-filter: blur(12px);
        border: 1px solid var(--fp3d-line);
      }
      .fp3d-through-name {
        min-width: 0;
        display: flex;
        align-items: baseline;
        gap: 10px;
      }
      .fp3d-through-name b {
        flex: 0 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 600;
      }
      .fp3d-through-name .h3d-still {
        flex: none;
        margin: 0;
      }
      /* a phone: the camera's name has the line for itself */
      /* a phone: below the home's state, not through it */
      .fp3d-phone-stage .fp3d-through {
        padding-top: calc(82px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
      }
      .fp3d-phone-stage .fp3d-through-name {
        flex-direction: column;
        gap: 2px;
      }
      .fp3d-phone-stage .fp3d-through-name b {
        max-width: 100%;
      }
      .fp3d-through-blend {
        grid-row: 2;
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        font-size: 13px;
        color: var(--fp3d-muted);
      }
      .fp3d-through-full {
        grid-column: 2;
        grid-row: 1 / span 2;
      }
      /* wide and flat: the picture fills the stage, the line lies on it */
      @container fp3d (orientation: landscape) {
        .fp3d-through {
          padding-top: 8px;
          justify-content: flex-end;
        }
        .fp3d-through-pic {
          position: absolute;
          inset: 0;
          align-items: center;
        }
        .fp3d-through-pic .fp3d-through-img {
          height: 100%;
          border-radius: 0;
        }
        .fp3d-through-still .fp3d-through-img {
          object-fit: cover;
        }
        .fp3d-through-x {
          top: 14px;
          inset-inline-end: 14px;
        }
        .fp3d-through-bar {
          position: relative;
        }
      }
      /* a small note that the picture is a still, so nobody wonders why it does not move */
      .h3d-still {
        font-size: 11px;
        font-weight: 400;
        opacity: 0.65;
        white-space: nowrap;
        margin-left: 6px;
      }
      .fp3d-through-blend input {
        flex: 1 1 auto;
        min-width: 0;
        height: 44px;
        margin: 0;
        accent-color: var(--fp3d-accent);
      }
      .fp3d-through-on :is(.fp3d-pin, .fp3d-dev, .fp3d-holo, .fp3d-holo-link, .fp3d-energy, .fp3d-legend, .fp3d-thumbs, h3d-room-strip, .fp3d-views, .fp3d-find-btn, .fp3d-stats, .fp3d-corner) {
        display: none;
      }
      /* the device whose sheet is open (#809) */
      .fp3d-dev-asked {
        position: absolute;
        left: 0;
        top: 0;
        width: 56px;
        height: 56px;
        box-sizing: border-box;
        border: 4px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.55), inset 0 0 0 2px rgba(0, 0, 0, 0.35);
        pointer-events: none;
        z-index: 3;
      }
      .fp3d-dev-found {
        animation: fp3d-found 0.6s ease-in-out 4;
      }
      @keyframes fp3d-found {
        50% {
          scale: 1.35;
          filter: drop-shadow(0 0 12px var(--fp3d-accent));
        }
      }
      .fp3d-legend {
        position: absolute;
        left: 12px;
        /* above the star button */
        bottom: calc(104px + var(--fp3d-bottom-inset, 0px));
      }
      /* the bar says who rests while a menu is open (view-places.ts) */
      [data-away] {
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.16s, visibility 0s 0.16s;
      }
      /* an icon that has no place in the picture yet: it stood in the corner while the house came up (#820) */
      :is(.fp3d-dev, .fp3d-pin):not([style*="translate"]) {
        visibility: hidden;
      }
      /* Energy: the glass hologram beside the house */
      .fp3d-holo {
        position: absolute;
        left: 0;
        top: 0;
        z-index: 4;
        width: 236px;
        padding: 12px 14px 11px;
        border-radius: 16px;
        overflow: hidden;
        cursor: pointer;
        background: linear-gradient(140deg, color-mix(in srgb, var(--fp3d-accent) 20%, transparent) 0%, color-mix(in srgb, var(--fp3d-accent) 7%, transparent) 60%, transparent 100%);
        /* dark enough for its words over a white wall or a lit floor (#799) */
        background-color: color-mix(in srgb, var(--fp3d-chrome-solid, #0e1626) 80%, transparent);
        backdrop-filter: blur(7px) saturate(150%);
        -webkit-backdrop-filter: blur(7px) saturate(150%);
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 55%, transparent);
        box-shadow:
          0 0 28px color-mix(in srgb, var(--fp3d-accent) 35%, transparent),
          0 0 2px color-mix(in srgb, var(--fp3d-accent) 90%, transparent),
          inset 0 1px 0 rgba(255, 255, 255, 0.45),
          inset 0 0 36px color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
        color: var(--fp3d-text);
        font-size: 14px;
        line-height: 1.35;
        will-change: transform;
        transform-origin: 0 0;
      }
      /* a card takes a step past another one (holo-place.ts) */
      .fp3d-holo-ease {
        transition: transform 220ms ease-out;
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-holo-ease {
          transition: none;
        }
      }
      .fp3d-holo[hidden],
      .fp3d-holo-link[hidden] {
        display: none;
      }
      /* a device's card: smaller than the plant's */
      /* the now-playing card: cover, titles, transport and volume */
      .fp3d-holo-track {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 6px;
      }
      .fp3d-holo-cover {
        width: 46px;
        height: 46px;
        border-radius: 8px;
        object-fit: cover;
        flex: none;
        box-shadow: 0 0 12px color-mix(in srgb, var(--fp3d-accent) 35%, transparent);
      }
      .fp3d-holo-cover-none {
        display: grid;
        place-items: center;
        font-size: 22px;
        background: color-mix(in srgb, var(--fp3d-accent) 15%, transparent);
        color: var(--fp3d-accent);
      }
      [data-no-picture] > img {
        display: none;
      }
      .fp3d-holo-titles {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .fp3d-holo-titles b {
        font-size: 14px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 170px;
      }
      .fp3d-holo-titles span {
        font-size: 14px;
        opacity: 0.8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 170px;
      }
      /* a card's own buttons (#799): the ✕ in its corner is 44 px for a finger however small the card is drawn (--inv: one
         pixel on the screen, holo-place.ts); the name keeps clear of it. "Where it is" comes with the mouse */
      .fp3d-holo-hide {
        flex: none;
        display: grid;
        place-items: center;
        width: 22px;
        height: 22px;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 50%, transparent);
        color: inherit;
        cursor: pointer;
      }
      .fp3d-holo-close {
        position: absolute;
        z-index: 2;
        /* in the card's own corner: over its padding */
        top: -10px;
        inset-inline-end: -12px;
        width: calc(44px * var(--inv, 1));
        height: calc(44px * var(--inv, 1));
        background: none;
      }
      .fp3d-holo-close::before {
        content: "";
        grid-area: 1 / 1;
        width: calc(26px * var(--inv, 1));
        height: calc(26px * var(--inv, 1));
        border-radius: 50%;
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 55%, transparent);
      }
      .fp3d-holo-close svg {
        grid-area: 1 / 1;
        z-index: 1;
        width: calc(14px * var(--inv, 1));
        height: calc(14px * var(--inv, 1));
      }
      .fp3d-holo:has(.fp3d-holo-close) .fp3d-holo-head {
        /* the name on one line with the middle of the ✕ (the card has 10 px above it) */
        min-height: calc(44px * var(--inv, 1) - 20px);
        padding-inline-end: calc(36px * var(--inv, 1) - 6px);
      }
      .fp3d-holo-close:hover::before {
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 90%, transparent);
      }
      .fp3d-holo-close:focus-visible {
        outline: none;
      }
      .fp3d-holo-close:focus-visible::before {
        outline: 2px solid var(--fp3d-accent);
      }
      /* drawn as small as a sign: the whole card opens it, the ✕ is in there */
      .fp3d-holo-tiny .fp3d-holo-close {
        display: none;
      }
      .fp3d-holo-locate {
        opacity: 0;
      }
      .fp3d-holo-locate:hover {
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 90%, transparent);
      }
      .fp3d-holo:is(:hover, :focus-within) .fp3d-holo-locate {
        opacity: 1;
      }
      @media not all and (hover: hover) and (pointer: fine) {
        .fp3d-holo-locate {
          display: none;
        }
        /* a card in the panel is one button for a finger: its small ones are in the large view */
        .fp3d-with-bar .fp3d-holo:not(h3d-card-zoom > *) .fp3d-holo-media-controls {
          display: none;
        }
        .fp3d-with-bar .fp3d-holo:not(h3d-card-zoom > *) :is(button, input, select, a):not(.fp3d-holo-close, .fp3d-holo-htext, .fp3d-mc-main) {
          pointer-events: none;
        }
      }
      /* the name keeps left; the live text, the TV hide and the zoom button (#541) sit together on the right */
      .fp3d-holo-head > :first-child {
        margin-right: auto;
      }
      /* #426: the name on one line, cut with "…" (its title has it in full); the live text beside it while there is room,
         else on a line below; the buttons keep their place on the right and never overlap the text */
      .fp3d-holo-htext {
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        text-align: start;
        cursor: inherit;
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: 6px;
        flex: 1 1 auto;
        min-width: 0;
      }
      .fp3d-holo-htext > :first-child {
        flex: 0 1 auto;
        min-width: 0;
        max-width: 100%;
        margin-right: auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-holo-htext > .fp3d-holo-live {
        flex: none;
        white-space: nowrap;
      }
      .fp3d-holo-media-controls {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: 8px;
      }
      .fp3d-holo-media-controls button {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 40%, transparent);
        background: rgba(8, 16, 34, 0.6);
        /* light in every look: the cards are dark glass in the Day look too (#780) */
        color: #e2e8f0;
        cursor: pointer;
        font-size: 14px;
      }
      .fp3d-holo-media-controls button:disabled {
        opacity: 0.3;
        cursor: default;
      }
      .fp3d-holo-car-main {
        display: flex;
        align-items: baseline;
        gap: 8px;
        margin-top: 4px;
      }
      .fp3d-holo-car-main b {
        font-size: 22px;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-holo-car-main span {
        font-size: 14px;
        opacity: 0.85;
      }
      .fp3d-holo-car-bar {
        height: 5px;
        margin-top: 6px;
        border-radius: 3px;
        background: color-mix(in srgb, var(--fp3d-accent) 15%, transparent);
        overflow: hidden;
      }
      .fp3d-holo-car-bar i {
        display: block;
        height: 100%;
        border-radius: 3px;
        box-shadow: 0 0 8px currentColor;
      }
      .fp3d-holo-mrow {
        display: grid;
        grid-template-columns: 50px 64px 1fr;
        align-items: center;
        gap: 6px;
        margin-top: 5px;
        font-size: 14px;
      }
      .fp3d-holo-mrow span {
        opacity: 0.8;
      }
      .fp3d-holo-mrow b {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .fp3d-holo-mrow i {
        position: relative;
        height: 4px;
        border-radius: 2px;
        /* red – yellow – green (the ideal range in the middle) – yellow – red */
        background: linear-gradient(90deg, rgba(255, 77, 64, 0.35), rgba(255, 204, 64, 0.35) 25%, rgba(77, 255, 128, 0.45) 40%, rgba(77, 255, 128, 0.45) 60%, rgba(255, 204, 64, 0.35) 75%, rgba(255, 77, 64, 0.35));
      }
      .fp3d-holo-mrow-none {
        visibility: hidden;
      }
      .fp3d-holo-mrow em {
        position: absolute;
        top: -2px;
        width: 8px;
        height: 8px;
        margin-left: -4px;
        border-radius: 50%;
        box-shadow: 0 0 6px currentColor;
      }
      .fp3d-holo-mline {
        margin-top: 5px;
        font-size: 14px;
        opacity: 0.85;
      }
      /* a module's richer card: a state line, a second big value, a chain, cells, a hint */
      .fp3d-holo.fp3d-holo-mod-wide {
        width: 236px;
        /* a denser card: darker glass, so its many small values stay readable over a bright room */
        background: linear-gradient(140deg, rgba(40, 80, 130, 0.62) 0%, rgba(12, 28, 58, 0.78) 55%, rgba(8, 18, 40, 0.82) 100%);
      }
      .fp3d-holo-mod-wide .fp3d-holo-mrow {
        grid-template-columns: 74px 78px 1fr;
      }
      .fp3d-holo-ping {
        box-shadow:
          0 0 0 2px var(--fp3d-accent, #37e0ff),
          0 0 26px color-mix(in srgb, var(--fp3d-accent) 55%, transparent);
      }
      .fp3d-holo-status {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: 6px;
        padding: 4px 8px;
        border-radius: 9px;
        font-size: 14px;
        color: var(--st, #37e0ff);
        background: color-mix(in srgb, var(--st, #37e0ff) 14%, transparent);
        border: 1px solid color-mix(in srgb, var(--st, #37e0ff) 45%, transparent);
      }
      .fp3d-holo-status i {
        font-style: normal;
      }
      .fp3d-holo-status span {
        margin-left: auto;
        font-size: 14px;
        color: inherit;
        opacity: 0.8;
        white-space: nowrap;
      }
      .fp3d-holo-mod-main em {
        margin-left: auto;
        display: grid;
        justify-items: end;
        font-style: normal;
        line-height: 1.1;
      }
      .fp3d-holo-mod-main em b {
        font-size: 18px;
      }
      .fp3d-holo-mod-main em small {
        font-size: 14px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .fp3d-holo-chain {
        display: flex;
        align-items: stretch;
        gap: 3px;
        margin-top: 7px;
      }
      .fp3d-holo-chain > div,
      .fp3d-holo-cells > div {
        flex: 1;
        min-width: 0;
        display: grid;
        padding: 3px 5px;
        border-radius: 7px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
      }
      .fp3d-holo-chain small,
      .fp3d-holo-cells small {
        font-size: 14px;
        opacity: 0.75;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-holo-chain b,
      .fp3d-holo-cells b {
        font-size: 14px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .fp3d-holo-chain s {
        align-self: center;
        text-decoration: none;
        opacity: 0.6;
        font-size: 14px;
      }
      .fp3d-holo-chain-note {
        margin-top: 3px;
        font-size: 14px;
        text-align: right;
        opacity: 0.9;
      }
      .fp3d-holo-cells {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
        margin-top: 7px;
      }
      .fp3d-holo-hint {
        margin-top: 6px;
        padding: 4px 7px;
        border-radius: 7px;
        font-size: 14px;
        color: var(--hint, #ffc04d);
        background: color-mix(in srgb, var(--hint, #ffc04d) 13%, transparent);
        border-left: 3px solid var(--hint, #ffc04d);
      }
      .fp3d-holo-mrow-fill {
        background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent) !important;
        overflow: hidden;
      }
      .fp3d-holo-mrow-fill s {
        display: block;
        height: 100%;
        border-radius: 2px;
        box-shadow: 0 0 6px currentColor;
      }
      .fp3d-holo-spark-label {
        margin-top: 6px;
        font-size: 14px;
        opacity: 0.7;
      }
      .fp3d-holo-spark-label + .fp3d-holo-spark {
        margin-top: 1px;
      }
      .fp3d-holo-spark {
        display: block;
        width: 100%;
        height: 22px;
        margin-top: 6px;
      }
      .fp3d-holo-spark polyline {
        fill: none;
        stroke-width: 1.6;
        vector-effect: non-scaling-stroke;
        stroke-linejoin: round;
      }
      /* a module's chips (the pool module: ball valves and the six-way valve, set by hand) */
      .fp3d-holo-chips {
        display: grid;
        gap: 4px;
        margin-top: 4px;
        max-height: 220px;
        overflow-y: auto;
        pointer-events: auto;
      }
      .fp3d-holo-chip-row button {
        font: inherit;
        font-size: 14px;
        color: inherit;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(91, 124, 255, 0.35);
        border-radius: 8px;
        padding: 4px 8px;
        cursor: pointer;
        text-align: left;
      }
      .fp3d-holo-on {
        border-color: var(--fp3d-accent) !important;
        color: var(--fp3d-accent) !important;
      }
      :host([light]) .fp3d-holo-media-controls .fp3d-holo-on {
        border-color: #48cdeb !important;
        color: #48cdeb !important;
      }
      .fp3d-holo-dev {
        width: 184px;
        padding: 10px 12px 9px;
      }
      /* racks (#120): one row per value (name and device left, value right, the sparkline below) */
      .fp3d-holo-rack {
        cursor: pointer;
      }
      .fp3d-holo-rack:not(.fp3d-holo-min) {
        width: 268px;
      }
      .fp3d-rack-card-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
        margin-top: 7px;
      }
      .fp3d-rack-card-row {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: baseline;
        column-gap: 4px;
        min-width: 0;
        padding: 3px 5px 2px;
        border-radius: 7px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
        font-size: 14px;
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
      }
      .fp3d-rack-card-row span {
        display: grid;
        min-width: 0;
      }
      .fp3d-rack-card-row small {
        font-size: 14px;
        opacity: 0.7;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-rack-card-row b {
        color: #fff;
        font-size: 14px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .fp3d-rack-card-row .fp3d-holo-spark {
        grid-column: 1 / -1;
        height: 16px;
        margin-top: 2px;
      }
      /* tablet level: no blur and no sheen, the glass is painted */
      .fp3d-holo-plain {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        background: rgba(12, 26, 50, 0.9);
      }
      /* the holiday greeting stays out of an open room, where the cards and icons are, and of time travel, whose clock is there (#882) */
      :is(.fp3d-in-room, .fp3d-replay) .fp3d-season > :last-child {
        display: none;
      }
      .fp3d-in-room .fp3d-holo-scan,
      .fp3d-holo-plain .fp3d-holo-sheen,
      .fp3d-holo-plain .fp3d-holo-scan {
        display: none;
      }
      /* its large view is a calm sheet: no glass, no glow */
      h3d-card-zoom > .fp3d-holo {
        border-color: transparent;
        background: none;
        box-shadow: none;
        text-shadow: none;
      }
      h3d-card-zoom > .fp3d-holo :is(.fp3d-holo-big b, .fp3d-holo-live, .fp3d-holo-head) {
        text-shadow: none;
      }
      h3d-card-zoom .fp3d-holo-sheen,
      h3d-card-zoom .fp3d-holo-scan {
        display: none;
      }
      /* Day (#86): the cyan glass vanished on the pale sky; the cards become dark glass with a deep cyan rim;
         that of a TV or a speaker is a plate as the bar and the rooms' row are */
      :host([light]) .fp3d-holo:not(.fp3d-mc) {
        --fp3d-text: #e6fbff;
        --fp3d-accent: #8ff0ff;
        --fp3d-chrome-solid: #0e1626;
      }
      :host([light]) .fp3d-holo:not(.fp3d-holo-bin, .fp3d-mc) {
        background: linear-gradient(140deg, rgba(22, 58, 100, 0.9) 0%, rgba(12, 34, 70, 0.92) 55%, rgba(8, 24, 52, 0.94) 100%);
        border-color: rgba(11, 122, 153, 0.85);
        box-shadow:
          0 6px 22px rgba(20, 40, 80, 0.3),
          inset 0 1px 0 rgba(255, 255, 255, 0.25);
        text-shadow: none;
      }
      :host([light]) .fp3d-holo-link line {
        stroke: rgba(11, 122, 153, 0.9);
        filter: none;
      }
      :host([light]) .fp3d-holo-link circle {
        fill: #ffffff;
        stroke: #0b7a99;
        filter: none;
      }
      /* the thin line from the solar field up to the card, with a dot on the field */
      .fp3d-holo-link {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 3;
        pointer-events: none;
        overflow: visible;
      }
      .fp3d-holo-link line {
        stroke: color-mix(in srgb, var(--fp3d-accent) 75%, transparent);
        stroke-width: 1.2;
        filter: drop-shadow(0 0 3px color-mix(in srgb, var(--fp3d-accent) 80%, transparent));
      }
      .fp3d-holo-link circle {
        fill: #cffaff;
        stroke: color-mix(in srgb, var(--fp3d-accent) 80%, transparent);
        stroke-width: 2;
        filter: drop-shadow(0 0 4px color-mix(in srgb, var(--fp3d-accent) 90%, transparent));
      }
      .fp3d-holo-min {
        width: 150px;
      }
      /* the solar card grown (#144): wider and above its neighbours, from its upper left corner */
      .fp3d-holo-grown {
        width: 264px;
        z-index: 6;
      }
      .fp3d-holo-grown .fp3d-holo-body {
        animation: fp3d-holo-grow 160ms ease-out;
        transform-origin: 0 0;
      }
      @keyframes fp3d-holo-grow {
        from {
          opacity: 0.4;
          transform: scale(0.92);
        }
      }
      .fp3d-holo-plain.fp3d-holo-grown .fp3d-holo-body {
        animation: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-holo-grown .fp3d-holo-body {
          animation: none;
        }
      }
      .fp3d-holo-legend {
        display: flex;
        gap: 12px;
        margin: -4px 0 6px;
        font-size: 14px;
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
      }
      .fp3d-holo-legend-act::before,
      .fp3d-holo-legend-fc::before {
        content: "";
        display: inline-block;
        width: 12px;
        margin-right: 4px;
        vertical-align: middle;
        border-top: 2px solid #ffe27a;
      }
      .fp3d-holo-legend-fc::before {
        border-top: 2px dashed #aee9ff;
      }
      .fp3d-holo-more {
        margin: 0 0 8px;
        padding-top: 6px;
        border-top: 1px solid color-mix(in srgb, var(--fp3d-accent) 22%, transparent);
      }
      .fp3d-holo-minor-btn {
        display: block;
        margin: 6px 0 0 auto;
        padding: 2px 9px;
        border: 1px solid color-mix(in srgb, var(--fp3d-accent) 40%, transparent);
        border-radius: 9px;
        background: transparent;
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
        font: 600 14px var(--fp3d-font);
        cursor: pointer;
        pointer-events: auto;
      }
      .fp3d-holo-more-row {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
      }
      .fp3d-holo-more-row b {
        color: #fff;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-holo-split {
        height: 4px;
        margin: 3px 0 2px;
        border-radius: 2px;
        background: #4ff6ff;
        overflow: hidden;
      }
      .fp3d-holo-split div {
        height: 100%;
        background: #5dffb0;
      }
      .fp3d-holo-sheen {
        position: absolute;
        inset: 0;
        background: linear-gradient(115deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0) 32%, rgba(255, 255, 255, 0) 68%, rgba(255, 255, 255, 0.07) 100%);
        pointer-events: none;
      }
      .fp3d-holo-scan {
        position: absolute;
        inset: 0;
        background: repeating-linear-gradient(0deg, color-mix(in srgb, var(--fp3d-accent) 6%, transparent) 0 1px, transparent 1px 4px);
        pointer-events: none;
      }
      .fp3d-holo-body {
        position: relative;
      }
      .fp3d-holo-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 14px;
        letter-spacing: 0.05em;
        color: var(--fp3d-accent);
        text-transform: uppercase;
      }
      .fp3d-holo-live:empty {
        display: none;
      }
      .fp3d-holo-live {
        flex: none;
        white-space: nowrap;
        color: #5dffb0;
      }
      .fp3d-holo-big {
        display: flex;
        align-items: baseline;
        gap: 9px;
        margin: 6px 0 1px;
      }
      .fp3d-holo-big b {
        font-size: 26px;
        color: #ffe27a;
        text-shadow: 0 0 12px rgba(255, 210, 80, 0.85);
        font-variant-numeric: tabular-nums;
      }
      .fp3d-holo-big span,
      .fp3d-holo-sub {
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
      }
      .fp3d-holo-sub {
        margin-bottom: 6px;
      }
      .fp3d-holo-plants {
        display: grid;
        grid-template-columns: auto auto;
        justify-content: space-between;
        column-gap: 10px;
        margin: 0 0 5px;
        font-size: 14px;
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
      }
      .fp3d-holo-plants b {
        color: #ffe27a;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-holo-sub b,
      .fp3d-holo-cell b,
      .fp3d-holo-foot b {
        color: #fff;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-holo-curve {
        display: block;
        margin-bottom: 7px;
        filter: drop-shadow(0 0 4px rgba(255, 215, 90, 0.7));
      }
      .fp3d-holo-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
      }
      .fp3d-holo-cell {
        border-left: 2px solid #aee9ff;
        padding-left: 6px;
      }
      .fp3d-holo-cell span {
        font-size: 14px;
      }
      .fp3d-holo-bat {
        border-left-color: #5dffb0;
      }
      .fp3d-holo-bat span {
        color: #5dffb0;
      }
      /* the grid is blue wherever the power is told, as its cables are (#871); the word says which way */
      .fp3d-holo-exp,
      .fp3d-holo-imp {
        border-left-color: ${unsafeCSS(tone("grid"))};
      }
      .fp3d-holo-exp span,
      .fp3d-holo-imp span {
        color: #9cc0ff;
      }
      .fp3d-holo-house {
        border-left-color: #a9c0ff;
      }
      .fp3d-holo-gas {
        border-left-color: ${unsafeCSS(tone("gas"))};
      }
      .fp3d-holo-water {
        border-left-color: ${unsafeCSS(tone("water"))};
      }
      .fp3d-holo-wb {
        border-left-color: #63c9ff;
      }
      .fp3d-holo-bar {
        margin-top: 8px;
        height: 5px;
        border-radius: 3px;
        background: color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
        overflow: hidden;
      }
      .fp3d-holo-bar div {
        height: 100%;
        background: linear-gradient(90deg, #5dffb0, #4ff6ff);
        box-shadow: 0 0 8px color-mix(in srgb, var(--fp3d-accent) 80%, transparent);
      }
      .fp3d-holo-foot {
        display: flex;
        justify-content: space-between;
        margin-top: 3px;
        font-size: 14px;
        color: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-accent));
      }
      .fp3d-energy {
        position: absolute;
        left: 12px;
        top: 10px;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        max-width: calc(100% - 24px);
        pointer-events: none;
      }
      .fp3d-energy-item {
        display: grid;
        padding: 5px 11px 6px;
        border-radius: 12px;
        background: var(--fp3d-chrome);
        border-left: 3px solid var(--fp3d-line);
        box-shadow: var(--fp3d-shadow);
        backdrop-filter: blur(6px);
        font-variant-numeric: tabular-nums;
      }
      /* a value tile only lifts a hair when hovered (#316): no growing, no click */
      .fp3d-energy-tile {
        position: relative;
        pointer-events: auto;
        transition: transform 180ms ease-out, box-shadow 180ms ease-out, border-left-color 180ms ease-out;
      }
      @media (hover: hover) {
        .fp3d-energy-tile:hover {
          transform: translateY(-1px);
          box-shadow: var(--fp3d-shadow), 0 2px 8px color-mix(in srgb, var(--fp3d-accent) 28%, transparent);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-energy-tile {
          transition: none;
        }
      }
      /* a tile that folds the row (#348): a button dressed as the plain tile */
      .fp3d-energy-fold {
        border: 0;
        border-left: 3px solid var(--fp3d-line);
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .fp3d-energy-fold:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .fp3d-energy-item span {
        font-size: 11px;
        color: var(--fp3d-muted);
      }
      /* an own chip (#621): a button dressed as a tile; a long name or value stops at the edge instead of widening the row */
      .fp3d-energy-chip {
        border: 0;
        border-left: 3px solid var(--fp3d-accent);
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
        max-width: min(100%, 220px);
      }
      .fp3d-energy-chip:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .fp3d-energy-chip span {
        display: flex;
        align-items: center;
        gap: 3px;
        min-width: 0;
      }
      .fp3d-energy-chip span i {
        font-style: normal;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-energy-chip b {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-energy-chip ha-icon {
        --mdc-icon-size: 13px;
        flex: none;
      }
      .fp3d-energy-chip-warn {
        border-left-color: #ffb020;
      }
      .fp3d-energy-chip-alert {
        border-left-color: #ff4d4d;
      }
      .fp3d-energy-chip-warn b {
        color: #ffb020;
      }
      .fp3d-energy-chip-alert b {
        color: #ff6b6b;
      }
      .fp3d-energy-chip-missing b {
        color: var(--fp3d-muted);
      }
      .fp3d-energy-item b {
        font: 700 15px var(--fp3d-title-font);
      }
      .fp3d-energy-total {
        border-left-color: #6fd8ff;
      }
      .fp3d-energy-grid,
      .fp3d-energy-export {
        border-left-color: ${unsafeCSS(tone("grid"))};
      }
      .fp3d-energy-solar {
        border-left-color: #ffc633;
      }
      .fp3d-energy-battery {
        border-left-color: #59ff8c;
      }
      .fp3d-flow-pair {
        display: flex;
        gap: inherit;
      }
      .fp3d-flow-toggle {
        pointer-events: auto;
        cursor: pointer;
        border: 0;
        border-left: 3px solid var(--fp3d-line);
        color: inherit;
        text-align: left;
        font: inherit;
      }
      .fp3d-flow-toggle[aria-pressed="true"] {
        border-left-color: var(--fp3d-accent);
      }
      .fp3d-flow-toggle span {
        display: none;
      }
      .fp3d-flow-toggle b {
        opacity: 0.4;
        filter: grayscale(1);
      }
      .fp3d-flow-toggle[aria-pressed="true"] b {
        opacity: 1;
        filter: none;
      }
      .fp3d-energy-tariff {
        border-left-color: #b98cff;
      }
      .fp3d-energy-cost {
        border-left-color: #f0b44c;
      }
      .fp3d-energy-cheap {
        border-left-color: #3ccf8e;
        background: color-mix(in srgb, #3ccf8e 22%, var(--fp3d-chrome));
      }
      /* narrow stages (portrait tablets, phones): the energy values wrap into another row, every value in sight; a
         row that scrolled hid the last values (#549). What stands below them moves down with them (--fp3d-energy-end). */
      @container fp3d (max-width: 900px) {
        /* the values stop before the Walk button in the corner instead of running under it (#259, V14) */
        .fp3d-stage:has(> .fp3d-walk-btn) > .fp3d-energy {
          max-width: calc(100% - 20px - var(--fp3d-walk-right, 12px) - var(--fp3d-walk-w, 96px));
        }
        /* Exit walk is wider than the Walk button (#351) */
        .fp3d-stage:has(> .fp3d-walk-exit) > .fp3d-energy {
          max-width: calc(100% - 20px - var(--fp3d-walk-right, 12px) - 124px);
        }
        .fp3d-legend {
          bottom: auto;
          top: max(70px, calc(var(--fp3d-energy-end, 0px) + 8px));
        }
      }
      .fp3d-clock-tl,
      .fp3d-clock-tr {
        top: max(64px, calc(var(--fp3d-energy-end, 0px) + 8px));
      }
      /* a phone: the chips are short and of small type, nothing inside a chip wraps (#344); what does not fit goes into
         a second row (#549) */
      @container fp3d (max-width: 600px) {
        .fp3d-energy {
          gap: 4px;
        }
        .fp3d-energy-item {
          padding: 3px 8px 4px;
          border-radius: 9px;
          white-space: nowrap;
          flex: none;
        }
        .fp3d-energy-item span {
          font-size: 10px;
          line-height: 1.2;
        }
        .fp3d-energy-item b {
          font-size: 13px;
          line-height: 1.25;
        }
      }
      /* the floor tabs (#548): the floors' name boxes over the house make way; the tabs stop before the Walk button */
      .fp3d-tabs-on .fp3d-pin-floor {
        visibility: hidden;
      }
      .fp3d-stage > h3d-floor-tabs {
        --fp3d-ftabs-end: var(--fp3d-walk-right, 12px);
      }
      .fp3d-stage:has(> .fp3d-walk-btn) > h3d-floor-tabs {
        --fp3d-ftabs-end: calc(var(--fp3d-walk-right, 12px) + var(--fp3d-walk-w, 96px) + 8px);
      }
      h3d-floor-tabs > .fp3d-energy {
        align-self: stretch;
      }
      /* the view's own controls on the right (#285); the room panel opens there, so they make way for it */
      .fp3d-side-right :is(.fp3d-thumbs, .fp3d-find-btn, .fp3d-central-btn, .fp3d-central, .fp3d-eye-clean, h3d-find, .fp3d-legend) {
        left: auto;
        right: 12px;
      }
      .fp3d-side-right .fp3d-eye {
        left: auto;
        right: 56px;
      }
      .fp3d-side-right.fp3d-panel-open :is(.fp3d-thumbs, .fp3d-find-btn, .fp3d-central-btn, .fp3d-central, .fp3d-eye-clean, h3d-find, .fp3d-legend) {
        display: none;
      }
      /* a room sheet covers the lower half: the view's own controls step aside */
      @container fp3d ((max-width: 700px) or ((orientation: portrait) and (max-width: 1000px))) {
        .fp3d-panel-open :is(.fp3d-find-btn, h3d-find, .fp3d-thumbs, .fp3d-legend, .fp3d-stats) {
          display: none;
        }
        /* the others lie under it, never over its content (#563; the panel app lifts them above it) */
        .fp3d-panel-open :is(.fp3d-central-btn, .fp3d-eye, .fp3d-mic, .fp3d-mic-say) {
          z-index: 1;
        }
      }
      @media (pointer: coarse) {
        .fp3d-dev {
          padding: 6px;
        }
        /* few icons in an open room: each as large as a finger wants it */
        .fp3d-in-room .fp3d-dev {
          padding: 9px;
        }
        .fp3d-pin {
          padding: 8px 12px;
        }
        .fp3d-pin[data-room] {
          padding: calc(8px * var(--fp3d-room-scale, 1)) calc(12px * var(--fp3d-room-scale, 1));
        }
        /* a finger hits it a little above and below its box too */
        .fp3d-pin[data-room]::after {
          content: "";
          position: absolute;
          inset: -5px 0;
        }
      }
      .fp3d-dev-ease {
        transition: transform 0.18s ease-out;
      }
      .fp3d-dev-full .fp3d-dev-text {
        display: inline;
      }
      /* many lamps in one icon: the number is what it says */
      .fp3d-dev[data-entity^="lights:"] .fp3d-dev-text {
        font-size: 16px;
        font-weight: 700;
      }
      .fp3d-dev-name:empty {
        display: none;
      }
      .fp3d-dev-name {
        position: absolute;
        top: calc(100% + 3px);
        left: 50%;
        transform: translateX(-50%);
        max-width: 140px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding: 1px 6px;
        border-radius: 6px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1.35;
        color: var(--fp3d-text);
        /* a notch more solid so names read over bright neon edges (#88); the scheme's own glass, so the text reads on it in
           the light and high contrast chrome too (#216) */
        background: color-mix(in srgb, var(--fp3d-chrome-solid) 92%, transparent);
        pointer-events: none;
      }
      /* a faint outline on tappable pins every few seconds (#283): opacity and transform only (compositor, no script); three offsets stagger them */
      .fp3d-pulse .fp3d-dev[data-entity]::after {
        content: "";
        position: absolute;
        inset: -3px;
        border-radius: inherit;
        border: 1px solid var(--fp3d-accent);
        opacity: 0;
        pointer-events: none;
        animation: fp3d-pin-pulse 6s ease-out infinite;
      }
      .fp3d-pulse .fp3d-at:nth-child(3n + 2) > .fp3d-dev::after { animation-delay: 2s; }
      .fp3d-pulse .fp3d-at:nth-child(3n) > .fp3d-dev::after { animation-delay: 4s; }
      @keyframes fp3d-pin-pulse {
        0%, 20%, 100% { opacity: 0; transform: scale(1); }
        5% { opacity: 0.45; }
        15% { opacity: 0; transform: scale(1.12); }
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-pulse .fp3d-dev[data-entity]::after { animation: none; }
      }
      .fp3d-dev-sel {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .fp3d-dev-on {
        color: #2a1a00;
        border-color: transparent;
        /* the light look's warm colour is a dark one for text: paler, its dark words can be read */
        --lit: var(--fp3d-glow, color-mix(in srgb, var(--fp3d-warm) 45%, #ffcf70));
        background: var(--lit);
        box-shadow: 0 0 16px var(--lit);
      }
      .fp3d-dev-on .fp3d-dev-icon {
        background: rgba(255, 255, 255, 0.28);
      }
      .fp3d-dev-on .fp3d-dev-text {
        color: #2a1a00;
      }
      /* water, smoke, gas: red like the floor and the bar (view-bar.ts .danger) */
      .fp3d-dev-danger.fp3d-dev-on {
        --lit: color-mix(in srgb, var(--fp3d-danger) 66%, #2a0008);
      }
      .fp3d-dev-danger.fp3d-dev-on,
      .fp3d-dev-danger.fp3d-dev-on .fp3d-dev-text {
        color: #fff;
      }
      /* a motion, occupancy or presence sensor is no lamp: while it senses someone, two waves run out from its pin (#648).
         Only transform and opacity move (the compositor, no repaint); the colours are the look's own tokens. */
      .fp3d-stage .fp3d-dev-sense.fp3d-dev-on {
        color: var(--fp3d-text);
        border-color: var(--fp3d-accent);
        background: var(--fp3d-chrome);
        box-shadow: none;
      }
      .fp3d-dev-sense.fp3d-dev-on .fp3d-dev-icon {
        background: rgba(91, 124, 255, 0.14);
        color: var(--fp3d-accent);
      }
      .fp3d-dev-sense.fp3d-dev-on .fp3d-dev-text {
        color: var(--fp3d-text);
      }
      .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::before,
      .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::after {
        content: "";
        position: absolute;
        inset: -1px;
        border-radius: inherit;
        border: 2px solid var(--fp3d-accent);
        pointer-events: none;
        opacity: 0;
        animation: fp3d-sense-wave 2s cubic-bezier(0.2, 0.6, 0.35, 1) infinite;
      }
      .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::before {
        animation-delay: -1s;
      }
      @keyframes fp3d-sense-wave {
        from {
          transform: scale(1);
          opacity: 0.8;
        }
        to {
          transform: scale(1.9);
          opacity: 0;
        }
      }
      /* the tablet level and reduced motion: one steady ring, nothing moves */
      .fp3d-stage.fp3d-low .fp3d-dev-sense.fp3d-dev-on::before,
      .fp3d-stage.fp3d-low .fp3d-dev-sense.fp3d-dev-on::after {
        animation: none;
        transform: none;
      }
      .fp3d-stage.fp3d-low .fp3d-dev-sense.fp3d-dev-on::before {
        display: none;
      }
      .fp3d-stage.fp3d-low .fp3d-dev-sense.fp3d-dev-on::after {
        opacity: 0.6;
        inset: -4px;
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::before,
        .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::after {
          animation: none;
          transform: none;
        }
        .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::before {
          display: none;
        }
        .fp3d-stage .fp3d-dev-sense.fp3d-dev-on::after {
          opacity: 0.6;
          inset: -4px;
        }
      }
      .fp3d-dev-na {
        opacity: 0.45;
      }
      .fp3d-dev-dim {
        opacity: 0.35;
      }
      .fp3d-dev[hidden],
      .fp3d-pin[hidden] {
        display: none;
      }
      .fp3d-pin-active {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
        border-color: transparent;
        box-shadow: 0 0 18px color-mix(in srgb, var(--fp3d-accent) 45%, transparent);
      }
      .fp3d-stats b {
        color: var(--fp3d-accent);
        font-weight: 700;
      }
      /* zoom and pan buttons (#297), centred on the right edge like the editor plan's; left of the stage when the controls are on the right */
      .fp3d-vnav {
        position: absolute;
        z-index: 2;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
      }
      .fp3d-side-right .fp3d-vnav {
        right: auto;
        left: 10px;
      }
      .fp3d-stats {
        padding: 4px 9px;
        border-radius: 8px;
        background: var(--fp3d-chrome);
        position: absolute;
        right: 10px;
        bottom: calc(8px + var(--fp3d-bottom-inset, 0px));
        font-size: 11.5px;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
        pointer-events: none;
        /* the buttons (search, hide, star) fill the corner on the controls' side: the line keeps clear of them and wraps (#241) */
        max-width: calc(100% - 126px);
        text-align: right;
        text-wrap: balance;
      }
      .fp3d-side-right .fp3d-stats {
        right: 116px;
      }
      /* phones (#93): Walk as a 44 px symbol that stays above the energy cards; 44 px touch targets */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-stage {
          --fp3d-walk-w: 44px;
        }
        .fp3d-walk-btn {
          z-index: 5;
          width: 44px;
          height: 44px;
          padding: 0;
          justify-content: center;
        }
        .fp3d-walk-label {
          display: none;
        }
        .fp3d-thumbs-fold,
        .fp3d-find-btn,
        .fp3d-central-btn,
        .fp3d-eye {
          width: 44px;
          height: 44px;
        }
        /* a card's star and eye */
        .fp3d-eye {
          left: 62px;
          bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
          border: 0;
          border-radius: 14px;
          background: var(--fp3d-chrome);
          box-shadow: var(--fp3d-shadow);
        }
        .fp3d-eye-clean {
          left: 12px;
        }
        .fp3d-central-btn {
          left: 12px;
          bottom: calc(62px + var(--fp3d-bottom-inset, 0px));
          border-radius: 14px;
        }
        .fp3d-central {
          bottom: calc(104px + var(--fp3d-bottom-inset, 0px));
        }
        .fp3d-side-right :is(.fp3d-central-btn, .fp3d-eye-clean) {
          left: auto;
          right: 12px;
        }
        .fp3d-side-right .fp3d-eye {
          left: auto;
          right: 62px;
        }
        .fp3d-thumbs-compact .fp3d-thumb,
        .fp3d-thumb-house {
          min-height: 44px;
        }
      }
      /* touch targets of the viewer's small controls: 44 px (#181) */
      @media (pointer: coarse) {
        .fp3d-info-x,
        .fp3d-eye,
        .fp3d-sheet-x,
        .fp3d-person,
        .fp3d-thumbs-fold,
        .fp3d-find-btn,
        .fp3d-central-btn,
        .fp3d-holo-media-controls button {
          min-width: 44px;
          min-height: 44px;
        }
        .fp3d-walk-btn,
        .fp3d-sheet-chip,
        .fp3d-sheet-input {
          min-height: 44px;
        }
      }
    `,
  ];
}

defineElement("h3d-view3d", Fp3dView3d);

/** Which icon stays where two would cover each other (#756): a sensor that reports, then what is open or unlocked. */
const urgency = (id: string): number => (id.startsWith("binary_sensor.") ? 3 : /^(lock|cover)[.]/.test(id) ? 2 : 1);

/** Power as "850 W" or "1,2 kW". */
/** A water_heater entity on a pack's heater: "Eco · 48 °C" and whether it is on (not off or gone), #645. */
export function waterHeaterText(hass: HomeAssistant, st: HassEntity): { text: string; on: boolean } {
  const t = st.attributes.current_temperature;
  const temp = typeof t === "number" && Number.isFinite(t) ? `${formatNumber(hass, Math.round(t))} °C` : "";
  const on = !["off", "unavailable", "unknown"].includes(st.state);
  return { text: [stateText(hass, st), temp].filter(Boolean).join(" · "), on };
}

/** Marker height above furniture: in front of a screen, above wall units, else just above the top. */
/** "#rrggbb" as a glow colour (0..1 per channel), or null when it is none (#289). */
function activeGlow(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : null;
}

/** A running washer or dryer: a ring of light round its round door (#516); a dishwasher: its front. */
function runGlow(type: string): ScreenState {
  const color: [number, number, number] = [0.3, 0.85, 1];
  return itemKind(type) !== "dishwasher" ? { color, level: 0.8, faces: [{ part: "drum", color, level: 0.8 }] } : { color, level: 0.8 };
}

/** Furniture nobody asks to see by voice (the floor itself, holes, helpers). */
const UNSPOKEN = new Set(["rug", "stairwell", "grid_point", "worktop"]);

function markerHeight(f: Furniture): number {
  if (f.type === "tv_board") return f.h + 0.9;
  // wall TV and wall cabinet: above the item (their height above the floor comes from mountBase)
  if (f.type === "tv_wall" || f.type === "kitchen_wall" || f.type === "neon_sign") return f.h + 0.25;
  return f.h + 0.35;
}

/** Module cards that show their minor values on a narrow card (a list of module ids, kept on this device). */
const MODULE_FULL_KEY = "home3d.module_full";

function readModuleFull(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MODULE_FULL_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
