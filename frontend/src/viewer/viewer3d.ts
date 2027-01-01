// 3D view (separate bundle, loaded on demand). Renders only when something changes.
//
// Floors are shown in three levels: the whole house (floors pulled apart or stacked), one floor
// (floors above fly up and fade out, floors below stay as a dim reference) and one room (camera
// flight into it). Each floor is a group with its own materials so its height and opacity can be
// animated independently.

import type { HealthBadge } from "./health-badge.ts";
import { dropLabel, labelIn, moveLabel } from "./label-box.ts";
import { rackDrawOf, type RackDraw } from "../rack-elevation.ts";
import { RACK_STATUS_COLOURS, slotEntities, type RackStatus } from "../rack-links.ts";
import { rackContents, rackTapSlot, type RackSlot } from "../rack.ts";
import { rackLayout, readRackFrame } from "../rack-frame.ts";
import { coneLook, coneMaterial, fadeLight, lightOnSurfaces } from "./cone-material.ts";
import {
  AdditiveBlending,
  CustomBlending,
  NormalBlending,
  OneFactor,
  OneMinusSrcColorFactor,
  RingGeometry,
  FogExp2,
  CircleGeometry,
  Box3,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  BackSide,
  DoubleSide,
  FrontSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MultiplyBlending,
  OrthographicCamera,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
  BufferAttribute,
  Float32BufferAttribute,
  Uint32BufferAttribute,
  DataTexture,
  LinearFilter,
  RGBAFormat,
  DynamicDrawUsage,
  BufferGeometry as Geometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type BufferGeometry,
  type Camera,
  type Material,
  type Object3D,
} from "three";
import type { Building, Floor, Furniture, Room, StartView, Vec2 } from "../model.ts";
import type { HeatField } from "../heat-field.ts";
import type { FloorHeatState } from "../room-effects.ts";
import type { FloorWarmth } from "./floor-warmth.ts";
import { lampWall, bodiless } from "./hangs.ts";
import { itemHit, type ItemHit } from "./item-hit.ts";
import { fadeUnlit, UP_THERE, LINEN_SHADE, litShade, ownShade, PLAIN_SHADE, markUndersides, recolorLamps, SHADE_SENTINEL, shadeFactors, unlitOwn, unlitShade } from "./lamp-colors.ts";
import type { QuietEl, QuietLayer } from "./quiet-pins.ts";
import { SpotMark, type SpotThing } from "./spot-mark.ts";
import type { RoomPin, RoomPlaces } from "../room-pins.ts";
import { BODY_FONT, clearLabels, pinSize, roomRank, textWidth, type LabelBox } from "./label-clear.ts";
import { bestAngle, framePoints, freePart, plotPoints, type Angle, type Insets, type P3, type Part } from "./fit.ts";
import { dressFocus, type FieldRoom, makeFocusUniforms, ofOpenings, RoomField, screenColour, type QuietLook } from "./focus.ts";
import { growRing, soundRings } from "./sound-rings.ts";
import { frontDistance, frontWalls, wallsOf } from "./room-ground.ts";
import { roomCaps } from "./room-caps.ts";
import { isHole, centroid, GANG_TYPES, groundLevel, labelPoint, mainPart, outdoorZones, partsOf, pointInPolygon, openingStyle, setTerrain, WALL_LAMP_Y, zonesOf } from "../model.ts";
import { placeWallPlate } from "../geometry/walls.ts";
import { buildEarth } from "./earth.ts";
import { clampIntoRoom } from "../geometry/snap.ts";
import { NEIGHBOUR_SNAP, snapToNeighbours } from "../geometry/snap.ts";
import { alignLines, halfSize, itemBox, snapPoint, SNAP_GUIDE_PX, type AlignLines, type Box } from "../geometry/snap-guides.ts";
import { activeSections, dormerRise, hangsFrom, roofRider, roofUnderOf, sectionAbove, sectionCutsBelow } from "../roof-sections.ts";
import { itemNear } from "./item-near.ts";
import { buildFloorGeometry, buildRackGear, floorGeometrySteps, keepFurnitureOf, primeStoredPieces, roomTopColor, SLAB, stairHoleParts, takeCollected, wallFoot, type FloorGeometry, type RackGearAt, type RoomTop } from "./build.ts";
import { idleClock, nextTask, pageClock, runSliced, SLICE_MS, type SliceJob } from "./slices.ts";
import { openStore, readFloor, writeFloor, type StoredFloor } from "./piece-store.ts";
import { compileAhead, compileInSlices, firstUsers, type Dress } from "./warm.ts";
import { rackDetailWanted } from "./rack-lod.ts";
import { BASE_FOV, ease as easeFlight, lookFov, OrbitControls, type OrbitView, type Push } from "./controls.ts";
import { ALL_THERE, HANGS_ON, hasFaint, makeFoldable, NO_UPSTAIRS, type FoldMasks } from "./fold.ts";
import { layersIn, NeonGlassLayers, neonGlass, neonGlassMaterial, plainGlass } from "./neon-glass.ts";
import { FLOOR_DEPTH, NEAR_PLANE, nearPlane } from "./depth.ts";
import { CameraProjections, PROJECTION_LAYER, type ProjectionSurface, type ProjectorPose } from "./projection.ts";
import type { RoleColours } from "../colour-roles.ts";
import type { RoleMaterials } from "../role-materials.ts";
import { MIN_SIZE, packGlowCentre, pushAwning, pushCameraModel, pushPackGlow, pushPackRobot, pushRobotShadow, chosenShade, packShadeColor, pushPackLamp, pushPackMotion, screenRect, screenPictureSize, pushFridgeDoors, pushFurniture, pushRackLeds, setLightLook, hasOwnColours, furnitureLook, setShellDetail } from "./furniture.ts";
import { pushPipeTube, type PipeTube } from "./pipes.ts";
import { LiveParts } from "./live-view.ts";
import type { FxExtra, LiveFx } from "./fx-view.ts";
import type { SurfaceFx } from "./surface-fx.ts";
import type { FlowCables } from "./flow-cables.ts";
import type { CableLine } from "./flow-style.ts";
import type { SourceMix } from "../power-tree.ts";
import { usesSurfacePatterns } from "../surface-materials.ts";
import { spinEase, type FxSpec } from "../live-fx.ts";
import type { GlowTint } from "../live-parts.ts";

/** three.js classes lent to the fun packs' bundle (so it carries no copy of three.js). */
// run 26 speed: RingGeometry, CircleGeometry and BufferAttribute for the live effects (fx-view.ts, a lazy chunk of the main bundle)
export const funLib = { Group, Mesh, MeshBasicMaterial, CanvasTexture, Color, PlaneGeometry, BufferGeometry: Geometry, Float32BufferAttribute, BufferAttribute, RingGeometry, CircleGeometry, DoubleSide, AdditiveBlending, RepeatWrapping, ShaderMaterial, Vector2, Vector3 };

export type { PipeTube };
import { heatFront, groundUnder, isCooktopZone, keepsLightOut, mountBase, neighbourPieces, packItem, packMotion, packsVersion, setPacks, setPlanRecipes, type FurniturePack, type PlanRecipe } from "../packs.ts";
import { withVehicles } from "../parking.ts";
import { itemKind } from "../item-kind.ts";
import { BIN_GLIDE_MS, binGlides, cueDashes, glidePos, type BinGlide } from "./bin-move.ts";
import { floorKeys } from "./floor-keys.ts";
import { RebuildBatch } from "./rebuild-batch.ts";
import { buildOrder, liesUnder, looksDown } from "./floor-order.ts";
import { buildRoof, dormerOpenings, type RoofGeometry, type RoofWindowState } from "./roof.ts";
import { SunFx, shadowWanted } from "./sun-fx.ts";
import { boxEdgeOnScreen, outlineBox, SkyLayer, skyMode } from "./sky.ts";
import { FlyInLayer } from "./fly-in.ts";
import { realSkyShown } from "../backdrop.ts";
import { Realism } from "./realism.ts";
import { OwnModels } from "./own-models.ts";
import { watchContext } from "./context-loss.ts";
import { keepRender } from "./keep-render.ts";
import { deviceTier, shadowPlan, type ShadowPlan } from "../realistic.ts";
import { houseShadow, neighbourShadows, shadowBox } from "./sun-shadow.ts";
import { hiddenBuildings, placedSurroundings, surroundFloorId, surroundKey, type PlacedSurroundings } from "../surroundings.ts";
import { flatBlock, flatDrop, flatReach } from "../flat-home.ts";
import { flatMesh, type FlatMesh } from "./flat-block.ts";
import { DEEPEST, surroundingsGeometry } from "./surroundings.ts";
import { sunArcStretch, type SunHeight, type SunPath } from "../sun-path.ts";
import { GROUND, groundFace, groundFloor, roofFaces, roofWindowRoom, wallFaces, windowPlane } from "../solar.ts";
import { FestiveRoof } from "./festive-roof.ts";
import { snowHoles } from "./snow.ts";
import type { RoofLightsMode } from "../winter.ts";
import { buildSolarLive, solarLiveMaterial, writeSolarLevels, type SolarLive } from "./solar-live.ts";
import { buildPools, disposePools, type PoolPiece } from "./pool-water.ts";
import { accentOnUniform, accentUniform, applyStyleUniforms, floorLevelUniform, makeStyleUniforms, makeZoomUniforms, parseAccent, lineBlending, STYLE_LOOK, themed, themeIndex, ZOOM_ATTRIBUTE, zoomKey, zoomPattern, type Theme, type ThemeUniform } from "./theme.ts";
import { applyZoomStyle, ensureZoomColors, pairColors, pairRoomColors, writeZoomLevel, writeZoomMask, zoomGlide, zoomTarget, zoomUsable, type ZoomScope } from "./zoom-style.ts";
import { styleById, type StyleDef } from "../looks.ts";
import { darkLook } from "../look-surface.ts";
import { hasWallColours, paletteKey, setNaturalPalette, setTrueColours, setWallTints, WALL_TINT } from "./palette.ts";

export type { Theme } from "./theme.ts";
import { ALWAYS, DEG, GeoBuffer, HUNG_UP_SMALL, LineBuffer, pushPrism, pushRings, softHalo, triangulate } from "./geo.ts";
import { floorsToSlice } from "./edit-slices.ts";
import type { Carry, EditHook } from "./edit-hook.ts";
import { buildLightSurface, lightSurfaceSteps, coneShares, relight, roomIndexAt, type GlowCache, type LightKind, type LightSource, type LightSurface, zoneOf, UNSEEN } from "./lighting.ts";
import { outlineOfHead, rectInside } from "../geometry/window-shape.ts";
import { meanHeight } from "./shaped-window.ts";
import { jointMaterial } from "./tile-joints.ts";
import { blindOpen, buildOpeningParts, CLOSED, coverWith, type OpeningState } from "./openings.ts";
import { circlePath, cleaningPath, crossesOutline, freeWay, roundTrip, stepRobot, type RobotInfo, type RobotMotion } from "./robot.ts";
import { decorDelay, lowEndDevice, nextSlowStep, petDelay, readSlow, SLOW_KEY, SLOW_RATIO, SLOW_SAMPLES, SLOW_WARMUP_MS, slowFrames, softwareGpu, TurnPixels, type SlowStep } from "./pace.ts";
import type { RestKit } from "./rest-pace.ts";
import { flowSpeed } from "./flow-style.ts";
import { HALO_SIZE, haloSize } from "./halo-size.ts";
import { plotBox, refitOnResize, showsAll, startViewRadius, stillFitted, type FitMargin, type FitView } from "./fit.ts";
import { formatTime, type TimeStyle } from "../time-text.ts";
import { sameTap } from "../room-tap.ts";
import { roofShows, type RoofOpens } from "../roof-opens.ts";

/** The neighbourhood from the map in plan coordinates, worked out once per plan (#463: the shadow, the ground and the map share it). */
const placedMemo = new WeakMap<Building, PlacedSurroundings | null>();
let placedLast: { key: string; placed: PlacedSurroundings } | null = null;
function placedOnce(b: Building): PlacedSurroundings | null {
  if (placedMemo.has(b)) return placedMemo.get(b)!;
  // an edit of the house makes a new plan: the map in plan coordinates stays while the map, the north and the houses
  // the plan hides stay
  const s = b.settings.surroundings;
  let placed: PlacedSurroundings | null = null;
  if (s?.on) {
    const key = `${surroundKey(b)}|${b.settings.north ?? 0}|${[...hiddenBuildings(s, b)].join(".")}`;
    if (placedLast?.key !== key) placedLast = { key, placed: placedSurroundings(b)! };
    placed = placedLast.placed;
  }
  placedMemo.set(b, placed);
  return placed;
}

export type { RobotInfo } from "./robot.ts";

/** Colour of a robot's light by what it does. */
const ROBOT_LED: Record<RobotInfo["mode"], number> = { cleaning: 0x37e0ff, returning: 0xffb547, docked: 0x41c46b, idle: 0x5b7cff, error: 0xff3b4f };

export type { OpeningState } from "./openings.ts";

export type Quality = "auto" | "low" | "high";

/** A tap on a rack with gear in 3D (#119): the rack, and the slot of the gear under the tap (null: none). */
interface RackHit {
  id: string;
  slot: RackSlot | null;
  f: Furniture;
}
export type WallMode = "auto" | "cut";

export interface ViewerOptions {
  quality?: Quality;
  /** Pull floors apart in the house view (default true). */
  explode?: boolean;
  onRoomTap?: (floorId: string, roomId: string | null) => void;
  onFloorTap?: (floorId: string) => void;
  /** The zoom style's blend for the parts outside the canvas (the stage's background): 0 … 1, and the zoom style (#456). */
  onZoom?: (m: number, style: StyleDef | null) => void;
  onBack?: () => void;
  /** Short tap on a device marker. */
  onDeviceTap?: (entityId: string, x: number, y: number) => void;
  /** Double tap on a room of the opened floor (without it, a double tap goes one level back). */
  onRoomDoubleTap?: (floorId: string, roomId: string) => void;
  /**
   * A tap on a rack with gear (its furniture id, and how to draw its front view, #115): in the 2D plan, and in 3D
   * where `slot` is the gear under the tap (#119; null: the rack itself).
   */
  onRackTap?: (furnitureId: string, draw: RackDraw, slot?: string | null) => void;
  /** Long press on a device marker. */
  onDeviceHold?: (entityId: string, x: number, y: number) => void;
  /** The device under a resting mouse (a camera drawn as a model has no pin to hover, #284); null: none any more. */
  onDeviceHover?: (entityId: string | null, x: number, y: number) => void;
  /** The camera has come to a saved view, or has left it (`savedAt`). */
  onSaved?: () => void;
  /** A double tap on a device or item: true when it had an own double-tap action (#6), else the view goes back. */
  onDeviceDoubleTap?: (entityId: string, x: number, y: number) => boolean;
  /**
   * Vertical swipe on a device (dim a lamp, move a blind): "start" returns whether the device takes
   * it; "move" reports the distance from the start (pixels, down positive).
   */
  onDeviceSwipe?: (entityId: string, phase: "start" | "move" | "end", dy: number, x: number, y: number) => boolean | void;
  /** Furnishing in 3D: a device was selected (null: none) or dragged to a new place. */
  onDeviceSelect?: (entityId: string | null) => void;
  onDeviceMove?: (entityId: string, x: number, z: number) => void;
  /** Furnishing in 3D: an item was selected (null: none) or dragged to a new place. */
  onFurnitureSelect?: (furnitureId: string | null) => void;
  onFurnitureMove?: (furnitureId: string, x: number, z: number, free?: boolean) => void;
  onStats?: (stats: ViewerStats) => void;
  /** "Auto" changed the level by itself: the device turned the view too slowly. */
  onLevel?: (low: boolean) => void;
  /** Text for the floor labels in the house view, e.g. "5 rooms". */
  floorInfo?: (floor: Floor) => string;
}

/** A device shown in the 3D view (prepared by the main bundle from placements and states). */
export interface DeviceMarker {
  /** entity_id */
  id: string;
  /** A small label under the pin (the device's own name, #156); empty = none. */
  caption?: string;
  /** The device's own name from the plan (the card option marker_names shows it as caption). */
  ownName?: string;
  /** The own name is shown under the pin (per device). */
  showName?: boolean;
  floorId: string;
  roomId: string | null;
  x: number;
  z: number;
  /** Height above the floor. */
  y: number;
  /** The middle of the thing itself (m over its floor): there its ring stands while it has no pin. */
  mid?: number;
  /** Inline SVG markup of the icon. */
  icon: string;
  name: string;
  /** Short state text, e.g. "60 %" or "21,5 °C". */
  text: string;
  active: boolean;
  /** A motion, occupancy or presence sensor: while active its pin sends out waves instead of glowing like a lamp (#648). */
  sense?: boolean;
  /** A safety sensor that has gone off (water, smoke, gas): its pin is red. */
  danger?: boolean;
  /** The text shows on the floor as well (a marker set to "always"); otherwise only in its room or while active. */
  full?: boolean;
  unavailable: boolean;
  /** Light cone on the floor for lights that are on. */
  glow: { color: [number, number, number]; level: number } | null;
  /** Power drawn (W) when the device reports it. */
  power?: number | null;
  /** Lights: lamp model drawn at the device position. */
  lamp?: LampModel | null;
  /** Lamp: turn around y (degrees), size (w, d, h) and height of what it stands on. */
  /** A mirrored lamp furniture (its pack model is drawn mirrored). */
  mirror?: boolean;
  /** A pack lamp's own role colours (#12). */
  colors?: RoleColours | null;
  /** Its material per role (#40), shown in the realistic look. */
  materials?: RoleMaterials | null;
  rotation?: number;
  size?: [number, number, number];
  base?: number;
  /** A spot or downlight lowered by hand: the height it hangs from instead of the ceiling (#311). */
  top?: number;
  /** LED strip: roll about its length (degrees) and standing upright (its length runs up from the base). */
  roll?: number;
  upright?: boolean;
  /** LED strip: rising along its length (degrees; D539). */
  rise?: number;
  /** Ceiling fan: how fast its blades turn (0–1; D606), negative while it runs in reverse (#622). */
  fanSpeed?: number;
  /** Show the HTML marker (false: the 3D object alone stands for the device). */
  pin?: boolean;
  /** On a floor with many devices (#756, quiet-pins.ts): it asks for a look, and how much; 0: it may join its room's number. */
  busy?: number;
  /** The room or garden area it stands in, and its part there while that is open (#802, room-show.ts): 0 = quiet, shown with all of them; 1 and more = it shows; undefined = it has none. */
  zone?: string | null;
  matter?: number;
  /** A placed device fixed against moving. */
  fixed?: boolean;
  /** The marker setting of its placement or furniture item (undefined = automatic). */
  show?: "always" | "no_power" | "never";
  /** The 3D lamp can be tapped (it has an entity). */
  pickable?: boolean;
  /** Furniture item this lamp is (for moving it in 3D). */
  furnitureId?: string;
  /** Lamp from a furniture pack (its type): drawn from the pack's parts. */
  pack?: string | null;
  /** Height its light comes from (pack lamps). */
  lightY?: number;
  /** A colour effect runs (colour loop …): the colour is animated in 3D. */
  effect?: boolean;
  /** Pendant shape: shade (default), globe, cone or drum. */
  variant?: string | null;
  /** Formatted power, e.g. "85 W". */
  powerText?: string;
  /** A camera drawn in 3D (wall or ceiling); it turns red while it sees motion. */
  model?: "camera_wall" | "camera_ceiling";
  /** A camera shown by a furniture item of its own (#779): its built-in model is not drawn (the look-through stays). */
  ownLook?: boolean;
  /** A UniFi Protect camera of a known model: the pack item drawn instead of the built-in camera (#273). */
  camPack?: string;
  /** Camera: saw motion within the hold time (⚙ effects), drawn red. */
  motion?: boolean;
  /** A smoke, CO or gas alarm that has gone off: a small one at the ceiling is drawn, in red (#869). */
  alarm?: boolean;
  /** Camera: opening angle (degrees) and reach (m) of its field of view, for its projected picture; default 90° / 4.5 m (dome: 360° / 3 m). */
  fov?: number;
  reach?: number;
  /** Camera: degrees below the horizon it looks (for the look through it). */
  tilt?: number;
  /** Device health layer (#619): a badge on the pin; the pin shows on the whole house too. */
  health?: HealthBadge;
  /** The badge in words, for the pin's label (screen readers), and its symbol (SVG markup, from the layer's chunk). */
  healthText?: string;
  healthSvg?: string;
}


export type FloorStack = "dim" | "stacked" | "single";

/** A spot of the motion trail: where motion was reported, with an age from 0 (new) to 1 (old). */
/** A "take me out" cue (#142): from a bin (its edge `skip` m out) to its kerb spot, in the bin's glow colour. */
export interface BinCue {
  floorId: string;
  from: Vec2;
  to: Vec2;
  skip: number;
  color: string;
}

export interface TrailSpot {
  floorId: string;
  x: number;
  z: number;
  age: number;
}

export type LampModel = "ceiling" | "downlight" | "spot" | "panel" | "pendant" | "fan" | "floor" | "uplight" | "table" | "wall" | "strip" | "bollard" | "garden";

/** Piece of energy cable (floor-local coordinates); the flow runs from a to b. */
/** A ray from the camera through the pointer, in building coordinates (heights above the ground). */
export interface SurfaceRay {
  o: [number, number, number];
  d: [number, number, number];
}

/** Grab and move things on surfaces with rays: start says whether something was grabbed. */
export interface SurfaceGrab {
  start(ray: SurfaceRay): boolean;
  move(ray: SurfaceRay): void;
  end(): void;
}

export interface FlowPiece {
  floorId: string;
  a: [number, number, number];
  b: [number, number, number];
  /** Cable length from the source to a (m), so stripes continue along the path. */
  dist: number;
  power: number;
  color: [number, number, number];
  /** Width against a cable's (1; a module's pipe may be wider). */
  width?: number;
  /** A cable of the power flow (#871): where its power comes from. Its own layer draws it (flow-cables.ts); the lines without it glow as a module's. */
  mix?: SourceMix;
  /** Its place beside other cables, whether it joins two boards, where it fades and where it goes on on another floor (flow-cables.ts). */
  oa?: readonly [number, number];
  ob?: readonly [number, number];
  feed?: boolean;
  sa?: number;
  sb?: number;
  ja?: { floorId: string; y: number };
  jb?: { floorId: string; y: number };
  /** A module's pipe: solid in its colour with a dark edge (readable on bright floors), a soft light running along it. */
  pipe?: boolean;
  /** Shown only in the house view (hidden while a floor is opened). */
  house?: boolean;
  /** Shown only while a floor is opened (hidden in the house view). */
  floor?: boolean;
}

/** A see-through surface over an area of a floor (floor coordinates): a module's tint on a room, soil under a lawn. */
export interface PatchPiece {
  floorId: string;
  points: [number, number][];
  y: number;
  color: [number, number, number];
  opacity: number;
  /** Adds light instead of tinting (a heated floor glowing warm). */
  glow?: boolean;
}

/** A lit TV or monitor screen: colour of the running app and brightness (0..1). */
/** Klang & Kino: a speaker or media player in the house – rings pulse around it while it plays, group members are joined by a line. */
export interface SoundSource {
  id: string;
  floorId: string;
  x: number;
  z: number;
  /** 0 = silent; the ring strength (volume) while playing. */
  level: number;
  playing: boolean;
  /** Entity ids of the players grouped with this one (Sonos, HA media groups). */
  members: string[];
}

export interface ScreenState {
  /** Light the item's glowing pack parts too (a smart speaker's ring while it plays). */
  ring?: boolean;
  color: [number, number, number];
  level: number;
  /** Picture of what is running (app icon or cover art from the media player), if any. */
  picture?: string | null;
  /** No glow frame around the screen (a logo from a picture rule stands on its own). */
  plain?: boolean;
  /** A colour of its temperature (a radiator, a hot-water cylinder, #10): the 2D plan fills the item with it. */
  shade?: boolean;
  /** Furniture with a state: glowing faces on top of the item instead of a screen – the whole top, or a half of it. */
  // (see also SoundSource below)
  // "gang": one rocker or socket of a wall switch or socket (`index` of `of`)
  // "charge": one of a battery's four charge bars (`index` of `of`, bottom up, #282)
  // "progress": a ring on the top filled to `fill` (a 3D printer's print, #11); "chamber": the pack's glow parts
  faces?: { part: "all" | "left" | "right" | "top" | "bottom" | "band" | "cabin" | "lights" | "burners" | "lid" | "beacon" | "gang" | "drum" | "apring" | "strata" | "progress" | "chamber" | "charge"; color: [number, number, number]; level: number; index?: number; of?: number; accent?: boolean; top?: [number, number, number]; fill?: number; width?: number }[];
}

/** Position of the sun (from sun.sun): degrees above the horizon and clockwise from north. */
export interface SunState {
  elevation: number;
  azimuth: number;
}

/** Weather outside (each 0…1) and the sky colour behind the house (for fog). */
export interface WeatherView {
  rain: number;
  snow: number;
  fog: number;
  cloud: number;
  wind: number;
  sky: [number, number, number];
  /** Whether the sun or moon disc shows. */
  disc?: boolean;
}

export interface PersonPin {
  id: string;
  name: string;
  initials: string;
  picture: string | null;
  floorId: string;
  roomId: string;
  x: number;
  z: number;
  /** Ring colour of the person (default pink). */
  color?: string;
  /** Entity whose details a tap opens (the locating sensor: room, certainty, since when). */
  entity?: string;
  /** A thing (keys, a phone without a person): a small pin even when people stand as figures. */
  thing?: boolean;
  /** Short name under the pin (located people), none without. */
  tag?: string;
}

export interface ViewerStats {
  /** Frames per second while something moves; 0 at rest (nothing is drawn then). */
  fps: number;
  /** What keeps the picture moving: camera, floors, openings, flash, roof, flow, effect, robot, orbit, tint. */
  busy: string[];
  /** Slowest frame of the last measuring window (ms). */
  worstMs: number;
  calls: number;
  triangles: number;
  /** The low quality level is active (tablet). */
  low: boolean;
  pixelRatio: number;
  /** The WebGL renderer's name (read once; only its rough class leaves the browser, with opt-in reports). */
  gpu: string | null;
}

/** The stock neon cyan (a light switch glows in it without an accent colour of the user). */
const ACCENT_STOCK: [number, number, number] = [0.22, 0.88, 1];
/** Extra gap between floors in the pulled-apart house view (metres). */
const EXPLODE_GAP = 2.4;
/**
 * How far the roof lifts off the top floor while the floors are pulled apart: the same gap as between the
 * floors, so a loft under the roof can be seen into like the floors below it.
 */
const ROOF_GAP = EXPLODE_GAP;
/** Pulled apart, the roof's eaves stay at least this far above the top of the floor it rides on (#480, NeonPlan 3D 3.5.0). */
const ROOF_CLEAR = 0.3;
/** From this size on a floating card's text (14 px) has the 12 px one can read. */
const CARD_READABLE = 12 / 14;
/** How much of the free part of the window the house fills (#807). */
const FIT_FILL = { x: 0.92, y: 0.94 } as const;
/** How long the light takes to come to an opened room and to leave it (ms): a little less than the camera. */
const FOCUS_MS = 560;
/** … and the walls of an open room, from one side of it to the next. */
const TURN_MS = 240;
/** Opacity of the floors below the selected one. */
const BELOW_OPACITY = 0.22;
/** Time constant of the floor animation (ms); about 700 ms until settled. */
/** The roof's opacity when fully shown (a touch of see-through); it then sits right on its walls. */
const ROOF_OPACITY = 0.94;
/** What is left of it while the power flow shows. */
const FLOW_ROOF = 0.4;
/** How much of the surfaces and of their lines is left then: more than around an open room, for they say where a cable ends. */
const FLOW_KEEP = 0.55;
const FLOW_EDGE = 0.8;
/** The light of the working solar panels then: seen, and not brighter than the cables. */
const FLOW_PANELS = 0.5;
/** The same on real materials: a haze over them hides more than it helps. */
const FLOW_REAL = { keep: 0.8, colour: 0.7 };
const ROOM_EDGE = 0.1;
/** No room at all, for the quiet around an open one: everything is far from it. */
const NOWHERE: FieldRoom = { ground: { parts: [], walls: [] }, front: 0 };
const FLOOR_TAU = 140;
/** How far beside a floor opening a lamp above still shines down through it (m). */
const REACH_DOWN = 1.5;

/** Distance from a point to the edges of a ring (plan coordinates). */
function distanceToRing(x: number, z: number, ring: readonly [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    const ex = bx - ax;
    const ez = bz - az;
    const l2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
    best = Math.min(best, Math.hypot(x - (ax + ex * t), z - (az + ez * t)));
  }
  return best;
}
/** Grid cells across the ground texture. */
const GROUND_CELLS = 32;
/** Press duration that counts as a long press (ms). */
const HOLD_MS = 500;
/** A frame asked for and not drawn after this long is asked for again (a lost requestAnimationFrame froze the view). */
const FRAME_LOST_MS = 500;
/** Time constant of window and blind movements (ms). */
const OPENING_TAU = 160;
/** Frame interval while only the energy flow moves (ms): about 30 frames per second. */
const FLOW_FRAME_MS = 33;
/** Cable core and the soft glow around it (m). */
// thin cables with a faint halo: the moving light dots show the flow, not the cable
const CABLE_WIDTH = 0.028;
/** A module's pipe: the core's width (times the line's width) and its dark edge on either side (m). */
const PIPE_CORE = 0.026;
const PIPE_EDGE = 0.012;
const CABLE_HALO = 0.09;
const LAMP_BODY = 0x2a3a60;
const FAN_BLADE = 0x22314f;
const FAN_BLADE_TOP = 0x2f4170;
/** Lamps that hang from the ceiling (hidden in the cut view). */
/** LED strips mounted below this height (metres) light upwards instead of down. */
const LOW_STRIP = 1.0;
const HANGING = new Set<LampModel>(["ceiling", "downlight", "spot", "panel", "pendant", "fan", "strip"]);
const FLASH_MS = 450;
const EFFECT_MS = 125;
/** Tablet level: light and sun follow a moving door or blind about 5 times a second (ms). */
const LOW_LIGHT_MS = 200;
/** Turns of the colour wheel per second while a colour effect runs. */
const EFFECT_SPEED = 0.08;
const LAMP_SIZE: Record<LampModel, [number, number, number]> = {
  ceiling: [0.4, 0.4, 0.08],
  downlight: [0.1, 0.1, 0.02],
  spot: [0.1, 0.1, 0.14],
  panel: [0.6, 0.6, 0.03],
  uplight: [0.35, 0.35, 1.8],
  bollard: [0.16, 0.16, 0.8],
  garden: [0.12, 0.12, 0.3],
  pendant: [0.4, 0.4, 0.8],
  fan: [1.3, 1.3, 0.45],
  floor: [0.42, 0.42, 1.7],
  table: [0.26, 0.26, 0.45],
  wall: [0.22, 0.12, 0.2],
  strip: [2, 0.04, 0.03],
};

interface FloorMaterials {
  floor: MeshBasicMaterial;
  pattern: MeshBasicMaterial;
  wall: MeshBasicMaterial;
  glassWall: MeshBasicMaterial;
  /** The joints of tiled walls (#923); only on a floor that has some. */
  joints?: MeshBasicMaterial;
  shadow: MeshBasicMaterial;
  lines: LineBasicMaterial;
  glow: MeshBasicMaterial;
  frames: MeshBasicMaterial;
  glass: MeshBasicMaterial;
  blinds: MeshBasicMaterial;
  /** Pool water: see-through, so the basin shows below it. */
  water: MeshBasicMaterial;
  flow: MeshBasicMaterial;
  /** A module's solid pipes (not added light: they keep their colour on a bright floor). */
  pipeLine: MeshBasicMaterial;
  patch: MeshBasicMaterial;
  /** A module's surfaces that add light (a heated floor glowing warm). */
  patchGlow: MeshBasicMaterial;
  /** Energy: the living overlay of the solar fields on this floor (garden, walls). */
  solarLive: MeshBasicMaterial;
  lamps: MeshBasicMaterial;
  /** The items' glass in the neon look, one per floor (#612, neon-glass.ts). */
  itemGlass: MeshBasicMaterial;
  halos: PointsMaterial;
  cones: MeshBasicMaterial;
  screens: MeshBasicMaterial;
  /**
   * A 3D printer's progress ring (#425): its own colour, laid on the printer's top. Added light (the screens) turned
   * amber and green near white on a light top; this one covers what lies below, so they read as amber and green.
   */
  rings: MeshBasicMaterial;
  /** The earth around a floor below the ground (outer faces; from inside when the floor is open) and light wells. */
  earth: MeshBasicMaterial;
  earthWell: MeshBasicMaterial;
  earthLines: LineBasicMaterial;
}

/**
 * A rack's gear in 3D (#121): one geometry per rack, never part of the floor's. `slab` (one box per piece) is built with
 * the floor, `detail` (every part) only once the camera comes near; one of the two shows (rack-lod.ts).
 */
interface RackView {
  at: RackGearAt;
  /** The rack's centre in floor coordinates. */
  centre: Vector3;
  slab: [Mesh, LineSegments];
  detail: [Mesh, LineSegments] | null;
  near: boolean;
}

/** The view stands this long before the picture is sharp again. */
const SHARP_AGAIN_MS = 180;

interface Drawn {
  groupOrder: number;
  renderOrder: number;
  material: Material & { id?: number };
  z: number;
  id: number;
}

/** Solid things, one kind of material after the other over all floors: the graphics card changes its shader less often. */
function byShader(a: Drawn, b: Drawn): number {
  return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material.userData.fp3dKind ?? 0) - (b.material.userData.fp3dKind ?? 0) || (a.material.id ?? 0) - (b.material.id ?? 0) || a.z - b.z || a.id - b.id;
}

const drawCount = (g: BufferGeometry): number => g.index?.count ?? g.getAttribute("position")?.count ?? 0;

interface FloorView {
  /** The glass child meshes of the item meshes in the neon look (#612). */
  glassLayers: NeonGlassLayers;
  floor: Floor;
  /** What the floor was drawn from (floor-keys.ts, #131): a new plan with the same key keeps this view. */
  key: string;
  /** Position in the stack, ordered by elevation. */
  rank: number;
  group: Group;
  geo: FloorGeometry;
  floorMesh: Mesh;
  shadowMesh: Mesh;
  patternMesh: Mesh;
  /** Room lighting on floors and wall faces (see lighting.ts). */
  glowMesh: Mesh;
  lightSurface: LightSurface | null;
  /** Light zone per room index (rooms joined by "no wall" share one); null when every room is its own. */
  lightZones: number[] | null;
  framesMesh: Mesh;
  /** The walls once more, as glass; `faint`: something is drawn in that pass also while no wall is glass. */
  glassWalls: Mesh;
  faint: boolean;
  glassMesh: Mesh;
  blindsMesh: Mesh;
  flowMesh: Mesh;
  /** A module's solid pipes: always, those shown only in the house view, and those only on an opened floor. */
  pipeLineMesh: Mesh;
  pipeHouseMesh: Mesh;
  pipeFloorMesh: Mesh;
  pipeLineSig: string;
  /** The living solar overlay of this floor's fields, if it has any. */
  solarMesh: Mesh | null;
  solarLive: SolarLive | null;
  lampMesh: Mesh;
  /** The smooth heatmap lying on the room floors (#623): one mesh and one small texture, only while it is on. */
  heat?: { mesh: Mesh; texture: DataTexture; geo: BufferGeometry } | null;
  /** Sunlight falling through the windows onto the floor. */
  sunMesh: Mesh;
  sunSig: string;
  /** At night: the light of lit rooms falling out of their windows onto the ground in front. */
  spillMesh: Mesh;
  spillSig: string;
  /** Soft glow around lit lamps, and light cones under spots (quality "High"). */
  haloMesh: Points;
  coneMesh: Mesh;
  /** Motion trail on the floor (discs and ribbons). */
  trailMesh: Mesh;
  /** Doors of smart fridges (they swing open with their sensors). */
  fridgeMesh: Mesh;
  /** Status LEDs of linked rack gear (#119): built when the racks change, coloured in place on a status change. */
  rackLedMesh: Mesh;
  /** Racks with gear (#121): their gear as slabs, and in detail once the camera came near (updateRackDetail). */
  racks: RackView[];
  rackLedShape: string;
  rackLedColor: string;
  /** Triangle range of each LED, by "<rack id>/<slot id>". */
  rackLedRanges: Map<string, { start: number; end: number }>;
  /** Pool module: the pipes as tubes. */
  pipeMesh: Mesh;
  pipeSig: string;
  /** A module's see-through surfaces (see PatchPiece). */
  patchMesh: Mesh;
  patchGlowMesh: Mesh;
  patchSig: string;
  /** Triangle ranges of lamps (entity ids), furniture walls mesh and openings, for tapping. */
  lampTris: { id: string; start: number; end: number }[];
  /** The same lamp ranges, keyed by furniture id (for moving lamps). */
  lampFurnTris: { id: string; start: number; end: number }[];
  frameTris: { id: string; start: number; end: number }[];
  glassTris: { id: string; start: number; end: number }[];
  blindTris: { id: string; start: number; end: number }[];
  wallMesh: Mesh;
  screenMesh: Mesh;
  /** The 3D printers' progress rings (#425), drawn with the screens. */
  ringMesh: Mesh;
  screenSig: string;
  /** Klang & Kino: rings around playing speakers and lines between grouped ones (made when first needed). */
  soundGroup?: Group;
  /** Pool module: the living water and covers of the pools on this floor. */
  poolGroup?: Group;
  /** Pictures shown on lit screens, by furniture id. */
  screenPics: Map<string, { url: string; mesh: Mesh; texture: Texture | null }>;
  /** Content signatures: meshes are only rebuilt when these change. */
  flowLayout: string;
  glowSig: string;
  /** Lamp shapes (rebuilt when they change) and lamp colours (written into the mesh in place). */
  lampShapeSig: string;
  lampColorSig: string;
  /** Shade factor per lamp vertex (0 = body) and the triangle range of every lamp, by device id. */
  lampShade: Float32Array;
  lampRanges: Map<string, { start: number; end: number; wall: number }>;
  /** Room box and room labels with their centres, so labels are placed without recomputing them. */
  bbox: { x0: number; x1: number; z0: number; z1: number } | null;
  roomPins: { pin: HTMLButtonElement; room: Room; cx: number; cz: number }[];
  /** Size of the floor label, measured once per text (reading it every frame forces a layout). */
  labelSize: { w: number; h: number } | null;
  materials: FloorMaterials;
  /** Bit masks of the wall buckets that stand and that are drawn as glass (read by the fold shader). */
  mask: FoldMasks;
  /** Shown opening states (animated towards the targets set from Home Assistant). */
  openings: Map<string, OpeningState>;
  /** When the light of this floor followed its doors and blinds last (performance.now). */
  lightAt: number;
  /** Current and target height offset and opacity. */
  y: number;
  o: number;
  ty: number;
  to: number;
  appliedO: number;
  label: HTMLButtonElement;
}

/** A position attribute, as far as hiding items touches it. */
type PosAttr = { array: unknown; needsUpdate: boolean };

/** A camera that sees motion. */
const CAMERA_ALERT = new Color(0.95, 0.16, 0.2);

export function isLowEnd(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return lowEndDevice(navigator.userAgent, nav.deviceMemory, navigator.hardwareConcurrency);
}

/** The fairy lights twinkle this long after the last touch, then glow steadily. */
const TWINKLE_REST_MS = 60_000;

/** What "Auto" found out about this device while the view was turned; also kept here when storage is blocked. */
let slowStep: SlowStep | null = null;
function slowNow(): SlowStep {
  if (slowStep !== null) return slowStep;
  try {
    return (slowStep = readSlow(localStorage.getItem(SLOW_KEY), Date.now()));
  } catch {
    return (slowStep = 0);
  }
}
function keepSlow(step: SlowStep): void {
  slowStep = step;
  try {
    if (step) localStorage.setItem(SLOW_KEY, `${step}|${Date.now()}`);
    else localStorage.removeItem(SLOW_KEY);
  } catch {
    // nothing remembered: it is measured again next time
  }
}

/** A dormer's cheeks stay in the floor view when they start no higher than this above the floor (m). */
const CHEEK_FOOT = 0.6;

export class FloorplanViewer {
  private readonly host: HTMLElement;
  private readonly options: ViewerOptions;
  private renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(BASE_FOV, 1, NEAR_PLANE, 400);
  /** The field of view the camera glides to: the view's own, or a camera's while looking through it. */
  private fovTarget = BASE_FOV;
  private controls: OrbitControls;
  private readonly labels: HTMLDivElement;
  private readonly root = new Group();
  private readonly patternTexture: CanvasTexture;
  private readonly blindTexture: CanvasTexture;
  private openingTargets = new Map<string, OpeningState>();
  /** Smart fridge doors: how far each stands open (0…1) and where it is going. */
  private fridges = new Map<string, { l: number; r: number; tl: number; tr: number }>();
  private screens = new Map<string, ScreenState>();
  /** Entities behind furniture (TV, …) and openings (blind, contact), for tapping them in 3D. */
  private pickFurniture = new Map<string, string>();
  private pickOpenings = new Map<string, string>();
  /** Lamps flashing after a tap (entity id -> end time). */
  private flashes = new Map<string, number>();
  private flows: FlowPiece[] = [];
  private pipes: PipeTube[] = [];
  private patches: PatchPiece[] = [];
  /** Editor: things on surfaces (solar fields, roof windows) are grabbed and moved with a ray from the camera. */
  private surfaceGrab: SurfaceGrab | null = null;
  private surfaceDragging = false;
  /** Furnishing limited to these furniture types (the editor's energy tool); null = all. */
  private furnishTypes: ReadonlySet<string> | null = null;
  /** Live state of the roof windows (the roof is rebuilt when it changes). */
  private roofWindows = new Map<string, RoofWindowState>();
  private roofWindowsKey = "";
  /** The roof's parts as built last (the house's shadow lays them on the ground). */
  private roofGeos: RoofGeometry[] = [];
  /** The sun's arc in the sky and the house's shadow on the ground (built only when the sun has moved a little). */
  private sunFx = new SunFx();
  private sunPath: SunPath | null = null;
  /** How high the sun's way is drawn (#319): over the highest roof, higher, or as the real sun angle stands. */
  private sunHeight: SunHeight = "auto";
  private shadowSig = "";
  /** The GL context of the current renderer is gone (#163): no frames until it is back. */
  private contextLost = false;
  private contextNote: HTMLElement | null = null;
  private unwatchContext: (() => void) | null = null;
  private arcSig = "";
  private spillNight = "";
  /** N, E, S, W on the compass ring, in the user's language. */
  private compassLetters: [string, string, string, string] = ["N", "E", "S", "W"];
  /** 12 or 24 hour times for the sun ring's rise and set labels (#318). */
  private timeStyle: TimeStyle = { h12: false };
  /** Stripe phase per cable piece, kept when its speed changes so the stripes do not jump. */
  private flowPhase = new Map<string, { speed: number; offset: number }>();
  private readonly flowTime = { value: 0 };
  private readonly flowStart = performance.now();
  private flowActive = false;
  /** Klang & Kino: the sound sources and whether any plays (then the rings animate). */
  private sound: SoundSource[] = [];
  private pools: PoolPiece[] = [];
  /** A filter pump runs: the water moves (frames keep coming like for the energy flow). */
  private poolActive = false;
  private soundActive = false;
  private flowTimer: ReturnType<typeof setTimeout> | undefined;
  private persons: PersonPin[] = [];
  private readonly personPins = new Map<string, HTMLDivElement>();
  /** Where each person pin is drawn now: it glides to its room instead of jumping (floor id, x, z). */
  private readonly personAt = new Map<string, { floorId: string; x: number; z: number }>();
  /** Located people as a simple neon figure (default) or as a round pin. */
  private personLook: "figure" | "pin" = "figure";
  private readonly figures = new Map<string, Group>();
  private floorInfo = new Map<string, string>();
  /** Text behind the room names (the "values" heat mode: temperature, humidity, CO₂ per room). */
  private roomInfo = new Map<string, string>();
  /** Ground grid texture, made when the ground first shows (the tablet level never shows it). */
  private groundTexture: CanvasTexture | null = null;
  private devices: DeviceMarker[] = [];
  /** Device markers with the last written fields, so unchanged fields are not written again. */
  private readonly devicePins = new Map<string, { el: HTMLButtonElement; icon: string; text: string; watt: string; label: string; active: boolean; sense: boolean; danger: boolean; unavailable: boolean; glow: string; caption: string; health: string }>();
  private readonly ground: Mesh;
  private floors: FloorView[] = [];
  private building: Building | null = null;
  private floorId: string | null = null;
  private roomId: string | null = null;
  private wallMode: WallMode = "auto";
  private explode: boolean;
  private frame = 0;
  /** When `frame` was asked for: one that has not come after FRAME_LOST_MS is taken as lost (see invalidate). */
  private frameAskedAt = 0;
  private lastFrame = 0;
  private disposed = false;
  private readonly resizeObserver: ResizeObserver;
  private fpsFrames = 0;
  private worstFrame = 0;
  private lastStatsFrame = 0;
  private lowQuality = false;
  private glassTurn = 0;
  /** The plan the last frame showed, and when that was. */
  private drawnFor: Building | null = null;
  private drawnAt = 0;
  /** "Auto" on the full level: the frame times while the view is turned, until it is decided. */
  private slowWatch: { since: number; ms: number[] } | null = null;
  private turnPixels = new TurnPixels();
  /** The sharpness of the standing picture. */
  private fullRatio = 1;
  private builtAt = 0;
  private movedAt = -1e9;
  private sharpTimer?: ReturnType<typeof setTimeout>;
  /** When the camera last moved. */
  private turnedAt = -Infinity;
  private highQuality = false;
  /** Tablet level: when the view was last touched or something began to move (decorative animations rest 30 s later). */
  private lastWake = performance.now();
  /** The tints and selection last written into each floor's colours (applyHighlight skips floors that stay). */
  private highlighted = new WeakMap<object, string>();
  /** Scene rebuilds, once per batch of changes (#131). */
  private readonly rebuilds = new RebuildBatch((incremental) => {
    this.rebuild(incremental);
    // the trail and the bins' cues live in each floor's trail mesh: a rebuilt floor gets them again
    this.drawTrail();
    // a new home's floors come in slices (run 6 speed): the view fits once the first of them is there
    if (this.fitBuilt && this.floors.length) {
      this.fit(0);
      this.fitAll = this.pendingFloors.size > 0;
      this.fitBuilt = false;
    }
    this.invalidate();
  });
  /** A new home's floors still to build, one at a time (#131). */
  private pendingFloors = new Set<string>();
  private floorFrame = 0;
  /**
   * A new home's floors are modelled in short slices before they are built (run 6 speed): the open floor first, each
   * one's walls, items and light surface a few milliseconds at a time, so no task of the load takes long. `prepared`:
   * those done, by what they were modelled from (the floor's key); `prep`: the one being modelled.
   */
  private prepared = new Map<string, { key: string; geo: FloorGeometry }>();
  private prep: { floorId: string; key: string; job: SliceJob<FloorGeometry> } | null = null;
  /** The plan the roof was last built for. */
  private roofFor: Building | null = null;
  /** A new home's roof, modelled in the slices of its first floor (run 6 speed): buildRoofMesh takes it. */
  private roofPrepared: { b: Building; windowsKey: string; geos: ReturnType<typeof buildRoof> } | null = null;
  /** The shaders compiling in slices (run 6 speed), stopped when another compile starts. */
  private warmJob: { cancel(): void } | null = null;
  /** A look's shaders compiling in the background (#131): no frames until they are ready. */
  private warming: Promise<void> | null = null;
  /** A renderer of another quality compiling its shaders before it takes over (#131). */
  private nextRenderer: WebGLRenderer | null = null;
  /** Own colours are drawn for the light looks (setLightLook): the scene was built that way. */
  private lightLook = false;
  /** The first plan arrived: the view fits it once it is built (`fitAll`: again once its last floor is, #131). */
  private fitAll = false;
  /** The first plan arrived: the view fits it once it is built. */
  private fitBuilt = false;
  /** Per floor: its light surface as last built and what from (kept while rooms, walls and openings stay, #131). */
  /**
   * Set by the editor's 3D pane (#390): a floor an edit changed is modelled in slices before it is built, not in the
   * task of the edit. The House view builds it at once.
   */
  slicedEdits = false;
  private lightSurfaces = new Map<string, { key: string; surface: LightSurface; zonesSig?: string; zoned?: LightSurface }>();
  /** The light surface colours of each floor from its last relight (#389), kept over a rebuild of the floor (#390). */
  private glowCaches = new Map<string, GlowCache>();
  private decorWas = false;
  /** A frame asked for by a module's decoration (pets, ghost, fish), at the decorative pace. */
  private decorTimer: ReturnType<typeof setTimeout> | undefined;
  /** Seconds used for animated colour effects (advanced in steps while an effect runs). */
  private effectTime = 0;
  /** The frame was asked for by the effect timer or a room tint (shown in the statistics). */
  private effectTick = false;
  private tintTick = false;
  private effectTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly haloTexture: CanvasTexture;
  /** Roof over the top floor (house view only), its opacity and the camera distance of the house view. */
  /** The roof: one group with a part per floor it sits on (each part follows its floor). */
  private roof: {
    group: Group;
    /** low: the lowest point of the part's roof body above its base (the eaves); cheeks: a dormer's, attic: over an attic. */
    parts: { group: Group; floorId: string; rideId: string; base: number; low: number; lift: boolean; win: Group | null; eaves: Group | null; cheeks: Group | null; cheekFoot: number; attic: boolean }[];
    /** Roof windows over rooms of a lower floor: they follow that floor (#482). */
    below: { floorId: string; win: Group }[];
    solid: MeshBasicMaterial;
    lines: LineBasicMaterial;
    glass: MeshBasicMaterial;
    live: MeshBasicMaterial;
    lives: SolarLive[];
    /** The roof windows, apart from the roof: they stay while the roof fades over a room. */
    wins: Group;
    winSolid: MeshBasicMaterial;
    winLines: LineBasicMaterial;
    winGlass: MeshBasicMaterial;
    roofWinGlass: MeshBasicMaterial;
    /** A dormer's front and cheeks: solid, or glass where they face the camera (#645); the way each fold bucket faces. */
    cheekMask: FoldMasks;
    cheekSolid: MeshBasicMaterial;
    cheekGlass: MeshBasicMaterial;
    cheekDirs: Vec2[];
  } | null = null;
  /** The hologram's anchor: a point on the solar field (building coordinates) and the field's normal. */
  private anchors: { p: [number, number, number]; floorId: string; size: number; roof: boolean; views: "house" | "all" | "floor"; room?: string | null; near?: number; plan?: boolean; calm?: boolean; lane?: readonly [number, number] }[] = [];
  /** Told where the anchor lies on screen after every frame, how large the hologram should be and whether its front faces the camera. */
  private anchorCb: ((index: number, x: number, y: number, visible: boolean, scale: number) => void) | null = null;
  /** Energy: production level (0..1) per solar field; the overlays animate while any is above zero. */
  private solarLevels = new Map<string, number>();
  private solarActive = false;
  private roofO = 0;
  private roofGhost = 1;
  /** The roof stays put while the camera comes close (no lift, no fade): the editor's roof tool, or a choice of the viewer. */
  private roofOpens: RoofOpens = "normal";
  private hideRoof = false;
  /** Robot vacuums: their info from Home Assistant, how they move, and their meshes. */
  private robots = new Map<string, { info: RobotInfo; motion: RobotMotion; group: Group; shade: Mesh; led: MeshBasicMaterial; own: BufferGeometry[]; modelKey: string }>();
  private robotGeo: BufferGeometry | null = null;
  private robotMat: MeshBasicMaterial | null = null;
  private robotLedGeo: BufferGeometry | null = null;
  private robotLast = 0;
  private robotTimer: ReturnType<typeof setTimeout> | undefined;
  /** Ceiling fans (D606): their blades in a group of their own, turning with the fan's speed. */
  private fans = new Map<string, { group: Group; mesh: Mesh; r: number; speed: number; v: number; floorId: string; y: number }>();
  private fanMat: MeshBasicMaterial | null = null;
  /** Live parts of pack items and their fan blades (#466, #1084): models of their own, moved to their entities' values. */
  private live = new LiveParts();
  /** Items drawn from own 3D models (#633): their copies, stand-ins and links; a model that loads draws again. */
  private models = new OwnModels((built) => {
    if (this.disposed) return;
    // the models bundle has loaded: the floors are built again without the stand-ins
    if (built) this.rebuild();
    this.syncLive();
    this.invalidate();
  });
  /** Small live effects (#622): leak puddles, event bursts, Assist rings, warning locks. */
  /** The small live effects (#622): lent by the 3D view once a plan has one to show (fx-view.ts is a lazy chunk, run 26 speed). */
  private fx: LiveFx | null = null;
  /** The room effects (#627, env-fx.ts, a lazy chunk): stepped on the same frames as the live effects. */
  private fxExtra: FxExtra | null = null;
  /** Reduced motion asked for by the system, read without a new query each frame. */
  private motionQuery: MediaQueryList | null = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  private fanLast = 0;
  private fanTimer: ReturnType<typeof setTimeout> | undefined;
  private floorStack: FloorStack = "dim";
  /** Floors by id, and per-frame bookkeeping so labels are only placed when something moved. */
  private floorMap = new Map<string, FloorView>();
  private labelsDirty = true;
  private readonly viewKey = new Float64Array(6);
  private readonly placed = new WeakMap<HTMLElement, string>();
  private readonly pinMode = new WeakMap<HTMLElement, string>();
  /** Each room pin's size on screen, measured once per text (#341); the fonts arriving measure again. */
  /** An icon's height in the open room (px), measured on the first one that shows. */
  private iconPx = 0;
  private pinSizes = new WeakMap<HTMLElement, { w: number; h: number }>();
  private size = { w: 1, h: 1 };
  /** Width taken on the left by the host (the floor pictures); floor labels keep clear of it. */
  private labelInset = 0;
  private fitMargin: FitMargin = { x: 0, y: 0 };
  /** Where the last fit put the camera (null: moved on to something else), for a resize to frame the house again (#93). */
  private fitted: FitView | null = null;
  /** Floors with lamps that run a colour effect, and the floor of every device (for flashes). */
  private effectFloors = new Set<string>();
  private deviceFloor = new Map<string, string>();
  private statsOn = false;
  /** Vehicles standing in parking spots (spot id -> pack item type); they join the floor geometry. */
  private parked = new Map<string, string>();
  private parkedSig = "";
  /** Bins marked out (#142): bin id -> its kerb spot, where it is drawn instead of its own place. */
  private binSpots = new Map<string, Vec2>();
  private binSig = "";
  /** The bins' places were handed over once: from then on a change glides (a bin out already at the start just stands there). */
  private binSeen = false;
  /** Bins on their way to the kerb or back (drawn in the moving mesh, left out of the floor's geometry). */
  private binGlide = new Map<string, BinGlide>();
  private binSettle: ReturnType<typeof setTimeout> | undefined;
  /** The "take me out" cues (#142): dashed lines on the ground from a due bin to its kerb spot. */
  private binCues: BinCue[] = [];
  private binCueSig = "";
  private trailArgs: { spots: TrailSpot[]; paths: { floorId: string; points: [number, number][] }[] } = { spots: [], paths: [] };
  /** Slow automatic turn of the view (kiosk screensaver), in radians per second. */
  private orbitSpeed = 0;
  private orbitLast = 0;
  private orbitTimer: ReturnType<typeof setTimeout> | undefined;
  /** The host is inside the viewport (a card scrolled away renders nothing). */
  private onScreen = true;
  private intersection: IntersectionObserver | null = null;
  /** The device a running swipe acts on. */
  private swipe: { entity: string; x: number; y: number } | null = null;
  /** Furnishing in 3D: items can be dragged; the selected one shows a wireframe box. */
  private furnish = false;
  private selectedFurniture: string | null = null;
  /** Furnishing: the selected device, the pin a pointer just went down on, and a device being dragged. */
  private selectedDevice: string | null = null;
  private pendingDevice: string | null = null;
  private deviceGrab: { id: string; floorId: string; offset: [number, number]; x: number; z: number; moved: boolean } | null = null;
  private grab: {
    floorId: string;
    id: string;
    x: number;
    z: number;
    moved: boolean;
    carry: Carry;
    /** the editor's alignment guides (#143), gathered on the first move */
    lines?: AlignLines;
    /** the pieces it sits flush against (gathered on the first move) */
    near?: Furniture[];
    /** Alt held on the last move: dropped freely, no snapping */
    free?: boolean;
  } | null = null;
  /** The editor's hands (#907): asked first about presses, drags and taps; null while nobody edits. */
  editHook: EditHook | null = null;
  private ghost: LineSegments | null = null;
  /** One material for every ghost: a new one per drag move compiled the line shader again each time (freeze, Intel Arc). */
  private ghostMat: LineBasicMaterial | null = null;
  /** The items the ghost shows boxes for. */
  private ghostIds: string[] = [];
  private selectedSet: string[] = [];
  private theme: Theme = "neon";
  private readonly themeUniform: ThemeUniform = { value: 0, style: makeStyleUniforms(), zoom: makeZoomUniforms() };
  /** The zoom style (#456): the one asked for, the one shown over this style (null: none), how late, where. */
  private zoomWanted: StyleDef | null = null;
  private zoomStyle: StyleDef | null = null;
  private zoomLate = 0.7;
  private zoomScope: ZoomScope = "all";
  /** The blend now (it glides after the camera), the one in the shader, whether the parts outside the shader show the zoom style. */
  private zoomNow = 0;
  private zoomShown = -1;
  private zoomOn = false;
  /** "Only the room": the room the blend is limited to ("floor/room"). */
  private zoomRoomKey: string | null = null;
  /** The zoom style's palette while it builds the house in other colours than this view's (mode 2), else null. */
  private zoomPalette: { natural: boolean; cutTop: number | null; tints: boolean; own: boolean; items: boolean } | null = null;
  /** The style shown (#436): a classic look, a palette or natural materials, and its key, to skip repeats. */
  private style: StyleDef = styleById("neon")!;
  private styleKey = "neon";
  /** This view's palette (natural materials, dark cut tops): set before it models anything, as views share palette.ts. */
  private palette = { natural: false, cutTop: null as number | null, tints: false, own: false, items: false };
  /** The realistic look (#39): lit surfaces, the sun's light and shadows, a lawn; phones get no shadows. */
  private readonly realism = new Realism();
  private readonly tier = deviceTier(navigator.userAgent, Math.min(screen.width || 0, screen.height || 0), navigator.maxTouchPoints || 0);
  private sun: SunState | null = null;
  private weather: WeatherView | null = null;
  /** Rain streaks and snow flakes over the plot, the sun or moon disc in the sky. */
  private rain = new LineSegments(new Geometry(), new LineBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false }));
  private snow = new Points(new Geometry(), new PointsMaterial({ color: 0xf4f8ff, size: 0.14, transparent: true, opacity: 0.85, depthWrite: false }));
  private skyDisc = new Mesh(new CircleGeometry(1, 28), new MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  private weatherBox = { x0: -10, x1: 10, z0: -10, z1: 10, y0: 0, y1: 8 };
  private weatherTimer: ReturnType<typeof setTimeout> | undefined;
  /** Festive roof (#594): snow on the roof and fairy lights along its eaves, on the roof's parts. */
  private festive = new FestiveRoof();
  private festiveTimer: ReturnType<typeof setTimeout> | undefined;
  private weatherLast = 0;
  /** Heatmap colour per room id (null: normal floors). */
  private roomTint: Map<string, [number, number, number]> | null = null;
  private signRooms: ReadonlySet<string> = new Set();
  /** The smooth heatmap's pictures by floor id (#623), null while it is off. */
  private heatFields: Map<string, HeatField> | null = null;
  /** Rooms motion lights (#10). */
  private roomGlow: ReadonlySet<string> = new Set();
  /** Camera looks painted red (paintCameraLooks), per walls geometry: which items, and their own colours by offset. */
  private cameraPaint = new WeakMap<BufferGeometry, { sig: string; ranges: Map<number, Float32Array>; folds: Map<number, Float32Array> }>();
  private houseRadius = 20;
  private startView: StartView | null = null;
  private keepView = false;
  /** The next fit keeps the camera (a floor-to-floor switch with keepView). */
  private keepNext = false;
  private fpsStart = 0;
  private gpuName: string | null | undefined;

  constructor(host: HTMLElement, options: ViewerOptions = {}) {
    // what earlier loads modelled is read from the browser's store: it opens while the viewer sets up (run 6 speed)
    void openStore();
    this.host = host;
    this.options = options;
    this.explode = options.explode ?? true;
    this.renderer = this.makeRenderer(options.quality ?? "auto");
    this.watchRenderer(this.renderer);
    this.labels = document.createElement("div");
    this.labels.className = "fp3d-labels";
    host.append(this.labels);
    this.spot = new SpotMark(this.labels, () => this.pinsAgain());
    this.patternTexture = makePatternTexture();
    this.blindTexture = makeBlindTexture();
    this.haloTexture = makeHaloTexture();
    // drawn first among the solid things (not with the transparent ones after them): lawn, paths and floors
    // cover the grid also when the view is far away (#427)
    this.ground = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: false, blending: AdditiveBlending, depthWrite: false }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.renderOrder = -1;
    this.scene.add(this.ground, this.root);
    this.rain.frustumCulled = false;
    this.snow.frustumCulled = false;
    this.rain.visible = false;
    this.snow.visible = false;
    this.skyDisc.visible = false;
    this.skyDisc.renderOrder = -1;
    this.scene.add(this.rain, this.snow, this.skyDisc, this.sunFx.group);
    this.controls = this.makeControls();
    // the real sky (#476): a 2D canvas behind the 3D one (first on the stage, so the look's own layers stay above it)
    this.sky = new SkyLayer(this.camera, () => this.lowQuality, () => this.mapEdge(), () => this.size);
    host.prepend(this.sky.canvas);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    document.addEventListener("visibilitychange", this.onVisibility);
    document.fonts?.addEventListener?.("loadingdone", this.onFonts);
    // any touch on the view (canvas, pins, cards over it) wakes resting animations on the tablet level
    for (const type of ["pointerdown", "pointerup", "wheel", "keydown"]) host.addEventListener(type, this.onInput, { capture: true, passive: true });
    if (typeof IntersectionObserver === "function") {
      this.intersection = new IntersectionObserver((entries) => {
        const on = entries.some((e) => e.isIntersecting);
        if (on === this.onScreen) return;
        this.onScreen = on;
        if (on) this.invalidate();
      });
      this.intersection.observe(host);
    }
    this.resize();
  }

  /** Whether the tablet level is active (hosts lighten their own work with it). */
  get low(): boolean {
    return this.lowQuality;
  }

  /** Whether the view is being turned right now: a finger or the mouse on it, a flight, or the glide after a swipe. */
  cameraBusy(): boolean {
    return this.controls.busy || performance.now() - this.turnedAt < 100;
  }

  /** Tells when a floor's name gets a size again: the layout shows the names, so they need their places. */
  private labelWatch =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(() => {
          const back = this.floors.filter((fv) => fv.labelSize?.w === 0 && fv.label.offsetWidth > 0);
          if (!back.length || this.disposed) return;
          for (const fv of back) fv.labelSize = null;
          this.labelsDirty = true;
          this.invalidate();
        })
      : null;

  private turnTimer: ReturnType<typeof setTimeout> | undefined;
  /** The camera moves: the icons leave out their blurred ground meanwhile (each one costs the page a pass per frame). */
  private turned(): void {
    this.turnedAt = performance.now();
    if (this.turnTimer) return;
    this.labels.classList.add("fp3d-turning");
    const over = () => {
      const left = 200 - (performance.now() - this.turnedAt);
      if (left > 0) this.turnTimer = setTimeout(over, left);
      else {
        this.turnTimer = undefined;
        this.labels.classList.remove("fp3d-turning");
      }
    };
    this.turnTimer = setTimeout(over, 200);
  }

  /** Tablet level: the decorative animations rest (nobody touched the view for a while). */
  get resting(): boolean {
    return this.decor(0) === null;
  }

  /** Someone used the view (or something new began to move): the decorative animations run again on the tablet level. */
  wake(): void {
    const resting = this.resting;
    this.lastWake = performance.now();
    if (resting) this.invalidate();
  }

  /** A module's decoration moved (pets, ghost, fish): a frame now – on the tablet level at the pets' own pace. */
  animate(): void {
    if (this.rest?.settled) return;
    if (!this.lowQuality) return this.invalidate();
    if (this.decorTimer || this.frame) return;
    // pets walk on: about 15 frames a second on the tablet level, 4 while the view rests (#752)
    const ms = petDelay(true, performance.now() - this.lastWake);
    this.decorTimer = setTimeout(() => {
      this.decorTimer = undefined;
      this.invalidate();
    }, ms);
  }

  /** Delay until the next frame of a decorative animation (its own on normal devices), null while it rests. */
  private decor(ms: number, lowMs?: number): number | null {
    return decorDelay(ms, this.lowQuality, performance.now() - this.lastWake, lowMs);
  }

  private readonly onInput = () => this.wake();

  /** Vehicles in the parking spots (spot id -> pack item type); a change rebuilds the floors. */
  setParked(parked: Map<string, string>): void {
    const sig = [...parked]
      .map(([id, v]) => `${id}=${v}`)
      .sort()
      .join("|");
    if (sig === this.parkedSig) return;
    this.parkedSig = sig;
    this.parked = parked;
    if (this.building) this.rebuilds.request(false);
  }

  /**
   * Bins marked out (#142, bin id -> kerb spot): drawn there instead of at their own place, gliding there and back
   * (no glide on the tablet level, with reduced motion or on the first look). A change rebuilds the floors.
   */
  setBinSpots(spots: Map<string, Vec2>): void {
    const sig = [...spots]
      .map(([id, [x, z]]) => `${id}=${x.toFixed(3)},${z.toFixed(3)}`)
      .sort()
      .join("|");
    const first = !this.binSeen;
    if (this.building) this.binSeen = true;
    if (sig === this.binSig.split("#")[0]) return;
    const home = new Map<string, Vec2>(this.building ? this.building.floors.flatMap((fl) => fl.furniture.filter((f) => itemKind(f.type) === "waste_bin").map((f) => [f.id, [f.x, f.z] as Vec2] as const)) : []);
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.binGlide = binGlides(this.binSpots, spots, home, this.binGlide, !first && !still && !this.lowQuality && !!this.building);
    this.binSpots = spots;
    this.binSig = `${sig}#${[...this.binGlide.keys()].join(",")}`;
    if (this.building) this.rebuilds.request(false);
  }

  /** The floor as drawn (#142): bins marked out stand at their kerb spot, gliding bins are drawn apart. */
  private placeBins(floor: Floor): Floor {
    if (!this.binSpots.size && !this.binGlide.size) return floor;
    if (!floor.furniture.some((f) => this.binSpots.has(f.id) || this.binGlide.has(f.id))) return floor;
    const furniture = floor.furniture.flatMap((f) => {
      if (this.binGlide.has(f.id)) return [];
      const at = this.binSpots.get(f.id);
      return at ? [{ ...f, x: at[0], z: at[1] }] : [f];
    });
    return { ...floor, furniture };
  }

  /** "Take me out" cues (#142): a dashed line in the bin's glow colour from the bin to its kerb spot. */
  setBinCues(cues: BinCue[]): void {
    const sig = JSON.stringify(cues);
    if (sig === this.binCueSig) return;
    this.binCueSig = sig;
    this.binCues = cues;
    this.drawTrail();
  }

  /**
   * Changes that each rebuild the scene (packs, parked cars, a new plan) run together and rebuild it once (#131): a
   * home switch handed all three over and the scene was built three times.
   */
  batch(changes: () => void): void {
    this.rebuilds.run(changes);
  }

  /** Frame statistics are only gathered while something shows them. */
  setStats(on: boolean): void {
    this.statsOn = on;
  }

  /** Share of the view at each edge the picture is fitted clear of (#93), while nobody says what lies over it (setFree). */
  setFitMargin(margin: FitMargin): void {
    if (this.fitMargin.x === margin.x && this.fitMargin.y === margin.y) return;
    this.fitMargin = margin;
    if (!this.over) this.freed(0);
  }

  /**
   * What lies over the view at each edge (#807): rows, tiles, an open sheet (px). The picture stands in the part they
   * leave free, the camera turns and zooms round its middle. Null: nothing is known. A view nobody moved is framed anew
   * for a new part; one that was moved glides along with it.
   */
  setFree(over: Insets | null): void {
    const key = JSON.stringify(over);
    if (key === this.freeKey) return;
    const first = !this.freeKey || !this.floors.length;
    this.freeKey = key;
    this.over = over;
    this.freed(first ? 0 : 420);
  }

  private freed(ms: number): void {
    // what lay over the picture has faded away: the words alone count
    if (this.rest) return;
    if (stillFitted(this.fitted, this.controls.goal)) this.reframe(ms);
    else this.moveLens(ms);
  }
  private freeKey = "";
  private over: Insets | null = null;

  /** The free part of the view (px). */
  private get part(): Part {
    return freePart(this.size, this.rest ? this.restKit!.restFree(this.size.w, this.size.h) : this.over, this.fitMargin);
  }

  /** The camera's lens shifted so that what it looks at stands in the middle of the free part (px from the view's middle). */
  private readonly lens = { x: 0, y: 0 };
  private lensWay: { x0: number; y0: number; x1: number; y1: number; start: number; ms: number } | null = null;

  private moveLens(ms: number): void {
    const p = this.part;
    const x1 = Math.round(p.x + p.w / 2 - this.size.w / 2);
    const y1 = Math.round(p.y + p.h / 2 - this.size.h / 2);
    const to = this.lensWay ?? { x1: this.lens.x, y1: this.lens.y };
    if (to.x1 === x1 && to.y1 === y1) {
      if (ms <= 0 && this.lensWay) this.lensWay = null;
      else return this.setLens(this.lens.x, this.lens.y);
    }
    if (ms <= 0 || this.motionQuery?.matches) {
      this.lensWay = null;
      this.setLens(x1, y1);
    } else this.lensWay = { x0: this.lens.x, y0: this.lens.y, x1, y1, start: performance.now(), ms };
    this.invalidate();
  }

  private setLens(x: number, y: number): void {
    const { w, h } = this.size;
    this.lens.x = x;
    this.lens.y = y;
    this.labelsDirty = true;
    if (x || y) this.camera.setViewOffset(w, h, -x, -y, w, h);
    else if (this.camera.view) this.camera.clearViewOffset();
  }

  private stepLens(now: number): boolean {
    const l = this.lensWay;
    if (!l) return false;
    const t = Math.min(1, (now - l.start) / l.ms);
    const k = easeFlight(t);
    this.setLens(l.x0 + (l.x1 - l.x0) * k, l.y0 + (l.y1 - l.y0) * k);
    if (t >= 1) this.lensWay = null;
    return true;
  }

  /** Space on the left the floor labels leave free (the floor pictures of the host). */
  setLabelInset(px: number): void {
    if (this.labelInset === px) return;
    this.labelInset = px;
    this.labelsDirty = true;
    this.invalidate();
  }

  /** Turn the view slowly by itself (0 stops); a touch pauses it. */
  setAutoOrbit(speed: number): void {
    this.orbitSpeed = speed;
    this.orbitLast = 0;
    this.invalidate();
  }

  /**
   * The wall at rest (#815, rest-pace.ts): few frames, nothing that only decorates, the house in the part of the screen the
   * words leave `free`, and with `drift` a turn too slow to see. Null: awake.
   */
  setRest(rest: { drift: boolean; kit: RestKit } | null): void {
    this.rest?.stop();
    const fitted = !!this.rest || stillFitted(this.fitted, this.controls.goal);
    this.restKit = rest?.kit ?? null;
    this.rest = rest && new rest.kit.RestPace({ draw: () => this.invalidate(), turn: (by) => this.restTurn(by), low: () => this.lowQuality }, rest.drift && !this.motionQuery?.matches);
    this.placeGround();
    // back to the usual view, but a view that flies somewhere by itself (a doorbell, a warning) keeps its way
    if (rest || (fitted && stillFitted(this.fitted, this.controls.goal))) this.fit(900);
    this.invalidate();
  }
  private rest: InstanceType<RestKit["RestPace"]> | null = null;
  private restKit: RestKit | null = null;
  /** Where the slow turn began. */
  private restFrom: OrbitControls["goal"] | null = null;

  /** One step of the slow turn: the house stays where it stands on the screen. */
  private restTurn(by: { theta: number; phi: number }): void {
    const at = this.restFrom;
    if (this.controls.busy || !at) return;
    this.controls.view = { ...at, theta: at.theta + by.theta, phi: at.phi + by.phi };
    this.fitted = this.controls.goal;
  }

  /** `chosen`: somebody picked it now. "Auto" then measures the device anew. */
  setQuality(quality: Quality, chosen = false): void {
    if (chosen && quality === "auto") keepSlow(0);
    const next = this.makeRenderer(quality);
    this.rebuildTier();
    // own models (#633): stand-in boxes at the Tablet quality, the models again above it
    this.syncLive();
    this.applyTierFlags();
    // the new renderer's canvas went first on the stage: the sky goes back under it
    this.host.prepend(this.sky.canvas);
    this.placeRealSky();
    // the new context compiles the scene's shaders before it takes over (#131): the old one keeps drawing meanwhile
    this.nextRenderer?.dispose();
    this.nextRenderer?.forceContextLoss();
    this.nextRenderer?.domElement.remove();
    this.nextRenderer = next;
    if (this.realism.active) this.realism.setPlan(next, this.realPlan());
    void compiled(next, this.scene, this.camera).then(() => {
      if (this.nextRenderer !== next || this.disposed) return;
      this.nextRenderer = null;
      this.useRenderer(next);
    });
  }

  /**
   * Shaders of a new look or quality still compile in the background, or a new home's floors are still being built
   * (#131): pictures of the view wait for them.
   */
  busy(): boolean {
    return !!this.warming || !!this.nextRenderer || this.pendingFloors.size > 0 || !!this.aroundJob;
  }

  /**
   * Compiles the scene's shaders in the background (#131): a new look, a new home. No frame is drawn until they are
   * ready – the first one would compile them on the spot and block the page for up to a second.
   */
  private warm(): void {
    if (this.realism.active) this.realism.realize(this.scene, !!this.realPlan(), this.renderer);
    // the items' glass is a layer of its own: there before the first frame, or that frame waits for its shader
    for (const fv of this.floors) this.syncGlass(fv);
    this.quietFromStart();
    // a material at a time, each slice a task of its own (run 6 speed), and every program's first use read before the
    // first frame needs it
    this.warmJob?.cancel();
    const job = compileInSlices(this.renderer, this.scene, this.camera, { maxWait: COMPILE_WAIT_MS });
    this.warmJob = job;
    const warm = job.done.then(() => {
      if (this.warmJob === job) this.warmJob = null;
      if (this.warming !== warm) return;
      this.warming = null;
      this.invalidate();
      this.aheadSoon();
    });
    this.warming = warm;
  }

  /** The power flow was on before the first picture (#871): that one is quiet already, not seconds later when the programs for it are there too. */
  private quietFromStart(): void {
    if (!this.allQuiet || this.focus3d.on || this.renderer.info.render.frame) return;
    this.focusWay = null;
    this.focus3d.shared.uFocus.value = 1;
    this.soft = 1;
    this.focusOn(true);
  }

  /** What the canvas is called for a screen reader (#195); set by the host, which knows the language and the room list. */
  private canvasLabel = "";

  setDescription(label: string): void {
    this.canvasLabel = label;
    this.labelCanvas(this.renderer.domElement);
  }

  private labelCanvas(canvas: HTMLCanvasElement): void {
    if (this.canvasLabel) canvas.setAttribute("aria-label", this.canvasLabel);
    else canvas.removeAttribute("aria-label");
  }

  /** A new renderer (another quality) takes over the canvas. */
  private useRenderer(next: WebGLRenderer): void {
    this.renderer.domElement.replaceWith(next.domElement);
    this.unwatchContext?.();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer = next;
    this.pictured = new WeakSet();
    this.watchRenderer(next);
    // results drawn once into the old renderer's targets are gone with it (#163)
    this.redrawOnce();
    this.applyRealism();
    const view = this.controls.view;
    const lock = this.controls.angleLock;
    this.controls.dispose();
    this.controls = this.makeControls();
    this.controls.view = view;
    this.controls.angleLock = lock;
    // a drag that was under way is over with the old controls: nothing stays grabbed (#200)
    if (this.surfaceDragging) this.surfaceGrab?.end();
    this.surfaceDragging = false;
    this.grab = null;
    this.deviceGrab = null;
    this.updateGhost();
    this.onControls?.();
    this.resize();
  }

  /** Depth begins further away while the camera is far (nearPlane). A walk has its own. */
  private depthStart(): void {
    if (this.onControls) return;
    const near = nearPlane(this.controls.view.radius);
    if (Math.abs(this.camera.near - near) <= 0.02 * near) return;
    this.camera.near = near;
    this.camera.updateProjectionMatrix();
  }

  /** Set by the walk: called after the controls were replaced, so it can take the camera again. */
  onControls: (() => void) | null = null;

  /**
   * Furniture packs (models of pack furniture); set before the building that uses them. `recipes`: the plan's recipe
   * copies (#2), which win over the packs.
   */
  setPacks(packs: FurniturePack[], recipes?: Record<string, PlanRecipe>): void {
    setPacks(packs);
    if (recipes) setPlanRecipes(recipes);
    if (this.building) this.rebuilds.request(false);
  }

  setBuilding(building: Building): void {
    const first = this.building === null;
    this.lastWake = performance.now();
    this.building = building;
    // this bundle's own copy of the ground (outdoor areas, earth around cellars) and of the plan's recipes (#2)
    setTerrain(building);
    setPlanRecipes(building.recipes);
    this.placeRealSky();
    // an edit changes one floor, mostly: the others stay as they are (#131)
    if (first) this.fitBuilt = true;
    this.rebuilds.request(true);
  }

  /** Show one floor (null = the whole house). */
  /** Switching from one floor to another keeps the camera where it is (only its height follows), #191. */
  setKeepView(on: boolean): void {
    this.keepView = on;
  }

  /** 3D lock: the angle stays where it is; dragging moves the view, zooming still works. */
  setAngleLock(on: boolean): void {
    this.controls.angleLock = on;
  }

  /** A SpaceMouse pushes the house (#766, spacemouse.ts); null: it rests. */
  steer(push: Push | null): void {
    this.controls.push = push;
    this.invalidate();
  }

  setFloor(floorId: string | null, animate = true): void {
    this.lastWake = performance.now();
    this.keepNext = this.keepView && floorId !== null && this.floorId !== null && floorId !== this.floorId;
    this.floorId = floorId;
    this.roomId = null;
    this.before = null;
    this.labelsDirty = true;
    this.applyHouseLines();
    this.applyTargets(!animate);
    this.applyHighlight();
    this.aimFocus();
    if (floorId !== null) {
      this.warmFocus();
      this.holdForWarm();
    }
    this.fit(animate ? 700 : 0);
  }

  /** Pull the floors apart in the house view, or stack them. */
  /** What shows below an opened floor: the floors dimmed, the whole house up to it, or nothing. */
  setFloorStack(mode: FloorStack): void {
    if (mode === this.floorStack) return;
    this.floorStack = mode;
    this.applyTargets(false);
  }

  /** Leave the roof out altogether (a card option, D601): the house looks as if it had none. */
  setHideRoof(on: boolean): void {
    if (on === this.hideRoof) return;
    this.hideRoof = on;
    this.invalidate();
  }

  setRoofOpens(when: RoofOpens): void {
    if (when === this.roofOpens) return;
    this.roofOpens = when;
    if (this.floors.length && stillFitted(this.fitted, this.controls.goal)) this.reframe(420);
    this.invalidate();
  }

  setExplode(explode: boolean): void {
    if (explode === this.explode) return;
    this.explode = explode;
    this.applyTargets(false);
    if (this.floorId === null) this.fit(700);
  }

  /** Where the camera stood before a room was opened (#803): the room closed, it goes back there. Null: at the fitted view. */
  private before: OrbitView | null = null;

  /** Highlight a room and fly into it (null = back to the view before it, else the floor overview). */
  selectRoom(roomId: string | null): void {
    this.lastWake = performance.now();
    if (roomId && !this.roomId) this.before = stillFitted(this.fitted, this.controls.goal) ? null : this.controls.goal;
    if (roomId !== null && roomId !== this.roomId) this.spot.show(null);
    this.roomId = roomId;
    this.labelsDirty = true;
    this.applyTargets(false);
    this.applyHighlight();
    if (!roomId) {
      this.aimFocus();
      const back = this.before;
      this.before = null;
      if (back) {
        this.moveLens(700);
        this.controls.flyTo(back, 700);
      } else this.fit(700);
      return;
    }
    // a room, or an outdoor area acting as one (#100)
    const fv = this.floors.find((f) => zonesOf(f.floor).some((r) => r.id === roomId));
    const room = fv ? zonesOf(fv.floor).find((r) => r.id === roomId) : undefined;
    // a room may open with a camera of its own (#282)
    const own = room?.start_view;
    if (!fv || !room) {
      // its floor is still being built: the light comes with it
    } else if (own) {
      const base = fv.floor.elevation + fv.ty;
      const [mx, mz] = centroid(room.points);
      const t = own.target ?? { x: mx, y: 0.3, z: mz };
      // saved on a wide screen: on a portrait one it stands back as a fitted house does, within the controls' reach (#200)
      const radius = startViewRadius(own.radius, BASE_FOV, this.camera.aspect);
      this.controls.maxRadius = Math.max(this.controls.maxRadius, radius * 1.5);
      this.moveLens(700);
      this.controls.flyTo({ target: new Vector3(t.x, t.y + base, t.z), radius, phi: own.phi, theta: own.theta }, 700, true);
      this.fitted = null;
    } else this.frameRoom(fv, room, 700);
    // the light goes where the camera goes: which walls stand in front depends on it
    this.aimFocus();
  }

  /** The camera looks from above into the room, which fills the free part (#806). */
  private frameRoom(fv: FloorView, room: Room, ms: number): void {
    const y = fv.floor.elevation + fv.ty;
    const parts = partsOf(fv.floor, room);
    const xs = parts.flatMap((r) => r.points.map((p) => p[0]));
    const zs = parts.flatMap((r) => r.points.map((p) => p[1]));
    const [mx, mz] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    // the room with its walls as a stage: the far ones up to their top, those on the camera's side are cut to a kerb
    const tall = room.outdoor ? 0.6 : fv.floor.height + 0.05;
    const stage = ({ theta }: Angle): P3[] =>
      parts.flatMap((r) =>
        r.points.flatMap(([x, z]): P3[] => {
          const [px, pz] = [x + 0.25 * Math.sign(x - mx), z + 0.25 * Math.sign(z - mz)];
          const near = (x - mx) * Math.sin(theta) + (z - mz) * Math.cos(theta) > 0.3;
          return [[px, y, pz], [px, y + (near && !room.outdoor ? tall * 0.6 : tall), pz]];
        }),
      );
    const part = this.part;
    const from = { theta: this.controls.angleLock ? this.controls.view.theta : this.houseAngle().theta, phi: this.controls.angleLock ? this.controls.view.phi : 0.62 };
    const offers: Angle[] = this.controls.angleLock ? [from] : [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].flatMap((k) => [0.5, 0.62, 0.74].map((phi) => ({ theta: from.theta + (k * Math.PI) / 12, phi })));
    const fill = { x: 0.92, y: 0.92 };
    const angle = bestAngle(stage, from, offers, BASE_FOV, this.size.h, part, fill, { turn: 0.05, tilt: 0.3 });
    const at = framePoints(stage(angle), angle, BASE_FOV, this.size.h, part, fill);
    // a cupboard under the stairs: not closer than one can see what it is
    const radius = Math.max(4.6, at.radius);
    this.controls.maxRadius = Math.max(this.controls.maxRadius, radius * 1.5);
    this.moveLens(ms);
    this.controls.flyTo({ target: new Vector3(...at.target), radius, ...angle }, ms);
    this.fitted = this.controls.goal;
  }

  /** Where points of a floor are on the stage (px), as they are drawn now; null: one lies behind the camera. */
  onStage(floorId: string, points: readonly P3[]): [number, number][] | null {
    const fv = this.floorMap.get(floorId);
    const at = points.map(([x, y, z]) => new Vector3(x, (fv?.floor.elevation ?? 0) + (fv?.y ?? 0) + y, z).project(this.camera));
    return at.some((v) => v.z > 1) ? null : at.map((v) => [((v.x + 1) / 2) * this.size.w, ((1 - v.y) / 2) * this.size.h]);
  }

  /** The open room's light (#806, focus.ts). */
  private readonly focus3d = makeFocusUniforms();
  private roomField: RoomField | null = null;
  /** What closes the open room's cut walls (room-caps.ts), in its floor's group. */
  private caps: Mesh | null = null;
  /** The room in the light, with its walls and which of them stand before it now; `way`: how far the light has gone to it, from what to what, since when. */
  private focusRoom: (FieldRoom & { id: string; floorId: string; outdoor: boolean; top: number; b: Building; geo: FloorView["geo"] | null }) | null = null;
  private focusWay: { soft0: number; soft1: number; from: number; to: number; mix: number; only0: number; only1: number; start: number; ms: number } | null = null;
  /** The programs with the focus in them, compiled ahead for this look (`ready` once the GPU has them). */
  private focusWarm: { key: string; ready: boolean; renderer: WebGLRenderer; job: { done: Promise<void>; cancel(): void } } | null = null;
  private focusUrgent = false;
  private aheadTimer: ReturnType<typeof setTimeout> | undefined;
  /** After the first picture, or another look: what an opened floor needs, in the page's idle time. */
  private aheadSoon(): void {
    clearTimeout(this.aheadTimer);
    if (this.disposed) return;
    this.aheadTimer = setTimeout(() => (this.busy() ? this.aheadSoon() : this.warmFocus(false)), AHEAD_WAIT_MS);
  }

  /** The scene has materials the focus has not met yet (a rebuilt floor, a new look). */
  private focusAgain = false;

  /** How much of the haze lies over the sky now (the canvas's own background), and its colour. */
  private quietClear = 0;
  private readonly quietColour = new Color();

  /** The light goes to the open room, from the room before it straight over, or back to the whole floor. */
  private aimFocus(): void {
    const u = this.focus3d.shared;
    const fv = this.roomId === null || this.furnish ? undefined : this.floors.find((f) => zonesOf(f.floor).some((r) => r.id === this.roomId));
    const room = fv && zonesOf(fv.floor).find((r) => r.id === this.roomId);
    if (!fv || !room || !this.building) {
      const left = this.focusRoom;
      this.focusRoom = null;
      if (left) this.capRoom();
      if (this.flowQuiet) {
        if (this.allQuiet) return;
        this.allQuiet = true;
        this.showField(left && u.uFocus.value > 0.05 ? left : NOWHERE, NOWHERE);
        this.warmFocus();
        this.focusTo(1);
        if (this.warming && !this.renderer.info.render.frame) this.warm();
      } else if (left || this.allQuiet) {
        this.allQuiet = false;
        this.focusTo(0);
      }
      return;
    }
    const was = this.focusRoom;
    const geo = this.floorMap.get(fv.floor.id)?.geo ?? null;
    if (was?.id === room.id && was.b === this.building && was.geo === geo) return;
    // indoors the light ends with the room's own walls, seen from where the camera goes
    const ground = { parts: partsOf(fv.floor, room).map((r) => r.points), walls: room.outdoor ? [] : wallsOf(room.id, geo?.walls2d ?? []) };
    const front = frontWalls(ground, ...this.standpoint());
    this.focusRoom = { id: room.id, floorId: fv.floor.id, outdoor: !!room.outdoor, top: room.ceiling_height ?? 0, b: this.building, geo, ground, front };
    this.capRoom();
    // from room to room on one floor the light glides over; else it comes up where it is needed
    this.showField(u.uFocus.value <= 0.05 ? this.focusRoom : this.allQuiet ? NOWHERE : was?.floorId === fv.floor.id && was.id !== room.id ? was : this.focusRoom);
    this.allQuiet = false;
    this.warmFocus();
    this.focusTo(1);
  }

  /** The open room's cut walls get their flat tops and clean ends; without a room, or in the cut view, none. */
  private capRoom(): void {
    this.caps?.removeFromParent();
    this.caps?.geometry.dispose();
    this.caps = null;
    const room = this.focusRoom;
    const fv = room && this.floorMap.get(room.floorId);
    if (!fv || !room.front || !room.ground.walls.length || this.wallMode === "cut") return;
    this.usePalette();
    this.caps = new Mesh(this.zoomTwin(() => roomCaps(room.ground, room.front, fv.geo, fv.floor.height).geometry()), fv.materials.wall);
    this.caps.visible = this.focus3d.on && this.focus3d.shared.uFocus.value > 0.5;
    fv.group.add(this.caps);
  }

  /** Where the camera stands over the plan, or will when it has arrived. */
  private standpoint(): [number, number] {
    const { target, radius, theta, phi } = this.controls.goal;
    return [target.x + radius * Math.sin(phi) * Math.sin(theta), target.z + radius * Math.sin(phi) * Math.cos(theta)];
  }

  /** No room is in the light: the whole house is quiet (the power flow). */
  private allQuiet = false;

  /** The picture of the open room (or of none) as it is, on its way from how `from` shows it. */
  private showField(from: FieldRoom, to: FieldRoom = this.focusRoom!): void {
    const u = this.focus3d.shared;
    const field = (this.roomField ??= new RoomField());
    field.write(from, to);
    const { x0, z0, w, d } = field.box;
    u.uFMap.value = field.texture;
    u.uFBox.value.set(x0, z0, 1 / w, 1 / d);
    u.uFMix.value = from === to ? 1 : 0;
  }

  /** "Room on its own": a room without its neighbours. A garden always keeps the house beside it, or it is a strip in the dark. */
  private get alone(): number {
    return this.solo && this.focusRoom && !this.focusRoom.outdoor ? 1 : 0;
  }

  private focusTo(to: number, ms = FOCUS_MS): void {
    const u = this.focus3d.shared;
    const soft1 = to ? Number(this.allQuiet) : this.soft;
    this.focusWay = { soft0: to && !u.uFocus.value ? soft1 : this.soft, soft1, from: u.uFocus.value, to, ms, mix: u.uFMix.value, only0: to && !u.uFocus.value ? this.alone : u.uFOnly.value, only1: to ? this.alone : u.uFOnly.value, start: 0 };
    this.invalidate();
  }

  /** Every frame with a room open, or while its light comes and goes: whether it still moves. */
  private stepFocus(now: number): boolean {
    const u = this.focus3d;
    const way = this.focusWay;
    const fv = this.focusRoom && this.floorMap.get(this.focusRoom.floorId);
    if (fv) {
      const y = fv.floor.elevation + fv.y;
      // outside there is no ceiling: a tree keeps its top
      u.shared.uFY.value.set(y, y + (this.focusRoom!.outdoor ? 20 : Math.max(fv.floor.height, this.focusRoom!.top) + 0.1), this.focusRoom!.outdoor ? 0.6 : 0.04);
    }
    // the light waits for its programs (a second or less, the first time); the camera is on its way meanwhile
    if (way && way.to > 0 && !u.on) {
      if (!this.focusWarm?.ready) return false;
      this.focusOn(true);
    }
    if (u.on) {
      u.shared.uFCam.value.copy(this.camera.position);
      if (this.focusAgain) this.focusOn(true);
    }
    if (!way) return u.on && this.turnFocus();
    way.start ||= now;
    const t = this.motionQuery?.matches ? 1 : Math.min(1, (now - way.start) / way.ms);
    const k = easeFlight(t);
    u.shared.uFocus.value = way.from + (way.to - way.from) * k;
    // (they lie in the walls until these are half gone)
    if (this.caps) this.caps.visible = u.shared.uFocus.value > 0.5;
    u.shared.uFMix.value = way.mix + (1 - way.mix) * k;
    this.soft = way.soft0 + (way.soft1 - way.soft0) * k;
    this.soften();
    u.shared.uFOnly.value = way.only0 + (way.only1 - way.only0) * k;
    if (t < 1) return true;
    this.focusWay = null;
    if (!way.to) this.focusOn(false);
    // there: the picture is of this room alone again
    else if (this.focusRoom || this.allQuiet) this.showField(this.focusRoom ?? NOWHERE, this.focusRoom ?? NOWHERE);
    return false;
  }

  /** The camera went round the room: the walls now before it go, the ones behind it come back. */
  private turnFocus(): boolean {
    const room = this.focusRoom;
    if (!room) return false;
    const front = frontWalls(room.ground, ...this.standpoint(), room.front);
    if (front === room.front) return false;
    const was = { ...room };
    room.front = front;
    this.capRoom();
    this.showField(was);
    this.focusTo(1, TURN_MS);
    return true;
  }

  private focusOn(on: boolean): void {
    this.focusAgain = false;
    const u = this.focus3d;
    const all = dressFocus(this.scene, u);
    if (u.on === on) return;
    u.on = on;
    if (on) this.focusStyle();
    for (const m of all) m.needsUpdate = true;
  }

  /** Another look, or the light outside changed: the quiet part of the picture follows. */
  private focusStyle(): void {
    this.focusAgain = true;
    const look = this.quietLook();
    this.focus3d.shared.uFHaze.value.set(...look.haze);
    this.quietClear = -1;
    this.focus3d.shared.uFLook.value.set(look.keep, look.colour, look.lift);
    this.roomKeep = look.keep;
    this.roomColour = look.colour;
    this.flowLook = look.flow ?? { keep: FLOW_KEEP, colour: look.colour };
    this.soften();
  }

  /** How much more of the house the power flow leaves than an open room does (0..1, on its way between the two). */
  private soft = 0;
  private roomKeep = 0.3;
  private roomColour = 0.4;
  private flowLook = { keep: FLOW_KEEP, colour: 0.4 };
  private soften(): void {
    const u = this.focus3d.shared;
    u.uFLook.value.x = this.roomKeep + (this.flowLook.keep - this.roomKeep) * this.soft;
    u.uFLook.value.y = this.roomColour + (this.flowLook.colour - this.roomColour) * this.soft;
    u.uFEdge.value = ROOM_EDGE + (FLOW_EDGE - ROOM_EDGE) * this.soft;
  }

  /**
   * What a floor and a room need when they open, drawn ahead (#806, #833): the floors' materials half seen through, the
   * earth from inside, and all of them with the light on one room. three.js makes another program for each, and the first
   * frame that needs one stands still for it.
   */
  private aheadDresses(): Dress[] {
    const u = this.focus3d;
    dressFocus(this.scene, u);
    const fades = new Set<Material>(this.floors.flatMap((f) => fadingOf(f.materials)));
    const pits = new Set<Material>(this.floors.map((f) => f.materials.earth));
    const fade: Dress = (mats) => {
      const own = mats.filter((m) => fades.has(m));
      const turn = () => own.forEach((m) => (m.transparent = !m.transparent));
      return own.length ? (turn(), turn) : null;
    };
    const pit: Dress = (mats) => {
      const own = mats.filter((m) => pits.has(m));
      const turn = () => own.forEach((m) => (m.side = m.side === BackSide ? FrontSide : BackSide));
      return own.length ? (turn(), turn) : null;
    };
    // the other of the two: with the light on a room, or (the power flow was on from the start) without it
    const turn: Dress = () => ((u.on = !u.on), () => void (u.on = !u.on));
    const both = (other: Dress): Dress => (mats) => {
      const undo = other(mats);
      return undo && ((u.on = !u.on), () => ((u.on = !u.on), undo()));
    };
    return [turn, fade, pit, both(fade), both(pit)];
  }

  /** The programs of an open floor and room compile in slices, once the first picture stands and the page is idle; at once when a floor opens before that. */
  private warmFocus(urgent = true): void {
    if (this.disposed || !this.floors.length) return;
    if (urgent) this.focusUrgent = true;
    const key = `${this.styleKey}|${this.themeUniform.zoom!.mode}|${this.lowQuality}`;
    if (this.focusWarm?.key === key && this.focusWarm.renderer === this.renderer) return;
    this.focusWarm?.job.cancel();
    this.focusUrgent = urgent;
    const job = compileAhead(this.renderer, this.scene, this.camera, this.aheadDresses(), { clock: idleClock(() => this.focusUrgent) });
    const warm: NonNullable<typeof this.focusWarm> = { key, ready: false, renderer: this.renderer, job };
    this.focusWarm = warm;
    void job.done.then(() => {
      if (this.focusWarm !== warm || this.disposed) return;
      warm.ready = true;
      this.invalidate();
    });
  }

  /** An opened floor waits for this job before its first frame (#918). */
  private held: object | null = null;

  /**
   * A floor opens before its programs are there: its first frame would compile them all and stop the page for up to a
   * second, so the last frame stays while the GPU compiles them and the buttons answer at once (#918).
   */
  private holdForWarm(): void {
    const warm = this.focusWarm;
    if (!warm || warm.ready || this.held === warm || !this.renderer.info.render.frame) return;
    this.held = warm;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void Promise.race([warm.job.done, new Promise<void>((done) => (timer = setTimeout(done, FLOOR_HOLD_MS)))]).then(() => {
      clearTimeout(timer);
      if (this.held !== warm) return;
      this.held = null;
      this.lastFrame = 0;
      this.controls.restartFlight();
      this.invalidate();
    });
  }

  /** How the rest of the house looks beside the open room: nearly gone, into the dark of a dark look or the haze of a light one. */
  private quietLook(): QuietLook {
    const base = this.shownBase();
    const night = this.nightFactor();
    const mix = (a: string, b: string, k: number) => {
      const x = screenColour(a), y = screenColour(b);
      return x.map((v, i) => v + (y[i] - v) * k) as [number, number, number];
    };
    const p = this.style.palette;
    if (p) {
      const dark = screenColour(p.dark);
      const pale = (dark[0] + dark[1] + dark[2]) / 3 > 0.35;
      return { haze: pale ? screenColour(p.light) : dark, keep: 0.3, colour: 0.4, lift: pale ? 1 : 0.8 };
    }
    const dim = Math.max(night, this.style.dim ?? 0);
    if (this.shownNatural()) return { haze: mix("#e6e2da", "#15120f", dim), keep: 0.3, colour: 0.35, lift: 1 - 0.25 * dim, flow: FLOW_REAL };
    if (base === "neon") return { haze: screenColour("#070b17"), keep: 0.3, colour: 0.4, lift: 0.75 };
    if (base === "blueprint") return { haze: screenColour("#0b2349"), keep: 0.3, colour: 0.3, lift: 0.85 };
    if (base === "day") return { haze: screenColour("#dfe7f0"), keep: 0.3, colour: 0.45, lift: 1 };
    // real light: a grey day is as dim behind the room as over the house
    const sky = this.weather?.sky;
    const grey = sky ? Math.min(1, Math.max(0, (205 - (sky[0] + sky[1] + sky[2]) / 3) / 60)) : 0;
    const dusk = Math.max(night, 0.8 * grey);
    return { haze: mix("#d5dde3", "#0d121b", dusk), keep: 0.3, colour: 0.35, lift: 1 - 0.25 * dusk, flow: FLOW_REAL };
  }

  /** "Room on its own" (#500): the open room without the rest of the house. The house stays built, it is only not drawn. */
  private solo = false;
  setSolo(on: boolean): void {
    if (on === this.solo) return;
    this.solo = on;
    if (this.focusRoom) this.focusTo(1);
    this.invalidate();
  }

  /** The fitted view again (the window or its free part changed): the open room, else the house or the floor. */
  private reframe(ms: number): void {
    const fv = this.roomId === null ? undefined : this.floors.find((f) => zonesOf(f.floor).some((r) => r.id === this.roomId));
    const room = fv && zonesOf(fv.floor).find((r) => r.id === this.roomId);
    if (fv && room) this.frameRoom(fv, room, ms);
    else this.fit(ms);
  }

  setWallMode(mode: WallMode): void {
    this.wallMode = mode;
    this.capRoom();
    // ceiling lamps would float above cut walls
    for (const fv of this.floors) this.buildLamps(fv);
    this.invalidate();
  }

  /** Items the View hides (#268, #269) and, per floor, the ones already collapsed in its meshes. */
  private hiddenItems: ReadonlySet<string> = new Set();
  private readonly hiddenDone = new WeakMap<FloorView, Set<string>>();
  private readonly hiddenOrig = new WeakMap<BufferGeometry, Float32Array>();

  /**
   * Hide items by id without a rebuild: their triangles, edges and contact shadows lie in the floors' merged meshes,
   * so a hidden item's vertices collapse to a point (and come back from a copy kept on the first hide). Only the
   * items whose state changed are touched. Lamps are not here: they leave with their device pins.
   */
  setHiddenItems(ids: ReadonlySet<string>): void {
    if (ids === this.hiddenItems) return;
    this.hiddenItems = ids;
    for (const fv of this.floors) this.applyHidden(fv);
    this.invalidate();
  }

  private applyHidden(fv: FloorView): void {
    const done = this.hiddenDone.get(fv) ?? new Set<string>();
    if (!this.hiddenItems.size && !done.size) return;
    const touched = new Set<BufferGeometry>();
    const set = (geo: BufferGeometry, from: number, to: number, hide: boolean) => {
      const pos = geo.getAttribute("position") as PosAttr | undefined;
      if (!pos || to <= from) return;
      const arr = pos.array as Float32Array;
      let orig = this.hiddenOrig.get(geo);
      if (!orig) {
        if (!hide) return;
        orig = arr.slice();
        this.hiddenOrig.set(geo, orig);
      }
      if (hide) arr.fill(0, from * 3, to * 3);
      else arr.set(orig.subarray(from * 3, to * 3), from * 3);
      touched.add(geo);
    };
    for (const r of fv.geo.furnitureTris) {
      const hide = this.hiddenItems.has(r.id);
      if (hide === done.has(r.id)) continue;
      set(fv.geo.walls, r.start * 3, r.end * 3, hide);
      if (r.line) set(fv.geo.lines, r.line[0], r.line[1], hide);
      if (r.shadow) set(fv.geo.shadow, r.shadow[0], r.shadow[1], hide);
      if (hide) done.add(r.id);
      else done.delete(r.id);
    }
    this.hiddenDone.set(fv, done);
    for (const g of touched) (g.getAttribute("position") as PosAttr).needsUpdate = true;
  }

  /** Replace the device markers; pins are reused per entity, light cones rebuilt per floor. */
  setDevices(devices: DeviceMarker[]): void {
    this.devices = devices;
    this.syncFans(devices);
    this.labelsDirty = true;
    this.effectFloors = new Set(devices.filter((d) => d.effect && d.glow).map((d) => d.floorId));
    this.deviceFloor = new Map(devices.map((d) => [d.id, d.floorId]));
    const seen = new Set<string>();
    for (const d of devices) {
      seen.add(d.id);
      let pin = this.devicePins.get(d.id);
      if (!pin) {
        pin = { el: this.makeDevicePin(d.id), icon: "", text: "", watt: "", label: "", active: false, sense: false, danger: false, unavailable: false, glow: "", caption: "", health: "" };
        this.devicePins.set(d.id, pin);
        this.labels.append(pin.el);
      }
      // every write below invalidates style or layout: only fields that changed are written
      const el = pin.el;
      if (pin.icon !== d.icon) {
        pin.icon = d.icon;
        el.querySelector(".fp3d-dev-icon")!.innerHTML = d.icon;
      }
      if (pin.text !== d.text) {
        pin.text = d.text;
        el.querySelector(".fp3d-dev-text")!.textContent = d.text;
      }
      const caption = d.caption ?? "";
      if (pin.caption !== caption) {
        pin.caption = caption;
        el.querySelector(".fp3d-dev-name")!.textContent = caption;
      }
      const watt = d.power !== null && d.power !== undefined && d.power >= 1 ? (d.powerText ?? `${Math.round(d.power)} W`) : "";
      if (pin.watt !== watt) {
        pin.watt = watt;
        el.querySelector(".fp3d-dev-watt")!.textContent = watt;
      }
      const label = `${d.name}: ${d.text}${d.healthText ? ` (${d.healthText})` : ""}`;
      if (pin.label !== label) {
        pin.label = label;
        el.title = d.name;
        el.setAttribute("aria-label", label);
      }
      if (pin.active !== d.active) {
        pin.active = d.active;
        el.classList.toggle("fp3d-dev-on", d.active);
      }
      const sense = !!d.sense;
      if (pin.sense !== sense) {
        pin.sense = sense;
        el.classList.toggle("fp3d-dev-sense", sense);
      }
      const danger = !!d.danger;
      if (pin.danger !== danger) {
        pin.danger = danger;
        el.classList.toggle("fp3d-dev-danger", danger);
      }
      if (pin.unavailable !== d.unavailable) {
        pin.unavailable = d.unavailable;
        el.classList.toggle("fp3d-dev-na", d.unavailable);
      }
      // the health layer's badge (#619): made the first time a pin needs one
      const health = d.health ?? "";
      if (pin.health !== health) {
        if (pin.health) el.classList.remove(`fp3d-dev-h-${pin.health}`);
        pin.health = health;
        let badge = el.querySelector<HTMLElement>(".fp3d-dev-badge");
        if (health) {
          el.classList.add(`fp3d-dev-h-${health}`);
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "fp3d-dev-badge";
            badge.setAttribute("aria-hidden", "true");
            el.append(badge);
          }
          badge.innerHTML = d.healthSvg ?? "";
        } else badge?.remove();
      }
      const glow = d.glow ? `rgb(${d.glow.color.map((c) => Math.round(c * 255)).join(", ")})` : "";
      if (pin.glow !== glow) {
        pin.glow = glow;
        if (glow) el.style.setProperty("--fp3d-glow", glow);
        else el.style.removeProperty("--fp3d-glow");
      }
    }
    for (const [id, pin] of this.devicePins) {
      if (seen.has(id)) continue;
      dropLabel(pin.el);
      this.devicePins.delete(id);
    }
    // beside the editor's plan (#393) the lamps' light follows after the next frame, in a task of its own: a sync and
    // the relight of its rooms in one task made one long frame of them
    if (this.slicedEdits) this.lightsLater ||= requestAnimationFrame(() => setTimeout(() => this.lightAll(), 0));
    else this.lightAll();
    this.invalidate();
  }

  /** The lamps' light and glowing models on every floor, as the devices stand now. */
  private lightAll(): void {
    this.lightsLater = 0;
    if (this.disposed) return;
    for (const fv of this.floors) {
      this.buildGlow(fv);
      this.buildLamps(fv);
    }
    this.invalidate();
  }
  /** A relight after the next frame asked for (setDevices beside the editor's plan). */
  private lightsLater = 0;

  /** Roof windows open, tilted or with the blind down: the roof is rebuilt when that changes. */
  setRoofWindows(states: Map<string, RoofWindowState>): void {
    const key = JSON.stringify([...states]);
    if (key === this.roofWindowsKey) return;
    this.roofWindowsKey = key;
    this.roofWindows = states;
    // a new home with no floor built yet gets its roof with the first one (run 6 speed)
    if (!this.floors.length && this.pendingFloors.size) this.roofFor = null;
    else this.buildRoofMesh();
    for (const fv of this.floors) this.buildSun(fv);
    this.invalidate();
  }

  /** Energy cables; the stripes run while any cable carries power. */
  /** The hologram hangs on a solar field: the callback gets the anchor's screen position after every frame. */
  setAnchorCallback(cb: ((index: number, x: number, y: number, visible: boolean, scale: number) => void) | null): void {
    this.anchorCb = cb;
    this.labelsDirty = true;
    this.invalidate();
  }

  /**
   * The holograms' anchors: points on the solar fields with their normals (they ride up with the roof and
   * show in the house view only), and points over devices (shown on their floor as well).
   */
  setAnchors(anchors: { p: [number, number, number]; floorId: string; size: number; roof: boolean; views: "house" | "all" | "floor"; room?: string | null; near?: number; plan?: boolean; calm?: boolean; lane?: readonly [number, number] }[]): void {
    this.anchors = anchors;
    this.labelsDirty = true;
    this.invalidate();
  }

  /** Energy: how much every solar field produces (0..1 of its peak); the modules glow and sweep with it. */
  setSolarLevels(levels: Map<string, number>): void {
    this.solarLevels = levels;
    let alive = false;
    for (const l of this.roof?.lives ?? []) if (writeSolarLevels(l, levels)) alive = true;
    for (const fv of this.floors) if (fv.solarLive && writeSolarLevels(fv.solarLive, levels)) alive = true;
    this.solarActive = alive;
    this.invalidate();
  }

  /** Pool module: the pools' water colour, movement, heating shimmer and cover; an empty list clears them. */
  setPools(list: PoolPiece[]): void {
    const sig = (l: PoolPiece[]) =>
      l.map((p) => `${p.id}:${p.floorId}:${p.points.length}:${p.points[0]?.join(",")}:${p.y.toFixed(3)}:${p.color.map((c) => c.toFixed(2)).join("/")}:${p.level.toFixed(2)}:${p.flow ? 1 : 0}:${p.heat ? 1 : 0}:${p.cover.toFixed(2)}`).join(";");
    if (sig(list) === sig(this.pools)) return;
    this.pools = list;
    this.poolActive = list.some((p) => p.flow);
    for (const fv of this.floors) this.buildPoolWater(fv);
    this.invalidate();
  }

  private buildPoolWater(fv: FloorView): void {
    if (fv.poolGroup) {
      disposePools(fv.poolGroup);
      fv.group.remove(fv.poolGroup);
      fv.poolGroup = undefined;
    }
    const mine = this.pools.filter((p) => p.floorId === fv.floor.id);
    if (!mine.length) return;
    fv.poolGroup = buildPools(mine, this.flowTime);
    fv.group.add(fv.poolGroup);
  }

  /** Klang & Kino: rings around playing speakers, lines between grouped players; an empty list clears them. */
  setSound(list: SoundSource[]): void {
    const sig = (l: SoundSource[]) => l.map((s) => `${s.id}:${s.floorId}:${s.x},${s.z}:${s.level.toFixed(2)}:${s.playing ? 1 : 0}:${s.members.join("+")}`).join(";");
    if (sig(list) === sig(this.sound)) return;
    this.sound = list;
    this.soundActive = list.some((s) => s.playing);
    for (const fv of this.floors) {
      const g = (fv.soundGroup ??= (() => {
        const grp = new Group();
        grp.renderOrder = 6;
        fv.group.add(grp);
        return grp;
      })());
      for (const c of [...g.children]) {
        g.remove(c);
        (c as Mesh).geometry?.dispose();
        ((c as Mesh).material as Material | undefined)?.dispose?.();
      }
      const mine = list.filter((s) => s.floorId === fv.floor.id);
      // in the floor's own coordinates: its group already stands at the floor's elevation (#521)
      const y = 0.03;
      for (const src of mine) {
        if (!src.playing) continue;
        // (sound-rings.ts; the frame loop moves them on)
        for (const ring of soundRings(src, fv.floor.rooms, y)) g.add(ring);
      }
      // grouped players on this floor: a faint line between each pair, drawn once per pair
      const pos: number[] = [];
      const seen = new Set<string>();
      for (const src of mine)
        for (const other of src.members) {
          const o = mine.find((x) => x.id === other);
          if (!o || o === src) continue;
          const key = [src.id, o.id].sort().join("|");
          if (seen.has(key)) continue;
          seen.add(key);
          pos.push(src.x, y + 0.02, src.z, o.x, y + 0.02, o.z);
        }
      if (pos.length) {
        const geo = new Geometry();
        geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
        const line = new LineSegments(geo, new LineBasicMaterial({ color: 0x37e0ff, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false }));
        line.userData = { soundLine: true };
        g.add(line);
      }
    }
    this.invalidate();
  }

  /** The rings grow out of a playing speaker and fade; called every frame while anything plays. */
  private animateSound(now: number): void {
    for (const fv of this.floors) for (const c of fv.soundGroup?.children ?? []) if (c.userData.sound) growRing(c, now / 1000);
  }

  setFlows(flows: FlowPiece[]): void {
    this.flows = flows;
    const now = this.flowSeconds();
    const next = new Map<string, { speed: number; offset: number }>();
    for (const f of flows) {
      const key = flowKey(f);
      const speed = flowSpeed(f.power);
      const prev = this.flowPhase.get(key);
      // keep time * speed + offset continuous across the change
      next.set(key, { speed, offset: prev ? now * (prev.speed - speed) + prev.offset : 0 });
    }
    this.flowPhase = next;
    // nobody wants moving light: the cables stand still, and no frame is drawn for them (a module's lines go on as before)
    this.flowActive = flows.some((f) => f.power > 0.5 && !(f.mix && (f.power < 5 || this.motionQuery?.matches)));
    for (const fv of this.floors) this.buildFlows(fv);
    this.setCables();
    this.invalidate();
  }

  /** The power flow (#871): its cables' layer, lent by the 3D view from a lazy chunk once the flow is switched on. */
  private cables: FlowCables | null = null;
  attachFlowCables(cables: FlowCables): void {
    this.cables ??= cables;
    this.setCables();
    this.invalidate();
  }

  private setCables(): void {
    this.cables?.set(this.flows.flatMap((f) => (f.mix ? [{ ...f, mix: f.mix, ...(this.flowPhase.get(flowKey(f)) ?? { speed: 0, offset: 0 }) }] : [])));
  }

  /** Where the cables run on the picture (px): the labels keep off them. */
  flowLines(): CableLine[] {
    return this.cables?.lines(this.camera, this.size.w, this.size.h) ?? [];
  }

  private stepCables(dt: number): boolean {
    const { w, h } = this.size;
    return !!this.cables?.step(dt, this.flowSeconds(), !!this.motionQuery?.matches, this.floorMap, { w, h, ratio: this.renderer.getPixelRatio(), pxPerMetre: h / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.controls.view.radius), theta: this.controls.view.theta, phi: this.controls.view.phi });
  }

  /** While the power flow shows the house steps back: as quiet as what lies around an open room (#806), and a roof one sees through. */
  private flowQuiet = false;
  setFlowQuiet(on: boolean): void {
    if (on === this.flowQuiet) return;
    this.flowQuiet = on;
    this.aimFocus();
    this.invalidate();
  }

  /** Pool module: the pipes drawn as tubes (their water flows in the flow layer). */
  setPipes(pipes: PipeTube[]): void {
    this.pipes = pipes;
    for (const fv of this.floors) this.buildPipes(fv);
    this.invalidate();
  }

  /** A module's see-through surfaces (a warm tint on a room's floor, soil under a lawn). */
  setPatches(patches: PatchPiece[]): void {
    this.patches = patches;
    for (const fv of this.floors) this.buildPatches(fv);
    this.invalidate();
  }

  private buildPatches(fv: FloorView): void {
    const mine = this.patches.filter((t) => t.floorId === fv.floor.id && t.points.length >= 3 && t.opacity > 0);
    const sig = JSON.stringify(mine);
    if (sig === fv.patchSig) return;
    fv.patchSig = sig;
    for (const glow of [false, true]) {
      const p: number[] = [];
      const c: number[] = [];
      for (const t of mine) {
        if (!!t.glow !== glow) continue;
        const a = Math.min(1, t.opacity);
        for (const tri of triangulate(t.points)) {
          for (const i of tri) {
            p.push(t.points[i][0], t.y, t.points[i][1]);
            c.push(t.color[0], t.color[1], t.color[2], a);
          }
        }
      }
      const mesh = glow ? fv.patchGlowMesh : fv.patchMesh;
      const g = new Geometry();
      g.setAttribute("position", new Float32BufferAttribute(p, 3));
      g.setAttribute("color", new Float32BufferAttribute(c, 4));
      mesh.geometry.dispose();
      mesh.geometry = g;
      mesh.visible = p.length > 0;
    }
  }


  private buildPipes(fv: FloorView): void {
    const mine = this.pipes.filter((t) => t.floorId === fv.floor.id);
    const sig = JSON.stringify(mine);
    if (sig === fv.pipeSig) return;
    fv.pipeSig = sig;
    const buf = new GeoBuffer();
    for (const t of mine) pushPipeTube(buf, t);
    fv.pipeMesh.geometry.dispose();
    fv.pipeMesh.geometry = buf.geometry();
    fv.pipeMesh.visible = buf.count > 0;
  }

  /** People in their rooms (pink markers in the floor and room views). */
  /** How people stand in the house: a simple neon figure or a round pin (the ⚙ menu). */
  setPersonLook(look: "figure" | "pin"): void {
    if (look === this.personLook) return;
    this.personLook = look;
    this.setPersons(this.persons);
  }

  /**
   * A person as a flat neon silhouette, 1.6 m tall, facing +z (turned to the camera each frame): limbs as strips,
   * a round head, a ring on the floor; a wider, faint copy around it glows. Two meshes, a few hundred triangles.
   */
  private makeFigure(color: string): Group {
    const build = (grow: number): Geometry => {
      const p: number[] = [];
      const strip = (ax: number, ay: number, bx: number, by: number, w: number) => {
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const nx = (-(by - ay) / len) * (w / 2 + grow);
        const ny = ((bx - ax) / len) * (w / 2 + grow);
        p.push(ax + nx, ay + ny, 0, bx + nx, by + ny, 0, bx - nx, by - ny, 0, ax + nx, ay + ny, 0, bx - nx, by - ny, 0, ax - nx, ay - ny, 0);
      };
      const n = 18;
      const r = 0.14 + grow;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const b = ((i + 1) / n) * Math.PI * 2;
        p.push(0, 1.47, 0, Math.cos(a) * r, 1.47 + Math.sin(a) * r, 0, Math.cos(b) * r, 1.47 + Math.sin(b) * r, 0);
      }
      strip(0, 1.32, 0, 0.8, 0.13); // body
      strip(0, 1.24, -0.28, 0.9, 0.07); // arms
      strip(0, 1.24, 0.28, 0.9, 0.07);
      strip(-0.02, 0.82, -0.15, 0.02, 0.08); // legs
      strip(0.02, 0.82, 0.15, 0.02, 0.08);
      const geo = new Geometry();
      geo.setAttribute("position", new Float32BufferAttribute(p, 3));
      return geo;
    };
    const core = new Mesh(build(0), new MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide, forceSinglePass: true }));
    const glow = new Mesh(
      build(0.05),
      new MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true }),
    );
    core.renderOrder = 6;
    glow.renderOrder = 5;
    const fig = new Group();
    fig.add(glow, core);
    fig.visible = false;
    return fig;
  }

  private dropFigure(id: string): void {
    const fig = this.figures.get(id);
    if (!fig) return;
    this.scene.remove(fig);
    for (const m of fig.children as Mesh[]) {
      m.geometry.dispose();
      (m.material as MeshBasicMaterial).dispose();
    }
    this.figures.delete(id);
  }

  setPersons(persons: PersonPin[]): void {
    this.labelsDirty = true;
    this.persons = persons;
    const seen = new Set<string>();
    for (const p of persons) {
      seen.add(p.id);
      let pin = this.personPins.get(p.id);
      if (!pin) {
        pin = document.createElement("div");
        pin.className = "fp3d-person";
        pin.dataset.entity = p.id;
        const id = p.id;
        pin.addEventListener("pointerdown", (e) => e.stopPropagation());
        pin.addEventListener("click", (e) => {
          e.stopPropagation();
          const target = this.persons.find((x) => x.id === id);
          if (!target?.entity) return;
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const h = this.host.getBoundingClientRect();
          this.options.onDeviceHold?.(target.entity, r.left + r.width / 2 - h.left, r.top + r.height / 2 - h.top);
        });
        this.personPins.set(p.id, pin);
        this.labels.append(pin);
      }
      pin.title = p.name;
      pin.setAttribute("aria-label", p.name);
      pin.style.setProperty("--fp3d-pc", p.color ?? "#ff5fd2");
      // located people stand as a figure (the pin then only carries the name above its head)
      const figure = this.personLook === "figure" && !!p.entity && !p.thing;
      pin.classList.toggle("fp3d-person-figure", figure);
      const fig = this.figures.get(p.id);
      if (figure && (!fig || fig.userData.color !== (p.color ?? "#ff5fd2"))) {
        this.dropFigure(p.id);
        const made = this.makeFigure(p.color ?? "#ff5fd2");
        made.userData.color = p.color ?? "#ff5fd2";
        this.figures.set(p.id, made);
        this.scene.add(made);
      } else if (!figure && fig) this.dropFigure(p.id);
      pin.classList.toggle("fp3d-person-tap", !!p.entity);
      if (pin.dataset.picture !== (p.picture ?? "") || pin.dataset.initials !== p.initials || pin.dataset.tag !== (p.tag ?? "")) {
        pin.dataset.picture = p.picture ?? "";
        pin.dataset.initials = p.initials;
        pin.dataset.tag = p.tag ?? "";
        pin.replaceChildren();
        const face = document.createElement("span");
        face.className = "fp3d-person-face";
        if (p.picture) {
          const img = document.createElement("img");
          img.src = p.picture;
          img.alt = "";
          img.addEventListener("error", () => img.replaceWith(document.createTextNode(p.initials)));
          face.append(img);
        } else face.textContent = p.initials;
        pin.append(face);
        if (p.tag) {
          const tag = document.createElement("span");
          tag.className = "fp3d-person-tag";
          tag.textContent = p.tag;
          pin.append(tag);
        }
      }
    }
    for (const [id, pin] of this.personPins) {
      if (seen.has(id)) continue;
      dropLabel(pin);
      this.personPins.delete(id);
      this.personAt.delete(id);
      this.dropFigure(id);
    }
    this.invalidate();
  }

  /**
   * A person shown at a point (#637): their pin and figure stand where the dots layer eased them to (no glide of its
   * own on top), faded with the dot on a jump. Called each frame while the dot moves.
   */
  movePerson(id: string, floorId: string, x: number, z: number, alpha: number): void {
    const p = this.persons.find((q) => q.id === id && !q.thing);
    if (!p) return;
    p.floorId = floorId;
    p.x = x;
    p.z = z;
    this.personAt.set(id, { floorId, x, z });
    const pin = this.personPins.get(id);
    const o = alpha >= 0.995 ? "" : alpha.toFixed(2);
    if (pin && pin.style.opacity !== o) pin.style.opacity = o;
    const fig = this.figures.get(id);
    if (fig) {
      // the figure stands on the dot in this very frame (figures and labels are placed after the render otherwise)
      if (fig.visible) {
        fig.position.x = x;
        fig.position.z = z;
      }
      const [glow, core] = fig.children as Mesh[];
      (glow.material as MeshBasicMaterial).opacity = 0.22 * alpha;
      (core.material as MeshBasicMaterial).opacity = 0.9 * alpha;
    }
    this.labelsDirty = true;
    this.invalidate();
  }

  /** Entities opened by tapping furniture or openings in 3D (by furniture / opening id). */
  setPickTargets(furniture: Map<string, string>, openings: Map<string, string>): void {
    this.pickFurniture = furniture;
    this.pickOpenings = openings;
  }

  /** Look of the 3D view: neon, blueprint or day. Instant: colours are mapped in the shaders. */
  /** An accent colour of the user's choice for the neon look ("#rrggbb"), null for the stock cyan. */
  setAccent(hex: string | null): void {
    const rgb = parseAccent(hex);
    const on = rgb ? 1 : 0;
    if (on === accentOnUniform.value && (!rgb || accentUniform.value.equals(new Vector3(...rgb)))) return;
    accentOnUniform.value = on;
    if (rgb) accentUniform.value.set(...rgb);
    this.invalidate();
  }

  /** A classic look: the style of that name. */
  setTheme(theme: Theme): void {
    this.setStyle(styleById(theme) ?? styleById("neon")!);
  }

  /**
   * The style (#436, from NeonPlan 3D 3.1, MIT, (c) 2026 Mastershort): a classic look, a colour palette, or natural
   * materials with cheap realism. Palettes and the realism switches are shader numbers of this view (instant, no
   * shader compiles); natural materials and dark cut tops build the house once in their colours.
   */
  setStyle(style: StyleDef): void {
    const key = JSON.stringify(style);
    if (key === this.styleKey) return;
    this.styleKey = key;
    this.style = style;
    const natural = !!style.natural;
    const cutTop = natural && style.cutDark ? 0x34373d : null;
    const baseChanged = style.base !== this.theme;
    this.theme = style.base;
    // wall colours are built in only where they show: the Homely styles and Realistic (#437)
    const tints = this.wallTintsOn(natural);
    const repaint = natural !== this.palette.natural || cutTop !== this.palette.cutTop || tints !== this.palette.tints;
    // items' own role colours as they are: in the Homely styles and Realistic (#602)
    const own = natural || style.base === "realistic";
    const ownChanged = own !== this.palette.own;
    // Day shows the colours an item has of its own as they are too, and only those (#877)
    const items = own || (style.base === "day" && !style.palette);
    const itemsChanged = items !== this.palette.items;
    this.palette = { natural, cutTop, tints, own, items };
    this.themeUniform.value = style.palette || natural ? STYLE_LOOK : themeIndex(style.base);
    applyStyleUniforms(style, this.themeUniform.style);
    // waste bins, pack items and items in colours of their own (#12) keep them in the light looks and on natural
    // materials: drawn anew in full colour (#609)
    const light = style.base !== "neon" || natural;
    // only between neon, Day and High contrast (each draws own colours its own way, #877), and only the
    // floors with such items (#131); natural materials build every floor in their colours, Realistic its wood and fabric (#875)
    const redraw = repaint || ownChanged || ((light !== this.lightLook || itemsChanged) && !!this.building?.floors.some((f) => f.furniture.some(hasOwnColours)));
    this.lightLook = light;
    this.usePalette();
    if (redraw) this.rebuilds.request(true);
    const blending = lineBlending(style.base, natural);
    const lineMats = [...this.floors.map((f) => f.materials.lines), ...(this.roof ? [this.roof.lines, this.roof.winLines] : []), ...(this.flat?.lines ?? [])];
    for (const m of lineMats) {
      if (m.blending === blending) continue;
      m.blending = blending;
      m.needsUpdate = true;
    }
    if (baseChanged) this.setBase(style.base);
    else this.placeGround();
    this.styleFloors();
    this.applyTierFlags();
    this.placeRealSky();
    this.focusStyle();
    this.aheadSoon();
    // a zoom style over the new style (#456): its numbers stay, what it needs follows
    if (this.zoomWanted) this.syncZoom();
    this.invalidate();
  }

  /**
   * The zoom style (#456, from NeonPlan 3D 3.2.0, MIT, (c) 2026 Mastershort): far away the house keeps this view's
   * style, zoomed in it blends into `style` by the camera's distance – shader numbers only, no rebuild while zooming.
   * Null: none (the programs carry nothing of it then). Realistic is never a zoom style, nor under one.
   */
  setZoomStyle(style: StyleDef | null): void {
    if (!style && !this.zoomWanted) return;
    this.zoomWanted = style;
    this.syncZoom();
  }

  /** How late the zoom style sets in: 0 early (from an opened floor on) … 1 late (only close up in a room). */
  setZoomLate(late: number): void {
    const v = Math.min(1, Math.max(0, late));
    if (v === this.zoomLate) return;
    this.zoomLate = v;
    this.invalidate();
  }

  /** Where the zoom style applies: every room at once, or only the room zoomed into (the rest keeps its look). */
  setZoomScope(scope: ZoomScope): void {
    if (scope === this.zoomScope) return;
    this.zoomScope = scope;
    // from the far look again; the parts outside the shader follow the new scope
    this.zoomReset();
    this.invalidate();
  }

  /** The zoom style over the style shown now: its numbers, the programs that carry it, the colours it needs. */
  private syncZoom(): void {
    const z = this.themeUniform.zoom!;
    const near = zoomUsable(this.style, this.zoomWanted);
    const changed = JSON.stringify(near) !== JSON.stringify(this.zoomStyle);
    this.zoomStyle = near;
    if (near) applyZoomStyle(z, near);
    // the house is built a second time only where the zoom style's palette differs from this view's (natural materials)
    const pal = near ? this.paletteOf(near) : null;
    const own = this.palette;
    const twin = pal && (pal.natural !== own.natural || pal.cutTop !== own.cutTop || pal.tints !== own.tints || pal.own !== own.own || pal.items !== own.items) ? pal : null;
    const rebuild = JSON.stringify(twin) !== JSON.stringify(this.zoomPalette);
    this.zoomPalette = twin;
    const mode = !near ? 0 : twin ? 2 : 1;
    if (mode !== z.mode) {
      z.mode = mode;
      // the themed programs carry the zoom style's code only while there is one: compiled anew once
      this.scene.traverse((o) => {
        const m = (o as Mesh).material as Material | undefined;
        if (m && !Array.isArray(m) && (m.userData?.fp3dThemed || m.userData?.fp3dPattern)) m.needsUpdate = true;
      });
    }
    if (changed) this.zoomReset();
    else if (this.zoomOn) this.zoomExtras();
    if (rebuild) this.rebuilds.request(true);
    this.invalidate();
  }

  /** Back to the far look (a new zoom style, a new scope): the blend, the room, the parts outside the shader. */
  private zoomReset(): void {
    const z = this.themeUniform.zoom!;
    this.zoomNow = 0;
    this.zoomShown = -1;
    this.zoomRoomKey = null;
    z.uZoom.value = 0;
    writeZoomMask(z, null);
    if (this.zoomOn) {
      this.zoomOn = false;
      this.zoomExtras();
    }
    this.options.onZoom?.(0, this.zoomStyle);
    this.sky?.fade(0);
  }

  /** The palette a style builds the house in (natural materials, dark cut tops, wall colours). */
  private paletteOf(s: StyleDef): { natural: boolean; cutTop: number | null; tints: boolean; own: boolean; items: boolean } {
    const natural = !!s.natural;
    const own = natural || s.base === "realistic";
    return { natural, cutTop: natural && s.cutDark ? 0x34373d : null, tints: (natural || s.base === "realistic") && hasWallColours(this.building), own, items: own || (s.base === "day" && !s.palette) };
  }

  /**
   * The live parts of furniture (a cupboard door, a drawer) are drawn with plain vertex colours, outside the look's
   * shader, so the homely styles' navy-to-grey rule never reaches them: built in the far neon palette under a zoom style,
   * kitchen fronts stayed dark blue while the house around them was homely (#1259). A door is looked at from close up,
   * so it is built in the zoom style's (near) palette, and a change of that palette builds it again.
   */
  private syncLive(): void {
    const look = furnitureLook() + (this.zoomPalette ? `|z${JSON.stringify(this.zoomPalette)}` : "");
    this.live.sync(this.floors, look, (make) => {
      if (!this.zoomPalette) return make();
      this.useZoomPalette();
      try {
        return make();
      } finally {
        this.usePalette();
      }
    });
    // own models (#633): their own materials in the realistic look, boxes at the Tablet quality (this view's palette)
    this.usePalette();
    this.models.sync(this.floors, this.realism.active, this.lowQuality, `${look}|${paletteKey()}`);
  }

  /** The zoom style's palette in the shared modules, for the second build (mode 2). */
  private useZoomPalette(): void {
    const p = this.zoomPalette;
    if (!p) return;
    setNaturalPalette(p.natural, p.cutTop);
    setWallTints(p.tints, this.building?.settings.facade_color, this.building?.settings.frame_color, this.building?.settings.door_color);
    setTrueColours(p.own, p.items);
    setLightLook(p.natural || this.zoomStyle?.base !== "neon");
  }

  /** Builds something a second time in the zoom style's palette when it differs (mode 2), its colours the second colour. */
  private zoomTwin<T>(build: () => T): T {
    if (!this.zoomPalette) return build();
    let twin: T;
    this.useZoomPalette();
    try {
      twin = build();
    } finally {
      this.usePalette();
    }
    const own = build();
    pairColors(own, twin);
    pairRoomColors(own, twin);
    return own;
  }

  /**
   * Every frame with a zoom style: the blend from the camera's distance, gliding after the camera; "only the room"
   * limits it to the opened room or the one under the view's centre (a new room: the old one fades back first). The
   * parts outside the shader follow at the middle (every room only). Whether it still glides.
   */
  private stepZoom(dt: number): boolean {
    const near = this.zoomStyle;
    if (!near) return false;
    const z = this.themeUniform.zoom!;
    let want = zoomTarget(this.controls.view.radius / Math.max(1, this.houseRadius), this.zoomLate);
    const roomOnly = this.zoomScope === "room";
    if (roomOnly) {
      const room = this.zoomRoom();
      const key = room?.key ?? null;
      if (key !== this.zoomRoomKey) {
        if (this.zoomRoomKey !== null && this.zoomNow > 0.02) want = 0;
        else {
          this.zoomRoomKey = key;
          this.zoomNow = 0;
          writeZoomMask(z, room?.points ?? null);
          if (room) writeZoomLevel(z, room.fv.group.getWorldPosition(this.levelAt).y, room.fv.floor.height);
          else want = 0;
        }
      } else if (room) writeZoomLevel(z, room.fv.group.getWorldPosition(this.levelAt).y, room.fv.floor.height);
      else want = 0;
    }
    this.zoomNow = zoomGlide(this.zoomNow, want, dt);
    const m = this.zoomNow;
    // meshes built without a twin (lamps, screens, the roof) give their own colours as the second colour
    if (z.mode === 2)
      this.scene.traverse((o) => {
        const mat = (o as Mesh).material as Material | undefined;
        if (mat && !Array.isArray(mat) && mat.userData?.fp3dThemed) ensureZoomColors((o as Mesh).geometry as BufferGeometry | undefined);
      });
    if (m !== this.zoomShown) {
      this.zoomShown = m;
      z.uZoom.value = m;
      const on = !roomOnly && m >= 0.5;
      if (on !== this.zoomOn) {
        this.zoomOn = on;
        this.zoomExtras();
      }
      this.options.onZoom?.(roomOnly ? 0 : m, near);
      this.sky.fade(roomOnly ? 0 : m);
    }
    return m !== want;
  }

  /** "Only the room": the opened room, else the room under the view's centre on the floor it stands on. */
  private zoomRoom(): { key: string; fv: FloorView; points: Vec2[] } | null {
    if (this.roomId !== null) {
      for (const fv of this.floors) {
        const r = zonesOf(fv.floor).find((x) => x.id === this.roomId);
        if (r) return { key: `${fv.floor.id}/${r.id}`, fv, points: r.points };
      }
    }
    const t = this.controls.view.target;
    const shown = this.floors.filter((fv) => fv.o > 0.5 && (this.floorId === null || fv.floor.id === this.floorId));
    let best: FloorView | null = null;
    for (const fv of shown) {
      const y = fv.floor.elevation + fv.y;
      if (y <= t.y + 0.3 && (!best || y > best.floor.elevation + best.y)) best = fv;
    }
    best ??= shown[0] ?? null;
    const r = best?.floor.rooms.find((x) => pointInPolygon([t.x, t.z], x.points));
    return best && r ? { key: `${best.floor.id}/${r.id}`, fv: best, points: r.points } : null;
  }

  /** The parts outside the shader (lines, ground, floor pattern, glass, displays, lamp light) take the style shown. */
  private zoomExtras(): void {
    const s = this.zoomOn && this.zoomStyle ? this.zoomStyle : this.style;
    const blending = lineBlending(s.base, !!s.natural);
    for (const m of [...this.floors.map((f) => f.materials.lines), ...(this.roof ? [this.roof.lines, this.roof.winLines] : []), ...(this.flat?.lines ?? [])]) {
      if (m.blending === blending) continue;
      m.blending = blending;
      m.needsUpdate = true;
    }
    this.placeGround();
    this.styleFloors();
    this.applyTierFlags();
  }

  /** Whether the parts outside the shader show natural materials now, and the classic look under them (#456). */
  private shownNatural(): boolean {
    return this.zoomOn && this.zoomStyle ? !!this.zoomStyle.natural : this.palette.natural;
  }
  private shownBase(): Theme {
    return this.zoomOn && this.zoomStyle ? this.zoomStyle.base : this.theme;
  }

  /** Whether the walls are built in their own colours: in the Homely styles and Realistic, when the home has any (#437). */
  private wallTintsOn(natural: boolean): boolean {
    return (natural || this.theme === "realistic") && hasWallColours(this.building);
  }

  /** This view's palette and light look in the shared modules, before it models anything (several views on a page). */
  private usePalette(): void {
    setNaturalPalette(this.palette.natural, this.palette.cutTop);
    // a home that got its first wall colour (or lost its last) builds them in without a style change
    this.palette.tints = this.wallTintsOn(this.palette.natural);
    setWallTints(this.palette.tints, this.building?.settings.facade_color, this.building?.settings.frame_color, this.building?.settings.door_color);
    setTrueColours(this.palette.own, this.palette.items);
    setLightLook(this.lightLook);
  }

  /**
   * The style's extras per floor: the neon floor pattern (off on natural materials), lamp light on real materials,
   * glass and the displays of running devices, and the floor levels the shader learns each frame.
   */
  private styleFloors(): void {
    const natural = this.shownNatural();
    const lit = natural ? DAY_LAMPS : this.nightLamps();
    const shown = this.zoomOn && this.zoomStyle ? this.zoomStyle : this.style;
    const dim = natural ? (shown.dim ?? 0) : 0;
    const dark = !natural && darkLook(shown);
    for (const fv of this.floors) {
      lightOnSurfaces(fv.materials.glow as MeshBasicMaterial, lit, dark);
      glassLook(fv.materials.glass as MeshBasicMaterial, natural, dim);
      coneLook(fv.materials.cones as MeshBasicMaterial, !!lit || dark);
      screenLook(fv.materials.screens as MeshBasicMaterial, natural, dim);
      // the glass's opacity follows the floor's fade (applyFloor): put in place again
      fv.appliedO = -1;
      this.applyFloor(fv);
    }
  }

  /** Every frame: the shader learns where each floor lies now (floors move when they fan out or lift). */
  private stepFloorLevels(): void {
    if (this.themeUniform.value !== STYLE_LOOK && (!this.zoomStyle || this.themeUniform.zoom?.uZTheme.value !== STYLE_LOOK)) return;
    for (const fv of this.floors) {
      const y = fv.group.getWorldPosition(this.levelAt).y;
      for (const m of [fv.materials.floor, fv.materials.wall, ...(fv.materials.joints ? [fv.materials.joints] : [])]) floorLevelUniform(m).value = y;
    }
  }
  private readonly levelAt = new Vector3();

  /** The classic look under the style: the realistic look's lights, the sun's patches. */
  private setBase(theme: Theme): void {
    // the neon ground grid would vanish on the light background anyway
    this.placeGround();
    this.realism.enable(this.scene, theme === "realistic");
    this.applyRealism();
    // own models (#633) keep their own materials in the realistic look only
    this.syncLive();
    // the realistic look's lit surfaces compile in the background; the last picture stays until they are ready (#131)
    this.warming = null;
    if (this.realism.active) this.warm();
    // real shadows replace the drawn patches of sunlight
    for (const fv of this.floors) {
      fv.sunSig = "-";
      this.buildSun(fv);
    }
    this.buildSunFx();
    this.invalidate();
  }

  /** The realistic look's shadows on this device (null: none – phones, or the house's sun shadow switched off). */
  private realPlan(): ShadowPlan | null {
    return this.theme === "realistic" ? shadowPlan(this.tier, this.lowQuality, this.building?.settings.sun_shadow !== false) : null;
  }

  /** The realistic look: shadows for this device and renderer, and the light of the sun and sky as they stand. */
  private applyRealism(): void {
    this.realism.setPlan(this.renderer, this.realPlan());
    this.updateRealism();
  }

  private updateRealism(): void {
    if (!this.realism.active) return;
    const frame = this.arcFrame();
    const b = this.building;
    const gf = b ? groundFloor(b) : null;
    // the lawn lies a little under the drawn ground (outdoor areas, terraces) so they cover it
    // with the neighbourhood from the map it lies under the map's flat layers too (#463)
    const below = b?.settings.surroundings?.on ? DEEPEST - 0.03 : -0.03;
    const lawn = gf && frame ? gf.elevation + groundUnder(gf, { x: frame.x - frame.r, z: frame.z }) + below - flatDrop(b) : -0.23;
    this.realism.update(this.sun, this.weather, b?.settings.north ?? 0, frame ? { x: frame.x, y: lawn, z: frame.z, r: Math.max(12, frame.r * 1.8) } : { x: 0, y: lawn, z: 0, r: 15 });
  }

  /** Furnishing mode: dragging furniture and lamps moves them instead of turning the view. */
  setFurnishMode(on: boolean): void {
    this.furnish = on;
    if (!on) this.selectFurniture(null);
    this.invalidate();
  }

  /** Select a furniture item (wireframe box), or none. */
  selectFurniture(id: string | null): void {
    if (id && this.selectedDevice) this.selectDevice(null);
    this.selectedFurniture = id;
    this.updateGhost();
    this.invalidate();
  }

  /** Further pieces chosen with it (a block, a multi choice): each gets a wireframe box too. */
  selectFurnitureSet(ids: readonly string[]): void {
    if (ids.length === this.selectedSet.length && ids.every((id, i) => id === this.selectedSet[i])) return;
    this.selectedSet = [...ids];
    this.updateGhost();
    this.invalidate();
  }

  /** The light out of lit windows onto the ground (#274): a setting of this device, off by default. */
  private windowSpill = false;

  setWindowSpill(on: boolean): void {
    if (on === this.windowSpill) return;
    this.windowSpill = on;
    for (const fv of this.floors) this.buildSpill(fv, this.lightSources(fv));
    this.invalidate();
  }

  /** Position of the sun; sunlight falls through windows facing it. */
  setSun(sun: SunState | null): void {
    this.sun = sun;
    for (const fv of this.floors) this.buildSun(fv);
    const night = this.nightFactor().toFixed(2);
    if (night !== this.spillNight) {
      this.spillNight = night;
      for (const fv of this.floors) this.buildSpill(fv, this.lightSources(fv));
    }
    // dusk and dawn change how lamp light falls in Realistic
    const lit = this.nightLamps();
    if (lit !== this.litNow) {
      this.litNow = lit;
      this.styleFloors();
    }
    this.placeSky();
    this.placeRealSky();
    this.buildSunFx();
    this.updateRealism();
    this.invalidate();
  }
  private litNow = 0;

  /**
   * Realistic after sunset: how strongly lamps light the surfaces they fall on, rising while it gets dark; 0 by day (and
   * without a sun), when their light is added as before. Added in the dark it hid the wood and the rugs under one pale yellow.
   */
  private nightLamps(): number {
    const night = this.shownBase() === "realistic" && !this.shownNatural() ? this.nightFactor() : 0;
    return night && DAY_LAMPS + (NIGHT_LAMPS - DAY_LAMPS) * night;
  }

  /** The sun's way across the sky today (null: no place known): drawn as an arc over the house. */
  setSunPath(path: SunPath | null, letters?: [string, string, string, string], timeStyle?: TimeStyle): void {
    this.sunPath = path;
    if (letters) this.compassLetters = letters;
    if (timeStyle) this.timeStyle = timeStyle;
    this.buildSunFx();
    this.invalidate();
  }

  /** How high the sun's way is drawn (#319); the sun's real angle still lights and shades the house. */
  setSunHeight(mode: SunHeight): void {
    if (mode === this.sunHeight) return;
    this.sunHeight = mode;
    this.buildSunFx();
    this.invalidate();
  }

  /** Weather outside: particles over the plot, fog, a dimmer sun; nothing on the tablet level but the dimming. */
  setWeather(weather: WeatherView | null): void {
    this.weather = weather;
    for (const fv of this.floors) this.buildSun(fv);
    this.applyWeather();
    this.placeSky();
    this.placeRealSky();
    this.buildSunFx();
    this.updateRealism();
    this.invalidate();
  }

  /** Festive roof (#594): how much snow lies on the roof (0 … 1); it fades in and out, the roof is not built again. */
  setRoofSnow(level: number): void {
    this.festive.setSnow(level);
    this.invalidate();
  }

  /** Festive roof (#594): the fairy lights along the eaves (off, warm white, colourful), the whole outline or not. */
  setRoofLights(mode: RoofLightsMode, outline = false): void {
    this.festive.setLights(mode, outline);
    this.invalidate();
  }

  private applyWeather(): void {
    const w = this.weather;
    const on = !!w && !this.lowQuality;
    const skyColor = w ? new Color(w.sky[0] / 255, w.sky[1] / 255, w.sky[2] / 255) : null;
    this.scene.fog = on && w.fog > 0 && skyColor ? new FogExp2(skyColor, 0.01 + 0.035 * w.fog) : null;
    const rainCount = on ? Math.round(700 * w.rain) : 0;
    const snowCount = on ? Math.round(450 * w.snow) : 0;
    this.seedParticles(this.rain, rainCount * 2, true);
    this.seedParticles(this.snow, snowCount, false);
    this.rain.visible = rainCount > 0;
    this.snow.visible = snowCount > 0;
  }

  /** Random positions over the plot (rain as pairs: a streak's top and bottom). */
  private seedParticles(obj: LineSegments | Points, vertices: number, streaks: boolean): void {
    const current = obj.geometry.getAttribute("position") as Float32BufferAttribute | undefined;
    if ((current?.count ?? 0) === vertices) return;
    const b = this.weatherBox;
    const p = new Float32Array(vertices * 3);
    const step = streaks ? 2 : 1;
    for (let i = 0; i < vertices; i += step) {
      const x = b.x0 + Math.random() * (b.x1 - b.x0);
      const y = b.y0 + Math.random() * (b.y1 - b.y0);
      const z = b.z0 + Math.random() * (b.z1 - b.z0);
      p.set([x, y, z], i * 3);
      if (streaks) p.set([x, y - 0.45, z], i * 3 + 3);
    }
    obj.geometry.dispose();
    const g = new Geometry();
    g.setAttribute("position", new Float32BufferAttribute(p, 3));
    obj.geometry = g;
  }

  /** Lets rain fall and snow drift; true while something moved. */
  private stepWeather(now: number): boolean {
    const w = this.weather;
    if (!w || (!this.rain.visible && !this.snow.visible)) {
      this.weatherLast = 0;
      return false;
    }
    const dt = this.weatherLast ? Math.min(0.1, (now - this.weatherLast) / 1000) : 0;
    this.weatherLast = now;
    if (!dt) return true;
    const b = this.weatherBox;
    const span = b.y1 - b.y0;
    const drift = w.wind * 2.5;
    if (this.rain.visible) {
      const a = this.rain.geometry.getAttribute("position") as Float32BufferAttribute;
      const p = a.array as Float32Array;
      const fall = (8 + 4 * w.rain) * dt;
      for (let i = 0; i < p.length; i += 6) {
        let y = p[i + 1] - fall;
        let x = p[i] + drift * dt;
        if (y < b.y0) {
          y += span;
          x = b.x0 + Math.random() * (b.x1 - b.x0);
        }
        if (x > b.x1) x -= b.x1 - b.x0;
        p[i] = x;
        p[i + 1] = y;
        p[i + 3] = x - drift * 0.05;
        p[i + 4] = y - 0.45;
        p[i + 5] = p[i + 2];
      }
      a.needsUpdate = true;
    }
    if (this.snow.visible) {
      const a = this.snow.geometry.getAttribute("position") as Float32BufferAttribute;
      const p = a.array as Float32Array;
      const t = now / 1000;
      for (let i = 0; i < p.length; i += 3) {
        let y = p[i + 1] - (0.9 + 0.6 * w.snow) * dt;
        let x = p[i] + (drift + Math.sin(t + i) * 0.4) * dt;
        if (y < b.y0) {
          y += span;
          x = b.x0 + Math.random() * (b.x1 - b.x0);
        }
        if (x > b.x1) x -= b.x1 - b.x0;
        p[i] = x;
        p[i + 1] = y;
      }
      a.needsUpdate = true;
    }
    return true;
  }

  /** The sun by day, the moon by night: a disc far out along its direction, paler under clouds. */
  private placeSky(): void {
    const sun = this.sun;
    const w = this.weather;
    const cloud = w?.cloud ?? 0;
    const night = !sun || sun.elevation < -3;
    // the real sky draws the sun and the moon in its phase (#476): no second, flat disc in 3D
    if (!sun || !w || w.disc === false || cloud > 0.85 || (!night && sun.elevation < 1) || this.realSkyOn()) {
      this.skyDisc.visible = false;
      return;
    }
    const north = (this.building?.settings.north ?? 0) * DEG;
    const az = (night ? sun.azimuth + 180 : sun.azimuth) * DEG;
    const el = Math.max(10, Math.abs(sun.elevation)) * DEG;
    const { center, r } = this.skyFrame();
    const dir = new Vector3(Math.sin(north + az) * Math.cos(el), Math.sin(el), -Math.cos(north + az) * Math.cos(el));
    this.skyDisc.position.copy(center).addScaledVector(dir, r);
    this.skyDisc.scale.setScalar(r * (night ? 0.03 : 0.04));
    this.skyDisc.lookAt(center);
    const mat = this.skyDisc.material as MeshBasicMaterial;
    mat.color.set(night ? 0xcfd8ee : 0xffd98a);
    mat.opacity = (night ? 0.55 : 0.85) * (1 - cloud);
    this.skyDisc.visible = true;
  }

  /** The middle of the sky dome over the plot and its radius (the sun, the moon and the sun's arc lie on it). */
  private skyFrame(): { center: Vector3; r: number } {
    const b = this.weatherBox;
    return { center: new Vector3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2), r: Math.min(300, Math.max(80, this.houseRadius * 5)) };
  }

  /**
   * The sun's arc over the house and the house's shadow on the ground (⚙ House, on by default). The shadow belongs
   * to the whole-house view and rests on the tablet level; the arc shows by day on every level.
   */
  /** The sun's way or the shadow may have changed: worked out once, with the next frame (a home that opens asks for it several times). */
  private sunStale = false;
  private buildSunFx(): void {
    this.sunStale = true;
    this.invalidate();
  }

  private drawSunFx(): void {
    this.sunStale = false;
    const b = this.building;
    const sun = this.sun;
    const on = !!b && !!sun && b.settings.sun_shadow !== false;
    const north = (b?.settings.north ?? 0) * DEG;
    const cloud = this.weather?.cloud ?? 0;
    // the realistic look throws real shadows instead (and none on phones)
    // the house's shadow lies outside on the ground, so coloured floors (a heatmap, a warning) leave it alone: a card
    // with `heatmap:` showed no shadow at all while the panel beside it did (#1196)
    const shade = on && !this.lowQuality && sun.elevation > 1 && cloud < 0.9 && this.theme !== "realistic";
    const sig = shade ? `${sun.elevation.toFixed(1)},${sun.azimuth.toFixed(1)},${north},${cloud.toFixed(1)},${this.theme},${this.roofGeos.length},${surroundKey(b)}` : "";
    if (sig !== this.shadowSig) {
      this.shadowSig = sig;
      if (shade) this.drawShadow(b, sun, north, cloud);
      else this.sunFx.hideShadow();
    }
    const path = this.sunPath;
    const arc = on && !!path && path.points.length > 1 && sun.elevation > -3;
    const frame = arc ? this.arcFrame() : null;
    const top = arc && frame ? this.houseTop() : 0;
    const k = arc && frame ? sunArcStretch(this.sunHeight, path.points.reduce((m, p) => Math.max(m, p.elevation), 0), frame.r, top - frame.y) : 1;
    const arcSig = arc && frame ? `${k.toFixed(2)},${this.theme},${sun.elevation.toFixed(1)},${sun.azimuth.toFixed(1)},${this.compassLetters.join("")},${this.timeStyle.h12 ? 12 : 24},${path.points[0].t},${north},${frame.x.toFixed(2)},${frame.z.toFixed(2)},${frame.y.toFixed(2)},${frame.r.toFixed(2)},${cloud.toFixed(1)}` : "";
    if (arcSig === this.arcSig) return;
    this.arcSig = arcSig;
    if (!arcSig || !frame || !path || !sun) return this.sunFx.hideArc();
    // a dome around the house: the sun's way at its real height, sunrise and sunset on the ground
    const at = (azimuth: number, elevation: number, lift = 0): [number, number, number] => {
      const e = Math.max(0, elevation) * DEG;
      const a = north + azimuth * DEG;
      return [frame.x + Math.sin(a) * Math.cos(e) * frame.r, frame.y + Math.sin(e) * frame.r * k + lift, frame.z - Math.cos(a) * Math.cos(e) * frame.r];
    };
    const fade = 1 - 0.7 * cloud;
    const now = Date.now();
    const time = (t: number) => formatTime(t, this.timeStyle);
    const size = frame.r * 0.03;
    this.sunFx.setArc({
      points: path.points.map((p) => ({ at: at(p.azimuth, p.elevation), t: p.t, elevation: p.elevation })),
      now,
      hours: path.points.filter((p) => p !== path.rise && p !== path.set && new Date(p.t).getMinutes() === 0).map((p) => at(p.azimuth, p.elevation)),
      labels: [path.rise, path.set].flatMap((p) => (p ? [{ text: time(p.t), at: at(p.azimuth, p.elevation, size * 2.2), rising: p === path.rise }] : [])),
      sun: sun.elevation > 0 ? at(sun.azimuth, sun.elevation) : null,
      ring: { center: [frame.x, frame.y, frame.z], r: frame.r, north, letters: this.compassLetters },
      size,
      fade,
      light: this.theme !== "neon",
    });
  }

  /** The highest point of the plan (a roof's ridge, else the top of the highest floor), in the plan's heights (#319). */
  private houseTop(): number {
    const b = this.building;
    let top = b ? Math.max(0, ...b.floors.map((f) => f.elevation + f.height)) : 0;
    for (const g of this.roofGeos) {
      let high = -Infinity;
      for (let i = 1; i < g.solid.p.length; i += 3) high = Math.max(high, g.solid.p[i]);
      if (high > -Infinity) top = Math.max(top, g.floor.elevation + g.base + high);
    }
    return top;
  }

  /** Where the sun's arc stands: around the middle of the house, a little wider than the house, on its ground. */
  private arcFrame(): { x: number; y: number; z: number; r: number } | null {
    const b = this.building;
    const gf = b ? groundFloor(b) : null;
    const pts = b?.floors.flatMap((f) => f.rooms.filter((r) => !r.outdoor).flatMap((r) => r.points)) ?? [];
    if (!gf || !pts.length) return null;
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: gf.elevation, r: Math.max(7, Math.hypot(x1 - x0, z1 - z0) * 0.62) };
  }

  /** How dark it is outside (0 by day, 1 from 6° below the horizon on); 0 without a sun. */
  private nightFactor(): number {
    const sun = this.sun;
    return sun ? Math.min(1, Math.max(0, -sun.elevation / 6)) : 0;
  }

  /** How much of an opening is covered (0 … 1), what is fitted to it included. */
  private coverAt(fv: FloorView, o: Parameters<typeof coverWith>[0]): number {
    return coverWith(o, fv.openings.get(o.id), fv.floor.furniture, (id) => this.awnings.get(id)?.to ?? this.blindOpen.get(id) ?? null);
  }

  /**
   * At night the light of a lit room falls out of its windows onto the ground in front: a soft patch in the
   * room's light colour, fading outwards, less behind a lowered blind (⚙ House, on by default). Only the floors
   * at ground level, a handful of triangles per window.
   */
  private buildSpill(fv: FloorView, sources: LightSource[]): void {
    const b = this.building;
    const night = this.windowSpill ? this.nightFactor() : 0;
    const gf = b && night > 0 ? groundFloor(b) : null;
    const ground = !!gf && Math.abs(fv.floor.elevation - gf.elevation) < 0.5;
    // the light per light zone: colour weighted by brightness
    const zoneLight = new Map<number, [number, number, number, number]>();
    if (ground) {
      for (const l of sources) {
        const z = zoneLight.get(l.room) ?? [0, 0, 0, 0];
        z[0] += l.color[0] * l.level;
        z[1] += l.color[1] * l.level;
        z[2] += l.color[2] * l.level;
        z[3] += l.level;
        zoneLight.set(l.room, z);
      }
    }
    const covers = fv.geo.openings.map((i) => this.coverAt(fv, i.opening).toFixed(1)).join(",");
    const sig = ground && zoneLight.size ? `${night.toFixed(2)}|${[...zoneLight].map(([k, v]) => `${k}:${v.map((x) => x.toFixed(2)).join("/")}`).join(";")}|${covers}` : "";
    if (sig === fv.spillSig) return;
    fv.spillSig = sig;
    const buf = new GeoBuffer();
    if (sig) {
      for (const info of fv.geo.openings) {
        if ((info.opening.type !== "window" && !isHole(info.opening)) || !info.exterior) continue;
        const ri = fv.floor.rooms.findIndex((r) => r.id === info.opening.room_id);
        const light = ri < 0 ? undefined : zoneLight.get(zoneOf(fv.lightZones, ri));
        if (!light || light[3] < 0.02) continue;
        const open = 1 - this.coverAt(fv, info.opening);
        const height = meanHeight(info);
        if (open < 0.05 || height < 0.1) continue;
        const peak = Math.max(light[0], light[1], light[2], 1e-6);
        const k = 0.3 * night * Math.min(1, light[3]) * open * Math.min(1, height / 1.2);
        const near = new Color((light[0] / peak) * k, (light[1] / peak) * k, (light[2] / peak) * k);
        // from the wall's outer face outwards, wider and fainter the further out (a tall window throws it further)
        const out: [number, number] = [-info.toRoom[0], -info.toRoom[1]];
        const len = Math.min(3.5, 0.8 + 1.1 * info.top);
        const spread = 0.35 * len;
        const mid = [info.start[0] + info.axis[0] * (info.width / 2) + out[0] * (info.faceOut + len / 2), info.start[1] + info.axis[1] * (info.width / 2) + out[1] * (info.faceOut + len / 2)];
        const y = groundUnder(fv.floor, { x: mid[0], z: mid[1] }) + 0.014;
        const at = (s: number, d: number) => {
          const t = d / len;
          const sx = -spread * t + s * (info.width + 2 * spread * t);
          return [info.start[0] + info.axis[0] * sx + out[0] * (info.faceOut + d), y, info.start[1] + info.axis[1] * sx + out[1] * (info.faceOut + d)];
        };
        // fading outwards and soft at both sides
        const rows = 4;
        const cols: [number, number][] = [[0, 0], [0.18, 1], [0.82, 1], [1, 0]];
        for (let i = 0; i < rows; i++) {
          const d0 = (len * i) / rows;
          const d1 = (len * (i + 1)) / rows;
          const f0 = (1 - i / rows) ** 2;
          const f1 = (1 - (i + 1) / rows) ** 2;
          for (let j = 0; j + 1 < cols.length; j++) {
            const [s0, w0] = cols[j];
            const [s1, w1] = cols[j + 1];
            const a = at(s0, d0);
            const bb = at(s1, d0);
            const c = at(s1, d1);
            const d = at(s0, d1);
            const ca = near.clone().multiplyScalar(f0 * w0);
            const cb = near.clone().multiplyScalar(f0 * w1);
            const cc = near.clone().multiplyScalar(f1 * w1);
            const cd = near.clone().multiplyScalar(f1 * w0);
            buf.tri(a, bb, c, ca, cb, cc);
            buf.tri(a, c, d, ca, cc, cd);
          }
        }
      }
    }
    fv.spillMesh.geometry.dispose();
    fv.spillMesh.geometry = buf.geometry();
    fv.spillMesh.visible = buf.count > 0;
  }

  /** Lays the house's shadow on the ground for this sun. */
  private drawShadow(b: Building, sun: SunState, north: number, cloud: number): void {
    const gf = groundFloor(b);
    // (a flat over empty floors: its rooms, the ground under them, #690)
    const inner = (f: Floor) => f.rooms.filter((r) => !r.outdoor && r.points.length >= 3);
    const rooms = gf && inner(gf).length ? inner(gf) : b.floors.flatMap(inner);
    // (a flat up in its building throws no shadow of its own on the street: it would lie there without a house, #7)
    if (!gf || !rooms.length || flatDrop(b) > 0) return this.sunFx.hideShadow();
    const xs = rooms.flatMap((r) => r.points.map((p) => p[0]));
    const zs = rooms.flatMap((r) => r.points.map((p) => p[1]));
    // the lawn beside the house (by default 20 cm below the floor)
    const lawn = gf.elevation + groundUnder(gf, { x: Math.min(...xs) - 1, z: (Math.min(...zs) + Math.max(...zs)) / 2 }) - flatDrop(b);
    const az = sun.azimuth * DEG;
    const toSun: [number, number] = [Math.sin(north + az), -Math.cos(north + az)];
    const tris = houseShadow(b, this.roofGeos, toSun, sun.elevation, lawn);
    const own = shadowBox(tris);
    if (!own) return this.sunFx.hideShadow();
    // the neighbours' houses from the map throw their shadows into the garden too (#463)
    // (on the map's own ground: moved up or down by its height, #482)
    const box = neighbourShadows(tris, own, placedOnce(b), toSun, sun.elevation, gf.elevation + groundLevel(gf) + (placedOnce(b)?.y ?? 0) - lawn);
    // on a lawn just below the floor the shadow lies at the floor's height, so it falls over the terrace too; the
    // house's own floor stays clear of it
    const y = gf.elevation - lawn <= 0.35 ? gf.elevation + 0.012 : lawn + 0.012;
    const holes = b.floors.filter((f) => Math.abs(f.elevation - gf.elevation) < 0.5).flatMap((f) => f.rooms.filter((r) => !r.outdoor && r.points.length >= 3).map((r) => r.points));
    const strength = (this.theme === "neon" ? 0.6 : 0.34) * Math.min(1, sun.elevation / 8) * (1 - 0.8 * cloud);
    // a deep night blue on the neon look, a cool grey on the light ones: a shadow, not a hole
    this.sunFx.setShadow(this.renderer, tris, box, holes, y, strength, this.theme === "neon" ? 0x060418 : 0x1a2433);
  }

  /** Whose lamps step back behind the floor's colour: every room's in a heat view ("tint"), with a mere warning only the room it is about. */
  private dimKey(): string {
    const t = this.roomTint;
    if (!t) return "";
    return [...t.keys()].every((id) => this.signRooms.has(id)) ? `sign:${[...this.signRooms].sort().join(",")}` : "tint";
  }

  /** Heatmap: floor colour per room id, or null for the normal look. `signs`: the rooms whose colour is a warning. */
  setRoomTint(tint: Map<string, [number, number, number]> | null, signs: ReadonlySet<string> = new Set()): void {
    const was = this.dimKey();
    this.signRooms = signs;
    this.roomTint = tint;
    const changed = this.dimKey() !== was;
    this.tintTick = true;
    this.applyHighlight();
    if (changed) {
      for (const fv of this.floors) {
        fv.glowSig = "";
        this.buildGlow(fv);
        fv.sunSig = "";
        this.buildSun(fv);
      }
      this.buildSunFx();
    }
  }

  /**
   * The smooth heatmap (#623): a picture of the values per floor, laid on the room floors as one mesh with one small
   * texture each. Called only when the values change; null takes the meshes away (nothing is left to draw).
   */
  setHeatField(fields: readonly HeatField[] | null): void {
    this.heatFields = fields?.length ? new Map(fields.map((f) => [f.floorId, f])) : null;
    for (const fv of this.floors) this.buildHeat(fv);
    this.invalidate();
  }

  private buildHeat(fv: FloorView): void {
    const field = this.heatFields?.get(fv.floor.id);
    const had = fv.heat;
    if (!field) {
      if (had) {
        had.mesh.removeFromParent();
        had.mesh.geometry.dispose();
        (had.mesh.material as Material).dispose();
        had.texture.dispose();
        fv.heat = null;
      }
      return;
    }
    // the room floors of this floor's geometry (its slab sides and areas left out), with their place in the picture
    let mesh = had?.mesh;
    if (!mesh || had!.geo !== fv.geo.floor) {
      const src = fv.geo.floor.getAttribute("position");
      const pos: number[] = [];
      for (const r of fv.geo.roomTris) for (let v = r.start * 3; v < r.end * 3; v++) pos.push(src.getX(v), 0.004, src.getZ(v));
      const geo = new Geometry();
      geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
      if (mesh) {
        mesh.geometry.dispose();
        mesh.geometry = geo;
      } else {
        // drawn over the floor and its pattern, under the room light; never writes depth (items stand on it)
        const material = new MeshBasicMaterial({ transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        mesh = new Mesh(geo, material);
        mesh.renderOrder = 2.5;
        mesh.matrixAutoUpdate = false;
        mesh.raycast = () => {};
        fv.group.add(mesh);
      }
    }
    const geo = mesh.geometry;
    const pos = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - field.x0) / field.width, (pos.getZ(i) - field.z0) / field.depth);
    uv.needsUpdate = true;
    let texture = had?.texture;
    const data = new Uint8Array(field.pixels.buffer, field.pixels.byteOffset, field.pixels.byteLength);
    if (!texture || texture.image.width !== field.cols || texture.image.height !== field.rows) {
      texture?.dispose();
      texture = new DataTexture(data, field.cols, field.rows, RGBAFormat);
      texture.colorSpace = SRGBColorSpace;
      texture.magFilter = LinearFilter;
      texture.minFilter = LinearFilter;
      texture.wrapS = ClampToEdgeWrapping;
      texture.wrapT = ClampToEdgeWrapping;
    } else texture.image.data = data;
    texture.needsUpdate = true;
    const material = mesh.material as MeshBasicMaterial;
    material.map = texture;
    material.opacity = 0.82 * fv.o;
    material.needsUpdate = !had;
    fv.heat = { mesh, texture, geo: fv.geo.floor };
  }

  /** Rooms motion lights now (#10): their floors brighten with a warm light, without dimming the room lights. */
  setRoomGlow(rooms: ReadonlySet<string>): void {
    if (rooms.size === this.roomGlow.size && [...rooms].every((id) => this.roomGlow.has(id))) return;
    this.roomGlow = new Set(rooms);
    this.applyHighlight();
  }

  /** Screens of TVs and monitors that are on (by furniture id). */
  setScreens(screens: Map<string, ScreenState>): void {
    this.screens = screens;
    for (const fv of this.floors) this.buildScreens(fv);
    this.invalidate();
  }

  /** The room name, with a line of values below it when there is one. */
  private fillRoomPin(pin: HTMLElement, name: string, info: string | undefined): void {
    this.pinSizes.delete(pin);
    pin.textContent = name || "–";
    if (info) {
      const small = document.createElement("small");
      small.textContent = info;
      pin.append(small);
      pin.classList.add("fp3d-pin-info");
    } else pin.classList.remove("fp3d-pin-info");
  }

  /** Values behind the room names (the "values" heat mode); an empty map clears them. */
  setRoomInfo(info: Map<string, string>): void {
    const same = info.size === this.roomInfo.size && [...info].every(([k, v]) => this.roomInfo.get(k) === v);
    if (same) return;
    this.roomInfo = info;
    for (const fv of this.floors) for (const rp of fv.roomPins) this.fillRoomPin(rp.pin, rp.room.name, info.get(rp.room.id));
  }

  /** Text under the floor names in the house view, e.g. "5 rooms · 3 lights on · 1 open". */
  setFloorInfo(info: Map<string, string>): void {
    this.floorInfo = info;
    for (const fv of this.floors) {
      const span = fv.label.querySelector("span");
      const text = info.get(fv.floor.id) ?? this.options.floorInfo?.(fv.floor) ?? "";
      if (span && span.textContent !== text) {
        span.textContent = text;
        fv.labelSize = null;
        this.labelsDirty = true;
      }
    }
    this.invalidate();
  }

  /** Target states of doors and windows (sashes and blinds move there smoothly). */
  setOpeningStates(states: Map<string, OpeningState>, instant = false): void {
    this.openingTargets = states;
    this.realism.touch();
    // a jump in time (time travel): sashes and blinds stand at their targets at once
    if (instant)
      for (const fv of this.floors) {
        let changed = false;
        for (const [id, cur] of fv.openings) {
          const to = states.get(id) ?? CLOSED;
          const next = { ...to, open2: to.open2 ?? 0, tilt2: to.tilt2 ?? 0 };
          if (next.open === cur.open && next.open2 === (cur.open2 ?? 0) && next.tilt === cur.tilt && next.tilt2 === (cur.tilt2 ?? 0) && next.cover === cur.cover && (next.slats ?? null) === (cur.slats ?? null) && !!next.sensed === !!cur.sensed && !!next.rest === !!cur.rest && !!next.unlocked === !!cur.unlocked && (next.lock ?? null) === (cur.lock ?? null)) continue;
          fv.openings.set(id, next);
          changed = true;
        }
        if (changed) {
          this.buildOpenings(fv);
          this.buildGlow(fv);
          this.buildSun(fv);
        }
      }
    this.invalidate();
  }

  /** Which doors of the smart fridges stand open; the doors swing there over a few frames. */
  /** The small live effects (#622, live-fx.ts): leak puddles, event bursts, Assist satellites' rings, warning locks. */
  setLiveFx(specs: readonly FxSpec[]): void {
    if (!this.fx || (!specs.length && !this.fx.size)) return;
    this.fx.set(specs);
    this.invalidate();
  }

  /** Roof, facade and floor patterns (#635): lent by the 3D view from their lazy chunk once a plan uses one, never on the tablet level. */
  private surfaceFx: SurfaceFx | null = null;
  /** Whether the 3D view should load the patterns' chunk now: a plan with a patterned material, not on the tablet level. */
  surfaceFxWanted(): boolean {
    return !this.surfaceFx && !this.lowQuality && usesSurfacePatterns(this.building);
  }
  attachSurfaceFx(fx: SurfaceFx): void {
    this.surfaceFx ??= fx;
    this.invalidate();
  }

  /**
   * Objects that came into a scene already on screen: hidden until the GPU has their shaders, or the frame that needs
   * them stands still for them (up to a second on a slow PC). Ones like it that were ready before show at once.
   */
  private showWarm(meshes: readonly Mesh[]): void {
    if (this.warmKinds.for !== this.renderer) this.warmKinds = { for: this.renderer, kinds: new Set() };
    const { kinds } = this.warmKinds;
    const kind = (m: Mesh) => (m.material as Material).customProgramCacheKey();
    const cold = meshes.filter((m) => !kinds.has(kind(m)));
    for (const m of meshes) m.visible = !cold.includes(m);
    if (!cold.length) return;
    void compileInSlices(this.renderer, this.scene, this.camera, { maxWait: COMPILE_WAIT_MS, only: cold }).done.then(() => {
      for (const m of cold) {
        kinds.add(kind(m));
        m.visible = true;
      }
      this.focusAgain = true;
      this.invalidate();
    });
  }
  private warmKinds: { for: WebGLRenderer | null; kinds: Set<string> } = { for: null, kinds: new Set() };

  /** Rooms whose floor heats or cools (#664) and their layer, lent by the 3D view from its lazy chunk the first time one does. */
  private floorHeat: ReadonlyMap<string, FloorHeatState> = new Map();
  private warmth: FloorWarmth | null = null;
  setFloorHeat(rooms: ReadonlyMap<string, FloorHeatState>): void {
    if (rooms.size === this.floorHeat.size && [...rooms].every(([id, s]) => this.floorHeat.get(id) === s)) return;
    this.floorHeat = new Map(rooms);
    this.invalidate();
  }
  floorHeatWanted(): boolean {
    return !this.warmth && this.floorHeat.size > 0;
  }
  attachFloorHeat(w: FloorWarmth): void {
    this.warmth ??= w;
    this.invalidate();
  }

  /** Whether the live effects are there (the 3D view loads their chunk the first time a plan has one, run 26 speed). */
  hasLiveFx(): boolean {
    return !!this.fx;
  }

  /** The live effects, made by the 3D view from their lazy chunk with this bundle's three.js (funLib). */
  attachLiveFx(fx: LiveFx): void {
    if (this.fx) return;
    this.fx = fx;
  }

  /** The room effects (#627, env-fx.ts, lazy): smoke haze, valves, mist, water heaters, water and gas flow. */
  setFxExtra(x: FxExtra | null): void {
    this.fxExtra = x;
    this.invalidate();
  }

  /** The values of the live parts of pack items (#466, live-values.ts): doors, drawers, drums, fan blades, levels, lights. */
  /** Shutters and blinds with leaves or slats of their own, fitted to a window: how far each is open (0 … 1). */
  private blindOpen = new Map<string, number>();

  setLiveValues(values: Map<string, number>, tints?: Map<string, GlowTint>): void {
    // nothing lives in the plan and nothing is shown: no work
    if (!values.size && !this.live.size) return;
    this.live.setValues(values, tints);
    this.models.layer?.setValues(values, tints);
    this.usePalette();
    this.syncLive();
    // a shutter or a blind in front of a window: how far its leaves or slats stand open
    for (const fv of this.floors) {
      let moved = false;
      for (const f of fv.floor.furniture) {
        if (!f.opening) continue;
        const open = blindOpen(f, values);
        if (open === null ? !this.blindOpen.delete(f.id) : this.blindOpen.get(f.id) === open) continue;
        if (open !== null) this.blindOpen.set(f.id, open);
        moved = true;
      }
      if (!moved) continue;
      this.buildSun(fv);
      this.buildSpill(fv, this.lightSources(fv));
    }
    this.invalidate();
  }

  setFridgeDoors(doors: Map<string, { left: boolean; right: boolean }>): void {
    const fresh = new Set<string>();
    for (const [id, d] of doors) {
      if (!this.fridges.has(id)) fresh.add(id);
      const st = this.fridges.get(id) ?? { l: d.left ? 1 : 0, r: d.right ? 1 : 0, tl: 0, tr: 0 };
      st.tl = d.left ? 1 : 0;
      st.tr = d.right ? 1 : 0;
      this.fridges.set(id, st);
    }
    for (const id of [...this.fridges.keys()]) if (!doors.has(id)) this.fridges.delete(id);
    this.showFresh(fresh);
    this.invalidate();
  }

  /**
   * The status of linked rack gear (#119, rack-links.ts rackLedStates: "<rack id>/<slot id>" → status). Called on
   * every Home Assistant update the view watches: the LEDs' boxes are only rebuilt when the set of lit slots or the
   * racks change; a status change rewrites a few vertex colours, the racks' own geometry is never touched.
   */
  setRackLeds(leds: Map<string, RackStatus>): void {
    this.rackLeds = leds;
    let touched = false;
    for (const fv of this.floors) if (this.buildRackLeds(fv)) touched = true;
    if (touched) this.invalidate();
  }

  private rackLeds = new Map<string, RackStatus>();

  /** The LED boxes of this floor's racks (when the racks or the lit slots changed) and their colours; true when anything changed. */
  private buildRackLeds(fv: FloorView): boolean {
    this.usePalette();
    const racks = fv.floor.furniture.filter((f) => f.rack?.slots?.length);
    if (!racks.length && !fv.rackLedRanges.size) return false;
    const lit = racks.map((f) => ({ f, ids: f.rack!.slots.filter((s) => this.rackLeds.has(`${f.id}/${s.id}`)).map((s) => s.id) })).filter((r) => r.ids.length);
    const shape = lit.map(({ f, ids }) => `${f.id}:${f.type}:${f.x},${f.z},${f.rotation},${f.w},${f.d},${f.h},${f.mount_y ?? ""},${f.mirror ? 1 : 0}:${ids.join(",")}:${JSON.stringify(f.rack!.slots)}`).join(";");
    let changed = false;
    if (shape !== fv.rackLedShape) {
      changed = true;
      fv.rackLedShape = shape;
      fv.rackLedColor = "";
      const buf = new GeoBuffer();
      const ranges = new Map<string, { start: number; end: number }>();
      for (const { f, ids } of lit) for (const [slot, r] of pushRackLeds(buf, f, mountBase(fv.floor, f), ids)) ranges.set(`${f.id}/${slot}`, r);
      fv.rackLedRanges = ranges;
      fv.rackLedMesh.geometry.dispose();
      fv.rackLedMesh.geometry = buf.geometry();
      fv.rackLedMesh.visible = buf.count > 0;
    }
    if (!fv.rackLedRanges.size) return changed;
    const keys = [...fv.rackLedRanges.keys()];
    const color = keys.map((k) => this.rackLeds.get(k) ?? "").join(",");
    if (color === fv.rackLedColor) return changed;
    fv.rackLedColor = color;
    const attr = fv.rackLedMesh.geometry.getAttribute("color") as Float32BufferAttribute;
    const colors = attr.array as Float32Array;
    for (const k of keys) {
      const st = this.rackLeds.get(k);
      const c = new Color(st ? RACK_STATUS_COLOURS[st] : "#808080");
      const r = fv.rackLedRanges.get(k)!;
      for (let v = r.start * 3; v < r.end * 3; v++) colors.set([c.r, c.g, c.b], v * 3);
    }
    attr.needsUpdate = true;
    return true;
  }

  /**
   * Awnings: how far each is out now and where it is going. A reported position is followed smoothly (a cover that
   * reports while it runs shows the awning run out slowly); without one it runs at its run time while it says
   * opening or closing.
   */
  private awnings = new Map<string, { cur: number; to: number; speed: number }>();

  setAwnings(states: Map<string, { out: number | null; moving: -1 | 0 | 1; time: number }>): void {
    const fresh = new Set<string>();
    const moved = new Set<string>();
    for (const [id, a] of states) {
      if (!this.awnings.has(id)) fresh.add(id);
      const st = this.awnings.get(id) ?? { cur: a.out ?? 0, to: a.out ?? 0, speed: 0 };
      const before = st.to;
      if (a.out === null) {
        st.to = a.moving > 0 ? 1 : 0;
        st.speed = 1 / Math.max(2, a.time);
      } else {
        st.to = a.out;
        st.speed = 0;
      }
      if (fresh.has(id) || st.to !== before) moved.add(id);
      this.awnings.set(id, st);
    }
    for (const id of [...this.awnings.keys()]) if (!states.has(id)) this.awnings.delete(id);
    this.showFresh(fresh);
    // a curtain in front of a window: the light that falls through it
    for (const fv of this.floors) {
      if (!fv.floor.furniture.some((f) => f.opening && moved.has(f.id) && keepsLightOut(f.type))) continue;
      this.buildSun(fv);
      this.buildSpill(fv, this.lightSources(fv));
    }
    this.invalidate();
  }

  /**
   * Fridge doors and awnings seen for the first time start where their entity says (an awning already out, a door
   * already open) – nothing moves then, so their floor's mesh is rebuilt right away (#546).
   */
  private showFresh(fresh: Set<string>): void {
    if (!fresh.size) return;
    for (const fv of this.floors) if (fv.floor.furniture.some((f) => fresh.has(f.id))) this.buildFridges(fv);
  }

  private stepAwnings(dt: number): Set<string> {
    const touched = new Set<string>();
    // a reported position: eased over about a second, so steps of a moving cover read as a smooth run (dt in ms)
    const k = 1 - Math.exp(-dt / 450);
    for (const [id, st] of this.awnings) {
      const d = st.to - st.cur;
      if (Math.abs(d) < 0.002) {
        if (d !== 0) {
          st.cur = st.to;
          touched.add(id);
        }
        continue;
      }
      st.cur = st.speed > 0 ? st.cur + Math.sign(d) * Math.min(Math.abs(d), (st.speed * dt) / 1000) : st.cur + d * k;
      touched.add(id);
    }
    return touched;
  }

  private stepFridges(dt: number): boolean {
    const k = 1 - Math.exp(-dt / OPENING_TAU);
    const touched = new Set<string>();
    for (const [id, st] of this.fridges) {
      for (const [cur, to] of [["l", "tl"], ["r", "tr"]] as const) {
        const d = st[to] - st[cur];
        if (Math.abs(d) < 0.004) {
          if (d !== 0) {
            st[cur] = st[to];
            touched.add(id);
          }
          continue;
        }
        st[cur] += d * k;
        touched.add(id);
      }
    }
    for (const id of this.stepAwnings(dt)) touched.add(id);
    for (const id of this.stepBins(dt)) touched.add(id);
    if (!touched.size) return false;
    for (const fv of this.floors) if (fv.floor.furniture.some((f) => touched.has(f.id))) this.buildFridges(fv);
    return true;
  }

  /**
   * Bins on the move (#142): each glide runs its course; a finished one stays drawn at its end until the floors are
   * rebuilt with the bin back in them (a moment later, outside the frame).
   */
  private stepBins(dt: number): string[] {
    const touched: string[] = [];
    let done = false;
    for (const [id, g] of this.binGlide) {
      if (g.t >= 1) continue;
      g.t = Math.min(1, g.t + dt / BIN_GLIDE_MS);
      touched.push(id);
      if (g.t >= 1) done = true;
    }
    if (done && this.binSettle === undefined)
      this.binSettle = setTimeout(() => {
        this.binSettle = undefined;
        if (this.disposed) return;
        for (const [id, g] of this.binGlide) if (g.t >= 1) this.binGlide.delete(id);
        this.binSig = `${this.binSig.split("#")[0]}#${[...this.binGlide.keys()].join(",")}`;
        this.rebuilds.request(false);
      }, 0);
    return touched;
  }

  private buildFridges(fv: FloorView): void {
    this.usePalette();
    const buf = new GeoBuffer();
    // a bin on its way to the kerb or back (#142)
    for (const f of fv.floor.furniture) {
      const g = this.binGlide.get(f.id);
      if (!g) continue;
      const [x, z] = glidePos(g);
      pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { ...f, x, z }, mountBase(fv.floor, f));
    }
    for (const f of fv.floor.furniture) {
      if (f.type !== "fridge_smart") continue;
      const st = this.fridges.get(f.id);
      pushFridgeDoors(buf, f, mountBase(fv.floor, f), st?.l ?? 0, st?.r ?? 0);
    }
    // awnings ride in the same mesh: they run out and in with their cover
    for (const f of fv.floor.furniture) if (f.type === "awning") pushAwning(buf, f, mountBase(fv.floor, f), this.awnings.get(f.id)?.cur ?? 0);
    // so do a motorised curtain and a roll-down screen from a pack (#511)
    for (const f of fv.floor.furniture) {
      const kind = packMotion(f.type);
      const item = kind ? packItem(f.type) : undefined;
      if (kind && item) pushPackMotion(buf, item, kind, f, mountBase(fv.floor, f), this.awnings.get(f.id)?.cur ?? 0);
    }
    fv.fridgeMesh.geometry.dispose();
    fv.fridgeMesh.geometry = buf.geometry();
    fv.fridgeMesh.visible = buf.count > 0;
  }

  resetView(): void {
    this.fit(700);
  }

  /** The on-screen zoom, pan and turn buttons (#297, #307); "reset" brings the whole house back. */
  navigate(act: "in" | "out" | "left" | "right" | "up" | "down" | "reset" | "turnLeft" | "turnRight"): void {
    if (act === "reset") this.resetView();
    else this.controls.nudge(act);
  }

  /** The camera the house view opens with (null: fitted from the front left). */
  setStartView(view: StartView | null): void {
    this.startView = view;
  }

  /**
   * The camera as it stands: angles, distance and the point it looks at – with a floor opened, that
   * point's height counts from the floor (it opens there however the floors are stacked).
   */
  currentView(): StartView {
    const v = this.controls.view;
    const base = this.floorBase(this.floorId);
    // the camera may have turned round several times: the angle counts once round (−π … π, #416)
    const theta = Math.atan2(Math.sin(v.theta), Math.cos(v.theta));
    return { theta, phi: v.phi, radius: v.radius, target: { x: v.target.x, y: v.target.y - base, z: v.target.z } };
  }

  /** Height of a floor as it is shown now (0 for the house view). */
  private floorBase(floorId: string | null): number {
    const fv = floorId === null ? undefined : this.floorMap.get(floorId);
    return fv ? fv.floor.elevation + fv.ty : 0;
  }

  /** Lab prototype: cameras whose current picture is cast onto the plan (an empty list ends it). */
  private projections = new CameraProjections(() => this.invalidate());

  setProjections(list: readonly { id: string; url: string }[]): void {
    this.projections.set(list);
    this.invalidate();
  }

  /** Where a placed camera hangs and looks (as when looking through it), for its picture to be cast from there. */
  private projectorPose(id: string): ProjectorPose | null {
    const d = this.devices.find((m) => m.id === id && m.model);
    const fv = d && this.floorMap.get(d.floorId);
    if (!d || !fv || !fv.group.visible) return null;
    const a = (d.rotation ?? 0) * DEG;
    const ceiling = d.model === "camera_ceiling";
    const tilt = Math.min(1.45, Math.max(0.05, (d.tilt ?? (ceiling ? 65 : 20)) * DEG));
    const y = fv.floor.elevation + fv.ty + (ceiling ? fv.floor.height - 0.1 : d.y);
    return {
      position: new Vector3(d.x, y, d.z),
      direction: new Vector3(-Math.sin(a) * Math.cos(tilt), -Math.sin(tilt), Math.cos(a) * Math.cos(tilt)),
      fov: Math.min(d.fov ?? (ceiling ? 120 : 90), 140),
      // a good deal further than the camera's set reach (the reach is set short), at most 30 m
      reach: Math.min(30, Math.max(8, (d.reach ?? (ceiling ? 3 : 4.5)) * 2.5)),
    };
  }

  /** Before a frame: the projected camera pictures follow the floors (pulled apart, rebuilt, faded). */
  private updateProjections(): void {
    const surfaces: ProjectionSurface[] = [];
    for (const fv of this.floors) {
      const visible = fv.group.visible && fv.o > 0.5;
      for (const m of [fv.floorMesh, fv.wallMesh]) m.layers.enable(PROJECTION_LAYER);
      surfaces.push({ key: `${fv.floor.id}:floor`, geometry: fv.floorMesh.geometry, parent: fv.group, masks: fv.mask, visible });
      surfaces.push({ key: `${fv.floor.id}:walls`, geometry: fv.wallMesh.geometry, parent: fv.group, masks: fv.mask, visible });
    }
    this.ground.layers.enable(PROJECTION_LAYER);
    surfaces.push({ key: "ground", geometry: this.ground.geometry, parent: this.ground, masks: null, visible: this.ground.visible });
    const layout = this.floors.map((f) => `${f.floor.id}:${f.ty.toFixed(2)}:${f.floorMesh.geometry.uuid}:${f.wallMesh.geometry.uuid}`).join(";") + `|${this.ground.position.toArray().join(",")}`;
    this.projections.update(this.renderer, this.scene, surfaces, (id) => this.projectorPose(id), layout);
  }

  dispose(): void {
    this.flyInLayer?.dispose();
    this.flyInLayer = null;
    this.sky.dispose();
    this.dropAround();
    this.flat?.mesh.dispose();
    this.projections.dispose();
    this.realism.dispose();
    this.disposed = true;
    this.spot.show(null);
    clearTimeout(this.aheadTimer);
    this.focusWarm?.job.cancel();
    this.roomField?.dispose();
    clearTimeout(this.hoverTimer);
    cancelAnimationFrame(this.floorFrame);
    this.prep?.job.cancel();
    this.prep = null;
    this.prepared.clear();
    this.warmJob?.cancel();
    this.nextRenderer?.dispose();
    this.nextRenderer?.forceContextLoss();
    this.nextRenderer = null;
    cancelAnimationFrame(this.frame);
    this.rest?.stop();
    this.cables?.dispose();
    clearTimeout(this.flowTimer);
    clearTimeout(this.effectTimer);
    clearTimeout(this.robotTimer);
    clearTimeout(this.binSettle);
    clearTimeout(this.fanTimer);
    clearTimeout(this.orbitTimer);
    clearTimeout(this.weatherTimer);
    clearTimeout(this.festiveTimer);
    clearTimeout(this.turnTimer);
    for (const o of [this.rain, this.snow, this.skyDisc]) {
      o.geometry.dispose();
      (o.material as Material).dispose();
    }
    this.ghost?.geometry.dispose();
    this.ghostMat?.dispose();
    this.sunFx.dispose();
    this.unwatchContext?.();
    this.showContextNote(false);
    this.resizeObserver.disconnect();
    this.intersection?.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    document.fonts?.removeEventListener?.("loadingdone", this.onFonts);
    for (const type of ["pointerdown", "pointerup", "wheel", "keydown"]) this.host.removeEventListener(type, this.onInput, { capture: true });
    clearTimeout(this.decorTimer);
    this.controls.dispose();
    this.clear();
    this.disposeRetired();
    this.building = null;
    this.buildRoofMesh();
    this.festive.dispose();
    this.ground.geometry.dispose();
    (this.ground.material as Material).dispose();
    this.patternTexture.dispose();
    this.blindTexture.dispose();
    this.groundTexture?.dispose();
    this.haloTexture.dispose();
    for (const r of this.robots.values()) {
      r.led.dispose();
      for (const g of r.own) g.dispose();
    }
    this.robots.clear();
    this.robotGeo?.dispose();
    this.robotLedGeo?.dispose();
    this.robotMat?.dispose();
    for (const f of this.fans.values()) f.mesh.geometry.dispose();
    this.fans.clear();
    this.fanMat?.dispose();
    this.live.dispose();
    this.models.dispose();
    this.fxExtra?.dispose();
    this.warmth?.dispose();
    this.warmth = null;
    this.fxExtra = null;
    this.fx?.dispose();
    this.renderer.dispose();
    // frees the GPU context now instead of when the garbage collector gets to it
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.labels.remove();
    this.labelWatch?.disconnect();
  }

  /** Asks for a frame. `moving`: something of the picture is on its way and may finish, also at rest. */
  invalidate(moving = false): void {
    // something new may stand in the scene (a lamp's light, rings of sound): it belongs to the open room or goes quiet like the rest
    if (!moving && this.focus3d.on) this.focusAgain = true;
    if (this.disposed || document.hidden || !this.onScreen) return;
    if (!moving && this.rest?.hold()) return;
    if (this.frame) {
      // a frame asked for long ago and never drawn was lost (seen once after a group drag): ask again, else the
      // view stays frozen until a reload
      if (performance.now() - this.frameAskedAt < FRAME_LOST_MS) return;
      cancelAnimationFrame(this.frame);
    }
    this.frameAskedAt = performance.now();
    this.frame = requestAnimationFrame((t) => this.render(t));
  }

  // ------------------------------------------------------------------ internals

  private makeRenderer(quality: Quality): WebGLRenderer {
    const slow = quality === "auto" ? slowNow() : 0;
    const low = quality === "low" || (quality === "auto" && (isLowEnd() || slow === 2 || noGpu()));
    this.lowQuality = low;
    this.applyWeather();
    this.highQuality = quality === "high";
    // its render can be wrapped (timing) but never deleted (#213)
    const renderer = keepRender(new WebGLRenderer({ antialias: !low, alpha: true, powerPreference: low ? "low-power" : "default" }));
    this.fullRatio = Math.min(window.devicePixelRatio || 1, low ? 1 : quality === "high" ? 2.5 : slow ? SLOW_RATIO : 2);
    renderer.setPixelRatio(this.fullRatio);
    this.turnPixels = new TurnPixels();
    this.builtAt = performance.now();
    this.slowWatch = quality === "auto" && !low ? { since: performance.now(), ms: [] } : null;
    // reading each shader's log waits for the graphics card; a shader that fails draws nothing either way
    renderer.debug.checkShaderErrors = false;
    renderer.setOpaqueSort(byShader);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.domElement.className = "fp3d-canvas";
    // reachable and named for the keyboard and screen readers (#195): arrow keys turn it (controls.ts)
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute("role", "application");
    this.labelCanvas(renderer.domElement);
    this.host.prepend(renderer.domElement);
    return renderer;
  }

  /** Context loss and restore on the canvas that is shown (#163); retired renderers are lost on purpose and ignored. */
  private watchRenderer(renderer: WebGLRenderer): void {
    this.unwatchContext?.();
    this.unwatchContext = watchContext(renderer.domElement, {
      lost: () => {
        if (this.disposed || this.renderer !== renderer) return;
        this.contextLost = true;
        if (this.frame) cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.showContextNote(true);
      },
      restored: () => {
        if (this.disposed || this.renderer !== renderer) return;
        this.contextLost = false;
        this.showContextNote(false);
        this.redrawOnce();
        this.invalidate();
      },
    });
  }

  /** Forgets everything that is drawn only once per change, so the next frame draws it again (#163). */
  private redrawOnce(): void {
    this.shadowSig = "";
    this.projections.resetPoses();
    this.realism.touch();
  }

  private showContextNote(on: boolean): void {
    if (!on) {
      this.contextNote?.remove();
      this.contextNote = null;
      return;
    }
    if (this.contextNote) return;
    const note = document.createElement("div");
    note.className = "fp3d-context-note";
    note.setAttribute("role", "status");
    note.textContent = "The 3D view lost its graphics and is restarting…";
    note.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:10px 16px;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;font:14px sans-serif;text-align:center;pointer-events:none";
    this.host.append(note);
    this.contextNote = note;
  }

  private makeControls(): OrbitControls {
    return new OrbitControls(this.renderer.domElement, this.camera, {
      change: () => this.invalidate(),
      tap: (x, y) => this.editHook?.tap(x, y) || this.onTap(x, y),
      hold: (x, y) => this.onHold(x, y),
      hover: (x, y) => this.onHover(x, y),
      leave: () => this.onHover(null, 0),
      swipeStart: (x, y, dx, dy) => this.swipeStart(x, y, dx, dy),
      swipeMove: (dy) => this.swipe && this.options.onDeviceSwipe?.(this.swipe.entity, "move", dy, this.swipe.x, this.swipe.y),
      swipeEnd: () => {
        if (this.swipe) this.options.onDeviceSwipe?.(this.swipe.entity, "end", 0, this.swipe.x, this.swipe.y);
        this.swipe = null;
      },
      // the arrow keys steer the view, except while furnishing: there they nudge the selection (#195)
      keys: () => !this.furnish || !!this.editHook?.arrows(),
      grab: (x, y, type) => {
        const mine = this.editHook?.grab(x, y, type, this.pendingDevice);
        if (mine === undefined) return this.grabFurniture(x, y);
        this.pendingDevice = null;
        return mine;
      },
      drag: (x, y, free, shift) => this.editHook?.drag(x, y, !!(free || shift)) || this.dragFurniture(x, y, free),
      drop: () => this.editHook?.drop() || this.dropFurniture(),
      yield: () => !!this.editHook?.yield(),
      aims: () => !!this.editHook,
      doubleTap: (x, y) => this.onDoubleTap(x, y),
    });
  }

  /** The fonts arrived: the room pins are measured again (#341). */
  private readonly onFonts = () => {
    this.pinSizes = new WeakMap();
    this.labelsDirty = true;
    this.invalidate();
  };

  private readonly onVisibility = () => {
    if (!document.hidden) this.invalidate();
  };

  private resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    const before = this.camera.aspect;
    this.size = { w, h };
    this.labelsDirty = true;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.moveLens(0);
    // the phone turned or the bars above the view folded: an unmoved house view is framed for the new shape (#93)
    if (refitOnResize(this.fitted, this.controls.goal, before, this.camera.aspect)) this.reframe(0);
    this.sky.viewChanged();
    this.invalidate();
  }

  /** The real sky behind the house (#476, from NeonPlan 3D 3.5, MIT, (c) 2026 Mastershort). */
  private readonly sky: SkyLayer;
  private skyKey = "";
  private mapBox: { placed: unknown; box: [number, number, number, number] | null } = { placed: null, box: null };

  private realSkyOn(): boolean {
    return realSkyShown(this.building?.settings, this.style.base);
  }

  private placeRealSky(): void {
    // called from setters that also run while the constructor builds the first renderer
    if (!this.sky) return;
    const b = this.building;
    const w = this.weather;
    const now = new Date();
    const input = b && this.realSkyOn() ? { sun: this.sun, north: b.settings.north ?? 0, cloud: w?.cloud ?? 0, wind: w?.wind ?? 0, ...skyMode(this.style), date: now } : null;
    // set again only when something changed (the minute keeps the stars turning and the moon's phase current)
    const key = input ? JSON.stringify({ ...input, date: Math.floor(now.getTime() / 60_000), q: this.lowQuality, map: b?.settings.surroundings?.on }) : "off";
    if (key === this.skyKey) return;
    this.skyKey = key;
    this.sky.set(input);
    // the flat 3D disc comes back when the real sky goes (switched off, an own background, the blueprint look)
    this.placeSky();
  }

  /** How far down the picture the far edge of the neighbourhood from the map lies, or null without one (#1203 upstream). */
  private mapEdge(): number | null {
    const b = this.building;
    const placed = b ? placedOnce(b) : null;
    if (placed !== this.mapBox.placed) this.mapBox = { placed, box: placed ? outlineBox([...placed.buildings, ...placed.ways, ...placed.areas]) : null };
    const id = b ? surroundFloorId(b) : undefined;
    const fv = id ? this.floorMap.get(id) : undefined;
    const box = this.mapBox.box;
    if (!box || !fv) return null;
    const ground = groundLevel(fv.floor) + (placed?.y ?? 0);
    // the map hangs in the ground floor's group (placeAround): its points lie on that floor's ground, moved by the map's height (#482)
    return boxEdgeOnScreen(box, (v, x, z) => fv.group.localToWorld(v.set(x, ground, z)), this.camera);
  }

  /** Materials of a previous build, disposed after the next frame (see clear()). */
  private retired: Material[] = [];
  /** A floor pattern material kept while natural materials hide the pattern (clear()). */
  private patternHold: Material | null = null;

  private disposeRetired(): void {
    if (!this.retired.length) return;
    for (const m of this.retired) m.dispose();
    this.retired = [];
  }

  /**
   * A rack's gear in detail near the camera, as slabs further away (#121, rack-lod.ts); the detail is built the first
   * time the camera comes near and kept until the next rebuild. Runs before every frame: a few distances.
   */
  private updateRackDetail(): void {
    const eye = this.camera.position;
    const at = new Vector3();
    for (const fv of this.floors) {
      if (!fv.racks.length || !fv.group.visible) continue;
      for (const r of fv.racks) {
        const near = rackDetailWanted(eye.distanceTo(fv.group.localToWorld(at.copy(r.centre))), r.near, this.lowQuality);
        if (near === r.near) continue;
        r.near = near;
        if (near && !r.detail) {
          this.usePalette();
          r.detail = rackGearMeshes(fv.floor, r.at, true, fv.materials);
          fv.group.add(...r.detail);
        }
        for (const o of r.slab) o.visible = !near;
        for (const o of r.detail ?? []) o.visible = near;
      }
    }
  }

  /** Takes the floors down, except those in `keep` (they stay in the scene with their labels, #131). */
  private clear(keep: ReadonlyMap<string, FloorView> = new Map()): void {
    // the held floor pattern goes once the pattern shows again (after the next frame, with the floors' old materials)
    if (this.patternHold && (!this.palette.natural || this.disposed)) {
      this.retired.push(this.patternHold);
      this.patternHold = null;
    }
    // robots share one geometry: keep them out of the floor groups while those are disposed
    for (const r of this.robots.values()) if (!keep.has(r.info.floorId)) r.group.removeFromParent();
    for (const f of this.fans.values()) if (!keep.has(f.floorId)) f.group.removeFromParent();
    // the neighbourhood is kept over rebuilds (#463): out of the floor group while that is disposed
    this.around?.group.removeFromParent();
    this.live.detach();
    this.models.layer?.detach();
    this.fx?.detach();
    this.fxExtra?.detach();
    for (const fv of this.floors) {
      if (keep.get(fv.floor.id) === fv) continue;
      for (const pic of fv.screenPics.values()) {
        (pic.mesh.material as Material).dispose();
        pic.texture?.dispose();
      }
      fv.heat?.texture.dispose();
      const own = new Set<Material>(Object.values(fv.materials));
      fv.group.traverse((o) => {
        const g = (o as Mesh).geometry as BufferGeometry | undefined;
        g?.dispose();
        // a material of a mesh of its own (sound rings, pool water): freed with the floor, like the shared ones (#200)
        const m = (o as Mesh).material as Material | Material[] | undefined;
        for (const x of Array.isArray(m) ? m : m ? [m] : []) if (!own.has(x)) this.retired.push(x);
      });
      // the floor materials are disposed after the next frame, once the new ones use the same shader programs:
      // disposing them now let three.js delete the programs and compile them again on every rebuild – a
      // dragged corner with the 3D view beside the plan rebuilt (and recompiled) the house many times (#645)
      for (const m of Object.values(fv.materials)) {
        // natural materials hide the floor pattern (#436): one of its materials is held, so its shader is still there
        // when a style brings the pattern back (switching style compiles nothing)
        if (m === fv.materials.pattern && this.palette.natural && !this.patternHold) this.patternHold = m;
        else this.retired.push(m);
      }
      this.root.remove(fv.group);
    }
    this.floors = [];
    this.floorMap = new Map();
    // device pins survive a rebuild; only floor and room labels are recreated (a kept floor keeps its own)
    for (const box of [...this.labels.children]) {
      const el = labelIn(box as HTMLElement);
      if (el.dataset.entity || (el.dataset.floor && keep.has(el.dataset.floor))) continue;
      this.labelWatch?.unobserve(el);
      box.remove();
    }
  }

  private makeDevicePin(entityId: string): HTMLButtonElement {
    const pin = document.createElement("button");
    pin.className = "fp3d-dev";
    pin.dataset.entity = entityId;
    const icon = document.createElement("span");
    icon.className = "fp3d-dev-icon";
    const text = document.createElement("span");
    text.className = "fp3d-dev-text";
    const watt = document.createElement("span");
    watt.className = "fp3d-dev-watt";
    const name = document.createElement("span");
    name.className = "fp3d-dev-name";
    pin.append(icon, text, watt, name);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let held = false;
    pin.addEventListener("pointerdown", (e) => {
      if (this.furnish) {
        // handed to the controls, which call grab(): the device is dragged. A fixed one, and the pin of a furniture
        // item, keep their click
        const d = this.devices.find((m) => m.id === entityId);
        if (e.button === 0 && d && !d.fixed && !d.furnitureId && !this.furnishTypes) {
          this.pendingDevice = entityId;
          this.controls.take(e);
        }
        return;
      }
      e.stopPropagation();
      held = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        held = true;
        const r = pin.getBoundingClientRect();
        const h = this.host.getBoundingClientRect();
        this.options.onDeviceHold?.(entityId, r.left + r.width / 2 - h.left, r.top + r.height / 2 - h.top);
      }, HOLD_MS);
    });
    const cancel = () => clearTimeout(timer);
    pin.addEventListener("pointerleave", cancel);
    pin.addEventListener("pointercancel", cancel);
    pin.addEventListener("pointerup", cancel);
    pin.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      // a right click is a long press (#272)
      if (this.furnish) return;
      clearTimeout(timer);
      held = true;
      const r = pin.getBoundingClientRect();
      const h = this.host.getBoundingClientRect();
      this.options.onDeviceHold?.(entityId, r.left + r.width / 2 - h.left, r.top + r.height / 2 - h.top);
    });
    pin.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this.furnish) {
        const r = this.host.getBoundingClientRect();
        if (this.editHook?.badge(entityId, e.clientX - r.left, e.clientY - r.top, (e as PointerEvent).pointerType)) return;
        this.selectDevice(entityId);
        this.options.onDeviceSelect?.(entityId);
        return;
      }
      if (held) return;
      const r = pin.getBoundingClientRect();
      const h = this.host.getBoundingClientRect();
      this.options.onDeviceTap?.(entityId, r.left + r.width / 2 - h.left, r.top + r.height / 2 - h.top);
    });
    pin.addEventListener("keydown", (e) => {
      // keyboard: Enter acts like a tap; Shift+Enter or the context-menu key opens the details
      if ((e.key === "Enter" && e.shiftKey) || e.key === "ContextMenu") {
        e.preventDefault();
        const r = pin.getBoundingClientRect();
        const h = this.host.getBoundingClientRect();
        this.options.onDeviceHold?.(entityId, r.left + r.width / 2 - h.left, r.top + r.height / 2 - h.top);
      }
    });
    return pin;
  }

  /** Light cones of the lights that are on, merged into one mesh per floor. */
  /** Light surface of a floor (rebuilt with the floor plan and when the detail level changes). */
  /** What a floor's light surface is made from: it is kept while this stays (#131). */
  private lightSurfaceKey(f: Floor, holes: Vec2[][]): string {
    const cell = this.lowQuality ? 0.5 : 0.25;
    return JSON.stringify([cell, f.elevation, f.height, f.cut_height, f.rooms, f.walls, f.openings, holes, this.building?.settings.roof ?? null, this.building?.settings.wall_exterior, this.building?.settings.wall_interior]);
  }

  private buildLightSurface(fv: FloorView, glowLater = false): void {
    const cell = this.lowQuality ? 0.5 : 0.25;
    // the surface follows rooms, walls and openings, not the furniture: an item moved keeps it (#131)
    const f = fv.floor;
    const key = this.lightSurfaceKey(f, fv.geo.holes);
    const had = this.lightSurfaces.get(f.id);
    const raw = had?.key === key ? had.surface : buildLightSurface(fv.floor, fv.geo.walls2d, fv.geo.wallBuckets, fv.geo.openings, cell, fv.geo.holes, fv.geo.roofUnder);
    // rooms joined by "no wall" form one zone: a lamp lights the open neighbour as if it stood in the same room
    const zones = lightZonesOf(fv.floor, fv.geo.openRooms);
    fv.lightZones = zones.some((z, i) => z !== i) ? zones : null;
    // the zones are written into a copy: the kept surface stays as built. The copy is kept as well (#390): an item moved
    // keeps the very same surface, so the relight after it recolours only the rooms whose lamps changed
    const zonesSig = fv.lightZones ? fv.lightZones.join(",") : "";
    const zoned = had?.key === key && had.surface === raw && had.zonesSig === zonesSig ? had.zoned : undefined;
    const surface = zoned ?? (fv.lightZones ? { ...raw, room: raw.room.slice(), doors: raw.doors.map((d) => ({ ...d })), blockers: raw.blockers.map((w) => ({ ...w })) } : raw);
    this.lightSurfaces.set(f.id, { key, surface: raw, zonesSig, zoned: surface });
    if (fv.lightZones && !zoned) {
      for (let i = 0; i < surface.room.length; i++) {
        const r = surface.room[i];
        if (r >= 0 && r < zones.length) surface.room[i] = zones[r];
      }
      for (const door of surface.doors) {
        if (door.a >= 0 && door.a < zones.length) door.a = zones[door.a];
        if (door.b >= 0 && door.b < zones.length) door.b = zones[door.b];
      }
      for (const w of surface.blockers) {
        w.ra = zoneOf(zones, w.ra);
        w.rb = zoneOf(zones, w.rb);
      }
    }
    fv.lightSurface = surface;
    const g = new Geometry();
    g.setAttribute("position", new Float32BufferAttribute(surface.pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(new Float32Array(surface.pos.length), 3));
    g.setAttribute("fold", new Float32BufferAttribute(surface.fold, 1));
    // the index lists the lit quads; it is filled in place (a new index every change would leak)
    const index = new Uint32BufferAttribute(new Uint32Array(surface.pos.length / 3), 1);
    index.setUsage(DynamicDrawUsage);
    g.setIndex(index);
    g.setDrawRange(0, 0);
    g.computeBoundingSphere();
    fv.glowMesh.geometry.dispose();
    fv.glowMesh.geometry = g;
    fv.glowSig = "";
    // a new home's floor: its glow comes with its lamps (rebuild, run 6 speed)
    if (!glowLater) this.buildGlow(fv);
  }

  /**
   * A wall lamp from a furniture pack: the centre of its glowing parts (plan x, height, plan z), where its halo and its
   * light sit (#680); null for any other lamp and for a pack lamp without glowing parts (they keep their old places).
   */
  private packLightAt(d: DeviceMarker): [number, number, number] | null {
    if (d.lamp !== "wall" || !d.pack) return null;
    const item = packItem(d.pack);
    if (!item) return null;
    const [w, dd, h] = d.size ?? LAMP_SIZE.wall;
    return packGlowCentre(item, { x: d.x, z: d.z, rotation: d.rotation ?? 0, w, d: dd, h, mirror: d.mirror }, d.base ?? 0);
  }

  /** Light sources of the lights that are on, with the height and characteristic of their lamp. */
  private lightSources(fv: FloorView): LightSource[] {
    const out: LightSource[] = [];
    for (const d of this.devices) {
      const glow = this.glowOf(d);
      if (d.floorId !== fv.floor.id || !glow) continue;
      const H = d.top ?? hangsFrom(fv.floor.height, fv.geo.roofUnder, d.x, d.z);
      const ri = roomIndexAt(fv.floor, d.x, d.z);
      const room = zoneOf(fv.lightZones, ri);
      const [w, , h] = d.size ?? (d.lamp ? LAMP_SIZE[d.lamp] : [0.3, 0.3, 0.3]);
      const base = d.base ?? 0;
      const kinds: Record<LampModel, [number, LightKind]> = {
        ceiling: [H - 0.12, "ceiling"],
        downlight: [H - 0.03, "spot"],
        spot: [H - h, "spot"],
        panel: [H - 0.05, "ceiling"],
        pendant: [Math.max(0.5, H - h), "pendant"],
        fan: [Math.max(0.5, H - h), "pendant"],
        floor: [base + h - 0.15, "omni"],
        uplight: [base + h, "up"],
        table: [base + h - 0.1, "omni"],
        wall: [base + 0.1, "wall"],
        // a strip under the ceiling or the wall cabinets shines down; one low down (skirting,
        // behind a cabinet) washes the wall and the floor around it from below
        strip: [base + Math.max(0.02, h) - 0.01, base < LOW_STRIP ? "up" : "ceiling"],
        bollard: [base + h - 0.08, "ceiling"],
        garden: [base + h, "up"],
      };
      const [y0, kind] = d.lamp ? kinds[d.lamp] : [d.y, "omni" as LightKind];
      const y = d.lightY ?? y0;
      const color = glow.color;
      if (d.lamp === "strip") {
        // a strip lights along its length: three sources spread over it; standing upright they climb,
        // and a strip turned on its side (or standing) lights all around rather than up or down
        const a = (d.rotation ?? 0) * DEG;
        const sideways = !!d.upright || Math.abs(d.roll ?? 0) > 45;
        for (const t of [-1 / 3, 0, 1 / 3]) {
          if (d.upright) out.push({ x: d.x, y: base + w * (0.5 + t), z: d.z, color, level: glow.level * 0.55, kind: "omni", room, lamp: d });
          else {
            // a rising strip: its sources climb with it
            const r = (d.rise ?? 0) * DEG;
            out.push({ x: d.x + Math.cos(a) * w * t * Math.cos(r), y: y + Math.sin(r) * w * t, z: d.z + Math.sin(a) * w * t * Math.cos(r), color, level: glow.level * 0.55, kind: sideways || r ? "omni" : kind, room, lamp: d });
          }
        }
      } else {
        // a wall lamp from a pack shines from its glowing parts (the lantern's glass), not from in front of it (#680)
        const at = this.packLightAt(d);
        out.push({ x: at ? at[0] : d.x, y: at ? at[1] : y, z: at ? at[2] : d.z, color, level: glow.level, kind, room });
      }
    }
    out.push(...this.lightFromAbove(fv));
    return out;
  }

  /**
   * Light falling down a stairwell or floor opening (#570): the lamps of the floor above that hang over the opening or
   * close to it shine into this floor from the opening, a little weaker and in their colour.
   */
  private lightFromAbove(fv: FloorView): LightSource[] {
    const top = fv.floor.elevation + fv.floor.height;
    const above = this.floors.find((f) => f !== fv && Math.abs(f.floor.elevation - top) < 0.8 && f.geo.holes.length);
    if (!above) return [];
    const out: LightSource[] = [];
    for (const hole of above.geo.holes) {
      if (hole.length < 3) continue;
      let weight = 0;
      const color: [number, number, number] = [0, 0, 0];
      for (const d of this.devices) {
        if (d.floorId !== above.floor.id) continue;
        const glow = this.glowOf(d);
        if (!glow) continue;
        // full strength over the opening, none from 1.5 m beside it
        const dist = pointInPolygon([d.x, d.z], hole) ? 0 : distanceToRing(d.x, d.z, hole);
        if (dist > REACH_DOWN) continue;
        const k = glow.level * (1 - dist / REACH_DOWN);
        for (let i = 0; i < 3; i++) color[i] += glow.color[i] * k;
        weight += k;
      }
      if (weight < 0.02) continue;
      const [x, z] = centroid(hole);
      out.push({
        x,
        y: fv.floor.height - 0.05,
        z,
        color: [color[0] / weight, color[1] / weight, color[2] / weight],
        level: Math.min(1, weight) * 0.6,
        kind: "ceiling",
        room: zoneOf(fv.lightZones, roomIndexAt(fv.floor, x, z)),
      });
    }
    return out;
  }

  /** Colours of the light surface for the current lights and doors. */
  private buildGlow(fv: FloorView): void {
    const surface = fv.lightSurface;
    if (!surface) return;
    const sources = this.lightSources(fv);
    this.buildSpill(fv, sources);
    const doorOpen = surface.doors.map((d) => {
      const info = fv.geo.openings.find((i) => i.opening.id === d.id);
      if (info && openingStyle(info.opening, info.exterior) === "passage") return 1;
      const o = fv.openings.get(d.id);
      return o ? Math.max(o.open, o.open2 ?? 0) : 0.5;
    });
    const sig =
      sources.map((l) => `${l.x.toFixed(2)},${l.y.toFixed(2)},${l.z.toFixed(2)},${l.kind},${l.level.toFixed(3)},${l.color.map((c) => c.toFixed(3)).join("/")}`).join(";") +
      "|" +
      doorOpen.map((o) => o.toFixed(1)).join(",");
    if (sig === fv.glowSig) return;
    fv.glowSig = sig;
    const g = fv.glowMesh.geometry;
    const attr = g.getAttribute("color") as Float32BufferAttribute;
    if (!sources.length) {
      fv.glowMesh.visible = false;
      g.setDrawRange(0, 0);
      return;
    }
    // the heatmap is an analysis view: inside the rooms the light is only a hint, so their colours read;
    // outside (garden, outer walls) it stays as it is (D205)
    const outside = fv.floor.rooms.length;
    const dim = this.dimKey();
    const signs = dim && dim !== "tint" ? new Set(fv.floor.rooms.flatMap((r, i) => (this.signRooms.has(r.id) ? [zoneOf(fv.lightZones, i)] : []))) : null;
    const tint = dim ? (zone: number) => (zone === outside || (signs && !signs.has(zone)) ? 1 : 0.12) : undefined;
    // only the rooms whose lamps (or open doors) changed are recoloured (#389)
    const lit = relight(surface, sources, 0.42, doorOpen, this.glowCaches.get(fv.floor.id) ?? null, dim, tint);
    this.glowCaches.set(fv.floor.id, lit.cache);
    const colors = lit.cache.colors;
    (attr.array as Float32Array).set(colors);
    attr.needsUpdate = true;
    // only quads that receive light are drawn (dark ones would cost fill rate for nothing)
    const index = g.index!.array as Uint32Array;
    let n = 0;
    for (let q = 0; q < colors.length / 18; q++) {
      let lit = false;
      for (let k = q * 18; k < q * 18 + 18 && !lit; k++) lit = colors[k] > UNSEEN;
      if (lit) for (let v = 0; v < 6; v++) index[n++] = q * 6 + v;
    }
    g.index!.needsUpdate = true;
    g.setDrawRange(0, n);
    fv.glowMesh.visible = n > 0;
  }

  /** A floor's glass as its look draws it: a film of its own in every look but Realistic. */
  private syncGlass(fv: FloorView): void {
    const look = this.themeUniform.value;
    fv.glassLayers.sync(fv.group, layersIn(look) && fv.group.visible, look !== 0, plainGlass(look));
  }

  private makeMaterials(mask: FoldMasks): FloorMaterials {
    const all = this.floorMaterials(mask);
    // one kind of material after the other on every floor (byShader)
    Object.values(all).forEach((m: Material, i) => (m.userData.fp3dKind = i + 1));
    return all;
  }

  private floorMaterials(mask: FoldMasks): FloorMaterials {
    return {
      floor: Object.assign(themed(new MeshBasicMaterial({ vertexColors: true, ...FLOOR_DEPTH.floor }), this.themeUniform, false, 2), { defines: { FP3D_FLOOR: "" } }),
      pattern: patternMaterial(this.patternTexture, this.themeUniform),
      // the walls sit a hair behind their glowing edges in depth: lines lying on a wall's top or face no longer
      // flicker in and out at corners and joints as the view turns (#417)
      // items stand in the walls' mesh: their glass is drawn see-through by the glass layers (#612)
      wall: neonGlass(Object.assign(themed(makeFoldable(new MeshBasicMaterial({ vertexColors: true, ...FLOOR_DEPTH.floor }), mask, "solid"), this.themeUniform, false, 1), { defines: { FP3D_WALL: "" } })),
      glassWall: makeFoldable(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), mask, "glass"),
      // result = floor colour * vertex colour (white leaves the floor untouched)
      shadow: new MeshBasicMaterial({
        vertexColors: true,
        blending: MultiplyBlending,
        premultipliedAlpha: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide, forceSinglePass: true,
        ...FLOOR_DEPTH.shadow,
      }),
      lines: themed(
        makeFoldable(new LineBasicMaterial({ vertexColors: true, transparent: true, blending: lineBlending(this.theme, this.palette.natural), depthWrite: false }), mask),
        this.themeUniform,
        true,
      ),
      // light on floors and walls follows cut and glass walls like the walls themselves
      glow: makeFoldable(
        new MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          side: DoubleSide, forceSinglePass: true,
          ...FLOOR_DEPTH.glow,
        }),
        mask,
        "solid",
      ),
      frames: ofOpenings(themed(makeFoldable(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), mask), this.themeUniform)),
      glass: ofOpenings(makeFoldable(
        new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true }),
        mask,
      )),
      blinds: ofOpenings(themed(makeFoldable(new MeshBasicMaterial({ map: this.blindTexture, vertexColors: true, side: DoubleSide }), mask), this.themeUniform)),
      water: themed(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide, forceSinglePass: true }), this.themeUniform),
      flow: flowMaterial(this.flowTime),
      pipeLine: pipeLineMaterial(this.flowTime),
      // a module's surfaces: colour and opacity per vertex, over the floor without hiding what stands on it
      patch: new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      patchGlow: new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      solarLive: solarLiveMaterial(this.flowTime),
      // lamps, and the moving parts of items (fridge doors, pack motions): their glass as well (#612)
      lamps: fadeUnlit(neonGlass(Object.assign(themed(new MeshBasicMaterial({ vertexColors: true }), this.themeUniform), { defines: { FP3D_LAMP: "" } })), mask.glass),
      itemGlass: neonGlassMaterial(mask, this.themeUniform),
      halos: new PointsMaterial({
        map: this.haloTexture,
        size: HALO_SIZE,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
      cones: coneMaterial(this.palette.natural),
      screens: new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true }),
      // drawn with the see-through layers (transparent, fully opaque), after the lamps' light cones: a cone over the
      // printer lifted the amber to a pale yellow
      rings: new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      earth: themed(new MeshBasicMaterial({ vertexColors: true }), this.themeUniform),
      earthWell: themed(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), this.themeUniform),
      earthLines: themed(new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), this.themeUniform, true),
    };
  }

  /**
   * Draws the building. `incremental` (a new plan, #131): a floor whose key (floor-keys.ts) stayed keeps its meshes,
   * labels and lights; only the others are built again. Anything else (packs, parked cars, a look) builds every floor.
   */
  private rebuild(incremental = false): void {
    const previous = new Map(this.floors.map((f) => [f.floor.id, { y: f.y, o: f.o }]));
    const previousOpenings = new Map(this.floors.map((f) => [f.floor.id, f.openings]));
    const b = this.building;
    // this view's palette and light look, before anything is modelled (views on a page share them, #436)
    this.usePalette();
    // the look counts only for floors with items in colours of their own (they draw them differently, #609)
    const look = furnitureLook();
    const keys = b ? floorKeys(b, `${packsVersion()}|${this.parkedSig}|${this.binSig}|${this.lowQuality}|${paletteKey()}${this.zoomPalette ? `|z${JSON.stringify(this.zoomPalette)}` : ""}`, (f) => (f.furniture.some(hasOwnColours) ? look : "")) : new Map<string, string>();
    const keep = new Map<string, FloorView>();
    if (incremental) for (const fv of this.floors) if (keys.get(fv.floor.id) === fv.key) keep.set(fv.floor.id, fv);
    // a new home (none of its floors shown yet) comes in one floor per frame, the open one first, so no single task
    // builds the whole house (#131); a floor of it built meanwhile is kept by the next pass
    const shown = !!b && this.floors.some((fv) => keys.has(fv.floor.id));
    const fresh = !!b && b.floors.length > 1 && !shown;
    // a new home (none of its floors shown yet) comes in one floor at a time, the open one first, each modelled in
    // short slices before it is built (run 6 speed), so no single task builds the whole house (#131); a floor of it
    // built meanwhile is kept by the next pass
    const loading = (!!b && !shown) || this.pendingFloors.size > 0;
    const pending = new Set<string>();
    // an edit beside the editor's plan (#390): a floor that changed is modelled in slices first, as a new home's floors
    // are; it shows as it was until then and is built from the slices a few frames later, so no task of the edit is long
    const stale = floorsToSlice(
      this.floors.map((fv) => ({ id: fv.floor.id, key: fv.key })),
      keys,
      (id) => this.prepared.get(id)?.key,
      { on: this.slicedEdits && !!b, incremental, loading },
    );
    for (const fv of this.floors) if (stale.has(fv.floor.id)) keep.set(fv.floor.id, fv);
    this.clear(keep);
    if (!b) {
      this.stopPrep();
      return;
    }
    const ordered = [...b.floors].sort((p, q) => p.elevation - q.elevation);
    for (const floor of b.floors) {
      const kept = keep.get(floor.id);
      if (kept) {
        // a floor still being modelled keeps the plan it was built from (its geometry is that plan's)
        if (!stale.has(floor.id)) kept.floor = floor;
        kept.rank = ordered.indexOf(floor);
        this.floors.push(kept);
        continue;
      }
      const ready = this.prepared.get(floor.id);
      const modelled = ready && ready.key === keys.get(floor.id) ? ready.geo : undefined;
      this.prepared.delete(floor.id);
      if (loading && !modelled) {
        pending.add(floor.id);
        continue;
      }
      const { args, garden } = this.floorInputs(b, floor);
      const geo = modelled ?? this.zoomTwin(() => buildFloorGeometry(...args));
      const mask: FoldMasks = { standing: { value: 0xffff }, glass: { value: 0 } };
      const materials = this.makeMaterials(mask);
      if (geo.tileJoints) materials.joints = jointMaterial(mask, this.themeUniform);
      const group = new Group();
      const floorMesh = new Mesh(geo.floor, materials.floor);
      const shadowMesh = new Mesh(geo.shadow, materials.shadow);
      shadowMesh.renderOrder = 1;
      const pattern = new Mesh(geo.floor, materials.pattern);
      pattern.renderOrder = 2;
      const glowMesh = new Mesh(new Geometry(), materials.glow);
      glowMesh.renderOrder = 3;
      glowMesh.visible = false;
      const framesMesh = new Mesh(new Geometry(), materials.frames);
      const blindsMesh = new Mesh(new Geometry(), materials.blinds);
      const glassMesh = new Mesh(new Geometry(), materials.glass);
      glassMesh.renderOrder = 4;
      const lampMesh = new Mesh(new Geometry(), materials.lamps);
      lampMesh.visible = false;
      const sunMesh = new Mesh(new Geometry(), materials.cones);
      sunMesh.visible = false;
      sunMesh.renderOrder = 3;
      const spillMesh = new Mesh(new Geometry(), materials.cones);
      spillMesh.visible = false;
      spillMesh.renderOrder = 3;
      const haloMesh = new Points(new Geometry(), materials.halos);
      haloMesh.visible = false;
      haloMesh.renderOrder = 7;
      const coneMesh = new Mesh(new Geometry(), materials.cones);
      coneMesh.visible = false;
      coneMesh.renderOrder = 7;
      const trailMesh = new Mesh(new Geometry(), materials.cones);
      trailMesh.visible = false;
      trailMesh.renderOrder = 7;
      const fridgeMesh = new Mesh(new Geometry(), materials.lamps);
      fridgeMesh.visible = false;
      const rackLedMesh = new Mesh(new Geometry(), materials.lamps);
      rackLedMesh.visible = false;
      // a rack's gear (#121): slabs now, the detail when the camera comes near
      const racks: RackView[] = geo.racks.map((at) => ({
        at,
        centre: new Vector3(at.f.x, at.base + at.f.h / 2, at.f.z),
        slab: rackGearMeshes(floor, at, false, materials),
        detail: null,
        near: false,
      }));
      const pipeMesh = new Mesh(new Geometry(), materials.lamps);
      pipeMesh.visible = false;
      const patchMesh = new Mesh(new Geometry(), materials.patch);
      patchMesh.visible = false;
      patchMesh.renderOrder = 3;
      const patchGlowMesh = new Mesh(new Geometry(), materials.patchGlow);
      patchGlowMesh.visible = false;
      patchGlowMesh.renderOrder = 3;
      const screenMesh = new Mesh(new Geometry(), materials.screens);
      screenMesh.visible = false;
      screenMesh.renderOrder = 5;
      const ringMesh = new Mesh(new Geometry(), materials.rings);
      ringMesh.visible = false;
      ringMesh.renderOrder = 8;
      const flowMesh = new Mesh(new Geometry(), materials.flow);
      flowMesh.renderOrder = 5;
      flowMesh.frustumCulled = false;
      const pipeLineMesh = new Mesh(new Geometry(), materials.pipeLine);
      const pipeHouseMesh = new Mesh(new Geometry(), materials.pipeLine);
      const pipeFloorMesh = new Mesh(new Geometry(), materials.pipeLine);
      for (const m of [pipeLineMesh, pipeHouseMesh, pipeFloorMesh]) {
        m.renderOrder = 4;
        m.frustumCulled = false;
        m.visible = false;
      }
      // the living overlay of the garden and wall fields
      const solarLive = buildSolarLive(garden, floor.elevation);
      const solarMesh = solarLive ? new Mesh(solarLive.geometry, materials.solarLive) : null;
      if (solarMesh) {
        solarMesh.renderOrder = 6;
        writeSolarLevels(solarLive!, this.solarLevels);
      }
      // the fold shader moves hidden parts, so the bounding spheres must not cull them early
      for (const m of [framesMesh, blindsMesh, glassMesh]) m.frustumCulled = false;
      // glass walls are drawn after everything opaque in the room, so doors and furniture show through
      const glassWalls = new Mesh(geo.walls, materials.glassWall);
      const wallMesh = new Mesh(geo.walls, materials.wall);
      const jointsMesh = geo.tileJoints ? new Mesh(geo.tileJoints, materials.joints) : null;
      glassWalls.renderOrder = 6;
      // pool water after the basin, see-through
      const waterMesh = new Mesh(geo.water, materials.water);
      waterMesh.renderOrder = 4;
      // a cellar, a semi-basement: the earth around it (never tapped)
      const lowestWithRooms = Math.min(...b.floors.filter((f) => f.rooms.length).map((f) => f.elevation));
      const earthGeo = buildEarth(b, floor, geo.openings, floor.elevation === lowestWithRooms);
      const earthParts = earthGeo
        ? [new Mesh(earthGeo.earth.geometry(), materials.earth), new Mesh(earthGeo.wells.geometry(), materials.earthWell), new LineSegments(earthGeo.lines.geometry(), materials.earthLines)]
        : [];
      for (const m of earthParts) m.userData.earth = true;
      group.add(
        floorMesh,
        shadowMesh,
        pattern,
        glowMesh,
        wallMesh,
        ...(jointsMesh ? [jointsMesh] : []),
        ...(drawCount(geo.water) ? [waterMesh] : []),
        new LineSegments(geo.lines, materials.lines),
        framesMesh,
        blindsMesh,
        glassMesh,
        flowMesh,
        pipeLineMesh,
        pipeHouseMesh,
        pipeFloorMesh,
        lampMesh,
        sunMesh,
        spillMesh,
        haloMesh,
        coneMesh,
        trailMesh,
        fridgeMesh,
        rackLedMesh,
        ...racks.flatMap((r) => r.slab),
        pipeMesh,
        patchMesh,
        patchGlowMesh,
        screenMesh,
        ringMesh,
        glassWalls,
        ...(solarMesh ? [solarMesh] : []),
        ...earthParts,
      );
      this.root.add(group);

      const label = document.createElement("button");
      label.className = "fp3d-pin fp3d-pin-floor";
      label.dataset.floor = floor.id;
      const name = document.createElement("b");
      name.textContent = floor.name || "–";
      const info = document.createElement("span");
      info.textContent = this.floorInfo.get(floor.id) ?? this.options.floorInfo?.(floor) ?? "";
      label.append(name, info);
      label.addEventListener("click", () => this.options.onFloorTap?.(floor.id));
      this.labelWatch?.observe(label);
      this.labels.append(label);

      const prev = previous.get(floor.id);
      const roomPins: FloorView["roomPins"] = [];
      let bbox: FloorView["bbox"] = null;
      // the rooms, and the outdoor areas acting as rooms (#100) with their names
      for (const room of zonesOf(floor)) {
        // a garden of several parts has one name in the picture, on its largest (#806)
        if (room.outdoor && mainPart(floor, room).id !== room.id) continue;
        const pin = document.createElement("button");
        pin.className = "fp3d-pin";
        pin.dataset.room = room.id;
        pin.dataset.floor = floor.id;
        this.fillRoomPin(pin, room.name, this.roomInfo.get(room.id));
        pin.addEventListener("click", () => this.options.onRoomTap?.(floor.id, room.id));
        this.labels.append(pin);
        // where the room's name stands: its middle, or where the editor moved it (#458)
        const [cx, cz] = labelPoint(room);
        roomPins.push({ pin, room, cx, cz });
        if (room.outdoor) continue;
        for (const [x, z] of room.points) {
          bbox ??= { x0: x, x1: x, z0: z, z1: z };
          bbox.x0 = Math.min(bbox.x0, x);
          bbox.x1 = Math.max(bbox.x1, x);
          bbox.z0 = Math.min(bbox.z0, z);
          bbox.z1 = Math.max(bbox.z1, z);
        }
      }
      this.floors.push({
        glassWalls,
        faint: hasFaint(geo.walls.getAttribute("fold")?.array ?? []),
        glassLayers: new NeonGlassLayers(new Set([materials.wall, materials.lamps]), materials.itemGlass),
        floor,
        key: keys.get(floor.id) ?? "",
        rank: ordered.indexOf(floor),
        group,
        geo,
        floorMesh,
        shadowMesh,
        patternMesh: pattern,
        glowMesh,
        lightSurface: null,
        lightZones: null,
        framesMesh,
        glassMesh,
        blindsMesh,
        flowMesh,
        pipeLineMesh,
        pipeHouseMesh,
        pipeFloorMesh,
        pipeLineSig: "",
        solarMesh,
        solarLive,
        lampMesh,
        sunMesh,
        sunSig: "",
        spillMesh,
        spillSig: "",
        haloMesh,
        coneMesh,
        trailMesh,
        fridgeMesh,
        rackLedMesh,
        racks,
        rackLedShape: "",
        rackLedColor: "",
        rackLedRanges: new Map(),
        pipeMesh,
        pipeSig: "",
        patchMesh,
        patchGlowMesh,
        patchSig: "",
        lampTris: [],
        lampFurnTris: [],
        frameTris: [],
        glassTris: [],
        blindTris: [],
        wallMesh,
        screenMesh,
        ringMesh,
        screenSig: "",
        screenPics: new Map(),
        flowLayout: "",
        glowSig: "",
        lampShapeSig: "",
        lampColorSig: "",
        lampShade: new Float32Array(0),
        lampRanges: new Map(),
        bbox,
        roomPins,
        labelSize: null,
        materials,
        mask,
        openings: new Map(),
        y: prev?.y ?? 0,
        o: prev?.o ?? 1,
        ty: 0,
        to: 1,
        appliedO: -1,
        lightAt: 0,
        label,
      });
    }
    this.floorMap = new Map(this.floors.map((f) => [f.floor.id, f]));
    // what was kept for floors that are gone (another home) goes with them; a floor still to come keeps what was
    // modelled for it
    const ids = new Set(b.floors.map((f) => f.id));
    for (const id of this.lightSurfaces.keys()) if (!ids.has(id)) this.lightSurfaces.delete(id);
    for (const id of this.glowCaches.keys()) if (!ids.has(id)) this.glowCaches.delete(id);
    keepFurnitureOf(ids);
    // a kept floor still has its lamps, lights, doors and cables (the device updates keep them current)
    const built = this.floors.filter((fv) => keep.get(fv.floor.id) !== fv);
    for (const fv of built) this.buildHeat(fv);
    // live parts follow the plan, whatever the states (a part with no value yet stands as drawn)
    this.syncLive();
    for (const fv of built) {
      this.applyHidden(fv);
      this.buildFridges(fv);
      this.buildRackLeds(fv);
      this.buildPipes(fv);
      this.buildPatches(fv);
    }
    this.labelsDirty = true;
    if (this.floorId && !b.floors.some((f) => f.id === this.floorId)) this.floorId = null;
    for (const fv of built) {
      if (!loading) this.buildLamps(fv);
      this.buildScreens(fv);
      const prev = previousOpenings.get(fv.floor.id);
      for (const info of fv.geo.openings) fv.openings.set(info.opening.id, prev?.get(info.opening.id) ?? this.openingTargets.get(info.opening.id) ?? CLOSED);
      if (!loading) this.buildOpenings(fv);
      this.buildFlows(fv);
      fv.poolGroup = undefined;
      this.buildPoolWater(fv);
      this.buildLightSurface(fv, loading);
      this.buildSun(fv);
    }
    // a new home's floor (run 6 speed): its lamps, doors and windows and its lamps' light on the surface in a task of
    // their own, before its first frame (its shaders compile after this task)
    if (loading && built.length) {
      void nextTask().then(() => {
        for (const fv of built) {
          if (this.disposed || this.floorMap.get(fv.floor.id) !== fv) continue;
          this.buildLamps(fv);
          this.buildOpenings(fv);
          if (!fv.glowSig) this.buildGlow(fv);
        }
        this.invalidate();
      });
    }
    this.applyTargets(previous.size === 0 || loading);
    this.applyHighlight();
    this.applyTierFlags();
    this.styleFloors();
    // a new home's roof (run 6 speed): with its first floor (the first picture has it) and again with its last, not
    // before any floor is there nor with each floor in between
    if (!loading || (built.length && (!pending.size || this.roofFor !== b))) {
      this.buildRoofMesh();
      this.roofFor = b;
    }
    this.buildSunFx();
    this.applyRealism();
    this.updateGhost();
    this.placeAround();
    this.placeFlat();
    this.pendingFloors = pending;
    // the open room keeps its light over a change of the plan
    this.focusAgain = true;
    if (this.roomId !== null) this.aimFocus();
    // a new home's first floor: its shaders compile before its first frame (the floors after it use the same ones)
    // and each floor after it (run 6 speed): one may need shaders the first did not, compiled before it is drawn
    if (built.length && (fresh || previous.size === 0 || loading)) this.warm();
    if (pending.size && this.warming && this.floors.length) {
      // the first picture first: the next floor is modelled once the shaders are ready and that frame is drawn
      const warming = this.warming;
      void warming.then(() => {
        cancelAnimationFrame(this.floorFrame);
        this.floorFrame = requestAnimationFrame(() => {
          this.floorFrame = 0;
          void nextTask().then(() => !this.disposed && this.pendingFloors.size && this.rebuilds.request(true));
        });
      });
    } else if (stale.size) {
      // the edited floor (the open one first) is modelled in slices; it is built when that is done (#390)
      const next = buildOrder(b, this.floorId).find((id) => stale.has(id));
      const floor = b.floors.find((f) => f.id === next);
      if (floor) this.prepareFloor(b, floor, keys.get(floor.id) ?? "");
    } else if (pending.size) {
      // the next floor is modelled in slices; it is built when that is done
      const next = buildOrder(b, this.floorId).find((id) => pending.has(id));
      const floor = b.floors.find((f) => f.id === next);
      if (floor) this.prepareFloor(b, floor, keys.get(floor.id) ?? "");
    } else if (loading && !fresh && this.fitAll) {
      // the first plan is all there: the view fitted to its first floor takes it all in (unless it was moved since)
      if (stillFitted(this.fitted, this.controls.goal)) this.fit(0);
      this.fitAll = false;
    }
  }

  /**
   * The neighbourhood from the map (#463): one mesh and its edges, built once in short slices and kept while the map,
   * the north, the hidden houses, the palette and the ground stay; an edit of the house never builds it again. It hangs
   * in the ground floor's group with that floor's materials (each style colours it, it moves and hides with the floor).
   */
  private placeAround(): void {
    const b = this.building;
    const id = b ? surroundFloorId(b) : undefined;
    const fv = id ? this.floorMap.get(id) : undefined;
    const placed = b && fv ? placedOnce(b) : null;
    if (!b || !fv || !placed) return this.dropAround();
    // the map's own height moves the whole map up or down (a street higher or lower than the ground floor, #482)
    const ground = groundLevel(fv.floor) + placed.y;
    const key = `${surroundKey(b)}|${b.settings.north ?? 0}|${[...hiddenBuildings(b.settings.surroundings!, b)].join(".")}|${paletteKey()}|${ground}`;
    if (this.around?.key === key) return this.hangAround(fv);
    if (this.aroundJob?.key === key) return;
    this.aroundJob?.job.cancel();
    // views on a page share the palette: this view's is set for each slice (as for a floor, prepareFloor)
    const usePalette = () => this.usePalette();
    const steps = function* () {
      const it = surroundingsGeometry(placed, ground);
      usePalette();
      let r = it.next();
      while (!r.done) {
        yield;
        usePalette();
        r = it.next();
      }
      return r.value;
    };
    const job = runSliced(steps());
    this.aroundJob = { key, job };
    job.done.then(
      (geo) => {
        if (this.aroundJob?.job !== job || this.disposed) {
          geo.solid.dispose();
          geo.lines.dispose();
          return;
        }
        this.aroundJob = null;
        this.dropAround();
        const solid = new Mesh(geo.solid);
        const lines = new LineSegments(geo.lines);
        const group = new Group();
        group.add(solid, lines);
        this.around = { key, group, solid, lines };
        const now = this.building ? this.floorMap.get(surroundFloorId(this.building) ?? "") : undefined;
        if (now) this.hangAround(now);
        this.invalidate();
      },
      () => undefined,
    );
  }

  /** Hangs the neighbourhood into the ground floor's group, drawn with its materials. */
  private hangAround(fv: FloorView): void {
    const a = this.around;
    if (!a) return;
    a.solid.material = fv.materials.wall;
    a.lines.material = fv.materials.lines;
    if (a.group.parent !== fv.group) fv.group.add(a.group);
    this.invalidate();
  }

  /** Takes the neighbourhood away (no map, another home, the viewer closes) and frees its geometry. */
  private dropAround(): void {
    if (this.aroundJob) {
      this.aroundJob.job.cancel();
      this.aroundJob = null;
    }
    if (!this.around) return;
    this.around.group.removeFromParent();
    this.around.solid.geometry.dispose();
    this.around.lines.geometry.dispose();
    this.around = null;
    this.invalidate();
  }

  /** The other floors of the building around a flat (public #7); built again only when they change. */
  private flat: { key: string; mesh: FlatMesh; lines: LineBasicMaterial[]; all: number; over: number } | null = null;

  private placeFlat(): void {
    const block = flatBlock(this.building);
    const key = block ? `${JSON.stringify(block)}|${paletteKey()}` : "";
    if ((this.flat?.key ?? "") === key) return;
    this.flat?.mesh.dispose();
    this.flat = null;
    this.invalidate();
    if (!block) return;
    const mesh = flatMesh(block, (m, line) => {
      if (line) m.blending = lineBlending(this.theme, this.palette.natural);
      themed(m, this.themeUniform, line);
    });
    // far enough out to see the whole building
    this.controls.maxRadius = Math.max(this.controls.maxRadius, flatReach(block));
    this.scene.add(mesh.group);
    this.flat = { key, mesh, lines: mesh.lines, all: 0, over: 0 };
    this.fadeFlat();
  }

  /** The blocks show around the whole home; the one above comes as one moves away from it, so it never lies over the rooms. True while they still fade. */
  private fadeFlat(dt = 1000): boolean {
    const f = this.flat;
    if (!f) return false;
    const whole = (this.floorId === null || this.floors.length === 1) && !(this.explode && this.floors.length > 1);
    const want = [whole && this.roomId === null ? 1 : 0, this.wallMode === "cut" || this.hideRoof ? 0 : this.roofOpens === "1" ? 1 : Math.min(1, Math.max(0, (this.controls.view.radius / this.houseRadius - 1.1) / 0.4))];
    const k = 1 - Math.exp(-dt / FLOOR_TAU);
    const step = (now: number, to: number) => (Math.abs(to - now) < 0.004 ? to : now + (to - now) * k);
    const [all, over] = [step(f.all, want[0]), step(f.over, want[1])];
    const moves = all !== f.all || over !== f.over;
    f.all = all;
    f.over = over;
    f.mesh.show(all, over);
    return moves;
  }

  /** The neighbourhood's meshes, and the job building them (#463). */
  private around: { key: string; group: Group; solid: Mesh; lines: LineSegments } | null = null;
  private aroundJob: { key: string; job: SliceJob<{ solid: BufferGeometry; lines: BufferGeometry }> } | null = null;

  /** What buildFloorGeometry draws a floor from, and the solar fields standing on it. */
  private floorInputs(b: Building, floor: Floor): { args: Parameters<typeof floorGeometrySteps>; garden: NonNullable<Parameters<typeof floorGeometrySteps>[4]> } {
    // solar fields in the garden stand on the ground floor, wall fields hang on their floor's walls
    const fields = b.settings.roof?.solar ?? [];
    const garden = groundFloor(b)?.id === floor.id ? fields.filter((f) => f.face === GROUND).map((field) => ({ field, face: groundFace(b, field) })) : [];
    const onWalls = fields.filter((f) => f.face.startsWith(`wall:${floor.id}:`));
    if (onWalls.length) {
      const walls = new Map(wallFaces(b, floor.id).map((w) => [w.key, w]));
      for (const field of onWalls) {
        const face = walls.get(field.face);
        if (face) garden.push({ field, face });
      }
    }
    // an attic floor: its walls end under the roof sections above it
    // every floor whose ceiling lies above a section's base is cut by the slopes – the attic, and the
    // floor below it when the slope already starts there (a roof that reaches down past the ceiling)
    const sloped = activeSections(b).some((s) => sectionCutsBelow(s, floor.elevation + floor.height) && sectionAbove(s, floor.elevation));
    const roofAt = roofUnderOf(b, floor.elevation);
    const under = (x: number, z: number) => {
      const y = roofAt(x, z);
      return y === null ? null : y - floor.elevation;
    };
    const roofUnder = sloped ? under : undefined;
    // an item ends under the roof too, also one that goes on through the floor above (a stair's landing rail, #686)
    const itemRoof = activeSections(b).some((s) => !s.open && sectionAbove(s, floor.elevation)) ? under : undefined;
    // under a dormer the walls rise to where its front starts (#480, NeonPlan 3D 3.4.2); none without dormers
    const rise = sloped ? dormerRise(b, floor.elevation) : null;
    const roofRise = rise
      ? (x: number, z: number, top: number) => {
          const y = rise(x, z, top);
          return y === null ? null : y - floor.elevation;
        }
      : undefined;
    // curved car bodies (#252) are cut coarsely on the tablet level
    setShellDetail(this.lowQuality ? "low" : "full");
    return { args: [withVehicles(this.placeBins(floor), this.parked), b.settings.wall_exterior, b.settings.wall_interior, stairHoleParts(b.floors, floor), garden, roofUnder, roofRise, itemRoof, wallFoot(b.floors, floor.elevation)], garden };
  }

  /**
   * Models a new home's floor in slices (run 6 speed): its geometry and its light surface, then asks for a rebuild,
   * which builds it from them. A floor already being modelled from the same key goes on; any other is stopped.
   */
  private prepareFloor(b: Building, floor: Floor, key: string): void {
    if (this.prep?.floorId === floor.id && this.prep.key === key) return;
    this.stopPrep();
    const { args } = this.floorInputs(b, floor);
    const detail = this.lowQuality ? "low" : "full";
    const cell = this.lowQuality ? 0.5 : 0.25;
    const lightKey = (geo: FloorGeometry) => this.lightSurfaceKey(floor, geo.holes);
    const surfaces = this.lightSurfaces;
    // what an earlier load modelled for this floor (piece-store.ts): read before the first slice
    let record: StoredFloor | null = null;
    const roofFor = this.roofFor !== b && !this.floors.length ? b : null;
    // the roof windows as they are then (the devices sync while the floor is modelled)
    const modelRoof = (pb: Building) => (this.roofPrepared = { b: pb, windowsKey: this.roofWindowsKey + paletteKey(), geos: buildRoof(pb, this.roofWindows) });
    const read = readFloor(floor.id).then((r) => (record = r));
    const usePalette = () => this.usePalette();
    // a zoom style in other colours (#456): the floor is modelled a second time in its palette, in slices too
    const useTwin = this.zoomPalette ? () => this.useZoomPalette() : null;
    const steps = function* (): Generator<void, FloorGeometry, void> {
      primeStoredPieces(floor.id, record);
      usePalette();
      const it = floorGeometrySteps(...args);
      let r = it.next();
      while (!r.done) {
        yield;
        // the shell detail is the viewer's setting of the moment: set again for each slice, as is its palette
        setShellDetail(detail);
        usePalette();
        r = it.next();
      }
      const geo = r.value;
      const collected = takeCollected(floor.id);
      const lk = lightKey(geo);
      const kept = (record as StoredFloor | null)?.light;
      let lightFresh = false;
      if (surfaces.get(floor.id)?.key !== lk) {
        if (kept?.key === lk) surfaces.set(floor.id, kept);
        else {
          yield;
          const surface = yield* lightSurfaceSteps(floor, geo.walls2d, geo.wallBuckets, geo.openings, cell, geo.holes, geo.roofUnder);
          surfaces.set(floor.id, { key: lk, surface });
          lightFresh = true;
        }
      }
      // the home's roof, with its first floor (buildRoofMesh takes it)
      if (roofFor) {
        yield;
        usePalette();
        modelRoof(roofFor);
      }
      // kept for the next load when anything was modelled anew (written when the page is idle)
      if (collected && (collected.fresh || lightFresh || kept?.key !== lk)) writeFloor(floor.id, { pieces: collected.pieces, light: surfaces.get(floor.id) ?? null });
      if (useTwin) {
        yield;
        useTwin();
        const twin = floorGeometrySteps(...args);
        let t = twin.next();
        while (!t.done) {
          yield;
          setShellDetail(detail);
          useTwin();
          t = twin.next();
        }
        usePalette();
        pairColors(geo, t.value);
        pairRoomColors(geo, t.value);
      }
      return geo;
    };
    const job = runSliced(steps(), pageClock, SLICE_MS, read);
    this.prep = { floorId: floor.id, key, job };
    job.done.then(
      (geo) => {
        if (this.prep?.job !== job || this.disposed) return;
        this.prep = null;
        this.prepared.set(floor.id, { key, geo });
        // built in a task of its own, not after the last slice
        void nextTask().then(() => !this.disposed && this.rebuilds.request(true));
      },
      () => {
        if (this.prep?.job === job) this.prep = null;
      },
    );
  }

  private stopPrep(): void {
    this.prep?.job.cancel();
    this.prep = null;
  }

  private buildRoofMesh(): void {
    this.festive.detach();
    if (this.roof) {
      this.roof.group.traverse((o) => ((o as Mesh).geometry as BufferGeometry | undefined)?.dispose());
      this.roof.wins.traverse((o) => ((o as Mesh).geometry as BufferGeometry | undefined)?.dispose());
      // the materials go after the next frame, as the floors' do (clear()): the new roof's use the same shader programs,
      // so a rebuild (a style switch) compiles none of them again (#436)
      const old = [this.roof.solid, this.roof.lines, this.roof.glass, this.roof.live, this.roof.winSolid, this.roof.winLines, this.roof.winGlass, this.roof.roofWinGlass, this.roof.cheekSolid, this.roof.cheekGlass];
      for (const m of old) (this.disposed ? m.dispose() : this.retired.push(m));
      this.scene.remove(this.roof.wins);
      this.scene.remove(this.roof.group);
      this.roof = null;
    }
    this.usePalette();
    const ready = this.roofPrepared;
    this.roofPrepared = null;
    const geos = !this.building ? [] : ready && ready.b === this.building && ready.windowsKey === this.roofWindowsKey + paletteKey() ? ready.geos : buildRoof(this.building, this.roofWindows);
    this.roofGeos = geos;
    this.shadowSig = "";
    if (!geos.length) return;
    // the living overlays of the roof fields, each on the part its face belongs to
    const faces = new Map(roofFaces(this.building!).map((f) => [f.key, f]));
    const fields = this.building!.settings.roof?.solar ?? [];
    const live = solarLiveMaterial(this.flowTime);
    live.userData.fp3dFocus = true;
    const lives: SolarLive[] = [];
    const group = new Group();
    const solid = themed(new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, forceSinglePass: true }), this.themeUniform);
    const lines = themed(new LineBasicMaterial({ vertexColors: true, transparent: true, blending: lineBlending(this.theme, this.palette.natural), depthWrite: false }), this.themeUniform, true);
    // canopies: faint see-through panels that do not hide what is below
    const glass = themed(new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: false }), this.themeUniform);
    const wins = new Group();
    const winSolid = themed(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), this.themeUniform);
    // the glass of the windows over a room: see-through like the windows in the walls (#598)
    const winGlass = themed(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, side: DoubleSide, forceSinglePass: true, depthWrite: false }), this.themeUniform);
    const roofWinGlass = themed(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, side: DoubleSide, forceSinglePass: true, depthWrite: false }), this.themeUniform);
    const winLines = themed(new LineBasicMaterial({ vertexColors: true, transparent: true, blending: lineBlending(this.theme, this.palette.natural), depthWrite: false }), this.themeUniform, true);
    // a dormer's front and cheeks are walls of the room below it: where they face the camera they turn into glass like
    // the outer walls, so the room shows (#645, from NeonPlan 3D 4.2.0, MIT, Mastershort)
    const cheekMask: FoldMasks = { standing: { value: 0xffff }, glass: { value: 0 } };
    const cheekSolid = themed(makeFoldable(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), cheekMask, "solid"), this.themeUniform);
    const cheekGlass = makeFoldable(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }), cheekMask, "glass");
    const cheekDirs = geos.find((g) => g.cheekDirs)?.cheekDirs ?? [];
    const below: { floorId: string; win: Group }[] = [];
    const parts = geos.map((geo) => {
      const part = new Group();
      part.add(new Mesh(geo.solid.geometry(), solid), new LineSegments(geo.lines.geometry(), lines));
      if (geo.glass.count) part.add(new Mesh(geo.glass.geometry(), glass));
      const entries = fields.flatMap((field) => {
        const face = faces.get(field.face);
        const mine = face && (face.section ? geo.sections?.includes(face.section) : geo === geos[0]);
        return mine ? [{ face: face!, field }] : [];
      });
      const overlay = buildSolarLive(entries, geo.floor.elevation + geo.base);
      if (overlay) {
        const mesh = new Mesh(overlay.geometry, live);
        mesh.renderOrder = 9;
        part.add(mesh);
        lives.push(overlay);
        writeSolarLevels(overlay, this.solarLevels);
      }
      // the low walls under the eaves beside a smaller attic
      const eaves = geo.eaves?.count ? new Group() : null;
      if (eaves) {
        const body = geo.eaves!.geometry();
        const glassy = new Mesh(body, cheekGlass);
        glassy.renderOrder = 6;
        part.add(eaves.add(new Mesh(body, cheekSolid), glassy));
      }
      // roof windows that only show in the roof ride and fade with it
      if (geo.winRoof?.solid.count) part.add(new Mesh(geo.winRoof.solid.geometry(), winSolid), new LineSegments(geo.winRoof.lines.geometry(), winLines));
      // their glass: as see-through as the windows in the walls, and it fades with the roof (#645)
      if (geo.winRoof?.glass.count) part.add(new Mesh(geo.winRoof.glass.geometry(), roofWinGlass));
      part.renderOrder = 8;
      group.add(part);
      let win: Group | null = null;
      if (geo.win?.solid.count || geo.win?.glass.count) {
        win = new Group();
        win.add(new Mesh(geo.win.solid.geometry(), winSolid), new LineSegments(geo.win.lines.geometry(), winLines));
        if (geo.win.glass.count) win.add(new Mesh(geo.win.glass.geometry(), winGlass));
        wins.add(win);
      }
      // a dormer's cheeks: their own mesh, so the house view can lift them with the roof and the floor view keep them
      let cheeks: Group | null = null;
      let cheekFoot = 0;
      if (geo.cheeks?.count) {
        const body = geo.cheeks.geometry();
        const glassy = new Mesh(body, cheekGlass);
        // after everything opaque, like the floors' glass walls
        glassy.renderOrder = 6;
        cheeks = new Group();
        cheeks.add(new Mesh(body, cheekSolid), glassy);
        wins.add(cheeks);
        // how far above the floor they start: a bay's walls stand on it, a dormer's hang high up on the slope
        body.computeBoundingBox();
        cheekFoot = geo.base + (body.boundingBox?.min.y ?? 0);
      }
      for (const [floorId, w] of geo.winBelow ?? []) {
        if (!w.solid.count && !w.glass.count) continue;
        const g = new Group();
        g.add(new Mesh(w.solid.geometry(), winSolid), new LineSegments(w.lines.geometry(), winLines));
        if (w.glass.count) g.add(new Mesh(w.glass.geometry(), winGlass));
        wins.add(g);
        below.push({ floorId, win: g });
      }
      let low = Infinity;
      for (const c of part.children) {
        if (!(c instanceof Mesh)) continue;
        c.geometry.computeBoundingBox();
        const y = c.geometry.boundingBox?.min.y;
        if (y !== undefined && Number.isFinite(y)) low = Math.min(low, y);
      }
      return { group: part, floorId: geo.floor.id, rideId: roofRider(this.building!, geo.floor, geo.sections ?? []), base: geo.base, low: Number.isFinite(low) ? low : 0, lift: geo.lift !== false, win, eaves, cheeks, cheekFoot, attic: !!geo.attic };
    });
    group.renderOrder = 8;
    this.scene.add(group);
    this.scene.add(wins);
    this.roof = { group, parts, below, solid, lines, glass, live, lives, wins, winSolid, winLines, winGlass, roofWinGlass, cheekMask, cheekSolid, cheekGlass, cheekDirs };
    // festive roof (#594): the snow and the fairy lights of each part's faces, riding and fading with it
    const all = [...faces.values()];
    const festiveParts = geos.map((geo, i) => ({ group: parts[i].group, faces: all.filter((face) => (face.section ? !!geo.sections?.includes(face.section) : geo === geos[0])), dy: geo.floor.elevation + geo.base }));
    this.festive.attach(festiveParts, all, snowHoles(all, fields, this.building!.settings.roof?.windows ?? [], dormerOpenings(this.building!)));
    this.placeRoof();
  }

  /** How far the roof floats above its walls while it fades: none at all once it is fully shown (#556). */
  private roofLift(): number {
    return Math.max(0, 1 - this.roofO / ROOF_OPACITY) * 2.2;
  }

  /**
   * The roof shows in the house view and sits on its floor; zooming in lifts and fades it, so the top
   * floor opens up. Returns true while it still moves.
   */
  private placeRoof(dt = 1000): boolean {
    const roof = this.roof;
    if (!roof) return false;
    // it opens on the way in, sooner or later as one chose (#841). Pulled apart it would hang over the top floor in the
    // air: it shows only where one chose to keep it
    const far = this.controls.view.radius / this.houseRadius;
    const zoom = this.roofOpens !== "1" && this.explode && this.floors.length > 1 ? 0 : roofShows(this.roofOpens, far);
    // a house with a single floor shows that floor as its house view, roof included (D208)
    const house = this.floorId === null || this.floors.length === 1;
    const target = house && this.wallMode !== "cut" && !this.hideRoof ? ROOF_OPACITY * zoom : 0;
    const k = 1 - Math.exp(-dt / FLOOR_TAU);
    const before = this.roofO;
    this.roofO += (target - this.roofO) * k;
    if (Math.abs(target - this.roofO) < 0.004) this.roofO = target;
    // the power flow looks through it, where it is
    const ghost = this.flowQuiet ? FLOW_ROOF : 1;
    const ghosting = Math.abs(ghost - this.roofGhost) > 0.004;
    this.roofGhost = ghosting ? this.roofGhost + (ghost - this.roofGhost) * k : ghost;
    const seen = this.roofO * this.roofGhost;
    roof.group.visible = this.roofO > 0.02;
    // each part rides on its floor (pulled apart or stacked), lifted while it fades in or out
    for (const part of roof.parts) {
      const fv = this.floorMap.get(part.floorId);
      if (!fv) continue;
      // floors pulled apart: the roof rides with the highest floor beneath it (an attic or a loft under
      // the same slopes, #202) and lifts off it the same way (it follows that floor's own glide)
      const ride = this.floorMap.get(part.rideId) ?? fv;
      const apart = ride.ty > 0 ? Math.min(1, ride.y / ride.ty) : this.explode && this.floorId === null ? 1 : 0;
      // pulled apart, the roof clears the floor it rides on: a loft inside the roof shows its walls below it (#480)
      const clear = ride.floor.elevation + ride.floor.height + ROOF_CLEAR - (fv.floor.elevation + part.base + part.low);
      const gap = part.lift ? apart * Math.max(ROOF_GAP, Math.min(clear, ride.floor.height + ROOF_CLEAR)) : 0;
      part.group.position.y = fv.floor.elevation + ride.y + part.base + this.roofLift() + gap;
      // the windows stay in the slope over their floor's rooms while the roof lifts away (not in the cut view)
      if (part.win) {
        part.win.position.y = fv.floor.elevation + ride.y + part.base + gap;
        part.win.visible = fv.group.visible && fv.o > 0.5 && this.wallMode !== "cut";
      }
      // a dormer's cheeks: in the house view they go with the roof (lifted, gone once it has faded – a box stood in the
      // room below while the roof was lifted); in the floor view they stay as the room's walls, only over an attic
      // (over a floor with its own ceiling they stood in its rooms or floated over it) (#480, NeonPlan 3D 3.5.1), and
      // only where they stand on the floor like walls: a dormer high up on the slope left its cheeks hanging over the
      // room as slanting triangles once the slope around them was gone (#556, NeonPlan 3D 4.0.3)
      if (part.eaves) part.eaves.visible = this.roofO > ROOF_OPACITY * 0.6;
      if (part.cheeks) {
        part.cheeks.position.y = house ? part.group.position.y : fv.floor.elevation + ride.y + part.base + gap;
        part.cheeks.visible = fv.group.visible && fv.o > 0.5 && this.wallMode !== "cut" && (house ? this.roofO > ROOF_OPACITY * 0.6 : part.attic && part.cheekFoot <= CHEEK_FOOT);
      }
    }
    // windows in a slope over a lower floor: with that floor, wherever it glides
    for (const w of roof.below) {
      const fv = this.floorMap.get(w.floorId);
      if (!fv) continue;
      w.win.position.y = fv.floor.elevation + fv.y;
      w.win.visible = fv.group.visible && fv.o > 0.5 && this.wallMode !== "cut";
    }
    roof.solid.opacity = seen;
    roof.solid.depthWrite = seen > 0.9;
    roof.lines.opacity = seen;
    roof.glass.opacity = seen * 0.28;
    roof.roofWinGlass.opacity = seen * 0.35;
    // working panels stay lit: the sun's cables begin on them
    roof.live.opacity = this.roofO * (this.flowQuiet ? FLOW_PANELS : 1);
    return ghosting || (this.roofO !== before && this.roofO !== target);
  }

  /**
   * Tablet level: leave out the passes that cover the whole picture but add little (floor patterns,
   * baked floor shadows, the ground grid, the wide glow around cables).
   */
  private applyTierFlags(): void {
    const low = this.lowQuality;
    // the neon grid and floor pattern belong to the neon looks: not under the light looks, nor on natural materials (#436)
    const natural = this.shownNatural();
    const base = this.shownBase();
    this.ground.visible = !this.rest && !low && !natural && base !== "day" && base !== "realistic" && this.floors.some((f) => f.floor.rooms.length > 0);
    for (const fv of this.floors) {
      fv.patternMesh.visible = !low && !natural;
      fv.shadowMesh.visible = !low && fv.o > 0.98;
    }
    this.invalidate();
  }

  /** The meshes that depend on the level (cable glow, light surface cell, lamp halos). */
  private rebuildTier(): void {
    for (const fv of this.floors) {
      fv.flowLayout = "";
      this.buildFlows(fv);
      this.buildLightSurface(fv);
      fv.lampShapeSig = "";
      this.buildLamps(fv);
    }
  }

  /** True when the house view shows several floors (floor labels instead of room labels). */
  private get houseView(): boolean {
    return this.floorId === null && this.floors.length > 1;
  }

  /** Target height offset and opacity of every floor for the current view. */
  private applyTargets(immediate: boolean): void {
    const sel = this.floorId ? this.floorMap.get(this.floorId) : undefined;
    for (const fv of this.floors) {
      let ty = 0;
      let to = 1;
      if (!sel) ty = this.explode ? fv.rank * EXPLODE_GAP : 0;
      else if (fv.rank > sel.rank) {
        ty = 5 + fv.rank; // floors above fly away
        to = 0;
      } else if (fv.rank < sel.rank) {
        // floors below: a dim reference, the house stacked up to this floor, or hidden
        if (this.floorStack === "stacked" || (fv.rank === sel.rank - 1 && this.seenThrough(sel.floor))) ty = 0;
        else {
          ty = -0.4;
          to = this.floorStack === "single" || !liesUnder(sel.floor, fv.floor) ? 0 : BELOW_OPACITY;
        }
      }
      fv.ty = ty;
      fv.to = to;
      // an open floor in the ground: the earth is seen from inside, like a pit around it (the near side goes)
      const pit = sel === fv;
      const side = pit ? BackSide : FrontSide;
      if (fv.materials.earth.side !== side) {
        fv.materials.earth.side = side;
        fv.materials.earth.needsUpdate = true;
      }
      if (immediate) {
        fv.y = ty;
        fv.o = to;
      }
      this.applyFloor(fv);
    }
    this.invalidate();
  }

  /** The open room looks down on the floor below: a landing on its stair, which stood there as a pale ghost, 40 cm too low (#869). */
  private seenThrough(floor: Floor): boolean {
    const room = this.roomId !== null && !this.furnish && floor.rooms.find((r) => r.id === this.roomId);
    return !!room && looksDown(room, stairHoleParts(this.building?.floors ?? [], floor));
  }

  /** Move a floor group to its current offset and fade its materials. */
  private applyFloor(fv: FloorView): void {
    fv.group.position.y = fv.floor.elevation + fv.y;
    fv.group.visible = fv.o > 0.02;
    // a multiply layer cannot fade, so it goes with the first step; the tablet level leaves it out
    fv.shadowMesh.visible = fv.o > 0.98 && !this.lowQuality;
    if (fv.heat) (fv.heat.mesh.material as MeshBasicMaterial).opacity = 0.82 * fv.o;
    if (Math.abs(fv.appliedO - fv.o) < 1e-3) return;
    fv.appliedO = fv.o;
    const m = fv.materials;
    // the last steps of the fade are not seen, the walls behind the walls were (#918)
    const solid = fv.o > 0.97;
    for (const mat of fadingOf(m)) {
      if (mat.transparent === solid) {
        mat.transparent = !solid;
        mat.needsUpdate = true;
      }
      mat.depthWrite = fv.o > 0.35;
      mat.opacity = fv.o;
    }
    m.pattern.opacity = fv.o;
    fadeLight(m.glow as MeshBasicMaterial, fv.o);
    m.lines.opacity = fv.o;
    // natural materials: the glass is a light tint over what lies behind (styleFloors, #436)
    m.glass.opacity = fv.o * (this.palette.natural ? 0.28 : 1);
    m.glassWall.opacity = fv.o;
    if (m.joints) m.joints.opacity = fv.o;
    m.itemGlass.opacity = fv.o;
    m.flow.opacity = fv.o;
    m.solarLive.opacity = fv.o;
    m.lamps.opacity = fv.o;
    m.halos.opacity = fv.o;
    m.cones.opacity = fv.o;
    m.screens.opacity = fv.o;
    m.earthLines.opacity = fv.o;
    for (const pic of fv.screenPics.values()) {
      const mat = pic.mesh.material as MeshBasicMaterial;
      mat.transparent = fv.o < 0.999;
      mat.opacity = fv.o;
    }
  }

  /** Advance the floor animation; returns true while something still moves. */
  private stepFloors(dt: number): boolean {
    let moving = false;
    const k = 1 - Math.exp(-dt / FLOOR_TAU);
    for (const fv of this.floors) {
      const dy = fv.ty - fv.y;
      const dO = fv.to - fv.o;
      if (Math.abs(dy) < 0.004 && Math.abs(dO) < 0.004) {
        if (dy !== 0 || dO !== 0) {
          fv.y = fv.ty;
          fv.o = fv.to;
          this.labelsDirty = true;
          this.applyFloor(fv);
        }
        continue;
      }
      fv.y += dy * k;
      fv.o += dO * k;
      moving = true;
      this.applyFloor(fv);
    }
    return moving;
  }

  /** Move sashes and blinds towards their targets; returns true while something still moves. */
  private stepOpenings(dt: number): boolean {
    let moving = false;
    const k = 1 - Math.exp(-dt / OPENING_TAU);
    for (const fv of this.floors) {
      let changed = false;
      let floorBusy = false;
      for (const [id, cur] of fv.openings) {
        const target = this.openingTargets.get(id) ?? CLOSED;
        // nothing to do for an opening that rests at its target (the usual case)
        const near = (a: number | null | undefined, b: number | null | undefined) => (a ?? null) === (b ?? null) || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 0.003);
        if (near(target.open, cur.open) && near(target.open2 ?? 0, cur.open2 ?? 0) && near(target.tilt, cur.tilt) && near(target.tilt2 ?? 0, cur.tilt2 ?? 0) && near(target.cover, cur.cover) && near(target.slats, cur.slats) && !!target.sensed === !!cur.sensed && !!target.rest === !!cur.rest && !!target.unlocked === !!cur.unlocked && (target.lock ?? null) === (cur.lock ?? null)) continue;
        const next = { ...cur, open2: cur.open2 ?? 0, tilt2: cur.tilt2 ?? 0, sensed: target.sensed, rest: target.rest, unlocked: target.unlocked, lock: target.lock };
        let busy = false;
        for (const key of ["open", "open2", "tilt", "tilt2"] as const) {
          const to = target[key] ?? 0;
          const from = cur[key] ?? 0;
          const d = to - from;
          if (Math.abs(d) < 0.003) next[key] = to;
          else {
            next[key] = from + d * k;
            busy = true;
          }
        }
        if (target.cover === null || cur.cover === null) next.cover = target.cover;
        else {
          const d = target.cover - cur.cover;
          if (Math.abs(d) < 0.003) next.cover = target.cover;
          else {
            next.cover = cur.cover + d * k;
            busy = true;
          }
        }
        // the slats of a venetian blind turn as the blind runs
        const slatsTo = target.slats ?? null;
        const slatsFrom = cur.slats ?? null;
        if (slatsTo === null || slatsFrom === null || Math.abs(slatsTo - slatsFrom) < 0.003) next.slats = slatsTo;
        else {
          next.slats = slatsFrom + (slatsTo - slatsFrom) * k;
          busy = true;
        }
        if (next.open !== cur.open || next.open2 !== (cur.open2 ?? 0) || next.tilt !== cur.tilt || next.tilt2 !== (cur.tilt2 ?? 0) || next.cover !== cur.cover || (next.slats ?? null) !== (cur.slats ?? null) || !!next.sensed !== !!cur.sensed || !!next.rest !== !!cur.rest || !!next.unlocked !== !!cur.unlocked || (next.lock ?? null) !== (cur.lock ?? null)) {
          fv.openings.set(id, next);
          changed = true;
        }
        moving ||= busy;
        floorBusy ||= busy;
      }
      if (changed) {
        this.buildOpenings(fv);
        // the light through doors and the sun through blinds follow every frame; on the tablet level about
        // 5 times a second while something moves, and once more where it stops
        const now = performance.now();
        if (!this.lowQuality || !floorBusy || now - fv.lightAt >= LOW_LIGHT_MS) {
          fv.lightAt = now;
          this.buildGlow(fv);
          this.buildSun(fv);
        }
      }
    }
    return moving;
  }

  /** Glow of a device, with the hue turning while a colour effect runs. */
  private glowOf(d: DeviceMarker): DeviceMarker["glow"] {
    if (!d.glow || !d.effect) return d.glow;
    const c = new Color(...d.glow.color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    // lamps start at different points of the colour wheel, so a room does not blink in sync
    const offset = (d.x * 0.37 + d.z * 0.61) % 1;
    // at lightness 1 every hue is white: a light that reports no colour while its effect runs (Nanoleaf, #373)
    // glows white, so the lightness stays where hues show
    c.setHSL((hsl.h + this.effectTime * EFFECT_SPEED + offset) % 1, Math.max(0.6, hsl.s), Math.min(0.6, Math.max(0.45, hsl.l)));
    return { color: [c.r, c.g, c.b], level: d.glow.level };
  }

  /**
   * Lamp models of the lights on a floor, merged into one mesh. The shapes are rebuilt only when a
   * lamp moves or changes; the shade colours (light colour, brightness, tap flash) are written into
   * the mesh in place, so colour effects cost no geometry.
   */
  private buildLamps(fv: FloorView): void {
    this.usePalette();
    this.paintCameraLooks(fv);
    const now = performance.now();
    const flash = (id: string) => {
      const until = this.flashes.get(id);
      if (!until || until <= now) return 0;
      // a tap flashes once; a found device (search) pulses until the time is up
      const left = until - now;
      const k = left > FLASH_MS ? 0.5 + 0.5 * Math.sin(left / 140) : left / FLASH_MS;
      return Math.round(k * 10) / 10;
    };
    const lamps = this.devices.filter((d) => d.floorId === fv.floor.id && (d.lamp || d.model) && !bodiless(d));
    const shapeSig =
      paletteKey() +
      this.wallMode +
      (this.lowQuality ? "L" : this.highQuality ? "H" : "M") +
      lamps.map((d) => `${d.id},${d.lamp ?? d.model},${d.variant},${d.x},${d.z},${d.y},${d.rotation ?? 0},${d.roll ?? 0},${d.upright ? 1 : 0},${d.rise ?? 0},${d.size?.join("/")},${d.base ?? 0},${d.pack ?? ""}${d.camPack ?? ""},${d.mirror ? 1 : 0},${d.motion ? 1 : 0}${d.colors ? JSON.stringify(d.colors) + this.theme : ""}${d.materials ? JSON.stringify(d.materials) : ""}`).join(";");
    const glows = lamps.map((d) => this.glowOf(d));
    const colorSig = `${this.theme};` + lamps.map((d, i) => `${flash(d.id)},${glows[i] ? `${glows[i]!.level.toFixed(3)},${glows[i]!.color.map((c) => c.toFixed(3)).join("/")}` : "off"}`).join(";");
    if (shapeSig !== fv.lampShapeSig || !fv.lampMesh.geometry.getAttribute("position")) {
      fv.lampShapeSig = shapeSig;
      fv.lampColorSig = "";
      const buf = new GeoBuffer();
      const tris: FloorView["lampTris"] = [];
      const furnTris: FloorView["lampFurnTris"] = [];
      const ranges = new Map<string, { start: number; end: number; wall: number }>();
      const H = fv.floor.height;
      for (const d of lamps) {
        // hanging lamps (and ceiling cameras) would float above cut walls
        const hanging = d.lamp === "strip" ? (d.base ?? H) > Math.min(fv.floor.cut_height, H) : d.lamp ? HANGING.has(d.lamp) && (d.top ?? H) > Math.min(fv.floor.cut_height, H) : d.model === "camera_ceiling";
        if ((!d.lamp && !d.model) || (hanging && this.wallMode === "cut")) continue;
        const start = buf.count;
        const packed = d.pack ? packItem(d.pack) : undefined;
        const [pw, pd, ph] = d.size ?? [0.3, 0.3, 0.3];
        // shades get the sentinel colour and are recoloured below
        if (d.model) {
          const cam = d.camPack ? packItem(d.camPack) : undefined;
          if (cam && !d.ownLook) {
            const [w, dd, h] = cam.size;
            pushPackLamp(buf, cam, { x: d.x, z: d.z, rotation: d.rotation ?? 0, w, d: dd, h }, d.model === "camera_ceiling" ? H - h : d.y - h / 2, SHADE_SENTINEL);
          } else if (!d.ownLook) pushCameraModel(buf, d.model, d.x, d.model === "camera_ceiling" ? hangsFrom(H, fv.geo.roofUnder, d.x, d.z) : d.y, d.z, d.rotation ?? 0, !!d.motion);
        }
        else if (packed) pushPackLamp(buf, packed, { x: d.x, z: d.z, rotation: d.rotation ?? 0, w: pw, d: pd, h: ph, mirror: d.mirror, colors: d.colors, materials: d.materials }, d.base ?? 0, SHADE_SENTINEL);
        // a ceiling fan's blades turn in a group of their own (syncFans)
        else pushLampModel(buf, { ...d, lamp: d.lamp! }, d.top ?? hangsFrom(H, fv.geo.roofUnder, d.x, d.z), SHADE_SENTINEL, d.lamp !== "fan");
        // keyed by the furniture: two lamps may share one light (one switch for two strips)
        ranges.set(d.furnitureId ?? d.id, { start, end: buf.count, wall: lampWall(fv.geo, d, d.base ?? d.y) });
        if (d.pickable !== false) tris.push({ id: d.id, start, end: buf.count });
        if (d.furnitureId) furnTris.push({ id: d.furnitureId, start, end: buf.count });
      }
      fv.lampTris = tris;
      fv.lampFurnTris = furnTris;
      fv.lampRanges = ranges;
      fv.lampShade = markUndersides(shadeFactors(buf.c), buf.p);
      fv.lampMesh.geometry.dispose();
      fv.lampMesh.geometry = buf.geometry();
      fv.lampMesh.geometry.setAttribute("unlit", new Float32BufferAttribute(new Float32Array(buf.count * 3), 1));
      fv.lampMesh.visible = buf.count > 0;
    }
    if (colorSig === fv.lampColorSig) return;
    fv.lampColorSig = colorSig;
    const attr = fv.lampMesh.geometry.getAttribute("color") as Float32BufferAttribute;
    const colors = attr.array as Float32Array;
    const unlit = fv.lampMesh.geometry.getAttribute("unlit") as Float32BufferAttribute;
    const natural = this.palette.natural;
    lamps.forEach((d, i) => {
      const range = fv.lampRanges.get(d.furnitureId ?? d.id);
      if (!range) return;
      const glow = glows[i];
      const packed = d.pack ? packItem(d.pack) : undefined;
      (unlit.array as Float32Array).fill(glow ? 0 : d.model === "camera_ceiling" ? (d.motion ? 0 : UP_THERE) : range.wall >= 0 ? 2 + range.wall : d.lamp && HANGING.has(d.lamp) ? 1 : 0, range.start * 3, range.end * 3);
      // a lit shade glows in the light's colour, brighter with more brightness, and an unlit one is dark in every look, so the
      // pair reads at a glance (#216); a tap flashes it white
      const shadeC = glow ? new Color(...litShade(glow.color, glow.level)) : new Color(unlitShade(this.theme, natural));
      const f = flash(d.id);
      // a colour chosen for the shade (#923): off it is there as it is, on it glows in it
      const chosen = d.lamp ? chosenShade(packed, d.colors) : null;
      if (chosen !== null) {
        const [c, mark] = ownShade(chosen, glow, f);
        recolorLamps(colors, fv.lampShade, range, c, mark, !!glow);
        return;
      }
      if (f > 0) shadeC.lerp(new Color(1, 1, 1), 0.7 * f);
      // the model's colours come from hex values: convert the same way (colour management)
      const c = new Color(shadeC.getHex());
      // in Realistic (#703) and the natural styles (#869: grey discs in the air) a lamp that is off shows its shade's own
      // colour; a camera keeps its dark lens
      if (!glow && !f && d.lamp && (this.theme === "realistic" || natural)) {
        const own = new Color((packed && packShadeColor(packed, d.colors)) ?? (natural ? LINEN_SHADE : PLAIN_SHADE));
        recolorLamps(colors, fv.lampShade, range, unlitOwn([own.r, own.g, own.b], d.pickable !== false), WALL_TINT);
        return;
      }
      recolorLamps(colors, fv.lampShade, range, [c.r, c.g, c.b], 0, !!glow && !!d.lamp);
    });
    attr.needsUpdate = unlit.needsUpdate = true;
    this.buildHalos(fv);
  }

  /**
   * Sunlight through windows that face the sun: each window's opening (reduced by its blind) is
   * projected along the sun's rays onto the floor as a warm, soft patch.
   */
  private buildSun(fv: FloorView): void {
    // the patches of sunlight can be switched off in the settings (#266)
    const sun = this.building?.settings.sun_patches === false || this.realPlan() ? null : this.sun;
    const north = (this.building?.settings.north ?? 0) * DEG;
    // clouds take most of the sunlight
    const cloud = this.weather?.cloud ?? 0;
    // rooms joined without a wall share the sunlight too: the zones belong to the patch's signature
    const zones = lightZonesOf(fv.floor, fv.geo.openRooms);
    const sig = sun ? `${sun.elevation.toFixed(1)},${sun.azimuth.toFixed(1)},${north},${cloud.toFixed(2)},${fv.geo.openings.map((i) => this.coverAt(fv, i.opening).toFixed(2)).join(",")},${zones.join(".")},${this.roofWindowsKey},${JSON.stringify(this.building?.settings.roof?.windows ?? [])}` : "";
    if (sig === fv.sunSig) return;
    fv.sunSig = sig;
    const buf = new GeoBuffer();
    if (sun && sun.elevation > 2 && cloud < 0.97) {
      const day = Math.min(1, sun.elevation / 12) * (1 - 0.8 * cloud);
      const el = sun.elevation * DEG;
      const az = sun.azimuth * DEG;
      // horizontal direction towards the sun in plan coordinates (x right, z down, "up" = -z)
      const toSun: [number, number] = [Math.sin(north + az), -Math.cos(north + az)];
      const reach = 1 / Math.tan(el);
      for (const info of fv.geo.openings) {
        if ((info.opening.type !== "window" && !isHole(info.opening)) || !info.exterior) continue;
        const out: [number, number] = [-info.toRoom[0], -info.toRoom[1]];
        const facing = out[0] * toSun[0] + out[1] * toSun[1];
        if (facing < 0.05) continue;
        const top = info.top - this.coverAt(fv, info.opening) * (info.top - info.sill);
        if (top - info.sill < 0.05) continue;
        const at = (s: number, y: number) => {
          const d = Math.min(7, y * reach);
          return [
            info.start[0] + info.axis[0] * s + info.toRoom[0] * info.faceRoom - toSun[0] * d,
            0.02,
            info.start[1] + info.axis[1] * s + info.toRoom[1] * info.faceRoom - toSun[1] * d,
          ];
        };
        const k = 0.14 * day * Math.min(1, facing * 1.5);
        const near = new Color(1 * k, 0.82 * k, 0.55 * k);
        const far = near.clone().multiplyScalar(0.45);
        // the patch stays inside the window's room – and the rooms joined to it without a wall, like the
        // lamps' light (#455 reported): it is laid in small cells, and only cells whose centre lies in one
        // of them are drawn (so it never crosses walls or leaves the house)
        const ri = fv.floor.rooms.findIndex((r) => r.id === info.opening.room_id);
        if (ri < 0 || fv.floor.rooms[ri].points.length < 3) continue;
        const zone = zones[ri];
        const lit = fv.floor.rooms.filter((r, i) => zones[i] === zone && r.points.length >= 3).map((r) => r.points);
        const rows = Math.max(1, Math.ceil(Math.min(7, top * reach) / 0.25));
        const cols = Math.max(1, Math.ceil(info.width / 0.3));
        // a window with a sloped top or a peak lets the sun in only within its outline (#663)
        const outline = info.head && outlineOfHead(info.head, info.sill, info.foot);
        for (let i = 0; i < rows; i++) {
          const y0 = info.sill + ((top - info.sill) * i) / rows;
          const y1 = info.sill + ((top - info.sill) * (i + 1)) / rows;
          const t0 = i / rows;
          const t1 = (i + 1) / rows;
          const c0 = near.clone().lerp(far, t0);
          const c1 = near.clone().lerp(far, t1);
          for (let j = 0; j < cols; j++) {
            const s0 = (info.width * j) / cols;
            const s1 = (info.width * (j + 1)) / cols;
            if (outline) {
              const part = rectInside(outline, s0, s1, y0, y1);
              if (!part.length) continue;
              const c = at(part.reduce((n, p) => n + p[0], 0) / part.length, part.reduce((n, p) => n + p[1], 0) / part.length);
              if (!lit.some((pts) => pointInPolygon([c[0], c[2]], pts))) continue;
              const tone = (y: number) => near.clone().lerp(far, (y - info.sill) / (top - info.sill));
              for (let k = 1; k + 1 < part.length; k++) buf.tri(at(...part[0]), at(...part[k]), at(...part[k + 1]), tone(part[0][1]), tone(part[k][1]), tone(part[k + 1][1]));
              continue;
            }
            const m = at((s0 + s1) / 2, (y0 + y1) / 2);
            if (!lit.some((pts) => pointInPolygon([m[0], m[2]], pts))) continue;
            const a = at(s0, y0);
            const b = at(s1, y0);
            const c = at(s1, y1);
            const d = at(s0, y1);
            buf.tri(a, b, c, c0, c0, c1);
            buf.tri(a, c, d, c0, c1, c1);
          }
        }
      }
      this.pushRoofSun(fv, buf, zones, toSun, el, day);
    }
    fv.sunMesh.geometry.dispose();
    fv.sunMesh.geometry = buf.geometry();
    // the heatmap reads the floors' colours: no warm patch of sunlight on top of them (#558)
    fv.sunMesh.visible = buf.count > 0 && this.dimKey() !== "tint";
  }

  /**
   * Sunlight through the roof windows over this floor's rooms (#482): the window's glass, less its blind, cast
   * along the sun's rays onto the floor, kept inside the room under it (and rooms joined to it without a wall).
   */
  private pushRoofSun(fv: FloorView, buf: GeoBuffer, zones: number[], toSun: [number, number], el: number, day: number): void {
    const b = this.building;
    const windows = b?.settings.roof?.windows ?? [];
    if (!b || !windows.length) return;
    const faces = new Map(roofFaces(b).map((f) => [f.key, f]));
    const sunDir = [toSun[0] * Math.cos(el), Math.sin(el), toSun[1] * Math.cos(el)];
    for (const w of windows) {
      const face = faces.get(w.face);
      const under = roofWindowRoom(b, face, w);
      if (!face || !under || under.floor.id !== fv.floor.id) continue;
      const { n } = windowPlane(face, w);
      const facing = n[0] * sunDir[0] + n[1] * sunDir[1] + n[2] * sunDir[2];
      // lower left, lower right, upper right, upper left; the blind comes down from the top edge
      const [a, c, d, e] = under.corners;
      const cover = Math.min(1, this.roofWindows.get(w.id)?.cover ?? 0);
      if (cover > 0.95) continue;
      const mix = (p: number[], q: number[], t: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      const top0 = mix(e, a, cover);
      const top1 = mix(d, c, cover);
      const ri = fv.floor.rooms.findIndex((r) => r.id === under.roomId);
      if (ri < 0) continue;
      const lit = fv.floor.rooms.filter((r, i) => zones[i] === zones[ri] && r.points.length >= 3).map((r) => r.points);
      // a patch on the floor from the glass's four corners, kept inside the room (and rooms open to it)
      const patch = (g: number[][], col: Color) => {
        const at = (s: number, t: number) => mix(mix(g[0], g[1], s), mix(g[3], g[2], s), t);
        const n = 6;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const m = at((i + 0.5) / n, (j + 0.5) / n);
            if (!lit.some((pts) => pointInPolygon([m[0], m[2]], pts))) continue;
            const p0 = at(i / n, j / n);
            const p1 = at((i + 1) / n, j / n);
            const p2 = at((i + 1) / n, (j + 1) / n);
            const p3 = at(i / n, (j + 1) / n);
            buf.tri(p0, p1, p2, col, col, col);
            buf.tri(p0, p2, p3, col, col, col);
          }
        }
      };
      // daylight from the sky: a soft patch straight under the window, also when the sun is on the other side
      // of the roof or so low that its patch would fall onto the walls of a small room (D340)
      const below = (p: number[]): number[] => [p[0], 0.019, p[2]];
      const sky = 0.06 * day;
      patch([below(a), below(c), below(top1), below(top0)], new Color(0.75 * sky, 0.85 * sky, 1 * sky));
      if (facing < 0.05) continue;
      // a point of the glass, followed down the sun's rays to the floor (at most 7 m away)
      const ground = (p: number[]): number[] => {
        const t = Math.min(7, (p[1] - fv.floor.elevation) / Math.tan(el));
        return [p[0] - toSun[0] * t, 0.02, p[2] - toSun[1] * t];
      };
      const k = 0.16 * day * Math.min(1, facing * 1.5);
      patch([ground(a), ground(c), ground(top1), ground(top0)], new Color(1 * k, 0.84 * k, 0.6 * k));
    }
  }

  /**
   * A camera worn by a furniture item (#779) turns red while it sees motion, like the built-in model: the item's
   * triangles in the walls mesh are recoloured in place, and their own colours put back when the motion has passed. So does
   * a small alarm at the ceiling that has gone off. From above neither is drawn at rest (hangs.ts), now both are (#869).
   */
  private paintCameraLooks(fv: FloorView): void {
    const geo = fv.wallMesh.geometry;
    const attr = geo.getAttribute("color") as Float32BufferAttribute | undefined;
    if (!attr) return;
    const seen = new Set(this.devices.filter((d) => d.model && d.motion && d.floorId === fv.floor.id).map((d) => d.id));
    const fold = geo.getAttribute("fold") as Float32BufferAttribute;
    const folds = fold.array as Float32Array;
    const puck = (r: { start: number; end: number }): boolean => r.end > r.start && Math.abs(folds[r.start * 3]! - Math.floor(folds[r.start * 3]!) - HUNG_UP_SMALL) < 0.01;
    const alarms = new Set(this.devices.filter((d) => d.alarm && d.furnitureId && d.floorId === fv.floor.id).map((d) => d.furnitureId!));
    const red = new Set(fv.floor.furniture.filter((f) => (f.look_of && seen.has(f.look_of)) || alarms.has(f.id)).map((f) => f.id));
    const sig = [...red].sort().join(",");
    const kept = this.cameraPaint.get(geo);
    if ((kept?.sig ?? "") === sig) return;
    const colors = attr.array as Float32Array;
    for (const [at, own] of kept?.ranges ?? []) colors.set(own, at);
    for (const [at, own] of kept?.folds ?? []) folds.set(own, at);
    const ranges = new Map<number, Float32Array>();
    const own = new Map<number, Float32Array>();
    for (const r of fv.geo.furnitureTris) {
      if (!red.has(r.id)) continue;
      const up = puck(r);
      // (a bigger alarm, or one on a wall, is in the picture anyway)
      if (alarms.has(r.id) && !up) continue;
      if (up) {
        own.set(r.start * 3, folds.slice(r.start * 3, r.end * 3));
        for (let i = r.start * 3; i < r.end * 3; i++) folds[i] = Math.floor(folds[i]!);
      }
      const a = r.start * 9;
      const b = r.end * 9;
      ranges.set(a, colors.slice(a, b));
      for (let i = a; i < b; i += 3) {
        // keep the model's shading: dark parts stay darker
        const lum = (colors[i] + colors[i + 1] + colors[i + 2]) / 3;
        const k = 0.45 + 0.55 * Math.min(1, lum * 2);
        colors[i] = CAMERA_ALERT.r * k;
        colors[i + 1] = CAMERA_ALERT.g * k;
        colors[i + 2] = CAMERA_ALERT.b * k;
      }
    }
    this.cameraPaint.set(geo, { sig, ranges, folds: own });
    attr.needsUpdate = true;
    if (own.size || kept?.folds.size) fold.needsUpdate = true;
  }

  /** Glow points at lit shades (not at the tablet level) and light cones under spots (level "High"). */
  private buildHalos(fv: FloorView): void {
    if (this.lowQuality) {
      fv.haloMesh.visible = false;
      fv.coneMesh.visible = false;
      return;
    }
    const H = fv.floor.height;
    const hp: number[] = [];
    const hc: number[] = [];
    const spots: { x: number; y: number; z: number; r0: number; color: [number, number, number]; level: number; room: number }[] = [];
    for (const d of this.devices) {
      // cameras draw no field of view: they turn red while they see motion (buildLamps)
      if (d.model) continue;
      const glow = this.glowOf(d);
      if (d.floorId !== fv.floor.id || !d.lamp || !glow || bodiless(d)) continue;
      if (HANGING.has(d.lamp) && this.wallMode === "cut" && (d.top ?? H) > Math.min(fv.floor.cut_height, H)) continue;
      const Ht = d.top ?? H;
      const [w, dd, h] = d.size ?? LAMP_SIZE[d.lamp];
      const base = d.base ?? 0;
      const ang = (d.rotation ?? 0) * DEG;
      const y = {
        ceiling: Ht - 0.07,
        downlight: Ht - 0.03,
        spot: Ht - h,
        panel: Ht - 0.03,
        pendant: Math.max(0.4, Ht - h) + 0.08,
        fan: Math.max(0.5, Ht - Math.max(0.25, h)) + 0.02,
        floor: base + h - 0.15,
        uplight: base + h,
        table: base + h - 0.09,
        wall: base + h / 2,
        strip: base + Math.max(0.02, h) - 0.01,
        bollard: base + h - 0.08,
        garden: base + h - 0.03,
      }[d.lamp];
      // a wall light glows in front of the wall
      const push = (x: number, z: number, k = 1) => {
        hp.push(x, y, z);
        hc.push(...glow.color.map((c) => c * glow.level * 0.7 * k));
      };
      if (d.lamp === "strip")
        for (const t of [-0.4, -0.13, 0.13, 0.4]) {
          if (d.upright) {
            // an upright strip glows up its length
            hp.push(d.x, base + w * (0.5 + t), d.z);
            hc.push(...glow.color.map((c) => c * glow.level * 0.7 * 0.6));
          } else if (d.rise) {
            // a rising strip glows along its slope
            const r = d.rise * DEG;
            hp.push(d.x + Math.cos(ang) * w * t * Math.cos(r), y + Math.sin(r) * w * t, d.z + Math.sin(ang) * w * t * Math.cos(r));
            hc.push(...glow.color.map((c) => c * glow.level * 0.7 * 0.6));
          } else push(d.x + Math.cos(ang) * w * t, d.z + Math.sin(ang) * w * t, 0.6);
        }
      else if (d.lamp === "wall") {
        const at = this.packLightAt(d);
        if (at) {
          hp.push(...at);
          hc.push(...glow.color.map((c) => c * glow.level * 0.7));
        } else push(d.x - Math.sin(ang) * (dd / 2 + 0.05), d.z + Math.cos(ang) * (dd / 2 + 0.05));
      }
      else push(d.x, d.z);
      if (this.highQuality && (d.lamp === "downlight" || d.lamp === "spot"))
        spots.push({ x: d.x, y, z: d.z, r0: Math.max(0.03, w / 2), color: glow.color, level: glow.level, room: zoneOf(fv.lightZones, roomIndexAt(fv.floor, d.x, d.z)) });
    }
    // soft cones from the spots to the floor, fading towards the floor; many in one room share their strength (#925)
    const cones = new GeoBuffer();
    const bottom = new Color(0, 0, 0);
    // (on natural materials cones brighten like a screen, cone-material.ts: they cannot burn out)
    const shares = this.palette.natural ? null : coneShares(spots);
    for (const [k, { x, y, z, r0, color, level }] of spots.entries()) {
      // (the layers add up on the screen, in its curve: the share is of what one sees)
      const top = new Color(...color.map((c) => c * 0.09 * level * (shares?.[k] ?? 1) ** 2.2) as [number, number, number]);
      const r1 = 0.45 + 0.35 * level;
      const n = 16;
      const at = (i: number, r: number, h: number) => [x + Math.cos((i / n) * Math.PI * 2) * r, h, z + Math.sin((i / n) * Math.PI * 2) * r];
      for (let i = 0; i < n; i++) {
        const t0 = at(i, r0, y);
        const b1 = at(i + 1, r1, 0.02);
        cones.tri(t0, at(i, r1, 0.02), b1, top, bottom, bottom);
        cones.tri(t0, b1, at(i + 1, r0, y), top, bottom, top);
      }
    }
    const g = new Geometry();
    g.setAttribute("position", new Float32BufferAttribute(hp, 3));
    g.setAttribute("color", new Float32BufferAttribute(hc, 3));
    fv.haloMesh.geometry.dispose();
    fv.haloMesh.geometry = g;
    fv.haloMesh.visible = hp.length > 0;
    fv.coneMesh.geometry.dispose();
    fv.coneMesh.geometry = cones.geometry();
    fv.coneMesh.visible = cones.count > 0;
  }

  /** Lit screens of a floor: a bright panel in the app colour and a faint glow around it. */
  private buildScreens(fv: FloorView): void {
    this.usePalette();
    // the vehicles in the parking spots count as furniture here too (the car feature lights a band on them)
    const items = withVehicles(this.placeBins(fv.floor), this.parked).furniture.filter((f) => this.screens.has(f.id));
    // (with the accent colour: a light switch's rocker glows in it)
    const accent = accentOnUniform.value ? accentUniform.value.toArray().map((v) => Math.round(v * 255)).join(",") : "";
    const sig = accent + "|" + items.map((f) => `${f.id}:${f.x},${f.z},${f.rotation},${f.w},${f.d},${f.h},${f.mount_y ?? ""},${f.mirror ? 1 : 0}:${JSON.stringify(this.screens.get(f.id))}`).join(";");
    // pictures follow the screens even when only they changed
    if (sig === fv.screenSig && fv.screenMesh.geometry.getAttribute("position")) return this.updateScreenPictures(fv, items);
    fv.screenSig = sig;
    const buf = new GeoBuffer();
    const rings = new GeoBuffer();
    for (const item of items) {
      const st = this.screens.get(item.id)!;
      // a switch or socket is drawn where the walls put it (#593), its glow with it
      const plate = GANG_TYPES.has(item.type) ? placeWallPlate(fv.geo.walls2d, item, fv.floor.height, mountBase(fv.floor, item)) : null;
      const f = plate ? { ...item, x: plate.x, z: plate.z, mount_y: plate.y } : item;
      const a = f.rotation * DEG;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const P = (x: number, y: number, z: number) => [f.x + x * c - z * s, y, f.z + x * s + z * c];
      if (st.faces) {
        // a state on the item itself: a glowing plate on its top (a half of it for a bed's side or a bunk)
        const w = Math.max(MIN_SIZE, f.w) * (f.mirror ? -1 : 1);
        const d = Math.max(MIN_SIZE, f.d);
        const h = Math.max(0.005, f.h);
        const base = mountBase(fv.floor, f);
        for (const face of st.faces) {
          if (face.part === "lights") {
            // a car's head- and taillights (an unlocked car: they glow amber like its indicators)
            const model = packItem(f.type);
            const lamp = (p: { color: string }) => ["#e8f4ff", "#ff3b4f"].includes(p.color.toLowerCase());
            if (model && model.parts.some(lamp)) {
              const col = new Color(...face.color.map((v) => Math.min(1, v * (0.4 + 0.6 * face.level))) as [number, number, number]);
              pushPackGlow(buf, model, f, base, col.getHex(), lamp);
            }
            continue;
          }
          if (face.part === "cabin") {
            // a car's climate: its windows (the glass parts of its model) glow from inside
            const model = packItem(f.type);
            // the vehicles pack paints its windows in this glass colour (or the palette role "glass")
            const glassy = (p: { color: string }) => p.color.toLowerCase() === "#13283a" || p.color === "glass";
            if (model && model.parts.some(glassy)) {
              const col = new Color(...face.color.map((v) => Math.min(1, v * (0.3 + 0.5 * face.level))) as [number, number, number]);
              pushPackGlow(buf, model, f, base, col.getHex(), glassy);
              continue;
            }
          }
          if (face.part === "burners" && packItem(f.type)) {
            // a pack cooktop: its own zones (thin discs on its top) glow
            const model = packItem(f.type)!;
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.25 + 0.6 * face.level))) as [number, number, number]);
            pushPackGlow(buf, model, f, base, col.getHex(), isCooktopZone);
            continue;
          }
          if (face.part === "burners") {
            // a cooktop's four zones glow on its top (where the built-in stove draws them)
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.25 + 0.6 * face.level))) as [number, number, number]);
            const y = base + h + 0.008;
            for (const [bx, bz, br] of [[-0.14, -0.13, 0.09], [0.14, -0.13, 0.07], [-0.14, 0.13, 0.07], [0.14, 0.13, 0.09]]) {
              const cx = (bx * Math.abs(w)) / 0.6;
              const cz = (bz * d) / 0.62;
              const n = 14;
              for (let i = 0; i < n; i++) {
                const a0 = (i / n) * Math.PI * 2;
                const a1 = ((i + 1) / n) * Math.PI * 2;
                buf.tri(P(cx, y, cz), P(cx + Math.cos(a0) * br, y, cz + Math.sin(a0) * br), P(cx + Math.cos(a1) * br, y, cz + Math.sin(a1) * br), col);
              }
            }
            continue;
          }
          if (face.part === "band" || face.part === "cabin") {
            // a light band around the item at mid height (a car's charge): four thin vertical strips;
            // "cabin": the windows glow from inside (a car's climate) – a taller, softer band at window height
            const cabin = face.part === "cabin";
            const y0 = base + h * (cabin ? 0.6 : 0.42);
            const y1 = cabin ? base + h * 0.86 : y0 + 0.07;
            // additive on top of the body: kept well below 1 so green stays green instead of burning to white
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.3 + 0.45 * face.level))) as [number, number, number]);
            const hw = Math.abs(w) / 2 + (cabin ? 0.012 : 0.02);
            const hd = d / 2 + (cabin ? 0.012 : 0.02);
            const corners: [number, number][] = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
            for (let i = 0; i < 4; i++) {
              const a0 = corners[i];
              const a1 = corners[(i + 1) % 4];
              const p00 = P(a0[0] * Math.sign(w), y0, a0[1]);
              const p10 = P(a1[0] * Math.sign(w), y0, a1[1]);
              const p11 = P(a1[0] * Math.sign(w), y1, a1[1]);
              const p01 = P(a0[0] * Math.sign(w), y1, a0[1]);
              // the screen material is double-sided: one winding is enough (both would add up twice)
              buf.tri(p00, p10, p11, col);
              buf.tri(p00, p11, p01, col);
            }
            continue;
          }
          if (face.part === "strata") {
            // layers: light round the item from its foot (colour) up to its top (top) – a tank warm above, cool below
            const top = face.top ?? face.color;
            const k = 0.22 + 0.4 * face.level;
            const lo = new Color(...face.color.map((v) => Math.min(1, v * k)) as [number, number, number]);
            const hi = new Color(...top.map((v) => Math.min(1, v * k)) as [number, number, number]);
            const y0 = base + h * 0.06;
            const y1 = base + h * 0.94;
            const rx = Math.abs(w) / 2 + 0.012;
            const rz = d / 2 + 0.012;
            const n = 20;
            for (let i = 0; i < n; i++) {
              const a0 = (i / n) * Math.PI * 2;
              const a1 = ((i + 1) / n) * Math.PI * 2;
              const q0 = [Math.cos(a0) * rx, Math.sin(a0) * rz];
              const q1 = [Math.cos(a1) * rx, Math.sin(a1) * rz];
              buf.tri(P(q0[0], y0, q0[1]), P(q1[0], y0, q1[1]), P(q1[0], y1, q1[1]), lo, lo, hi);
              buf.tri(P(q0[0], y0, q0[1]), P(q1[0], y1, q1[1]), P(q0[0], y1, q0[1]), lo, hi, hi);
            }
            continue;
          }
          if (face.part === "chamber") {
            // a 3D printer's chamber light (#11): its glowing parts shine in the light's colour
            const model = packItem(f.type);
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.4 + 0.6 * face.level))) as [number, number, number]);
            if (model) pushPackGlow(buf, model, f, base, col.getHex());
            continue;
          }
          if (face.part === "progress") {
            // a 3D printer's print (#11): a ring lying on its top, lit clockwise from the back as far as the print got
            const r = Math.min(Math.abs(w), d) * 0.42;
            const y = base + h + 0.008;
            // covering, not added (the rings material): the colour as it is on screen (sRGB: read as linear it showed
            // pale), the rest of the track a dark shade of it
            const [cr, cg, cb] = face.color.map((v) => Math.min(1, v * (0.7 + 0.3 * face.level)));
            const lit = new Color().setRGB(cr, cg, cb, SRGBColorSpace);
            const dim = new Color().setRGB(cr * 0.3, cg * 0.3, cb * 0.3, SRGBColorSpace);
            const n = 40;
            // the lit arc ends exactly at the fill (#425: an eased fill grows smoothly, not a segment at a time)
            const end = Math.min(1, Math.max(0, face.fill ?? 0)) * Math.PI * 2;
            const at = (a: number, rr: number) => P(Math.sin(a) * rr, y, -Math.cos(a) * rr);
            // the ring comes and goes by its width (#425): from its outer edge in
            const ri = r * (1 - 0.2 * Math.min(1, Math.max(0, face.width ?? 1)));
            const arc = (a0: number, a1: number, col: Color) => {
              rings.tri(at(a0, ri), at(a0, r), at(a1, r), col);
              rings.tri(at(a0, ri), at(a1, r), at(a1, ri), col);
            };
            for (let i = 0; i < n; i++) {
              const a0 = (i / n) * Math.PI * 2;
              const a1 = ((i + 1) / n) * Math.PI * 2;
              if (a1 <= end) arc(a0, a1, lit);
              else if (a0 >= end) arc(a0, a1, dim);
              else {
                arc(a0, end, lit);
                arc(end, a1, dim);
              }
            }
            continue;
          }
          if (face.part === "apring") {
            // an access point's LED ring: under the disc (ceiling) or on the plate's front (wall), with a soft halo
            const wall = f.variant === "wall";
            const aw = Math.abs(w);
            const r = wall ? Math.min(aw, h) * 0.3 : Math.min(aw, d) * 0.3;
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.4 + 0.6 * face.level))) as [number, number, number]);
            const dark = new Color(0, 0, 0);
            const n = 24;
            const at = (a: number, rr: number) => (wall ? P(Math.cos(a) * rr, base + h / 2 + Math.sin(a) * rr, d / 2 + 0.004) : P(Math.cos(a) * rr, base - 0.003, Math.sin(a) * rr));
            for (let i = 0; i < n; i++) {
              const a0 = (i / n) * Math.PI * 2;
              const a1 = ((i + 1) / n) * Math.PI * 2;
              buf.tri(at(a0, r * 0.8), at(a0, r), at(a1, r), col);
              buf.tri(at(a0, r * 0.8), at(a1, r), at(a1, r * 0.8), col);
              buf.tri(at(a0, r), at(a0, r * 1.5), at(a1, r * 1.5), col, dark, dark);
              buf.tri(at(a0, r), at(a1, r * 1.5), at(a1, r), col, dark, col);
            }
            continue;
          }
          if (face.part === "drum") {
            // a washer's or dryer's round door: a ring of light round the glass and a faint glow inside (#516)
            const aw = Math.abs(w);
            const r = Math.min(aw * 0.36, (h - 0.2) * 0.42);
            const cy = base + (h - 0.14) / 2 + 0.04;
            // (a pack's door stands out from its front)
            const zf = d / 2 + (packItem(f.type) ? 0.004 : -0.006);
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.35 + 0.65 * face.level))) as [number, number, number]);
            const glass = col.clone().multiplyScalar(0.12);
            const dark = new Color(0, 0, 0);
            const n = 28;
            const at = (a: number, rr: number) => P(Math.cos(a) * rr, cy + Math.sin(a) * rr, zf);
            for (let i = 0; i < n; i++) {
              const a0 = (i / n) * Math.PI * 2;
              const a1 = ((i + 1) / n) * Math.PI * 2;
              // the glass, the bright ring and its soft halo on the front
              buf.tri(P(0, cy, zf), at(a0, r * 0.78), at(a1, r * 0.78), glass);
              buf.tri(at(a0, r * 0.78), at(a0, r), at(a1, r), col);
              buf.tri(at(a0, r * 0.78), at(a1, r), at(a1, r * 0.78), col);
              buf.tri(at(a0, r), at(a0, r * 1.18), at(a1, r * 1.18), col, dark, dark);
              buf.tri(at(a0, r), at(a1, r * 1.18), at(a1, r), col, dark, col);
            }
            continue;
          }
          if (face.part === "charge") {
            // a battery model's charge bar: a short bar on its front, stacked bottom up
            const n = Math.max(1, face.of ?? 1);
            const aw = Math.abs(w);
            const wall = f.variant === "wall";
            const top = (wall ? 0.5 : 0) + h * 0.82;
            const bottom = (wall ? 0.5 : 0) + h * 0.18;
            const pitch = (top - bottom) / n;
            const y0 = base + bottom + pitch * (face.index ?? 0) + pitch * 0.12;
            const y1 = y0 + pitch * 0.76;
            const zf = d / 2 + 0.006;
            const hx = aw * 0.3 * Math.sign(w);
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.35 + 0.65 * face.level))) as [number, number, number]);
            buf.tri(P(-hx, y0, zf), P(hx, y0, zf), P(hx, y1, zf), col);
            buf.tri(P(-hx, y0, zf), P(hx, y1, zf), P(-hx, y1, zf), col);
            continue;
          }
          if (face.part === "gang") {
            // a wall switch's or socket's gang: its rocker (socket) glows in front, with a soft halo on the wall
            const n = Math.max(1, face.of ?? 1);
            const aw = Math.abs(w);
            const gw = aw / n;
            const cx = (-aw / 2 + gw * ((face.index ?? 0) + 0.5)) * Math.sign(w);
            const zf = d / 2 + (f.variant === "outdoor" ? 0.02 : 0.008);
            // a light switch glows softly in the accent colour of the look (the stock cyan without one)
            const rgb = face.accent ? (accentOnUniform.value ? (accentUniform.value.toArray() as [number, number, number]) : ACCENT_STOCK) : face.color;
            const col = new Color(...rgb.map((v) => Math.min(1, v * (0.35 + 0.65 * face.level))) as [number, number, number]);
            const halo = col.clone().multiplyScalar(0.5);
            const dark = new Color(0, 0, 0);
            const hx = gw * 0.34;
            const y0 = base + h * 0.16;
            const y1 = base + h * 0.84;
            const q = [P(cx - hx, y0, zf), P(cx + hx, y0, zf), P(cx + hx, y1, zf), P(cx - hx, y1, zf)];
            buf.tri(q[0], q[1], q[2], col);
            buf.tri(q[0], q[2], q[3], col);
            const g = 0.012 + 0.015 * face.level;
            const o = [P(cx - hx - g, y0 - g, zf - 0.001), P(cx + hx + g, y0 - g, zf - 0.001), P(cx + hx + g, y1 + g, zf - 0.001), P(cx - hx - g, y1 + g, zf - 0.001)];
            for (let i = 0; i < 4; i++) {
              const j = (i + 1) % 4;
              buf.tri(q[i], o[j], o[i], halo, dark, dark);
              buf.tri(q[i], q[j], o[j], halo, halo, dark);
            }
            continue;
          }
          if (face.part === "beacon") {
            // a beacon for something to do (a waste bin that goes out): a column of light rising from its top and
            // a ring of light on the floor around it, fading out (the screen layer adds light: black is none)
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.25 + 0.45 * face.level))) as [number, number, number]);
            const dark = new Color(0, 0, 0);
            const top = base + h + 0.01;
            const rise = 0.6 + 0.6 * face.level;
            const r = Math.min(Math.abs(w), d) * 0.38;
            // two crossed planes: seen from any side
            for (const [ax, az] of [[r, 0], [0, r]] as const) {
              const a = P(-ax, top, -az);
              const b = P(ax, top, az);
              const c = P(ax * 0.4, top + rise, az * 0.4);
              const e = P(-ax * 0.4, top + rise, -az * 0.4);
              buf.tri(a, b, c, col, col, dark);
              buf.tri(a, c, e, col, dark, dark);
            }
            // the ring on the floor (the item's own floor, not its mount height)
            const fy = mountBase(fv.floor, { ...f, mount_y: 0 }) + 0.012;
            const hw = Math.abs(w) / 2 + 0.03;
            const hd = d / 2 + 0.03;
            const out = 0.22 + 0.18 * face.level;
            const ring = (sx: number, sz: number, o: number) => P(sx * (hw + o), fy, sz * (hd + o));
            const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
            for (let i = 0; i < 4; i++) {
              const [ax, az] = corners[i];
              const [bx, bz] = corners[(i + 1) % 4];
              buf.tri(ring(ax, az, 0), ring(bx, bz, 0), ring(bx, bz, out), col, col, dark);
              buf.tri(ring(ax, az, 0), ring(bx, bz, out), ring(ax, az, out), col, dark, dark);
            }
            continue;
          }
          if (face.part === "all" && packItem(f.type)?.mount === "wall" && h >= d * 3) {
            // a flat pack item on the wall (a towel radiator, a mirror): its top is a narrow strip, so it glows on the
            // wall behind it, all over, with a soft halo round it - like a radiator on the wall (#524)
            const col = new Color(...face.color.map((v) => Math.min(1, v * (0.3 + 0.5 * face.level))) as [number, number, number]);
            const hw = Math.abs(w) / 2;
            const zb = -d / 2 + 0.004;
            const inner = [P(-hw, base, zb), P(hw, base, zb), P(hw, base + h, zb), P(-hw, base + h, zb)];
            buf.tri(inner[0], inner[1], inner[2], col);
            buf.tri(inner[0], inner[2], inner[3], col);
            softHalo(buf, (x, y) => P(x, y, zb), { x0: -hw, x1: hw, y0: base, y1: base + h }, 0.16 + 0.1 * face.level, col);
            continue;
          }
          const x0 = face.part === "right" ? 0.03 : -Math.abs(w) / 2 + 0.03;
          const x1 = face.part === "left" ? -0.03 : Math.abs(w) / 2 - 0.03;
          const y = base + (face.part === "bottom" ? h * 0.45 : h) + 0.006;
          const col = new Color(...face.color.map((v) => Math.min(1, v * (0.35 + 0.65 * face.level))) as [number, number, number]);
          const edge = new Color(0, 0, 0);
          const Q = (x: number, z: number, yy = y) => P(x * Math.sign(w), yy, z);
          const inner = [Q(x0, -d / 2 + 0.03), Q(x1, -d / 2 + 0.03), Q(x1, d / 2 - 0.03), Q(x0, d / 2 - 0.03)];
          buf.tri(inner[0], inner[2], inner[1], col);
          buf.tri(inner[0], inner[3], inner[2], col);
          // "lid": a lid lit from inside (a waste bin) with a narrow seam, not the wide halo of a lit top
          const g = face.part === "lid" ? 0.025 + 0.02 * face.level : 0.12 + 0.1 * face.level;
          const halo = col.clone().multiplyScalar(face.part === "lid" ? 0.7 : 0.5);
          const outer = [Q(x0 - g, -d / 2 - g, y + 0.004), Q(x1 + g, -d / 2 - g, y + 0.004), Q(x1 + g, d / 2 + g, y + 0.004), Q(x0 - g, d / 2 + g, y + 0.004)];
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            buf.tri(inner[i], outer[j], outer[i], halo, edge, edge);
            buf.tri(inner[i], inner[j], outer[j], halo, halo, edge);
          }
        }
        continue;
      }
      // a pack item that is no lamp lights its glowing parts (a smart speaker's ring) in the screen's colour
      const packed = packItem(f.type);
      if (packed && !packed.light && st.ring && packed.parts.some((p) => p.glow)) {
        const ring = new Color(...st.color.map((v) => Math.min(1, v * (0.45 + 0.55 * st.level))) as [number, number, number]);
        pushPackGlow(buf, packed, f, mountBase(fv.floor, f), ring.getHex());
      }
      const r = screenRect(f, fv.floor);
      if (!r) continue;
      const core = new Color(...st.color.map((v) => Math.min(1, v * (0.35 + 0.65 * st.level))) as [number, number, number]);
      const z = r.z + 0.004;
      const inner = [P(r.x0, r.y0, z), P(r.x1, r.y0, z), P(r.x1, r.y1, z), P(r.x0, r.y1, z)];
      if (st.plain) {
        buf.tri(inner[0], inner[1], inner[2], core);
        buf.tri(inner[0], inner[2], inner[3], core);
        continue;
      }
      // a lit panel is brightest in its middle: in one flat colour it was a hole in the wall (#869)
      const warm = heatFront(f.type) !== null;
      const rim = core.clone().multiplyScalar(warm ? 0.7 : 0.35);
      const middle = P((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, z);
      // a film that fills most of the screen has the dark screen round it, no coloured bands; an app's icon or a cover keeps the panel
      const tex = fv.screenPics.get(item.id)?.url === st.picture ? fv.screenPics.get(item.id)?.texture : null;
      const img = tex?.image as { width: number; height: number } | undefined;
      const fit = img?.width && img.height ? screenPictureSize(r.x1 - r.x0, r.y1 - r.y0, img.width / img.height) : null;
      if (!fit || fit.w * fit.h < 0.6 * (r.x1 - r.x0) * (r.y1 - r.y0)) for (let i = 0; i < 4; i++) buf.tri(middle, inner[i], inner[(i + 1) % 4], core, rim, rim);
      // and its glow fades out round it; a radiator's is weak, or it draws a box on the wall
      // it starts outside a television's own thin frame, which stays dark (its light had tinted the frame)
      const side = Math.max(r.x0 + Math.abs(f.w) / 2, Math.abs(f.w) / 2 - r.x1);
      const frame = !warm && side > 0 && side < 0.08 ? side : 0;
      const from = { x0: r.x0 - frame, x1: r.x1 + frame, y0: r.y0 - frame, y1: r.y1 + frame };
      softHalo(buf, (x, y) => P(x, y, z + 0.002), from, 0.2 + 0.14 * st.level, core.clone().multiplyScalar(warm ? 0.3 : 0.45));
    }
    fv.screenMesh.geometry.dispose();
    fv.screenMesh.geometry = buf.geometry();
    fv.screenMesh.visible = buf.count > 0;
    fv.ringMesh.geometry.dispose();
    fv.ringMesh.geometry = rings.geometry();
    fv.ringMesh.visible = rings.count > 0;
    this.updateScreenPictures(fv, items);
  }

  /** App icons or cover art on the screens, fitted into the screen with their own aspect ratio. */
  private updateScreenPictures(fv: FloorView, items: Furniture[]): void {
    const wanted = new Map(items.map((f) => [f.id, f]).filter(([id]) => !!this.screens.get(id as string)?.picture) as [string, Furniture][]);
    for (const [id, pic] of fv.screenPics) {
      if (wanted.has(id) && this.screens.get(id)!.picture === pic.url) continue;
      fv.group.remove(pic.mesh);
      pic.mesh.geometry.dispose();
      (pic.mesh.material as Material).dispose();
      pic.texture?.dispose();
      fv.screenPics.delete(id);
    }
    for (const [id, f] of wanted) {
      const st = this.screens.get(id)!;
      const r = screenRect(f, fv.floor);
      if (!r) continue;
      let pic = fv.screenPics.get(id);
      if (!pic) {
        const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0xffffff, transparent: true }));
        mesh.visible = false;
        mesh.renderOrder = 5;
        pic = { url: st.picture!, mesh, texture: null };
        fv.screenPics.set(id, pic);
        fv.group.add(mesh);
        const entry = pic;
        new TextureLoader().load(
          st.picture!,
          (tex) => {
            if (fv.screenPics.get(id) !== entry) {
              tex.dispose();
              return;
            }
            tex.colorSpace = SRGBColorSpace;
            entry.texture = tex;
            const mat = entry.mesh.material as MeshBasicMaterial;
            mat.map = tex;
            mat.needsUpdate = true;
            this.placeScreenPicture(entry.mesh, f, r, tex);
            entry.mesh.visible = true;
            fv.screenSig = ""; // the lit panel behind it may go
            this.buildScreens(fv);
            this.invalidate();
          },
          undefined,
          // no picture (e.g. an expired token): the screen keeps its coloured glow
          () => undefined,
        );
      }
      (pic.mesh.material as MeshBasicMaterial).color.setScalar(0.45 + 0.55 * st.level);
      if (pic.texture) this.placeScreenPicture(pic.mesh, f, r, pic.texture);
    }
  }

  private placeScreenPicture(mesh: Mesh, f: Furniture, r: { x0: number; x1: number; y0: number; y1: number; z: number }, tex: Texture): void {
    const img = tex.image as { width?: number; height?: number } | undefined;
    const aspect = img?.width && img?.height ? img.width / img.height : 16 / 9;
    // contain: the whole picture is visible, letterboxed by the dark screen around it
    const { w, h } = screenPictureSize(r.x1 - r.x0, r.y1 - r.y0, aspect);
    const a = f.rotation * DEG;
    const cx = (r.x0 + r.x1) / 2;
    const z = r.z + 0.008;
    mesh.scale.set(w, h, 1);
    mesh.rotation.set(0, -a, 0);
    mesh.position.set(f.x + cx * Math.cos(a) - z * Math.sin(a), (r.y0 + r.y1) / 2, f.z + cx * Math.sin(a) + z * Math.cos(a));
  }

  private flowSeconds(): number {
    return (performance.now() - this.flowStart) / 1000;
  }

  /** A module's lines on a floor as flat glowing ribbons (vertical pieces as two crossed ribbons). */
  private buildFlows(fv: FloorView): void {
    this.buildPipeLines(fv);
    const layout = this.flows
      .filter((f) => f.floorId === fv.floor.id && !f.pipe && !f.mix)
      .map(flowKey)
      .join(";");
    const p: number[] = [];
    const c: number[] = [];
    const uv: number[] = [];
    const sp: number[] = [];
    const off: number[] = [];
    for (const f of this.flows) {
      if (f.floorId !== fv.floor.id || f.pipe || f.mix) continue;
      const phase = this.flowPhase.get(flowKey(f)) ?? { speed: flowSpeed(f.power), offset: 0 };
      const level = f.power > 0.5 ? Math.min(1, 0.5 + f.power / 2500) : 0.22;
      const col = f.color.map((v) => v * level);
      const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]);
      if (len < 1e-4) continue;
      const dir = [(f.b[0] - f.a[0]) / len, (f.b[1] - f.a[1]) / len, (f.b[2] - f.a[2]) / len];
      // ribbon sides: flat on the floor for horizontal cables, two crossed planes for risers
      const sides: number[][] = [];
      if (Math.abs(dir[1]) < 0.5) {
        const l = Math.hypot(dir[0], dir[2]) || 1;
        sides.push([-dir[2] / l, 0, dir[0] / l]);
      } else sides.push([1, 0, 0], [0, 0, 1]);
      // a wide, faint halo under a bright core
      const layers: [number, number][] = this.lowQuality
        ? [[CABLE_WIDTH * 1.4, 1]]
        : [
            [CABLE_HALO, 0.25],
            [CABLE_WIDTH, 1],
          ];
      for (const [width, strength] of layers) {
        for (const n of sides) {
          const h = (width * (f.width ?? 1)) / 2;
          const v = (q: number[], k: number) => [q[0] + n[0] * h * k, q[1] + n[1] * h * k, q[2] + n[2] * h * k];
          const quad = [
            [v(f.a, -1), f.dist, 0],
            [v(f.b, -1), f.dist + len, 0],
            [v(f.b, 1), f.dist + len, 1],
            [v(f.a, 1), f.dist, 1],
          ] as const;
          for (const i of [0, 1, 2, 0, 2, 3]) {
            const [pos, u, w] = quad[i];
            p.push(pos[0], pos[1], pos[2]);
            c.push(col[0] * strength, col[1] * strength, col[2] * strength);
            uv.push(u, w);
            sp.push(phase.speed);
            off.push(phase.offset);
          }
        }
      }
    }
    const old = fv.flowMesh.geometry;
    if (layout === fv.flowLayout && old.getAttribute("position")?.count === p.length / 3) {
      // same cables, new power: only widths, colours and stripe speeds change (no new geometry, no garbage)
      for (const [name, data] of [
        ["position", p],
        ["color", c],
        ["flowSpeed", sp],
        ["flowOffset", off],
      ] as const) {
        const attr = old.getAttribute(name) as Float32BufferAttribute;
        (attr.array as Float32Array).set(data);
        attr.needsUpdate = true;
      }
      fv.flowMesh.visible = p.length > 0;
      return;
    }
    fv.flowLayout = layout;
    const g = new Geometry();
    g.setAttribute("position", new Float32BufferAttribute(p, 3));
    g.setAttribute("color", new Float32BufferAttribute(c, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    g.setAttribute("flowSpeed", new Float32BufferAttribute(sp, 1));
    g.setAttribute("flowOffset", new Float32BufferAttribute(off, 1));
    fv.flowMesh.geometry.dispose();
    fv.flowMesh.geometry = g;
    fv.flowMesh.visible = p.length > 0;
  }

  /**
   * A module's pipes: a dark edge under a solid core in the pipe's colour (normal blending, so a bright floor does not
   * wash them out); the light running along them is a soft brightening of the core. Pipes shown only in the house
   * view go into a mesh of their own, hidden while a floor is opened; those shown only on an opened floor into another.
   */
  private buildPipeLines(fv: FloorView): void {
    const mine = this.flows.filter((f) => f.floorId === fv.floor.id && f.pipe);
    const sig = JSON.stringify(mine.map((f) => [f.a, f.b, f.dist, f.color, f.width, f.house, f.floor, Math.round(f.power / 50), this.flowPhase.get(flowKey(f))?.speed ?? 0]));
    if (sig === fv.pipeLineSig) return;
    fv.pipeLineSig = sig;
    for (const view of ["all", "house", "floor"] as const) {
      const p: number[] = [];
      const c: number[] = [];
      const uv: number[] = [];
      const sp: number[] = [];
      const off: number[] = [];
      for (const f of mine) {
        if ((f.house ? "house" : f.floor ? "floor" : "all") !== view) continue;
        const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]);
        if (len < 1e-4) continue;
        const phase = this.flowPhase.get(flowKey(f)) ?? { speed: flowSpeed(f.power), offset: 0 };
        const dir = [(f.b[0] - f.a[0]) / len, (f.b[1] - f.a[1]) / len, (f.b[2] - f.a[2]) / len];
        const sides: number[][] = [];
        if (Math.abs(dir[1]) < 0.5) {
          const l = Math.hypot(dir[0], dir[2]) || 1;
          sides.push([-dir[2] / l, 0, dir[0] / l]);
        } else sides.push([1, 0, 0], [0, 0, 1]);
        const core = PIPE_CORE * (f.width ?? 1);
        // resting: the pipe stays in its colour, a little darker
        const level = f.power > 0.5 ? 1 : 0.62;
        const layers: [number, number[], number, number][] = [
          // the dark edge (uv.y 2..3 marks it: no light runs on it)
          [core + PIPE_EDGE * 2, [0.02, 0.025, 0.05], 0.78, 2],
          [core, f.color.map((v) => v * level), 1, 0],
        ];
        for (const [width, col, alpha, v0] of layers) {
          for (const n of sides) {
            const h = width / 2;
            const lift = v0 === 0 ? 0.002 : 0;
            const v = (q: number[], k: number) => [q[0] + n[0] * h * k, q[1] + n[1] * h * k + lift, q[2] + n[2] * h * k];
            const quad = [
              [v(f.a, -1), f.dist, v0],
              [v(f.b, -1), f.dist + len, v0],
              [v(f.b, 1), f.dist + len, v0 + 1],
              [v(f.a, 1), f.dist, v0 + 1],
            ] as const;
            for (const i of [0, 1, 2, 0, 2, 3]) {
              const [pos, u, w] = quad[i];
              p.push(pos[0], pos[1], pos[2]);
              c.push(col[0], col[1], col[2], alpha);
              uv.push(u, w);
              sp.push(phase.speed);
              off.push(phase.offset);
            }
          }
        }
      }
      const mesh = view === "house" ? fv.pipeHouseMesh : view === "floor" ? fv.pipeFloorMesh : fv.pipeLineMesh;
      const g = new Geometry();
      g.setAttribute("position", new Float32BufferAttribute(p, 3));
      g.setAttribute("color", new Float32BufferAttribute(c, 4));
      g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      g.setAttribute("flowSpeed", new Float32BufferAttribute(sp, 1));
      g.setAttribute("flowOffset", new Float32BufferAttribute(off, 1));
      mesh.geometry.dispose();
      mesh.geometry = g;
      mesh.userData.filled = p.length > 0;
    }
    this.applyHouseLines(fv);
  }

  /** Pipes shown only in the house view: hidden while a floor is opened; those only on an opened floor the other way round. */
  private applyHouseLines(only?: FloorView): void {
    for (const fv of only ? [only] : this.floors) {
      fv.pipeLineMesh.visible = !!fv.pipeLineMesh.userData.filled;
      fv.pipeHouseMesh.visible = !!fv.pipeHouseMesh.userData.filled && this.floorId === null;
      fv.pipeFloorMesh.visible = !!fv.pipeFloorMesh.userData.filled && this.floorId !== null;
    }
  }

  private buildOpenings(fv: FloorView): void {
    this.usePalette();
    const parts = this.zoomTwin(() => buildOpeningParts(fv.geo.openings, fv.openings, Math.min(fv.floor.cut_height, fv.floor.height)));
    fv.frameTris = parts.frameTris;
    fv.glassTris = parts.glassTris;
    fv.blindTris = parts.blindTris;
    for (const [mesh, geo] of [
      [fv.framesMesh, parts.frames],
      [fv.glassMesh, parts.glass],
      [fv.blindsMesh, parts.blinds],
    ] as const) {
      mesh.geometry.dispose();
      mesh.geometry = geo;
      mesh.visible = geo.getAttribute("position").count > 0;
    }
  }

  /** Floors that can be tapped and are framed by the camera: the whole house or the selected floor. */
  private activeFloors(): FloorView[] {
    return this.floors.filter((f) => f.to > 0.99);
  }

  private applyHighlight(): void {
    for (const fv of this.floors) {
      const colors = fv.geo.floor.getAttribute("color");
      // a pulsing warning recolours its rooms only: floors whose tints and selection stay are left alone
      const sig = fv.geo.roomTris.map((r) => `${this.roomTint?.get(r.roomId)?.join(",") ?? ""}${this.signRooms.has(r.roomId) ? "!" : ""}${r.roomId === this.roomId ? (this.furnish ? "*" : "o") : ""}${this.roomGlow.has(r.roomId) ? "+" : ""}`).join(";");
      if (this.highlighted.get(colors) === sig) continue;
      this.highlighted.set(colors, sig);
      // the zoom style's twin colours (#456) take the same tints
      const twinColors = fv.geo.floor.userData.fp3dZoomRoomColors as RoomTop[] | undefined;
      const twin = twinColors ? fv.geo.floor.getAttribute(ZOOM_ATTRIBUTE) : undefined;
      fv.geo.roomTris.forEach((r, i) => {
        const tint = this.roomTint?.get(r.roomId);
        const shown = { tint, sign: this.signRooms.has(r.roomId), glow: this.roomGlow.has(r.roomId), active: r.roomId === this.roomId, open: !this.furnish };
        for (const [attr, top] of [[colors, r], ...(twin && twin !== colors ? [[twin, twinColors![i]] as const] : [])] as const) {
          const c = roomTopColor(top, shown);
          for (let v = r.start * 3; v < r.end * 3; v++) attr.setXYZ(v, c.r, c.g, c.b);
        }
      });
      colors.needsUpdate = true;
      if (twin) twin.needsUpdate = true;
    }
    for (const pin of this.labels.querySelectorAll<HTMLElement>(".fp3d-pin")) {
      pin.classList.toggle("fp3d-pin-active", !!pin.dataset.room && pin.dataset.room === this.roomId);
    }
    this.invalidate();
  }

  /** The floors the camera frames, by the plan: also those a new home has still to build, so the view stands right from its first picture. */
  private framedFloors(): { floor: Floor; y0: number }[] {
    const b = this.building;
    if (!b) return [];
    const open = this.floorId === null ? undefined : b.floors.find((f) => f.id === this.floorId);
    if (open) return [{ floor: open, y0: open.elevation }];
    return [...b.floors].sort((p, q) => p.elevation - q.elevation).map((floor, rank) => ({ floor, y0: floor.elevation + (this.explode ? rank * EXPLODE_GAP : 0) }));
  }

  /** What the camera frames now: rooms, plot, and over the whole house its roof and what stands high in the garden. */
  private framedPoints(): P3[] {
    const shown = this.framedFloors();
    const house = this.floorId === null;
    const { w, h } = this.part;
    // an opened floor on a tall picture: its rooms are what one came for, the garden may run out of it (#754)
    const garden = house || w / h > 0.8;
    const out = plotPoints(shown.map(({ floor, y0 }) => ({ y0, height: floor.height, rooms: floor.rooms.map((r) => r.points), outdoor: garden ? (floor.outdoor ?? []).map((a) => a.points) : [] })));
    if (!house || !out.length) return out;
    // where the roof is open at rest (placeRoof) the picture need not make room for it
    if (this.wallMode !== "cut" && !this.hideRoof && (this.roofOpens === "1" || (this.roofOpens !== "early" && !(this.explode && this.floors.length > 1)))) {
      const base = new Map(shown.map((s) => [s.floor.id, s]));
      for (const g of this.roofGeos) {
        const own = base.get(g.floor.id);
        if (!own) continue;
        const ride = base.get(roofRider(this.building!, g.floor, g.sections ?? [])) ?? own;
        const p = g.solid.p;
        let low = Infinity;
        for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]);
        const lifted = this.explode && shown.length > 1 && g.lift !== false && ride.y0 > ride.floor.elevation;
        const clear = ride.floor.elevation + ride.floor.height + ROOF_CLEAR - (g.floor.elevation + g.base + low);
        const y = g.floor.elevation + (ride.y0 - ride.floor.elevation) + g.base + (lifted ? Math.max(ROOF_GAP, Math.min(clear, ride.floor.height + ROOF_CLEAR)) : 0);
        // the corners of a roof are its outermost points: every few of them say enough
        const step = 3 * Math.max(1, Math.floor(p.length / 3 / 240));
        for (let i = 0; i + 2 < p.length; i += step) out.push([p[i], p[i + 1] + y, p[i + 2]]);
      }
    }
    return out;
  }

  /** The side the house shows itself from in a window of this shape, unless the plan says one: the one that shows it largest. */
  private houseAngle(): Angle {
    const start = this.startView;
    if (start) return { theta: start.theta, phi: start.phi };
    const { w, h } = this.part;
    const key = `${Math.round((w / h) * 8)}|${this.explode}|${this.wallMode}|${this.hideRoof}|${this.roofOpens}|${this.roofGeos.length}`;
    if (this.angleFor?.b === this.building && this.angleFor.key === key) return this.angleFor.angle;
    const floorId = this.floorId;
    this.floorId = null;
    const points = this.framedPoints();
    this.floorId = floorId;
    const from = { theta: -0.6, phi: 0.85 };
    const offers = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].flatMap((t) => [0.68, 0.78, 0.85, 0.95].map((phi) => ({ theta: from.theta + t, phi })));
    const angle = points.length ? bestAngle(points, from, offers, BASE_FOV, this.size.h, this.part, FIT_FILL) : from;
    this.angleFor = { b: this.building, key, angle };
    return angle;
  }
  private angleFor: { b: Building | null; key: string; angle: Angle } | null = null;

  private fit(duration: number): void {
    const box = new Box3();
    // the rooms and the garden around them (#194): the roof and the lawn are not cropped
    const framed = plotBox(this.framedFloors().map(({ floor, y0 }) => ({ y0, height: floor.height, rooms: floor.rooms.map((r) => r.points), outdoor: (floor.outdoor ?? []).map((a) => a.points) })));
    if (framed) box.set(new Vector3(...framed.min), new Vector3(...framed.max));
    if (box.isEmpty()) box.set(new Vector3(-4, 0, -4), new Vector3(4, 2.5, 4));
    this.placeGround();
    // the weather falls over the plot and a margin around it
    this.weatherBox = { x0: box.min.x - 6, x1: box.max.x + 6, z0: box.min.z - 6, z1: box.max.z + 6, y0: box.min.y, y1: box.max.y + 6 };
    this.applyWeather();
    this.placeSky();
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const angle = this.houseAngle();
    const points = this.framedPoints();
    const at0 = points.length ? framePoints(points, angle, BASE_FOV, this.size.h, this.part, FIT_FILL) : null;
    const radius = Math.max(6, at0?.radius ?? 12);
    this.controls.maxRadius = Math.max(40, radius * 3, flatReach(flatBlock(this.building)));
    if (at0) center.set(...at0.target);
    else center.y = box.min.y + size.y * 0.3;
    if (this.floorId === null || this.floors.length === 1) this.houseRadius = radius;
    // the house view opens as set up (from the garden side, closer …); an opened floor keeps the fitted
    // distance but looks from the same side, so the house never turns round when a floor is opened
    const house = this.floorId === null;
    // a floor may have a start view of its own (#182): it opens from that side and distance
    const own = !house ? (this.floorMap.get(this.floorId!)?.floor.start_view ?? null) : null;
    const start = own ?? this.startView;
    // at rest (#815) the house fills what the words leave free, from the side the start view says
    // a saved view of the whole house says from which side; how near is this window's (#807: saved on a PC, it ran out of a phone)
    const whole = house && !own && !!start && showsAll(start, points, BASE_FOV);
    const useRadius = !!start && !this.rest && (house || !!own) && !whole;
    if (start && useRadius) this.controls.maxRadius = Math.max(this.controls.maxRadius, startViewRadius(start.radius, BASE_FOV, this.camera.aspect) * 1.5);
    // the start view's framing (#206): the point it looks at, counted from the opened floor
    const at = useRadius ? start!.target : null;
    if (at) center.set(at.x, at.y + (own ? this.floorBase(this.floorId) : 0), at.z);
    if (this.keepNext && !this.rest) {
      // the same angle, distance and spot – only lifted to the opened floor
      this.keepNext = false;
      this.fitted = null;
      const cur = this.controls.view;
      this.moveLens(duration);
      this.controls.flyTo({ target: new Vector3(cur.target.x, center.y, cur.target.z), radius: cur.radius, phi: cur.phi, theta: cur.theta }, duration);
      return;
    }
    const startRadius = useRadius ? startViewRadius(start!.radius, BASE_FOV, this.camera.aspect) : radius;
    this.moveLens(duration);
    this.controls.flyTo({ target: center, radius: startRadius, ...(own ? { phi: own.phi, theta: own.theta } : angle) }, duration, !!start);
    this.fitted = this.controls.goal;
    if (this.rest) this.restFrom = this.controls.goal;
  }

  /** The ground grid lies under the lowest floor and reaches well beyond the building. */
  private placeGround(): void {
    const box = new Box3();
    let y = Infinity;
    for (const fv of this.floors) {
      y = Math.min(y, fv.floor.elevation + Math.min(0, fv.ty));
      for (const room of fv.floor.rooms) for (const [x, z] of room.points) box.expandByPoint(new Vector3(x, 0, z));
      for (const a of fv.floor.outdoor ?? []) for (const [x, z] of a.points) box.expandByPoint(new Vector3(x, 0, z));
    }
    // the neighbourhood from the map (#463): the grid reaches under the neighbours close by (not the whole map: its
    // cells grow with it)
    const around = this.building && !box.isEmpty() ? placedOnce(this.building) : null;
    if (around) {
      const mid = box.getCenter(new Vector3());
      for (const bd of around.buildings) for (const [x, z] of bd.p) if (Math.hypot(x - mid.x, z - mid.z) < 50) box.expandByPoint(new Vector3(x, 0, z));
    }
    this.ground.visible = !this.rest && !box.isEmpty() && !this.lowQuality && !this.shownNatural() && this.shownBase() !== "day" && this.shownBase() !== "realistic";
    if (box.isEmpty()) return;
    if (this.ground.visible && !this.groundTexture) {
      this.groundTexture = makeGroundTexture();
      const m = this.ground.material as MeshBasicMaterial;
      m.map = this.groundTexture;
      m.needsUpdate = true;
    }
    const c = box.getCenter(new Vector3());
    const s = box.getSize(new Vector3());
    // the texture has 32 cells: 1 m each for a normal house, 2 m for a very large one
    const span = GROUND_CELLS * Math.ceil((Math.max(s.x, s.z) + 16) / GROUND_CELLS);
    this.ground.scale.set(span, span, 1);
    this.ground.position.set(c.x, y - SLAB - 0.02 - flatDrop(this.building), c.z);
  }

  /**
   * What lies under a screen point: a lamp, a linked piece of furniture or opening (their entity), or
   * a room. Walls are looked through (the ones in front are glass), furniture without an entity too.
   */
  /** A ray from the camera through a screen point of the stage. */
  private rayAt(x: number, y: number): Raycaster {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1), this.camera);
    return ray;
  }

  private pick(x: number, y: number): { entity: string } | { floorId: string; roomId: string | null; rack?: RackHit } | null {
    const ray = this.rayAt(x, y);
    const floors = this.activeFloors();
    const meshes = [...floors.flatMap((f) => [f.lampMesh, f.framesMesh, f.glassMesh, f.blindsMesh, f.wallMesh, f.floorMesh, ...rackGearShown(f)].filter((m) => m.visible)), ...(this.models.layer?.pickables() ?? [])];
    const inRange = (list: { id: string; start: number; end: number }[], tri: number) => list.find((r) => tri >= r.start && tri < r.end)?.id;
    // the whole house: a closed roof is what one taps, not the room or the lamp under it (#803)
    const roof = this.floorId === null && this.floors.length > 1 && this.roof && this.roofO > ROOF_OPACITY * 0.6 ? this.roof : null;
    const tiles = new Map(roof?.parts.flatMap((p) => p.group.children.filter((c): c is Mesh => c instanceof Mesh && c.material === roof.solid).map((c) => [c as unknown, p.floorId] as const)) ?? []);
    if (tiles.size) meshes.push(...([...tiles.keys()] as Mesh[]));
    // a robot vacuum answers wherever it drives, not at its dock alone (#871)
    const bots = new Map([...this.robots].flatMap(([id, r]) => (floors.some((f) => f.group === r.group.parent) ? r.group.children.map((c) => [c as unknown, id] as const) : [])));
    if (bots.size) meshes.push(...([...bots.keys()] as Mesh[]));
    for (const hit of ray.intersectObjects(meshes, false)) {
      const under = tiles.get(hit.object);
      if (under) return { floorId: under, roomId: null };
      const bot = bots.get(hit.object);
      if (bot) {
        const entity = this.pickFurniture.get(bot);
        if (entity) return { entity };
        continue;
      }
      // an item drawn from an own model (#633): its device, else the tap goes on through it like other furniture
      const own = hit.object.userData.modelItem as string | undefined;
      if (own) {
        const entity = this.pickFurniture.get(own);
        if (entity) return { entity };
        continue;
      }
      if (hit.faceIndex == null) continue;
      const tri = hit.faceIndex;
      const fv = floors.find((f) => f.group === hit.object.parent)!;
      if (hit.object === fv.lampMesh) {
        const id = inRange(fv.lampTris, tri);
        if (id) return { entity: id };
      } else if (hit.object === fv.framesMesh || hit.object === fv.blindsMesh || hit.object === fv.glassMesh) {
        // the part above the cut is folded away with its wall: a tap there is meant for what lies behind
        if (this.wallMode === "cut" && hit.face) {
          const fold = ((hit.object as Mesh).geometry.getAttribute("fold") as Float32BufferAttribute | undefined)?.getX(hit.face.a) ?? ALWAYS;
          if (fold !== ALWAYS && Math.floor(fold / 16) === 0) continue;
        }
        // gone with a wall before the open room (#869): the tap is meant for the room behind it
        const open = this.focus3d.on && this.focusRoom, home = (hit.object as Mesh).geometry.getAttribute("fp3dHome");
        if (open && open.floorId === fv.floor.id && frontDistance(open.ground, open.front, home.getX(tri * 3), home.getY(tri * 3)) < 0) continue;
        // the whole window counts, glass included: a small blind is a poor target
        const id = inRange(hit.object === fv.framesMesh ? fv.frameTris : hit.object === fv.glassMesh ? fv.glassTris : fv.blindTris, tri);
        const entity = id ? this.pickOpenings.get(id) : undefined;
        if (entity) return { entity };
      } else if (hit.object === fv.wallMesh || hit.object.userData.rackId) {
        // a rack's gear is a mesh of its own (#121): it belongs to the rack
        const id = (hit.object.userData.rackId as string | undefined) ?? inRange(fv.geo.furnitureTris, tri);
        // a rack's gear (#119): the piece under the tap, before the rack's own device; the rack itself after it
        const rack = id ? this.rackHit(fv, id, hit.point, ray.ray.direction) : null;
        if (rack?.slot) return { floorId: fv.floor.id, roomId: null, rack };
        const entity = id ? this.pickFurniture.get(id) : undefined;
        if (entity) return { entity };
        if (rack) return { floorId: fv.floor.id, roomId: null, rack };
        // an outdoor area acting as a room (#100): its surface lies in the wall mesh; a tap on it opens it
        if (!id && hit.face && hit.face.normal.y > 0.7) {
          const zone = outdoorZones(fv.floor).find((z) => pointInPolygon([hit.point.x, hit.point.z], z.points));
          if (zone) return { floorId: fv.floor.id, roomId: zone.id };
        }
        // a wall: the tap stops at it unless it is see-through (cut away, or glass in the floor view)
        if (hit.face && !id) {
          const fold = (fv.wallMesh.geometry.getAttribute("fold") as Float32BufferAttribute | undefined)?.getX(hit.face.a) ?? 32;
          const part = Math.floor(fold / 16);
          const bucket = fold % 16;
          const cutAway = this.wallMode === "cut" && part === 0;
          const glass = (fv.mask.glass.value & (1 << bucket)) !== 0;
          if (!cutAway) {
            // the room on the camera's side of the wall is what the tap means
            const dir = ray.ray.direction;
            const l = Math.hypot(dir.x, dir.z) || 1;
            const p: [number, number] = [hit.point.x - (dir.x / l) * 0.3, hit.point.z - (dir.z / l) * 0.3];
            const beside = fv.floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon(p, r.points))?.id ?? null;
            if (this.roomId !== null) {
              // in a room: its own walls catch the tap (nothing behind them is meant), other walls let it through
              if (beside === this.roomId) return { floorId: fv.floor.id, roomId: beside };
            } else if (!glass && beside) return { floorId: fv.floor.id, roomId: beside };
            // the outside of the whole house: the room behind it cannot be seen
            else if (!glass && this.floorId === null && this.floors.length > 1) return { floorId: fv.floor.id, roomId: null };
          }
        }
      } else if (hit.object === fv.floorMesh) {
        // an outdoor area's top on a room (#566): the area below it answers the tap, as without the second top
        if (tri >= fv.geo.areaTops) continue;
        return { floorId: fv.floor.id, roomId: inRange(fv.geo.roomTris.map((r) => ({ id: r.roomId, start: r.start, end: r.end })), tri) ?? null };
      }
    }
    return null;
  }

  /** The rack with gear a tap on furniture `id` hit, and the slot whose gear lies under the hit point (#119). */
  private rackHit(fv: FloorView, id: string, point: Vector3, dir: Vector3): RackHit | null {
    const f = fv.floor.furniture.find((o) => o.id === id);
    const slots = f?.rack?.slots;
    const frame = slots?.length ? readRackFrame(packItem(f!.type)) : null;
    if (!f || !slots || !frame) return null;
    // the point in the rack's own coordinates (x across, z to its front, y up from its bottom)
    const p = fv.group.worldToLocal(point.clone());
    const a = f.rotation * DEG;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const dx = p.x - f.x;
    const dz = p.z - f.z;
    const local: [number, number, number] = [(f.mirror ? -1 : 1) * (dx * c + dz * s), p.y - mountBase(fv.floor, f), -dx * s + dz * c];
    // the tap's direction the same way (a tap on a glass or mesh door goes on to the gear behind it, #131)
    const q = fv.group.worldToLocal(point.clone().add(dir)).sub(p);
    const along: [number, number, number] = [(f.mirror ? -1 : 1) * (q.x * c + q.z * s), q.y, -q.x * s + q.z * c];
    const [w, d, h] = [Math.max(MIN_SIZE, f.w), Math.max(MIN_SIZE, f.d), Math.max(0.005, f.h)];
    const slotId = rackTapSlot(frame, w, d, h, rackContents(rackLayout(frame, w, d, h), slots, packItem), local, along);
    return { id, slot: slotId ? (slots.find((o) => o.id === slotId) ?? null) : null, f };
  }

  /** What the last tap was meant for: the camera may be on its way already when the second one of a double tap comes. */
  private tapped: { floorId: string | null; room: { floorId: string; roomId: string | null } | null } = { floorId: null, room: null };

  private onDoubleTap(x: number, y: number): void {
    const { floorId, room } = this.tapped;
    if (!room) {
      const hit = this.options.onDeviceDoubleTap && !this.furnish ? this.pick(x, y) : null;
      // a device or item with an own double-tap action (#6) takes it
      if (hit && "entity" in hit && this.options.onDeviceDoubleTap!(hit.entity, x, y)) return;
      return void this.options.onBack?.();
    }
    // the first tap on a roof has just opened its floor: that is enough
    if (!room.roomId) return void (floorId === this.floorId && this.options.onBack?.());
    this.options.onRoomDoubleTap?.(room.floorId, room.roomId);
  }

  /** What a tap at a point of the window would mean: a room, or a device by its id. */
  under(clientX: number, clientY: number): { floorId: string; roomId: string | null } | { entity: string } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    return this.pick(clientX - r.left, clientY - r.top);
  }

  private tapAt = { x: 0, y: 0, t: -Infinity };

  /** The room of the last tap, when this one comes to the same spot before the camera has arrived. */
  private tappedAgain(x: number, y: number): { floorId: string; roomId: string | null } | null {
    const { room } = this.tapped;
    // (a slow device: the room may not have reached the view yet)
    return room?.roomId && (this.roomId === null || room.roomId === this.roomId) && sameTap(this.tapAt, { x, y, t: this.controls.pressedAt }, this.controls.cutFlight) ? room : null;
  }

  private onTap(x: number, y: number): void {
    this.spot.show(null);
    const again = this.tappedAgain(x, y);
    this.tapAt = { x, y, t: this.controls.pressedAt };
    // the camera still flies to the room of the last tap: the same spot means that room, not what flies by there (#803)
    if (again) return void this.options.onRoomTap?.(again.floorId, again.roomId);
    const hit = this.pick(x, y);
    const room = hit && ("entity" in hit || hit.rack) ? null : { floorId: hit?.floorId ?? this.floorId ?? "", roomId: (hit as { roomId?: string | null } | null)?.roomId ?? null };
    this.tapped = { floorId: this.floorId, room };
    // a rack with gear (#119): its front view, opened on the tapped gear's details
    if (hit && "rack" in hit && hit.rack) {
      if (this.furnish) return;
      const draw = rackDrawOf(hit.rack.f, packItem);
      if (draw) this.options.onRackTap?.(hit.rack.id, draw, hit.rack.slot?.id ?? null);
      return;
    }
    if (hit && "entity" in hit && this.furnish) {
      this.selectDevice(hit.entity);
      this.options.onDeviceSelect?.(hit.entity);
      return;
    }
    if (hit && "entity" in hit) {
      this.flashes.set(hit.entity, performance.now() + FLASH_MS);
      this.invalidate();
      this.options.onDeviceTap?.(hit.entity, x, y);
      return;
    }
    this.options.onRoomTap?.(room!.floorId, room!.roomId);
  }

  /** Furniture item (or lamp) under a screen point, with the floor it is on; none behind a solid wall. */
  private furnitureAt(x: number, y: number): (ItemHit<FloorView> & { id: string }) | null {
    const hit = this.itemAt(x, y);
    return hit?.id != null ? (hit as ItemHit<FloorView> & { id: string }) : null;
  }

  /** The same, and the solid wall that is before everything else there (id null; item-hit.ts, #921). */
  private itemAt(x: number, y: number): ItemHit<FloorView> | null {
    const ray = this.rayAt(x, y);
    const floors = this.activeFloors();
    // a TV's screen and its picture, a smart fridge's doors are meshes of their own: they belong to the item too
    const extra = (f: FloorView) => [f.screenMesh, f.ringMesh, f.fridgeMesh, ...[...f.screenPics.values()].map((p) => p.mesh)];
    const meshes = [...floors.flatMap((f) => [f.lampMesh, f.wallMesh, ...rackGearShown(f), ...extra(f)].filter((m) => m.visible)), ...(this.models.layer?.pickables() ?? []), ...this.live.pickables(floors)];
    return itemHit(
      ray.intersectObjects(meshes, false),
      // (an item drawn from an own model, #633, says its floor itself)
      (hit) => {
        const o = hit.object as Mesh;
        return o.userData.modelItem ? this.floorMap.get(o.userData.floorId as string) : floors.find((f) => f.group === o.parent || extra(f).includes(o));
      },
      (hit, fv) => {
        const o = hit.object as Mesh;
        const own = (o.userData.modelItem ?? o.userData.rackId) as string | undefined;
        if (own) return own;
        if (o === fv.lampMesh || o === fv.wallMesh) return undefined;
        return this.furnitureNear(fv, o, hit.point.x, hit.point.y - fv.group.position.y, hit.point.z);
      },
    );
  }

  /** Whose a point of the lit screens, rings or moving parts is, at its height above the floor (item-near.ts). */
  private furnitureNear(fv: FloorView, mesh: Mesh, x: number, y: number, z: number): string | null {
    const moves = (f: Furniture) => f.type === "fridge_smart" || f.type === "awning" || !!packMotion(f.type) || this.binGlide.has(f.id);
    return itemNear(fv.floor, x, y, z, mesh === fv.fridgeMesh ? moves : (f) => this.screens.has(f.id));
  }

  /** Point on a floor's plane under a screen point (or on a level plane at height `at`, world coordinates). */
  private floorPoint(fv: FloorView, x: number, y: number, at?: number): [number, number] | null {
    const ray = this.rayAt(x, y);
    const h = at ?? fv.floor.elevation + fv.y;
    const dir = ray.ray.direction;
    if (Math.abs(dir.y) < 1e-4) return null;
    const t = (h - ray.ray.origin.y) / dir.y;
    if (t <= 0) return null;
    return [ray.ray.origin.x + dir.x * t, ray.ray.origin.z + dir.z * t];
  }

  /** Only these furniture types can be grabbed while furnishing (null: all); placed devices then cannot. */
  setFurnishTypes(types: readonly string[] | null): void {
    this.furnishTypes = types ? new Set(types) : null;
  }

  /** The editor's handler for things on roof faces and walls (null: none). */
  setSurfaceGrab(grab: SurfaceGrab | null): void {
    this.surfaceGrab = grab;
  }

  /** The ray under a point of the view (world coordinates) and the furniture item there: the editor's tools on walls. */
  pointerRay(x: number, y: number): { o: [number, number, number]; d: [number, number, number] } {
    return this.surfaceRay(x, y);
  }

  furnitureIdAt(x: number, y: number): string | null {
    return this.furnitureAt(x, y)?.id ?? null;
  }

  private surfaceRay(x: number, y: number): { o: [number, number, number]; d: [number, number, number] } {
    const r = this.rayAt(x, y).ray;
    return { o: [r.origin.x, r.origin.y, r.origin.z], d: [r.direction.x, r.direction.y, r.direction.z] };
  }

  private grabFurniture(x: number, y: number): boolean {
    // the editor's surface handler first: a solar field or roof window under the pointer is moved by it
    if (this.surfaceGrab?.start(this.surfaceRay(x, y))) {
      this.surfaceDragging = true;
      return true;
    }
    if (!this.furnish) return false;
    // a device whose pin was pressed; the pin of a furniture item (the washer's watts) moves the item
    const pending = this.pendingDevice;
    this.pendingDevice = null;
    // a tool that only moves some furniture (energy devices): everything else stays where it is
    const only = this.furnishTypes;
    if (only) {
      const owner = pending ? this.devices.find((m) => m.id === pending)?.furnitureId : undefined;
      const hit = owner ? null : this.furnitureAt(x, y);
      const id = owner ?? hit?.id;
      const fv = id ? this.floors.find((v) => v.floor.furniture.some((m) => m.id === id)) : undefined;
      const type = fv?.floor.furniture.find((m) => m.id === id)?.type;
      return !!(fv && id && type && only.has(type)) && this.grabItem(fv, id, x, y);
    }
    if (pending) {
      const owner = this.devices.find((m) => m.id === pending)?.furnitureId;
      const fv = owner ? this.floors.find((v) => v.floor.furniture.some((m) => m.id === owner)) : undefined;
      if (!owner || !fv) return this.grabDevice(pending, x, y);
      return this.grabItem(fv, owner, x, y);
    }
    // furniture first: a washing machine or a lamp with a linked entity is still furniture to move
    // (its entity would otherwise be grabbed like a placed device, and nothing would move)
    const hit = this.furnitureAt(x, y);
    if (!hit) {
      // a placed device's model (a camera) under the pointer
      const picked = this.pick(x, y);
      if (picked && "entity" in picked) return this.grabDevice(picked.entity, x, y);
      // a tap on empty space clears the selection, a drag still turns the view
      if (this.selectedFurniture) {
        this.selectFurniture(null);
        this.options.onFurnitureSelect?.(null);
      }
      if (this.selectedDevice) {
        this.selectDevice(null);
        this.options.onDeviceSelect?.(null);
      }
      return false;
    }
    return this.grabItem(hit.fv, hit.id, x, y, hit.y);
  }

  /**
   * How a thing standing at `from` follows the pointer that went down at (x, y). It moves on a level plane at the height
   * where it was grabbed (`at`; not the floor): seen almost level (the wall view at eye height), the floor under the back
   * of an armchair lies far behind it or above the horizon, and the grab failed – the view turned instead.
   */
  private carry(fv: FloorView, from: { x: number; z: number }, x: number, y: number, at?: number): Carry | null {
    // the plane stays a little below the eye: a plane at eye height gives no point at all
    const plane = at === undefined ? undefined : Math.min(at, this.camera.position.y - 0.3);
    const p = this.floorPoint(fv, x, y, plane);
    if (!p) return null;
    const { x: fx, z: fz } = from;
    // seen almost level (the wall view at eye height, a tall piece grabbed high up), a level plane turns a few
    // pixels into metres or none at all: then the pointer's way on screen moves the item, forward and back a
    // little faster as the depth looks shortened
    const dir = this.rayAt(x, y).ray.direction;
    if (at !== undefined && -dir.y < 0.34) {
      const cam = this.camera.position;
      // forward and back: straight along the view (towards the wall it looks at), not along the pointer's ray
      const look = this.camera.getWorldDirection(new Vector3());
      const len = Math.hypot(look.x, look.z) || 1;
      const fwd: [number, number] = [look.x / len, look.z / len];
      const dist = Math.hypot(p[0] - cam.x, p[1] - cam.z, (plane ?? 0) - cam.y);
      const h = this.renderer.domElement.getBoundingClientRect().height || 1;
      const perPx = (2 * dist * Math.tan((this.camera.fov * Math.PI) / 360)) / h;
      const gain = Math.min(2, 1 / Math.max(0.5, -dir.y));
      return {
        perPx,
        at: (nx, ny) => {
          const dx = (nx - x) * perPx;
          const dy = (ny - y) * perPx * gain;
          return [fx - fwd[1] * dx - fwd[0] * dy, fz + fwd[0] * dx - fwd[1] * dy];
        },
      };
    }
    return {
      perPx: null,
      at: (nx, ny) => {
        const q = this.floorPoint(fv, nx, ny, plane);
        return q && [q[0] + fx - p[0], q[1] + fz - p[1]];
      },
    };
  }

  /** Takes an item to drag (see carry). */
  private grabItem(fv: FloorView, id: string, x: number, y: number, at?: number): boolean {
    const f = fv.floor.furniture.find((m) => m.id === id);
    const carry = f && this.carry(fv, f, x, y, at);
    if (!carry) return false;
    if (f.locked) {
      // fixed: selected, but a drag turns the view instead of moving it
      this.selectFurniture(f.id);
      this.options.onFurnitureSelect?.(f.id);
      return false;
    }
    this.grab = { floorId: fv.floor.id, id: f.id, x: f.x, z: f.z, moved: false, carry };
    this.selectFurniture(f.id);
    this.options.onFurnitureSelect?.(f.id);
    return true;
  }

  private grabDevice(id: string, x: number, y: number): boolean {
    const d = this.devices.find((m) => m.id === id);
    const fv = d && this.floorMap.get(d.floorId);
    const p = fv && this.floorPoint(fv, x, y);
    if (!d || !fv || !p) return false;
    if (d.fixed) {
      this.selectDevice(id);
      this.options.onDeviceSelect?.(id);
      return false;
    }
    this.deviceGrab = { id, floorId: fv.floor.id, offset: [d.x - p[0], d.z - p[1]], x: d.x, z: d.z, moved: false };
    this.selectDevice(id);
    this.options.onDeviceSelect?.(id);
    return true;
  }

  /** Select a device (its pin is marked), or none. */
  setSelectedDevice(id: string | null): void {
    if (id === this.selectedDevice) return;
    this.selectDevice(id);
  }

  private asked: { id: string; el: HTMLElement; said?: string } | null = null;

  /** The device whose sheet is open (#809): a ring stands on it, whether it has a pin or not; one with words has it round them. */
  setAsked(id: string | null): void {
    if (id === (this.asked?.id ?? null)) return;
    if (this.asked) dropLabel(this.asked.el);
    this.asked = null;
    if (id) {
      const el = document.createElement("span");
      el.className = "fp3d-dev-asked";
      el.dataset.entity = id;
      el.hidden = true;
      this.labels.append(el);
      this.asked = { id, el };
    }
    this.labelsDirty = true;
    this.invalidate();
  }

  /** The ring on its device, as far as that is in the picture. */
  private placeAsked(w: number, h: number): void {
    const a = this.asked;
    if (!a) return;
    const d = this.devices.find((x) => x.id === a.id);
    const fv = d && this.floorMap.get(d.floorId);
    if (!d || !fv || fv.to < 0.99 || this.otherFloor(fv)) return this.place(a.el, null);
    const pin = this.devicePins.get(a.id)?.el;
    const at = pin && !pin.hidden ? this.placed.get(pin) : undefined;
    // (measured only when the words change)
    const said = at ? `${pin!.className}|${pin!.textContent}` : "";
    if (said !== a.said) {
      a.said = said;
      const box = at ? ringSize(pin!.offsetWidth, pin!.offsetHeight) : null;
      a.el.style.width = box ? `${box.w}px` : "";
      a.el.style.height = box ? `${box.h}px` : "";
      a.el.style.borderRadius = box ? "999px" : "";
    }
    if (at) return this.place(a.el, at);
    // (without a pin it stands round the thing itself, not where the pin would hang over it, #885)
    const v = new Vector3(d.x, fv.floor.elevation + fv.y + (d.mid ?? d.y), d.z).project(this.camera);
    const off = v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
    this.place(a.el, off ? null : `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`);
  }

  /** Mark the selected device's pin; selecting a device drops the furniture selection and vice versa. */
  private selectDevice(id: string | null): void {
    if (id && this.selectedFurniture) {
      this.selectFurniture(null);
      this.options.onFurnitureSelect?.(null);
    }
    this.selectedDevice = id;
    for (const [entity, pin] of this.devicePins) pin.el.classList.toggle("fp3d-dev-sel", entity === id);
  }

  private dragFurniture(x: number, y: number, free = false): void {
    if (this.surfaceDragging) {
      this.surfaceGrab?.move(this.surfaceRay(x, y));
      return;
    }
    const dg = this.deviceGrab;
    if (dg) {
      const fv = this.floorMap.get(dg.floorId);
      const d = this.devices.find((m) => m.id === dg.id);
      const p = fv && this.floorPoint(fv, x, y);
      if (!fv || !d || !p) return;
      const grid = this.building?.settings.grid ?? 0.05;
      dg.x = d.x = Math.round((p[0] + dg.offset[0]) / grid) * grid;
      dg.z = d.z = Math.round((p[1] + dg.offset[1]) / grid) * grid;
      dg.moved = true;
      this.labelsDirty = true;
      this.invalidate();
      return;
    }
    const g = this.grab;
    const fv = g && this.floorMap.get(g.floorId);
    if (!g || !fv) return;
    const p = g.carry.at(x, y);
    if (!p) return;
    const grid = this.building?.settings.grid ?? 0.05;
    const f = fv.floor.furniture.find((m) => m.id === g.id);
    const [rx, rz] = p;
    // the same alignment guides as in the 2D editor (#143): rooms' centre lines, other items' edges and centres; an
    // axis no guide takes goes on the grid; Alt moves freely. Tolerance: the editor's pixels on screen
    // when seen level, else 8 cm.
    const s = f && !free ? snapPoint([rx, rz], halfSize(f), (g.lines ??= this.alignLinesOf(fv.floor, this.movingWith(f.id))), g.carry.perPx ? g.carry.perPx * SNAP_GUIDE_PX : 0.08) : null;
    const gx = s?.x ? s.p[0] : free ? Math.round(rx * 100) / 100 : Math.round(rx / grid) * grid;
    const gz = s?.z ? s.p[1] : free ? Math.round(rz * 100) / 100 : Math.round(rz / grid) * grid;
    // the whole piece stays in its room: pushed against a wall it stops there
    const wall = this.building?.settings.wall_interior ?? 0;
    [g.x, g.z] = f ? clampIntoRoom(fv.floor, f, gx, gz, wall) : [gx, gz];
    // flush against the pieces beside it (one piece only: a group keeps its shape), (it takes over from the guides and the grid)
    if (f && !free && this.movingWith(f.id).length === 1) {
      const near = (g.near ??= neighbourPieces(fv.floor, f));
      const snapped = snapToNeighbours(f, g.x, g.z, near, Math.max(NEIGHBOUR_SNAP, grid / 2), { x: true, z: true });
      [g.x, g.z] = clampIntoRoom(fv.floor, f, snapped[0], snapped[1], wall);
    }
    g.free = free;
    g.moved = true;
    // the boxes are built once; a move only shifts them (no GPU buffers made or freed per pointer move)
    this.moveGhost();
    this.invalidate();
  }

  /** Alignment lines on a floor (#143): every item's box but those in `skip` (what moves along), and the rooms' centre lines. */
  private alignLinesOf(floor: Floor, skip: readonly string[]): AlignLines {
    const boxes: Box[] = [];
    for (const m of floor.furniture) if (!skip.includes(m.id)) boxes.push(itemBox(m));
    return alignLines(boxes, floor.rooms);
  }

  /** The items that move with the grabbed one: the whole selection when it is part of it, else just it. */
  private movingWith(id: string): string[] {
    return this.ghostIds.includes(id) ? this.ghostIds : [id];
  }

  private dropFurniture(): void {
    if (this.surfaceDragging) {
      this.surfaceDragging = false;
      this.surfaceGrab?.end();
      return;
    }
    const dg = this.deviceGrab;
    this.deviceGrab = null;
    if (dg?.moved) this.options.onDeviceMove?.(dg.id, Math.round(dg.x * 1000) / 1000, Math.round(dg.z * 1000) / 1000);
    const g = this.grab;
    this.grab = null;
    if (g?.moved) this.options.onFurnitureMove?.(g.id, Math.round(g.x * 1000) / 1000, Math.round(g.z * 1000) / 1000, !!g.free);
    this.updateGhost();
  }

  /**
   * Wireframe boxes around the selected items (a multi selection or block too), where they stand in the plan; a drag
   * shifts them all (moveGhost). Same number of lines as before: the buffers are written over, not made anew.
   */
  private updateGhost(): void {
    const ids = [...new Set([...(this.selectedFurniture ? [this.selectedFurniture] : []), ...this.selectedSet])];
    const lines = new LineBuffer();
    let at: FloorView | undefined;
    const shown: string[] = [];
    for (const id of ids) {
      const fv = this.floors.find((q) => q.floor.furniture.some((m) => m.id === id));
      const f = fv?.floor.furniture.find((m) => m.id === id);
      if (!fv || !f) continue;
      at ??= fv;
      shown.push(id);
      this.ghostBox(lines, fv, f, id === this.selectedFurniture ? new Color(0.25, 0.9, 1) : new Color(1, 0.71, 0.28));
    }
    this.ghostIds = shown;
    if (!at) {
      if (this.ghost) {
        this.ghost.geometry.dispose();
        this.scene.remove(this.ghost);
        this.ghost = null;
      }
      return;
    }
    this.ghostMat ??= new LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true });
    const pos = this.ghost?.geometry.getAttribute("position");
    const col = this.ghost?.geometry.getAttribute("color");
    if (this.ghost && pos && col && pos.count * 3 === lines.p.length) {
      (pos.array as Float32Array).set(lines.p);
      (col.array as Float32Array).set(lines.c);
      pos.needsUpdate = col.needsUpdate = true;
      this.ghost.geometry.computeBoundingSphere();
    } else if (this.ghost) {
      this.ghost.geometry.dispose();
      this.ghost.geometry = lines.geometry();
    } else {
      this.ghost = new LineSegments(lines.geometry(), this.ghostMat);
      this.ghost.renderOrder = 20;
      this.scene.add(this.ghost);
    }
    this.ghost.position.y = at.floor.elevation + at.y;
    this.moveGhost();
  }

  /** While an item is dragged: its box (and the boxes of the items that go along) at the drag position. */
  private moveGhost(): void {
    if (!this.ghost || this.editHook?.ghost(this.ghost)) return;
    const g = this.grab;
    const f = g && this.ghostIds.includes(g.id) ? this.floorMap.get(g.floorId)?.floor.furniture.find((m) => m.id === g.id) : undefined;
    this.ghost.position.x = g && f ? g.x - f.x : 0;
    this.ghost.position.z = g && f ? g.z - f.z : 0;
  }

  /** The wireframe box of one piece (its front edge brighter at floor level). */
  private ghostBox(lines: LineBuffer, fv: FloorView, f: Furniture, color: Color): void {
    const { x, z } = f;
    const H = fv.floor.height;
    // a spot lowered by hand stands at its height above the floor like a wall item
    const hanging = ["lamp_ceiling", "lamp_downlight", "lamp_spot", "lamp_panel", "lamp_pendant", "lamp_fan"].includes(f.type) && f.mount_y == null;
    const h = Math.max(0.1, f.type === "lamp_pendant" ? 0.3 : f.h);
    const y0 = packItem(f.type) || f.type === "lamp_wall" || f.type === "led_strip"
      ? mountBase(fv.floor, f)
      : hanging
        ? f.type === "lamp_pendant"
          ? H - f.h - 0.1
          : H - h
        : mountBase(fv.floor, f);
    const a = f.rotation * DEG;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const corner = (lx: number, lz: number, y: number) => [x + lx * c - lz * sn, y, z + lx * sn + lz * c];
    const pts = [
      [-f.w / 2, -f.d / 2],
      [f.w / 2, -f.d / 2],
      [f.w / 2, f.d / 2],
      [-f.w / 2, f.d / 2],
    ];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[(i + 1) % 4];
      lines.seg(corner(ax, az, y0 + 0.01), corner(bx, bz, y0 + 0.01), color);
      lines.seg(corner(ax, az, y0 + h), corner(bx, bz, y0 + h), color);
      lines.seg(corner(ax, az, y0 + 0.01), corner(ax, az, y0 + h), color);
    }
    // the front edge a little brighter at floor level, so the direction is clear
    lines.seg(corner(-f.w / 2, f.d / 2 + 0.03, y0 + 0.02), corner(f.w / 2, f.d / 2 + 0.03, y0 + 0.02), new Color(1, 1, 1));
  }

  private onHold(x: number, y: number): void {
    const hit = this.pick(x, y);
    if (hit && "entity" in hit) this.options.onDeviceHold?.(hit.entity, x, y);
    // held gear in a rack (#119): its status entity's more-info (else the first link's); unlinked gear: like a tap
    else if (hit && "rack" in hit && hit.rack && !this.furnish) {
      const linked = hit.rack.slot ? slotEntities(hit.rack.slot)[0] : undefined;
      if (linked) this.options.onDeviceHold?.(linked, x, y);
      else this.onTap(x, y);
    }
  }

  /** The mouse over the view: every 100 ms at most (the last spot always) the device under it, told only when it changes. */
  private onHover(x: number | null, y: number): void {
    if (!this.options.onDeviceHover) return;
    this.hoverSpot = x === null ? null : [x, y];
    if (this.hoverTimer !== undefined) return;
    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = undefined;
      const spot = this.hoverSpot;
      const hit = !spot || this.furnish ? null : this.pick(spot[0], spot[1]);
      const entity = hit && "entity" in hit ? hit.entity : null;
      if (entity === this.hoverEntity) return;
      this.hoverEntity = entity;
      this.options.onDeviceHover?.(entity, spot?.[0] ?? 0, spot?.[1] ?? 0);
    }, 100);
  }

  private hoverSpot: Vec2 | null = null;
  private hoverTimer: ReturnType<typeof setTimeout> | undefined;
  private hoverEntity: string | null = null;

  /** A mostly vertical drag on a lamp or blind becomes a swipe (unless furnishing). */
  private swipeStart(x: number, y: number, dx: number, dy: number): boolean {
    if (this.furnish || Math.abs(dy) < Math.abs(dx) * 1.2) return false;
    const hit = this.pick(x, y);
    if (!hit || !("entity" in hit)) return false;
    if (this.options.onDeviceSwipe?.(hit.entity, "start", 0, x, y) !== true) return false;
    this.swipe = { entity: hit.entity, x, y };
    return true;
  }

  /**
   * Small pictures of every floor with rooms (for the floor switcher): each floor alone, walls cut,
   * seen from above at the usual angle, as PNG data URLs. Rendered once into an offscreen target of
   * the same renderer, so nothing is uploaded twice; the view is restored afterwards.
   */
  /** Materials whose program for the floors' pictures is there: drawn into a target they need another than on the screen. */
  private pictured = new WeakSet<Material>();

  /**
   * The shaders the floors' pictures need, compiled in the background: the first picture would else make them all at
   * once and hold the page still. Null: they are there.
   */
  warmThumbnails(): Promise<void> | null {
    const r = this.renderer;
    const mats = (o: Object3D) => [(o as Mesh).material].flat();
    const only = firstUsers(this.scene).filter((o) => mats(o).some((m) => !this.pictured.has(m)));
    if (!only.length) return null;
    for (const o of only) for (const m of mats(o)) this.pictured.add(m);
    const target = new WebGLRenderTarget(4, 4);
    target.texture.colorSpace = SRGBColorSpace;
    const compiler = {
      info: r.info,
      compileAsync: (o: Object3D, camera: Object3D, scene?: Object3D | null) => {
        r.setRenderTarget(target);
        try {
          return r.compileAsync(o, camera as Camera, scene as Scene);
        } finally {
          r.setRenderTarget(null);
        }
      },
    };
    return compileInSlices(compiler, this.scene, this.camera, { maxWait: COMPILE_WAIT_MS, only }).done.finally(() => target.dispose());
  }

  floorThumbnails(width = 200, height = 150): { floorId: string; url: string }[] {
    const floors = this.floors.filter((fv) => fv.floor.rooms.some((r) => r.points.length >= 3));
    if (!floors.length) return [];
    const scale = this.lowQuality ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    const target = new WebGLRenderTarget(w, h);
    target.texture.colorSpace = SRGBColorSpace;
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    const saved = this.floors.map((fv) => ({ fv, visible: fv.group.visible, y: fv.y, o: fv.o, standing: fv.mask.standing.value, glass: fv.mask.glass.value }));
    const roofVisible = this.roof?.group.visible ?? false;
    const ghostVisible = this.ghost?.visible ?? false;
    const clear = this.renderer.getClearAlpha();
    const pixels = new Uint8Array(w * h * 4);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const out: { floorId: string; url: string }[] = [];
    try {
      if (this.roof) this.roof.group.visible = this.roof.wins.visible = false;
      if (this.flat) this.flat.mesh.group.visible = false;
      if (this.ghost) this.ghost.visible = false;
      this.renderer.setClearAlpha(0);
      // the neighbourhood from the map stays out of the pictures (#463)
      if (this.around) this.around.group.visible = false;
      for (const fv of floors) {
        for (const other of this.floors) other.group.visible = other === fv;
        fv.y = 0;
        fv.o = 1;
        this.applyFloor(fv);
        fv.group.visible = true;
        fv.mask.standing.value = 0;
        fv.mask.glass.value = 0;
        // fit the floor's rooms (with the cut walls) into the picture
        const pts = fv.floor.rooms.flatMap((r) => r.points);
        const y0 = fv.floor.elevation;
        const box = new Box3(
          new Vector3(Math.min(...pts.map((p) => p[0])) - 0.3, y0, Math.min(...pts.map((p) => p[1])) - 0.3),
          new Vector3(Math.max(...pts.map((p) => p[0])) + 0.3, y0 + Math.min(fv.floor.cut_height, fv.floor.height), Math.max(...pts.map((p) => p[1])) + 0.3),
        );
        const center = box.getCenter(new Vector3());
        const theta = -0.6;
        const phi = 0.8;
        const dir = new Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
        camera.position.copy(center).addScaledVector(dir, 100);
        camera.lookAt(center);
        camera.updateMatrixWorld();
        let rx = 0.5;
        let ry = 0.5;
        for (const x of [box.min.x, box.max.x])
          for (const y of [box.min.y, box.max.y])
            for (const z of [box.min.z, box.max.z]) {
              const p = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
              rx = Math.max(rx, Math.abs(p.x));
              ry = Math.max(ry, Math.abs(p.y));
            }
        // keep the picture's aspect ratio
        const aspect = w / h;
        if (rx / ry > aspect) ry = rx / aspect;
        else rx = ry * aspect;
        camera.left = -rx * 1.05;
        camera.right = rx * 1.05;
        camera.top = ry * 1.05;
        camera.bottom = -ry * 1.05;
        camera.updateProjectionMatrix();
        this.renderer.setRenderTarget(target);
        this.renderer.clear();
        this.renderer.render(this.scene, camera);
        this.renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
        // the target's rows start at the bottom
        const img = ctx.createImageData(w, h);
        for (let row = 0; row < h; row++) img.data.set(pixels.subarray((h - 1 - row) * w * 4, (h - row) * w * 4), row * w * 4);
        ctx.putImageData(img, 0, 0);
        out.push({ floorId: fv.floor.id, url: canvas.toDataURL("image/png") });
      }
    } finally {
      this.renderer.setRenderTarget(null);
      this.renderer.setClearAlpha(clear);
      if (this.around) this.around.group.visible = true;
      for (const s of saved) {
        s.fv.y = s.y;
        s.fv.o = s.o;
        s.fv.mask.standing.value = s.standing;
        s.fv.mask.glass.value = s.glass;
        this.applyFloor(s.fv);
        s.fv.group.visible = s.visible;
      }
      if (this.roof) {
        this.roof.group.visible = roofVisible;
        this.roof.wins.visible = true;
      }
      if (this.flat) this.flat.mesh.group.visible = true;
      if (this.ghost) this.ghost.visible = ghostVisible;
      target.dispose();
      this.invalidate();
    }
    return out;
  }

  /** Robot vacuums and their states; robots that clean drive lanes through their room. */
  setRobots(list: RobotInfo[]): void {
    const seen = new Set<string>();
    for (const told of list) {
      // a stairwell is no floor to clean: it lies in the way like a cupboard
      const floors = told.mode === "cleaning" ? (this.building?.floors ?? []) : [];
      const floor = floors.find((f) => f.id === told.floorId);
      const wells = floor ? stairHoleParts(floors, floor) : [];
      const info = wells.length ? { ...told, obstacles: [...(told.obstacles ?? []), ...wells] } : told;
      seen.add(info.id);
      let r = this.robots.get(info.id);
      // a pack's robot is rebuilt when its pack arrives (or goes) or the dock's size changes
      if (r && r.modelKey !== this.robotModelKey(info)) {
        const old = r;
        old.group.removeFromParent();
        old.led.dispose();
        for (const g of old.own) g.dispose();
        r = { ...this.makeRobot(info), motion: old.motion, info: old.info };
        this.robots.set(info.id, r);
      }
      if (!r) {
        r = this.makeRobot(info);
        this.robots.set(info.id, r);
      }
      const was = r.info.mode;
      const moved =
        info.mode === "cleaning" &&
        was === "cleaning" &&
        ((r.info.roomId ?? null) !== (info.roomId ?? null) || JSON.stringify(r.info.obstacles ?? []) !== JSON.stringify(info.obstacles ?? []));
      r.info = info;
      if (info.mode === "cleaning" && (was !== "cleaning" || moved || !r.motion.path.length)) {
        // start the lanes at the point nearest to where the robot is
        const way = info.room ? freeWay(info.room, info.obstacles) : null;
        const path = info.room && way ? roundTrip(cleaningPath(info.room, undefined, undefined, info.obstacles), way.clear) : circlePath(info.rest);
        r.motion.clear = way?.clear;
        const path2 = path.length ? path : circlePath(info.rest);
        let best = 0;
        path2.forEach((p, i) => {
          if (Math.hypot(p[0] - r!.motion.pos[0], p[1] - r!.motion.pos[1]) < Math.hypot(path2[best][0] - r!.motion.pos[0], path2[best][1] - r!.motion.pos[1])) best = i;
        });
        r.motion.path = path2;
        r.motion.next = best;
        // a robot reported in another room appears there instead of driving through the walls
        // - and so does one whose straight way to the first lane would cross a wall of its own room (a U- or L-shaped room, #521)
        if (info.room && (!pointInPolygon(r.motion.pos, info.room) || crossesOutline(info.room, r.motion.pos, path2[best]))) r.motion.pos = [path2[best][0], path2[best][1]];
      }
      r.led.color.setHex(ROBOT_LED[info.mode]);
    }
    for (const [id, r] of this.robots) {
      if (seen.has(id)) continue;
      r.group.removeFromParent();
      r.led.dispose();
      for (const g of r.own) g.dispose();
      this.robots.delete(id);
    }
    this.robotLast = 0;
    this.invalidate();
  }

  /** What a robot's meshes are built from: the built-in robot, or a pack's robot at the dock's size. */
  private robotModelKey(info: RobotInfo): string {
    const m = info.model;
    return m && packItem(m.type) ? `${m.type}|${m.w}|${m.d}|${m.h}` : "";
  }

  private makeRobot(info: RobotInfo): { info: RobotInfo; motion: RobotMotion; group: Group; shade: Mesh; led: MeshBasicMaterial; own: BufferGeometry[]; modelKey: string } {
    const motion: RobotMotion = { pos: [...info.rest] as [number, number], heading: info.restHeading, path: [], next: 0 };
    const ledMat = new MeshBasicMaterial({ color: ROBOT_LED[info.mode] });
    const modelKey = this.robotModelKey(info);
    const item = info.model ? packItem(info.model.type) : undefined;
    // its soft shadow on the floor drives along (#885), in the material of its floor's shadows (stepRobots); no finger finds it
    const under = new GeoBuffer();
    const shaded = () => {
      const shade = new Mesh(under.geometry(), ledMat);
      shade.renderOrder = 1;
      shade.visible = false;
      shade.raycast = () => {};
      return shade;
    };
    if (info.model && item && modelKey) {
      // a pack's dock: its own robot (left out of the dock's model) drives around, with a status light on top (#645)
      const { w, d, h } = info.model;
      const buf = new GeoBuffer();
      const { radius, top } = pushPackRobot(buf, item, w, d, h, under);
      const led = new GeoBuffer();
      const lw = Math.min(0.05, radius * 0.3);
      const z0 = Math.min(0.1, radius * 0.55);
      pushPrism(led, [[-lw, z0], [lw, z0], [lw, z0 + lw * 0.8], [-lw, z0 + lw * 0.8]], top, top + 0.005, 0xffffff, 0xffffff, { aoFrom: 0, bottom: false });
      this.robotMat ??= new MeshBasicMaterial({ vertexColors: true });
      const own = [buf.geometry(), led.geometry()];
      const group = new Group();
      const shade = shaded();
      group.add(new Mesh(own[0], this.robotMat), new Mesh(own[1], ledMat), shade);
      return { info, motion, group, shade, led: ledMat, own: [...own, shade.geometry], modelKey };
    }
    if (!this.robotGeo) {
      const buf = new GeoBuffer();
      const disc = (r: number, y0: number, y1: number, side: number, top: number) => {
        const poly: [number, number][] = [];
        for (let i = 0; i < 20; i++) poly.push([Math.cos((i / 20) * Math.PI * 2) * r, Math.sin((i / 20) * Math.PI * 2) * r]);
        pushPrism(buf, poly, y0, y1, side, top, { aoFrom: 0, bottom: false });
      };
      disc(0.17, 0.012, 0.08, 0x243049, 0x34425f);
      disc(0.055, 0.08, 0.1, 0x3a4a6a, 0x4d5f86);
      this.robotGeo = buf.geometry();
      this.robotMat ??= new MeshBasicMaterial({ vertexColors: true });
      const led = new GeoBuffer();
      pushPrism(led, [[-0.05, 0.1], [0.05, 0.1], [0.05, 0.14], [-0.05, 0.14]], 0.08, 0.085, 0xffffff, 0xffffff, { aoFrom: 0, bottom: false });
      this.robotLedGeo = led.geometry();
    }
    const group = new Group();
    pushRobotShadow(under, 0.17);
    const shade = shaded();
    group.add(new Mesh(this.robotGeo, this.robotMat!), new Mesh(this.robotLedGeo!, ledMat), shade);
    return { info, motion, group, shade, led: ledMat, own: [shade.geometry], modelKey };
  }

  /** Ceiling fans: a group with the blades for each, at its place and with its speed. */
  private syncFans(devices: DeviceMarker[]): void {
    const seen = new Set<string>();
    for (const d of devices) {
      if (d.lamp !== "fan" || bodiless(d)) continue;
      const key = d.furnitureId ?? d.id;
      seen.add(key);
      const [w, , h] = d.size ?? LAMP_SIZE.fan;
      const on = this.floorMap.get(d.floorId);
      const H = d.top ?? hangsFrom(on?.floor.height ?? 2.5, on?.geo.roofUnder, d.x, d.z);
      const r = w / 2;
      let fan = this.fans.get(key);
      if (fan && Math.abs(fan.r - r) > 1e-3) {
        fan.group.removeFromParent();
        fan.mesh.geometry.dispose();
        this.fans.delete(key);
        fan = undefined;
      }
      if (!fan) {
        const buf = new GeoBuffer();
        pushFanBlades(buf, 0, 0, 0, r, 0);
        this.fanMat ??= new MeshBasicMaterial({ vertexColors: true });
        const mesh = new Mesh(buf.geometry(), this.fanMat);
        const group = new Group();
        group.add(mesh);
        group.rotation.y = -((d.rotation ?? 0) * DEG);
        // a new fan turns at its speed at once (a fan that was already on does not spin up when the view opens)
        fan = { group, mesh, r, speed: 0, v: d.fanSpeed ?? 0, floorId: d.floorId, y: 0 };
        this.fans.set(key, fan);
      }
      fan.floorId = d.floorId;
      fan.speed = d.fanSpeed ?? 0;
      fan.y = fanBladeY(H, h);
      fan.group.position.set(d.x, fan.y, d.z);
    }
    for (const [key, f] of this.fans) {
      if (seen.has(key)) continue;
      f.group.removeFromParent();
      f.mesh.geometry.dispose();
      this.fans.delete(key);
    }
    this.fanLast = 0;
  }

  /** Turn the fans' blades; true while one of them runs. */
  private stepFans(now: number): boolean {
    if (!this.fans.size) return false;
    const dt = this.fanLast ? Math.min(0.2, (now - this.fanLast) / 1000) : 0;
    this.fanLast = now;
    let turning = false;
    for (const f of this.fans.values()) {
      const fv = this.floorMap.get(f.floorId);
      if (!fv) continue;
      if (f.group.parent !== fv.group) fv.group.add(f.group);
      // hanging above cut walls they are left out like the lamps
      f.group.visible = !(this.wallMode === "cut" && f.y > Math.min(fv.floor.cut_height, fv.floor.height));
      // the blades speed up and coast down; put in reverse they run down and up the other way (#622)
      f.v = spinEase(f.v, f.speed, dt);
      // a fan just switched on turns from the next frame (this one has no time yet)
      if (f.speed !== 0) turning = true;
      if (f.v === 0) continue;
      turning = true;
      // up to about one turn a second at full speed
      f.group.rotation.y -= f.v * Math.PI * 2 * dt;
    }
    if (!turning) this.fanLast = 0;
    return turning;
  }

  /** Move the robots; true while one of them drives. */
  private stepRobots(now: number): boolean {
    if (!this.robots.size) return false;
    const dt = this.robotLast ? Math.min(0.2, (now - this.robotLast) / 1000) : 0;
    this.robotLast = now;
    let active = false;
    for (const r of this.robots.values()) {
      const fv = this.floorMap.get(r.info.floorId);
      if (!fv) continue;
      if (r.group.parent !== fv.group) fv.group.add(r.group);
      r.shade.material = fv.shadowMesh.material;
      r.shade.visible = fv.shadowMesh.visible;
      if (dt > 0) active = stepRobot(r.motion, r.info, dt) || active;
      else active ||= r.info.mode === "cleaning" || r.info.mode === "returning";
      r.group.position.set(r.motion.pos[0], 0, r.motion.pos[1]);
      r.group.rotation.y = r.motion.heading;
    }
    if (!active) this.robotLast = 0;
    return active;
  }

  /** Motion trail: a disc where motion was reported and ribbons between the spots in time order, fading with age. */
  /**
   * The motion trail (spots with their age) and, while travelling in time, the robots' ways through the rooms
   * they cleaned (green lines through the rooms' centres).
   */
  setTrail(spots: TrailSpot[], paths: { floorId: string; points: [number, number][] }[] = []): void {
    this.trailArgs = { spots, paths };
    this.drawTrail();
  }

  private drawTrail(): void {
    const { spots, paths } = this.trailArgs;
    const col = (age: number) => new Color(0.25 - 0.2 * age, 0.95 - 0.83 * age, 1 - 0.7 * age);
    const dark = new Color(0, 0, 0);
    const green = new Color(0.3, 1, 0.6);
    const y = 0.02;
    for (const fv of this.floors) {
      const buf = new GeoBuffer();
      for (const path of paths) {
        if (path.floorId !== fv.floor.id) continue;
        path.points.forEach(([x, z], i) => {
          const prev = path.points[i - 1];
          if (prev) {
            const len = Math.hypot(x - prev[0], z - prev[1]) || 1;
            const nx = (-(z - prev[1]) / len) * 0.1;
            const nz = ((x - prev[0]) / len) * 0.1;
            buf.tri([prev[0] + nx, y, prev[1] + nz], [x + nx, y, z + nz], [x - nx, y, z - nz], green, green, green);
            buf.tri([prev[0] + nx, y, prev[1] + nz], [x - nx, y, z - nz], [prev[0] - nx, y, prev[1] - nz], green, green, green);
          }
          for (let k = 0; k < 10; k++) {
            const a0 = (k / 10) * Math.PI * 2;
            const a1 = ((k + 1) / 10) * Math.PI * 2;
            buf.tri([x, y, z], [x + Math.cos(a1) * 0.35, y, z + Math.sin(a1) * 0.35], [x + Math.cos(a0) * 0.35, y, z + Math.sin(a0) * 0.35], green, dark, dark);
          }
        });
      }
      let prev: TrailSpot | null = null;
      for (const p of spots) {
        if (p.floorId !== fv.floor.id) continue;
        const c = col(p.age);
        if (prev) {
          const len = Math.hypot(p.x - prev.x, p.z - prev.z) || 1;
          const nx = (-(p.z - prev.z) / len) * 0.06;
          const nz = ((p.x - prev.x) / len) * 0.06;
          const c0 = col(prev.age);
          buf.tri([prev.x + nx, y, prev.z + nz], [p.x + nx, y, p.z + nz], [p.x - nx, y, p.z - nz], c0, c, c);
          buf.tri([prev.x + nx, y, prev.z + nz], [p.x - nx, y, p.z - nz], [prev.x - nx, y, prev.z - nz], c0, c, c0);
        }
        for (let i = 0; i < 12; i++) {
          const a0 = (i / 12) * Math.PI * 2;
          const a1 = ((i + 1) / 12) * Math.PI * 2;
          buf.tri([p.x, y, p.z], [p.x + Math.cos(a1) * 0.22, y, p.z + Math.sin(a1) * 0.22], [p.x + Math.cos(a0) * 0.22, y, p.z + Math.sin(a0) * 0.22], c, dark, dark);
        }
        prev = p;
      }
      // a due bin's cue: dashes on the ground to its kerb spot, an arrow head and a ring on the spot
      for (const cue of this.binCues) {
        if (cue.floorId !== fv.floor.id) continue;
        const c = new Color(cue.color);
        const [fx, fz] = cue.from;
        const [tx, tz] = cue.to;
        const len = Math.hypot(tx - fx, tz - fz) || 1;
        const ux = (tx - fx) / len;
        const uz = (tz - fz) / len;
        const w = 0.05;
        for (const [a, b] of cueDashes(cue.from, cue.to, cue.skip, 0.32)) {
          buf.tri([a[0] - uz * w, y, a[1] + ux * w], [b[0] - uz * w, y, b[1] + ux * w], [b[0] + uz * w, y, b[1] - ux * w], c, c, c);
          buf.tri([a[0] - uz * w, y, a[1] + ux * w], [b[0] + uz * w, y, b[1] - ux * w], [a[0] + uz * w, y, a[1] - ux * w], c, c, c);
        }
        if (len > cue.skip + 0.32) {
          const bx = tx - ux * 0.32;
          const bz = tz - uz * 0.32;
          buf.tri([bx - uz * 0.16, y, bz + ux * 0.16], [tx - ux * 0.02, y, tz - uz * 0.02], [bx + uz * 0.16, y, bz - ux * 0.16], c, c, c);
        }
        for (let i = 0; i < 16; i++) {
          const a0 = (i / 16) * Math.PI * 2;
          const a1 = ((i + 1) / 16) * Math.PI * 2;
          const r0 = 0.3;
          const r1 = 0.36;
          const p0: [number, number, number] = [tx + Math.cos(a0) * r0, y, tz + Math.sin(a0) * r0];
          const p1: [number, number, number] = [tx + Math.cos(a1) * r0, y, tz + Math.sin(a1) * r0];
          const q0: [number, number, number] = [tx + Math.cos(a0) * r1, y, tz + Math.sin(a0) * r1];
          const q1: [number, number, number] = [tx + Math.cos(a1) * r1, y, tz + Math.sin(a1) * r1];
          buf.tri(p0, q1, q0, c, c, c);
          buf.tri(p0, p1, q1, c, c, c);
        }
      }
      fv.trailMesh.geometry.dispose();
      fv.trailMesh.geometry = buf.geometry();
      fv.trailMesh.visible = buf.count > 0;
    }
    this.invalidate();
  }

  /** The current view (a copy), to come back to it later with flyTo. */
  getView(): OrbitView {
    return { ...this.controls.view, target: this.controls.view.target.clone() };
  }

  flyTo(view: OrbitView, duration = 900): void {
    this.controls.flyTo(view, duration);
  }

  private savedGoal: { id: string; goal: OrbitView } | null = null;

  /** The saved view one looks from (or flies to), by its id: until the camera goes anywhere else (#885). */
  get savedAt(): string | null {
    return this.savedGoal && stillFitted(this.savedGoal.goal, this.controls.goal) ? this.savedGoal.id : null;
  }

  /**
   * A saved view's camera (#620): the point it looks at counts from the floor shown (as a floor's start view), its
   * distance stands back on an upright screen as a start view does; one eased flight from where the camera is, and its
   * angle applies under the 3D lock (it was saved on purpose).
   */
  flySaved(view: StartView, duration = 1600, id: string | null = null): void {
    const base = this.floorBase(this.floorId);
    const cur = this.controls.view.target;
    const t = view.target ?? { x: cur.x, y: cur.y - base, z: cur.z };
    const radius = startViewRadius(view.radius, BASE_FOV, this.camera.aspect);
    this.controls.maxRadius = Math.max(this.controls.maxRadius, radius * 1.5);
    this.controls.flyTo({ target: new Vector3(t.x, t.y + base, t.z), radius, phi: view.phi, theta: view.theta }, duration, true);
    this.savedGoal = id ? { id, goal: this.controls.goal } : null;
    this.options.onSaved?.();
    this.invalidate();
  }

  /**
   * "Fly in from space" (#477): the camera waits high above the house, hidden behind a neon globe that turns to the
   * home's place (lat, lon) and dives in. Then the camera comes down onto the house (quickly after a tap that skipped
   * the globe). `done` is called when the globe is gone. False when it is already playing.
   */
  flyIn(lat: number, lon: number, done?: (skipped: boolean) => void): boolean {
    if (this.flyInLayer?.active || this.disposed) return false;
    const high = (v: OrbitView): OrbitView => ({ ...v, radius: Math.min(330, Math.max(90, v.radius * 6)), phi: 0.12, theta: v.theta - 1.1 });
    let home = this.getView();
    // a house that is still being built (or has not been moved) is fitted again when the camera comes down: its
    // views are fitted while the globe shows, and a fit leaves a camera that is not at the fitted view alone
    const refit = !this.fitted || stillFitted(this.fitted, home) || this.fitAll || this.fitBuilt;
    this.controls.flyTo(high(home), 0);
    this.invalidate();
    this.flyInLayer = new FlyInLayer(this.host, lat, lon, {
      dive: (fast) => {
        if (refit && this.floors.length) {
          this.fit(0);
          home = this.getView();
          this.controls.flyTo(high(home), 0);
        }
        this.controls.flyTo(home, fast ? 700 : 2600, true);
        this.invalidate();
      },
      done: (skipped) => {
        this.flyInLayer = null;
        done?.(skipped);
      },
    });
    return true;
  }

  get flyingIn(): boolean {
    return !!this.flyInLayer?.active;
  }
  private flyInLayer: FlyInLayer | null = null;

  /**
   * Look through a placed camera: the view moves to the camera's spot and along its direction (a wall
   * camera looks a little down, a dome straight down). False when the camera is not drawn in 3D.
   */
  lookThrough(entityId: string): boolean {
    const d = this.devices.find((m) => m.id === entityId && m.model);
    const fv = d && this.floorMap.get(d.floorId);
    if (!d || !fv) return false;
    const a = (d.rotation ?? 0) * DEG;
    const ceiling = d.model === "camera_ceiling";
    // tilt below the horizon; the orbit's polar angle then is 90 degrees minus the tilt (kept inside the orbit's limits)
    const tilt = Math.min(1.45, Math.max(0.22, (d.tilt ?? (ceiling ? 65 : 20)) * DEG));
    const y = fv.floor.elevation + fv.ty + (ceiling ? fv.floor.height - 0.1 : d.y);
    const dir = new Vector3(-Math.sin(a) * Math.cos(tilt), -Math.sin(tilt), Math.cos(a) * Math.cos(tilt));
    this.controls.flyTo({ target: new Vector3(d.x, y, d.z).addScaledVector(dir, 3.15), radius: 3, phi: Math.PI / 2 - tilt, theta: Math.atan2(Math.sin(a), -Math.cos(a)) }, 900, true);
    // and its field of view: a wall camera sees about 90 degrees across, the 3D view only 38 up and down (a dome sees all round: a wide view)
    this.fovTarget = lookFov(d.fov, ceiling, this.camera.aspect || 1);
    this.invalidate();
    return true;
  }

  /** Back from a look through a camera: the view's own field of view again. */
  endLook(): void {
    this.fovTarget = BASE_FOV;
    this.invalidate();
  }

  /** The field of view glides with the flight to and from a camera. */
  private stepFov(dt: number): boolean {
    const d = this.fovTarget - this.camera.fov;
    if (Math.abs(d) < 0.05) {
      if (d === 0) return false;
      this.camera.fov = this.fovTarget;
    } else this.camera.fov += d * (1 - Math.exp(-dt / 260));
    this.camera.updateProjectionMatrix();
    this.labelsDirty = true;
    return true;
  }

  /** Devices that went on and back off too quickly to see (a fast replay): they flash once. */
  flashDevices(ids: readonly string[]): void {
    const until = performance.now() + FLASH_MS;
    for (const id of ids) this.flashes.set(id, until);
    if (ids.length) this.invalidate();
  }

  /** Fly to a point of a floor (search) and let the device there flash. */
  focus(floorId: string, x: number, z: number, y: number, entityId: string | null, view?: { radius?: number; phi?: number; theta?: number }): void {
    const fv = this.floorMap.get(floorId);
    if (!fv) return;
    // an upright picture (a phone) shows less to the sides: step back until as much width is in view as on a square one (#493)
    const back = 1 / Math.min(1, Math.max(0.5, this.camera.aspect || 1));
    this.controls.flyTo({ target: new Vector3(x, fv.floor.elevation + fv.ty + y, z), radius: (view?.radius ?? 5.5) * back, phi: view?.phi ?? 0.78, ...(view?.theta !== undefined ? { theta: view.theta } : {}) }, 900);
    if (entityId) {
      this.flashes.set(entityId, performance.now() + 2400);
      const pin = this.host.querySelector<HTMLElement>(`.fp3d-dev[data-entity="${CSS.escape(entityId)}"]`);
      pin?.classList.add("fp3d-dev-found");
      setTimeout(() => pin?.classList.remove("fp3d-dev-found"), 2600);
    }
    this.invalidate();
  }

  private render(now: number): void {
    this.frame = 0;
    if (this.disposed || this.contextLost) return;
    // a new look's shaders still compile: the last frame stays (the next one is asked for when they are ready)
    if (this.warming || this.held) return;
    // a new home with none of its floors built yet: nothing to draw (the first one built asks for a frame)
    if (!this.floors.length && this.pendingFloors.size) return;
    // a home's other floors are still being built: the picture of the first ones stays meanwhile, unless somebody turns
    // it (each frame in between only holds the building up; the last floor asks for one)
    if (this.pendingFloors.size && this.drawnFor === this.building && this.controls.still && this.lastWake < this.drawnAt && now - this.drawnAt < 1500) return;
    const dt = this.lastFrame ? Math.min(100, now - this.lastFrame) : 16;
    let orbiting = false;
    if (this.orbitSpeed && !this.controls.active) {
      if (this.orbitLast) this.controls.view.theta += (this.orbitSpeed * Math.min(100, now - this.orbitLast)) / 1000;
      this.orbitLast = now;
      orbiting = true;
    } else this.orbitLast = 0;
    const lensMoving = this.stepLens(now);
    const cameraMoving = this.controls.update(now) || lensMoving;
    // the view moves under a mouse that rests: what it rested on may be gone from there (#918)
    if (cameraMoving && this.hoverEntity && this.hoverSpot) this.onHover(...this.hoverSpot);
    if (cameraMoving) this.turned();
    this.watchSlow(now, cameraMoving || this.controls.busy);
    const zoomMoving = this.stepZoom(dt);
    // this view's palette for whatever the frame models (several views on a page, #436)
    this.usePalette();
    const floorsMoving = this.stepFloors(dt) || this.stepFov(dt);
    this.stepFloorLevels();
    const focusMoving = this.stepFocus(now);
    // reduced motion (or a hidden page): fan heads stand, puddles do not ripple, no bursts or pulsing rings (#622)
    const reduced = document.hidden || !!this.motionQuery?.matches;
    const live = this.live.step(now, this.floorMap, this.wallMode === "cut", this.hiddenItems, reduced);
    const own = this.models.layer?.step(now, this.floorMap as never, this.wallMode === "cut", this.hiddenItems, reduced);
    live.moving ||= !!own?.moving;
    live.turning ||= !!own?.turning;
    const openingsMoving = this.stepOpenings(dt) || this.stepFridges(dt) || live.moving;
    let flashing = false;
    if (this.flashes.size) {
      // only the floors with a flashing lamp are recoloured (an expired flash needs one last pass)
      const touched = new Set<string>();
      for (const [id, until] of this.flashes) {
        const floorId = this.deviceFloor.get(id);
        if (floorId) touched.add(floorId);
        if (until <= now) this.flashes.delete(id);
      }
      flashing = this.flashes.size > 0;
      for (const fv of this.floors) if (touched.has(fv.floor.id)) this.buildLamps(fv);
    }
    const flatMoving = this.fadeFlat(dt);
    const roofMoving = this.placeRoof(dt) || flatMoving;
    const cablesMoving = this.stepCables(dt);
    const robotsMoving = this.stepRobots(now);
    if (this.savedGoal && !this.savedAt) {
      this.savedGoal = null;
      this.options.onSaved?.();
    }
    // the small live effects ride on the fans' slow frames (and the tablet level's shared ones, #622)
    const extraMoving = !!this.fxExtra?.step(now, this.floorMap, this.wallMode === "cut", reduced);
    const fxMoving = !!this.fx?.step(now, this.floorMap, this.wallMode === "cut", reduced) || extraMoving;
    const fansTurning = this.stepFans(now) || live.turning || fxMoving;
    const weatherMoving = this.stepWeather(now);
    // festive roof (#594): its fade and, but for the tablet level and reduced motion, a slow twinkle
    const still = this.lowQuality || document.hidden || !!this.motionQuery?.matches;
    // (nobody touched the view for a while: the bulbs glow steadily, and nothing is drawn)
    const festive = this.festive.active ? this.festive.step(dt, now, this.nightFactor(), this.roofO / ROOF_OPACITY, !still && performance.now() - this.lastWake < TWINKLE_REST_MS, this.lowQuality, this.renderer.getPixelRatio()) : { moving: false, twinkling: false };
    // underfloor heating (#664): it warms up and cools down over a moment, then lies still and draws nothing more
    const warming = !!this.warmth?.step(dt, this.floors, this.floorHeat, this.shownBase() === "neon" && !this.shownNatural(), still);
    const moving = cameraMoving || floorsMoving || openingsMoving || flashing || roofMoving || zoomMoving || warming || focusMoving || cablesMoving;
    const busy: string[] = [];
    // a finger or the mouse turning the view draws frames too, though no inertia runs yet
    if (cameraMoving || this.controls.busy) busy.push("camera");
    if (floorsMoving) busy.push("floors");
    if (openingsMoving) busy.push("openings");
    if (flashing) busy.push("flash");
    if (warming) busy.push("warm");
    if (roofMoving) busy.push("roof");
    if (this.flowActive) busy.push("flow");
    if (this.soundActive) busy.push("sound");
    if (this.poolActive) busy.push("pool");
    if (this.solarActive) busy.push("solar");
    if (this.effectTick) busy.push("effect");
    if (robotsMoving) busy.push("robot");
    if (fansTurning) busy.push("fan");
    if (orbiting) busy.push("orbit");
    if (festive.moving || festive.twinkling) busy.push("festive");
    if (this.tintTick) busy.push("tint");
    this.effectTick = this.tintTick = false;
    this.lastFrame = moving ? now : 0;
    this.flowTime.value = this.flowSeconds();
    if (this.soundActive) this.animateSound(now);
    this.updateWalls();
    this.updateRackDetail();
    if (this.projections.active) this.updateProjections();
    if (this.sunStale) this.drawSunFx();
    // the house's shadow belongs to the whole house; a house of one floor is whole with that floor shown, as a card shows it
    this.sunFx.showShadow(shadowWanted(this.floorId, this.building?.floors.length ?? 0, this.shadowSig));
    // roof, facade and floor patterns (#635, their lazy chunk): laid on new floors and roofs, in this look's way
    const laid = this.surfaceFx?.dress(this.lowQuality ? null : this.building, this.floors, this.roof?.parts ?? [], this.shownBase() === "blueprint" ? 0 : this.shownBase() === "neon" && !this.shownNatural() ? 1 : 2);
    if (laid?.length) this.showWarm(laid);
    // the realistic look: lit twins for new surfaces; the tablet level redraws its shadows only when more than the camera moved
    if (this.realism.active) this.realism.realize(this.scene, !!this.realPlan(), this.renderer, floorsMoving || openingsMoving || roofMoving || robotsMoving || fansTurning);
    this.editHook?.ready();
    // the items' glass (#612): split anew only where a geometry changed
    // (while only the camera moves nothing new comes: a look now and then is enough)
    const turnOnly = (cameraMoving || this.controls.busy) && !floorsMoving && !openingsMoving && !roofMoving;
    if (!turnOnly || ++this.glassTurn % 8 === 0) for (const fv of this.floors) this.syncGlass(fv);
    // lamp glows keep a visible size when zoomed out (#89): one number per floor material, no rebuild
    const halo = haloSize(this.controls.view.radius, this.size.h);
    for (const fv of this.floors) fv.materials.halos.size = halo;
    // behind an open room the sky becomes as quiet as the house
    const quiet = this.focus3d.shared.uFocus.value;
    if (quiet !== this.quietClear) {
      this.quietClear = quiet;
      const h = this.focus3d.shared.uFHaze.value;
      this.renderer.setClearColor(this.quietColour.setRGB(h.x, h.y, h.z, SRGBColorSpace), quiet * 0.92);
    }
    this.sharpen(now, cameraMoving);
    this.depthStart();
    this.renderer.render(this.scene, this.camera);
    this.drawnFor = this.building;
    this.drawnAt = now;
    this.rest?.drawn();
    this.disposeRetired();
    // labels are placed only when the view or something on it moved (style writes cost layout)
    const turned = this.viewChanged();
    if (turned || floorsMoving || (robotsMoving && !this.houseView) || this.labelsDirty) {
      this.labelsDirty = false;
      this.updateLabels();
    }
    this.editHook?.drawn();
    // the real sky turns with the camera only (#476): not on every label change
    if (turned) this.sky.viewChanged();
    // everything that keeps drawing (also the energy flow, effects, robots) shows in the frame rate
    this.reportStats(now, busy);
    if (moving) this.invalidate(true);
    // the wall at rest: what only decorates stands still (#815)
    if (this.rest?.settled) return;
    // tablet level: something new began to move (music, a robot, the energy flow …) – it shows for a while
    const decorNow = this.flowActive || this.solarActive || this.soundActive || this.poolActive || robotsMoving || fansTurning || this.effectFloors.size > 0;
    if (decorNow && !this.decorWas) this.lastWake = now;
    this.decorWas = decorNow;
    // colour effects: a few steps per second are enough and keep the tablet idle in between
    const effectMs = this.effectFloors.size ? this.decor(this.lowQuality ? 2 * EFFECT_MS : EFFECT_MS) : null;
    if (effectMs !== null && !this.effectTimer && !document.hidden) {
      const ms = effectMs;
      this.effectTimer = setTimeout(() => {
        this.effectTimer = undefined;
        this.effectTime += ms / 1000;
        this.effectTick = true;
        for (const fv of this.floors) {
          if (fv.o < 0.02 || !this.effectFloors.has(fv.floor.id)) continue;
          this.buildLamps(fv);
          this.buildGlow(fv);
        }
        // tablet level: a decorative frame that comes anyway shows the step as well
        if (!this.decorTimer) this.invalidate();
      }, ms);
    }
    if (!moving && orbiting && !this.orbitTimer) {
      // the screensaver turn: about 30 frames per second, 15 on the tablet level
      this.orbitTimer = setTimeout(() => {
        this.orbitTimer = undefined;
        this.invalidate();
      }, this.lowQuality ? 66 : 33);
    }
    if (!moving && weatherMoving && !this.weatherTimer) {
      // falling rain or snow: about 30 frames per second
      this.weatherTimer = setTimeout(() => {
        this.weatherTimer = undefined;
        this.invalidate();
      }, 33);
    }
    if (!moving && (festive.twinkling || festive.moving) && !this.festiveTimer) {
      // fairy lights swell slowly: a few frames a second are enough, and a fade gets by with some more
      this.festiveTimer = setTimeout(() => {
        this.festiveTimer = undefined;
        this.invalidate();
      }, festive.moving ? 66 : 250);
    }
    const flowing = this.flowActive || this.solarActive || this.soundActive || this.poolActive;
    if (this.lowQuality) {
      // tablet level: every decorative animation shares one frame about 5 times a second (12 while fan blades turn,
      // fewer would make them seem to stand or turn back) and rests 30 s after the last touch
      const ms = robotsMoving || flowing || fansTurning ? this.decor(fansTurning ? 83 : 0, fansTurning ? 83 : undefined) : null;
      if (!moving && ms !== null && !this.decorTimer) {
        this.decorTimer = setTimeout(() => {
          this.decorTimer = undefined;
          this.invalidate();
        }, ms);
      }
      return;
    }
    if (!moving && robotsMoving && !this.robotTimer) {
      // a driving robot: about 30 frames per second
      this.robotTimer = setTimeout(() => {
        this.robotTimer = undefined;
        this.invalidate();
      }, 33);
    }
    if (!moving && fansTurning && !this.fanTimer) {
      // turning blades: about 20 frames per second are enough (they blur anyway)
      this.fanTimer = setTimeout(() => {
        this.fanTimer = undefined;
        this.invalidate();
      }, 50);
    }
    if (!moving && flowing && !this.flowTimer) {
      // only the energy flow (or the living modules) moves: about 30 frames per second are enough
      this.flowTimer = setTimeout(() => {
        this.flowTimer = undefined;
        this.invalidate();
      }, FLOW_FRAME_MS);
    }
  }

  /**
   * Walls facing the camera: in the tall view they turn into glass (rooms stay whole, doors and windows
   * stay visible); in the cut view every wall is cut at the cut height.
   */
  private updateWalls(): void {
    const cam = this.camera.position;
    const t = this.controls.view.target;
    const dx = cam.x - t.x;
    const dz = cam.z - t.z;
    const l = Math.hypot(dx, dz) || 1;
    const facing = (n: Vec2) => (n[0] * dx) / l + (n[1] * dz) / l >= 0.25;
    // a dormer's front and cheeks by the same rule as the outer walls (#645)
    if (this.roof) this.roof.cheekMask.glass.value = this.wallMode === "cut" ? 0 : this.roof.cheekDirs.reduce((m, n, b) => m | (facing(n) ? 1 << b : 0), 0);
    for (const fv of this.floors) {
      // in the editor a room's interior walls turn into glass as well; else the focus cuts what covers the room (#806),
      // and its far walls stand solid in its light
      const inRoom = this.furnish && this.roomId !== null && fv.floor.rooms.some((r) => r.id === this.roomId);
      const cut = this.wallMode === "cut";
      let glass = 0;
      fv.geo.buckets.forEach((normal, b) => {
        if (!cut && (normal ? facing(normal) : inRoom)) glass |= 1 << b;
      });
      // an open room's walls stand solid behind it or go; none is a pale pane before it (#831)
      const open = this.focusRoom;
      if (open?.floorId === fv.floor.id && this.focus3d.on) open.ground.walls.forEach((w, i) => {
        if (!(open.front & (1 << i))) glass &= ~(1 << fv.geo.wallBuckets[w.index]!);
      });
      const hangs = cut && this.furnish ? fv.geo.buckets.reduce((m, normal, b) => (normal && facing(normal) ? m : m | (1 << (HANGS_ON + b))), 0) : 0;
      fv.mask.standing.value = cut ? hangs : fv.floor.id === this.floorId ? 0xffff | NO_UPSTAIRS : 0xffff;
      fv.mask.glass.value = glass | (this.furnish ? ALL_THERE : 0);
      fv.glassWalls.visible = glass !== 0 || fv.faint;
    }
  }

  /** True when the camera view differs from the last frame's. */
  private viewChanged(): boolean {
    // the camera as it was drawn: the editor may have turned the view since, for the next frame (its names stood wrong then)
    const { position: p, quaternion: q } = this.camera;
    const k = this.viewKey;
    if (k[0] === p.x && k[1] === p.y && k[2] === p.z && k[3] === q.x && k[4] === q.y && k[5] === q.z) return false;
    k[0] = p.x;
    k[1] = p.y;
    k[2] = p.z;
    k[3] = q.x;
    k[4] = q.y;
    k[5] = q.z;
    return true;
  }

  /** Move a label (null hides it); transform and hidden are only written when they changed. */
  private place(el: HTMLElement, transform: string | null): void {
    const hidden = transform === null;
    if (el.hidden !== hidden) el.hidden = hidden;
    if (transform !== null && this.placed.get(el) !== transform) {
      this.placed.set(el, transform);
      moveLabel(el, this.labels, transform);
    }
  }

  private updateLabels(): void {
    const { w, h } = this.size;
    const v = new Vector3();
    const house = this.houseView;
    const placed: { fv: FloorView; left: number; y: number; h: number }[] = [];
    for (const fv of this.floors) {
      const box = fv.bbox;
      if (!(house && fv.o > 0.5 && box)) {
        this.place(fv.label, null);
        continue;
      }
      // left of the leftmost corner of the floor's bounding box, at half the cut height;
      // right of the rightmost one when the floor pictures take that space
      let best: { x: number; y: number } | null = null;
      let right: { x: number; y: number } | null = null;
      const y = fv.floor.elevation + fv.y + fv.floor.cut_height * 0.5;
      for (const x of [box.x0, box.x1]) {
        for (const z of [box.z0, box.z1]) {
          v.set(x, y, z).project(this.camera);
          const sx = ((v.x + 1) / 2) * w;
          const sy = ((1 - v.y) / 2) * h;
          if (!best || sx < best.x) best = { x: sx, y: sy };
          if (!right || sx > right.x) right = { x: sx, y: sy };
        }
      }
      if (fv.label.hidden) fv.label.hidden = false;
      fv.labelSize ??= { w: fv.label.offsetWidth, h: fv.label.offsetHeight };
      // a layout that leaves these names out (display: none): nothing to place until they are back (labelWatch)
      if (fv.labelSize.w === 0 && this.labelWatch) continue;
      const lw = fv.labelSize.w;
      const minLeft = 8 + this.labelInset;
      let left = best!.x - lw - 14;
      let py = best!.y;
      if (left < minLeft && this.labelInset) {
        left = right!.x + 14;
        py = right!.y;
      }
      placed.push({ fv, left: Math.max(minLeft, Math.min(w - lw - 8, left)), y: py, h: fv.labelSize.h });
    }
    // top floor first; each lower label keeps below the one above so labels never cover each other
    placed.sort((a, b) => b.fv.rank - a.fv.rank);
    for (let i = 1; i < placed.length; i++) {
      const above = placed[i - 1];
      placed[i].y = Math.max(placed[i].y, above.y + (above.h + placed[i].h) / 2 + 8);
    }
    for (const p of placed) this.place(p.fv.label, `translate(${p.left}px, ${p.y}px) translate(0, -50%)`);
    if (this.anchorCb) {
      // every anchor rides with its floor (pulled apart or stacked); the plants' holograms show in the house
      // view only, a device's also on its own floor
      this.anchors.forEach((a, i) => {
        const fv = this.floorMap.get(a.floorId);
        // an opened room shows the device cards of that room only; "floor" cards stay out of the house view (#226, #235)
        if ((this.roomId !== null && a.room !== this.roomId) || (a.views === "floor" && this.floorId === null)) {
          this.anchorCb!(i, 0, 0, false, 1);
          return;
        }
        // a single floor is the house view as well (#255)
        if (this.floorId !== null && this.floors.length > 1 && (a.views === "house" || a.floorId !== this.floorId)) {
          this.anchorCb!(i, 0, 0, false, 1);
          return;
        }
        // the roof lifts and fades when the camera comes close: an anchor on it rides up with it
        // (in a floor view the roof is gone: its cards stay where the roof would be, #193)
        const p = new Vector3(a.p[0], a.p[1] + (fv?.y ?? 0) + (a.roof && (this.floorId === null || this.floors.length <= 1) ? this.roofLift() : 0), a.p[2]);
        // on a cable beside another one: where that one lies now
        if (a.lane && this.cables) (p.x += a.lane[0] * this.cables.lane[0]), (p.z += a.lane[1] * this.cables.lane[1]);
        const dist = this.camera.position.distanceTo(p);
        // a small card that only shows close up (a waste bin's): hidden while the camera is farther away
        if (a.near !== undefined && dist > a.near) {
          this.anchorCb!(i, 0, 0, false, 1);
          return;
        }
        v.copy(p).project(this.camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3;
        // a fixed size in the world: it grows when the camera comes close and shrinks when it moves away
        const scale = Math.min(1.6, Math.max(0.25, 15 / Math.max(1, dist))) * a.size;
        // from afar the watts of a device are a smudge on the house: they show from where they can be read (12 px, #807)
        if (a.calm && scale < CARD_READABLE && this.roomId === null) {
          this.anchorCb!(i, 0, 0, false, 1);
          return;
        }
        this.anchorCb!(i, ((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h, !off, scale);
      });
    }
    const quiet = this.updateDevicePins(w, h);
    const names: { pin: HTMLElement; box: LabelBox; room: Room }[] = [];
    for (const fv of this.floors) {
      // in the house view, room labels would pile up between the floors; in a room its panel names it;
      // floors stacked below an opened floor carry no labels
      const hide = fv.to < 0.99 || fv.o < 0.9 || house || this.roomId !== null || this.otherFloor(fv);
      const y = fv.floor.elevation + fv.y + 0.05;
      for (const rp of fv.roomPins) {
        if (hide) {
          this.place(rp.pin, null);
          continue;
        }
        v.set(rp.cx, y, rp.cz).project(this.camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
        if (off) this.place(rp.pin, null);
        else names.push({ pin: rp.pin, box: { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, w: 0, h: 0, rank: roomRank(rp.room) }, room: rp.room });
      }
    }
    // the pins' real size (a phone's pins are larger, #341): measured once per text, all in one layout read
    const fresh = names.filter((n) => !this.pinSizes.has(n.pin));
    for (const n of fresh) n.pin.hidden = false;
    for (const n of fresh) this.pinSizes.set(n.pin, { w: n.pin.offsetWidth, h: n.pin.offsetHeight });
    for (const n of names) {
      const s = this.pinSizes.get(n.pin)!;
      Object.assign(n.box, s.w ? s : pinSize(n.room.name || "–", this.roomInfo.get(n.room.id)));
    }
    this.placeSpot(w, h);
    this.updateQuiet(quiet, names, w, h);
    this.placeAsked(w, h);
    // names that would sit on each other: the smaller room's gives way until zooming in makes room (#263)
    const keep = clearLabels(names.map((n) => n.box));
    names.forEach((n, i) => this.place(n.pin, keep[i] ? `translate(${n.box.x}px, ${n.box.y}px) translate(-50%, -50%)` : null));
  }

  /** The thing somebody asked to see (#806): a ring and its name; the other marks step aside. */
  private readonly spot: SpotMark;
  mark(thing: SpotThing | null): void {
    this.spot.show(thing);
  }

  private placeSpot(w: number, h: number): void {
    const t = this.spot.thing;
    if (!t) return;
    const fv = this.floorMap.get(t.floorId);
    if (!fv || (this.floorId !== null && this.floorId !== t.floorId)) return this.spot.place(null);
    const v = new Vector3(t.x, fv.floor.elevation + fv.y + t.y, t.z).project(this.camera);
    const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
    this.spot.place(v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 ? null : { x, y }, y + 110 > this.part.y + this.part.h);
  }

  /** Room names show (the style hides them, so their pins are placed all the same). */
  namesOn = true;
  /** Icons, names and numbers of a floor with many devices (#756): a chunk of its own, which the view brings when a home has one. */
  quiet: QuietLayer | null = null;

  private updateQuiet(pins: QuietEl[], names: { pin: HTMLElement; box: LabelBox; room: Room }[], w: number, h: number): void {
    const fv = this.floors.find((f) => f.to >= 0.99 && !this.otherFloor(f));
    if (!this.quiet) for (const p of pins) this.place(p.el, null);
    this.quiet?.pass(pins, names, fv && pins.length ? fv.roomPins : [], {
      open: this.roomId,
      names: this.namesOn,
      at: (x, z) => {
        const v = new Vector3(x, fv!.floor.elevation + fv!.y + 0.05, z).project(this.camera);
        return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, off: v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 };
      },
      place: (el, to) => this.place(el, to),
      add: (el) => this.labels.append(el),
      tap: (room) => this.options.onRoomTap?.(fv!.floor.id, room),
    });
  }

  /** A floor other than the opened one (shown below it when floors are stacked). */
  private otherFloor(fv: FloorView): boolean {
    return this.floorId !== null && fv.floor.id !== this.floorId;
  }

  /** The open room shows its line-up (#802); while furnishing every device keeps its pin to grab it by. */
  private get inRoom(): boolean {
    return this.roomId !== null && !this.furnish;
  }

  /** Every device of the open room shows, the quiet ones too. */
  private roomAll = false;
  setRoomAll(on: boolean): void {
    if (on === this.roomAll) return;
    this.roomAll = on;
    this.pinsAgain();
  }

  /** Gives the open room's icons their places (room-pins.ts); null: not loaded yet. */
  roomPlacer: ((pins: RoomPin[], had: RoomPlaces) => RoomPlaces) | null = null;

  /** Something else lies over the stage now, or a card has moved: the open room's icons look for their places again. */
  pinsAgain(): void {
    this.labelsDirty = true;
    this.invalidate();
  }

  private shows(d: DeviceMarker): boolean {
    if (!this.inRoom || d.zone === undefined) return d.pin !== false;
    return d.zone === this.roomId && d.matter !== undefined && (d.matter > 0 || this.roomAll);
  }

  /** Where the open room's icons stood, from their devices. */
  private roomPlaces: RoomPlaces = new Map();

  private placeRoom(open: { el: HTMLElement; pin: RoomPin }[]): void {
    if (!open.length) {
      this.iconPx = 0;
      this.roomPlaces = new Map();
      return;
    }
    const had = this.roomPlaces;
    this.roomPlaces = this.roomPlacer?.(open.map((o) => o.pin), had) ?? new Map();
    for (const { el, pin } of open) {
      const at = this.roomPlaces.get(pin.key);
      if (!at) {
        this.place(el, null);
        continue;
      }
      const mode = at.word ? "full" : "icon";
      if (this.pinMode.get(el) !== mode) {
        this.pinMode.set(el, mode);
        el.classList.toggle("fp3d-dev-full", at.word);
        el.classList.remove("fp3d-dev-dim");
      }
      // a step to another place is a short glide, the house's own movement is followed at once
      const old = had.get(pin.key);
      if (old && Math.hypot(at.dx - old.dx, at.dy - old.dy) > 12) {
        const box = el.parentElement!;
        box.classList.add("fp3d-dev-ease");
        setTimeout(() => box.classList.remove("fp3d-dev-ease"), 200);
      }
      this.place(el, `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`);
    }
  }

  /** Places people and icons; hands back the icons of floors with many devices, which go by what else is there (#756). */
  private updateDevicePins(w: number, h0: number): QuietEl[] {
    const v = new Vector3();
    const house = this.houseView;
    for (const p of this.persons) {
      const pin = this.personPins.get(p.id);
      const fv = this.floorMap.get(p.floorId);
      const fig = this.figures.get(p.id);
      if (!pin) continue;
      if (!fv || house || fv.to < 0.99 || fv.o < 0.9 || this.otherFloor(fv)) {
        this.place(pin, null);
        if (fig?.visible) {
          fig.visible = false;
          this.invalidate();
        }
        continue;
      }
      // glide to the room (about a second), jump when the floor changes
      let at = this.personAt.get(p.id);
      if (!at || at.floorId !== p.floorId) at = { floorId: p.floorId, x: p.x, z: p.z };
      else {
        const dx = p.x - at.x;
        const dz = p.z - at.z;
        if (Math.hypot(dx, dz) > 0.02) {
          at = { floorId: p.floorId, x: at.x + dx * 0.12, z: at.z + dz * 0.12 };
          this.labelsDirty = true;
          this.invalidate();
        } else at = { floorId: p.floorId, x: p.x, z: p.z };
      }
      this.personAt.set(p.id, at);
      const base = fv.floor.elevation + fv.y;
      if (fig) {
        // the figure faces the camera (turns around its own vertical axis only); labels are placed after a frame,
        // so a figure that appears or moves asks for one more
        const turn = Math.atan2(this.camera.position.x - at.x, this.camera.position.z - at.z);
        if (!fig.visible || fig.position.x !== at.x || fig.position.y !== base || fig.position.z !== at.z || fig.rotation.y !== turn) {
          fig.visible = true;
          fig.position.set(at.x, base, at.z);
          fig.rotation.y = turn;
          this.invalidate();
        }
      }
      v.set(at.x, base + (fig ? 1.85 : 0.9), at.z).project(this.camera);
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
      this.place(pin, off ? null : `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h0}px) translate(-50%, -50%)`);
    }
    const quiet: QuietEl[] = [];
    const open: { el: HTMLElement; pin: RoomPin }[] = [];
    for (const d of this.devices) {
      const shown = this.devicePins.get(d.id);
      if (!shown) continue;
      const pin = shown.el;
      const fv = this.floorMap.get(d.floorId);
      // device markers belong to the floor and room views; the house view only shows floor labels –
      // except what a camera detects right now and (household feature) a bin that goes out or post in the box: those
      // are worth a pin on the whole house too
      const alert = d.id.startsWith("detect:") || (d.id.startsWith("hh:") && d.active) || !!d.health;
      if (!fv || (house && !alert) || fv.to < 0.99 || fv.o < 0.9 || !this.shows(d) || this.otherFloor(fv)) {
        this.place(pin, null);
        continue;
      }
      // a robot's word goes where it drives (#882)
      const bot = this.robots.get(d.furnitureId!);
      const [x0, z0] = bot && bot.info.floorId === d.floorId ? bot.motion.pos : [d.x, d.z];
      v.set(x0, fv.floor.elevation + fv.y + d.y, z0).project(this.camera);
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
      if (off) {
        this.place(pin, null);
        continue;
      }
      if (this.inRoom && d.matter !== undefined) {
        const h = (this.iconPx ||= pin.offsetHeight) || 38;
        const wide = (s: string) => (s ? textWidth(s, `600 12px ${BODY_FONT}`) * (h / 34) + 12 : 0);
        open.push({ el: pin, pin: { key: d.id, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h0, w: h + wide(d.text) + wide(shown.watt), h, rank: d.matter } });
        continue;
      }
      const mode = this.roomId === null || this.inRoom ? (d.full ? "full" : "") : d.roomId === this.roomId ? "full" : "dim";
      if (this.pinMode.get(pin) !== mode) {
        this.pinMode.set(pin, mode);
        pin.classList.toggle("fp3d-dev-full", mode === "full");
        pin.classList.toggle("fp3d-dev-dim", mode === "dim");
      }
      const x = ((v.x + 1) / 2) * w;
      const y = ((1 - v.y) / 2) * h0;
      const text = (mode === "full" ? d.text : "") + shown.watt;
      const q = d.busy !== undefined && !this.furnish ? { el: pin, x, y, text, busy: d.busy, room: d.roomId } : null;
      if (q) quiet.push(q);
      if (q) continue;
      this.place(pin, `translate(${x}px, ${y}px) translate(-50%, -50%)`);
    }
    this.placeRoom(open);
    return quiet;
  }

  /**
   * "Auto": a device that turns the view at under 25 frames a second gets a lighter picture, and keeps it (pace.ts).
   * Measured from this frame to the moment the browser could draw the next one; no frame is drawn for it.
   */
  private watchSlow(now: number, turning: boolean): void {
    const w = this.slowWatch;
    if (!turning || this.busy() || now - (w?.since ?? this.builtAt) < SLOW_WARMUP_MS) return;
    requestAnimationFrame((next) => {
      if (this.disposed) return;
      this.turnPixels.frame(next - now, next);
      if (!w || this.slowWatch !== w) return;
      // measured again with the pixels that are left
      if (this.turnPixels.trying) return void (w.ms = []);
      // a pause (a long task, the tab in the background) is not a frame
      if (next - now < 1000) w.ms.push(next - now);
      if (slowFrames(w.ms)) this.goLighter(next);
      else if (w.ms.length >= SLOW_SAMPLES) this.slowWatch = null;
    });
  }

  /** Fewer pixels while the view turns, where that makes it smoother (pace.ts TurnPixels); all of them once it stands. */
  private sharpen(now: number, turning: boolean): void {
    if (turning) this.movedAt = now;
    const ratio = this.fullRatio * this.turnPixels.factor(now - this.movedAt < SHARP_AGAIN_MS);
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 0.01) this.renderer.setPixelRatio(ratio);
    if (ratio >= this.fullRatio) return;
    clearTimeout(this.sharpTimer);
    this.sharpTimer = setTimeout(() => !this.disposed && this.invalidate(true), SHARP_AGAIN_MS + 10);
  }

  private goLighter(now: number): void {
    const step = nextSlowStep(slowNow(), this.fullRatio, this.turnPixels.useless);
    keepSlow(step);
    this.slowWatch = null;
    if (step === 1) {
      // fewer pixels first: it is measured again with them
      this.fullRatio = SLOW_RATIO;
      this.renderer.setPixelRatio(SLOW_RATIO);
      this.slowWatch = { since: now, ms: [] };
      return this.resize();
    }
    this.setQuality("auto");
    // the view around it paces its own work by the level
    this.options.onLevel?.(this.lowQuality);
  }

  private reportStats(now: number, busy: string[]): void {
    if (!this.statsOn || !this.options.onStats) return;
    const moving = busy.length > 0;
    if (!this.fpsStart) this.fpsStart = now;
    if (this.lastStatsFrame && moving) this.worstFrame = Math.max(this.worstFrame, now - this.lastStatsFrame);
    this.lastStatsFrame = moving ? now : 0;
    this.fpsFrames++;
    const elapsed = now - this.fpsStart;
    if (elapsed > 500 || !moving) {
      const info = this.renderer.info.render;
      this.options.onStats({
        fps: moving ? Math.round((this.fpsFrames * 1000) / elapsed) : 0,
        busy,
        worstMs: Math.round(this.worstFrame),
        calls: info.calls,
        triangles: info.triangles,
        low: this.lowQuality,
        pixelRatio: this.renderer.getPixelRatio(),
        gpu: (this.gpuName ??= gpuNameOf(this.renderer)),
      });
      this.fpsFrames = 0;
      this.fpsStart = now;
      this.worstFrame = 0;
    }
  }
}

/** How large the ring round a device's label is (px); null: an icon has the usual one. */
export const ringSize = (w: number, h: number): { w: number; h: number } | null => (w > h * 1.4 ? { w: w + 16, h: h + 16 } : null);

/** The GPU's name as WebGL tells it (unmasked where the browser allows), or null. */
function gpuNameOf(renderer: WebGLRenderer): string | null {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return typeof name === "string" ? name : null;
  } catch {
    return null;
  }
}

let gpuLess: boolean | null = null;
/** Whether the browser draws 3D with the processor alone; asked once, with a canvas of its own. */
function noGpu(): boolean {
  if (gpuLess !== null) return gpuLess;
  gpuLess = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    gpuLess = softwareGpu(gl && String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // no WebGL at all: the viewer says so itself
  }
  return gpuLess;
}

/** Pattern atlas: 3 × 2 tiles of 1 m each (wood, oak, tiles / carpet, stone, concrete), faint cyan lines. */
function makePatternTexture(): CanvasTexture {
  const T = 256;
  const canvas = document.createElement("canvas");
  canvas.width = T * 3;
  canvas.height = T * 2;
  const ctx = canvas.getContext("2d")!;
  const line = (x0: number, y0: number, x1: number, y1: number, alpha: number) => {
    ctx.strokeStyle = `rgba(55,224,255,${alpha})`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  ctx.lineWidth = 1.5;
  const tile = (col: number, row: number, draw: (ox: number, oy: number) => void) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(col * T, row * T, T, T);
    ctx.clip();
    draw(col * T, row * T);
    ctx.restore();
  };
  // wood: planks 0.2 m wide along x with staggered joints
  tile(0, 0, (ox, oy) => {
    for (let i = 0; i < 5; i++) {
      const y = oy + (i * T) / 5 + 0.75;
      line(ox, y, ox + T, y, 0.09);
      const j = ox + ((i * 0.37) % 1) * T;
      line(j, y, j, y + T / 5, 0.07);
    }
  });
  // oak: narrower planks along z
  tile(1, 0, (ox, oy) => {
    for (let i = 0; i < 7; i++) {
      const x = ox + (i * T) / 7 + 0.75;
      line(x, oy, x, oy + T, 0.08);
      const j = oy + ((i * 0.53) % 1) * T;
      line(x, j, x + T / 7, j, 0.06);
    }
  });
  // tiles: 0.25 m grid
  tile(2, 0, (ox, oy) => {
    for (let i = 0; i < 4; i++) {
      const p = (i * T) / 4 + 0.75;
      line(ox + p, oy, ox + p, oy + T, 0.1);
      line(ox, oy + p, ox + T, oy + p, 0.1);
    }
  });
  // carpet: plain (also used for slab sides)
  // stone: 0.5 m slabs in a running bond
  tile(1, 1, (ox, oy) => {
    for (let r = 0; r < 2; r++) {
      const y = oy + (r * T) / 2 + 0.75;
      line(ox, y, ox + T, y, 0.09);
      const shift = r ? T / 4 : 0;
      for (const x of [shift, shift + T / 2]) line(ox + x + 0.75, y, ox + x + 0.75, y + T / 2, 0.09);
    }
  });
  // concrete: 1 m grid and a faint speckle
  tile(2, 1, (ox, oy) => {
    line(ox + 0.75, oy, ox + 0.75, oy + T, 0.08);
    line(ox, oy + 0.75, ox + T, oy + 0.75, 0.08);
    ctx.fillStyle = "rgba(55,224,255,0.05)";
    for (let i = 0; i < 90; i++) ctx.fillRect(ox + ((i * 97) % T), oy + ((i * 61 + (i * i) % 37) % T), 2, 2);
  });
  const tex = new CanvasTexture(canvas);
  tex.flipY = false;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// ---- the homely styles' glass, displays and lamp light (#436; upstream 36cef7c #1054 and 00fae9e #1070/#1071, NeonPlan
// 3D 3.1.1/3.1.2, MIT, (c) 2026 Mastershort). Blending and uniforms only: switching compiles no shader.

/**
 * Window glass: neon adds a faint cyan sheen to the dark behind it; on the light walls and the sky of the natural
 * styles that sum was always white. There it is a light tint laid over what lies behind, dimmed in the evening.
 */
function glassLook(m: MeshBasicMaterial, natural: boolean, dim: number): void {
  const blending = natural ? NormalBlending : AdditiveBlending;
  if (m.blending !== blending) {
    m.blending = blending;
    m.needsUpdate = true;
  }
  // its opacity: the floor's fade times 0.28 on natural materials (applyFloor)
  m.color.setScalar(natural ? 1 - 0.55 * dim : 1);
}

/**
 * The display faces of running devices (a radiator, a TV, a coffee machine): added light glows on neon's dark bodies
 * but turns white on a natural style's light ones. There they cover the body as much as they glow ("screen" blending:
 * their colour plus what lies behind, less as much as the colour covers it), a little softer, and dim with the house in
 * the evening, less than it. Blending only: the material keeps its shader.
 */
function screenLook(m: MeshBasicMaterial, natural: boolean, dim: number): void {
  const blending = natural ? CustomBlending : AdditiveBlending;
  if (m.blending !== blending) {
    m.blending = blending;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcColorFactor;
    m.needsUpdate = true;
  }
  m.color.setScalar(natural ? 0.8 * (1 - 0.35 * dim) : 1);
}

/** On surfaces lit by day a little less than the full light: multiplied, it already brightens them. */
const DAY_LAMPS = 0.85;
/** On surfaces that lie in the dark: enough to see a lit room's colours as by day. */
const NIGHT_LAMPS = 3;

/** Additive floor pattern: picks the atlas tile per vertex and repeats it every metre. */
function patternMaterial(texture: CanvasTexture, theme: ThemeUniform): MeshBasicMaterial {
  const m = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    ...FLOOR_DEPTH.pattern,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 tile;\nvarying vec2 vFp3dTile;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFp3dTile = tile;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFp3dTile;").replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
        vec2 fp3dCell = fract(vMapUv);
        vec2 fp3dUv = (vFp3dTile + 0.004 + fp3dCell * 0.992) / vec2(3.0, 2.0);
        // gradients of the unwrapped coordinates avoid mip seams at the tile borders
        vec4 sampledDiffuseColor = textureGrad(map, fp3dUv, dFdx(vMapUv) / vec2(3.0, 2.0), dFdy(vMapUv) / vec2(3.0, 2.0));
        diffuseColor *= sampledDiffuseColor;
      #endif`,
    );
    // under a natural zoom style the neon pattern fades where it shows (#456); nothing of it without one
    zoomPattern(shader, theme);
  };
  m.customProgramCacheKey = () => `fp3d-pattern${zoomKey(theme)}`;
  m.userData.fp3dPattern = true;
  return m;
}

/** Blind slats: dark stripes with a faint cyan edge, repeated along v. */
function makeBlindTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1a2742";
  ctx.fillRect(0, 0, 8, 32);
  ctx.fillStyle = "#223556";
  ctx.fillRect(0, 4, 8, 14);
  ctx.fillStyle = "rgba(55,224,255,0.45)";
  ctx.fillRect(0, 29, 8, 2);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function flowKey(f: FlowPiece): string {
  const r = (n: number) => Math.round(n * 100);
  return `${f.floorId}:${f.a.map(r).join(",")}>${f.b.map(r).join(",")}${f.width ? `~${f.width}` : ""}`;
}


/**
 * A module's solid pipe (uv.x = metres along it, uv.y = across: 0..1 the core, 2..3 its dark edge): shaded like a
 * tube, a soft brightening running along the core while it flows (the direction from a to b).
 */
function pipeLineMaterial(time: { value: number }): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlowTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float flowSpeed;\nattribute float flowOffset;\nvarying float vFlowSpeed;\nvarying float vFlowOffset;\nvarying vec2 vFlowUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlowSpeed = flowSpeed;\nvFlowOffset = flowOffset;\nvFlowUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uFlowTime;\nvarying float vFlowSpeed;\nvarying float vFlowOffset;\nvarying vec2 vFlowUv;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float fp3dCore = step(vFlowUv.y, 1.5);
        float fp3dAcross = 1.0 - abs(fract(vFlowUv.y) * 2.0 - 1.0);
        float fp3dMoving = step(0.001, abs(vFlowSpeed));
        // one soft swell of light every 0.8 m, rising slowly and falling fast: the way the water goes
        float fp3dPhase = fract((vFlowUv.x - uFlowTime * abs(vFlowSpeed) - vFlowOffset) * 1.25);
        float fp3dSwell = pow(fp3dPhase, 3.0) * fp3dMoving * fp3dCore;
        diffuseColor.rgb *= mix(1.0, 0.72 + 0.4 * fp3dAcross, fp3dCore);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.97, 0.9), 0.38 * fp3dSwell * fp3dAcross);`,
      );
  };
  m.customProgramCacheKey = () => "fp3d-pipe-line";
  return m;
}

/** A module's glowing line with drops of light running along it (uv.x = metres along it, uv.y = across). */
function flowMaterial(time: { value: number }): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlowTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float flowSpeed;\nattribute float flowOffset;\nvarying float vFlowSpeed;\nvarying float vFlowOffset;\nvarying vec2 vFlowUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlowSpeed = flowSpeed;\nvFlowOffset = flowOffset;\nvFlowUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uFlowTime;\nvarying float vFlowSpeed;\nvarying float vFlowOffset;\nvarying vec2 vFlowUv;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float fp3dAcross = 1.0 - abs(vFlowUv.y * 2.0 - 1.0);
        float fp3dMoving = step(0.001, abs(vFlowSpeed));
        // light dots every third of a metre, each a comet: a bright head and a tail fading out behind it,
        // so the direction (from a to b) is plain even on a still picture
        float fp3dPhase = fract((vFlowUv.x - uFlowTime * abs(vFlowSpeed) - vFlowOffset) * 3.0);
        float fp3dDot = exp(-(1.0 - fp3dPhase) * 7.0) * fp3dMoving;
        float fp3dCore = fp3dAcross * fp3dAcross;
        diffuseColor.rgb *= (0.3 + 1.7 * fp3dDot) * (0.2 + 0.8 * fp3dCore);`,
      );
  };
  m.customProgramCacheKey = () => "fp3d-flow";
  return m;
}

/** Zone per room index: rooms joined by "no wall" (pairs of room ids) share the lowest index among them. */
function lightZonesOf(floor: Floor, open: [string, string][]): number[] {
  const zone = floor.rooms.map((_, i) => i);
  const find = (i: number): number => (zone[i] === i ? i : (zone[i] = find(zone[i])));
  for (const [a, b] of open) {
    const ia = floor.rooms.findIndex((r) => r.id === a);
    const ib = floor.rooms.findIndex((r) => r.id === b);
    if (ia < 0 || ib < 0) continue;
    const ra = find(ia);
    const rb = find(ib);
    if (ra !== rb) zone[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  return zone.map((_, i) => find(i));
}

/** Soft round glow for the halos around lamps. */
function makeHaloTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.2, "rgba(255,255,255,0.45)");
  g.addColorStop(0.55, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Ground below the house: a wide 1 m grid that fades out towards the edges. */
function makeGroundTexture(): CanvasTexture {
  const size = 1024;
  const cells = GROUND_CELLS;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "rgba(91,124,255,0.16)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= cells; i++) {
    const p = Math.round((i / cells) * size) + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  // fade out radially so the grid has no hard border
  ctx.globalCompositeOperation = "destination-in";
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export { buildModel, furnitureFront, furniturePreview, itemPicture, releasePreviewRenderer, type FrontPicture, type PreviewItem } from "./preview.ts";
export { loadModelsBundle, setModelSource } from "./own-models.ts";

/** A rack's gear as a mesh and its edges (#121), drawn with the floor's materials; tagged with the rack for taps. */
function rackGearMeshes(floor: Floor, at: RackGearAt, detail: boolean, materials: { wall: Material; lines: Material }): [Mesh, LineSegments] {
  const gear = buildRackGear(floor, at, detail);
  const mesh = new Mesh(gear.mesh, materials.wall);
  const lines = new LineSegments(gear.lines, materials.lines);
  mesh.userData.rackId = lines.userData.rackId = at.f.id;
  return [mesh, lines];
}

/** The rack gear meshes a tap can hit on a floor (#121): the shown level of each rack. */
function rackGearShown(fv: FloorView): Mesh[] {
  return fv.racks.map((r) => (r.near && r.detail ? r.detail[0] : r.slab[0]));
}

export function createViewer(host: HTMLElement, options?: ViewerOptions): FloorplanViewer {
  return new FloorplanViewer(host, options);
}

/** Height of a ceiling fan's blades: in its motor housing, `h` below the ceiling `H` its light's bottom. */
function fanBladeY(H: number, h: number): number {
  return Math.max(0.5, H - Math.max(0.25, h)) + 0.11;
}

/** Four blades of a ceiling fan around (cx, cz), reaching out to `r`, turned by `ang` (radians). */
export function pushFanBlades(buf: GeoBuffer, cx: number, y: number, cz: number, r: number, ang: number): void {
  const r0 = 0.12;
  const reach = Math.max(r0 + 0.1, r);
  for (let i = 0; i < 4; i++) {
    const a = ang + (i * Math.PI) / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // a blade widening a little towards its tip
    const pts: [number, number][] = [[r0, -0.045], [reach, -0.065], [reach, 0.065], [r0, 0.045]];
    const poly = pts.map(([u, v]) => [cx + u * c - v * s, cz + u * s + v * c] as [number, number]);
    pushPrism(buf, poly, y - 0.006, y + 0.006, FAN_BLADE, FAN_BLADE_TOP, { aoFrom: 0, bottom: true });
  }
}

/** Model of a lamp into a buffer (3D view and furniture previews); `H` is the ceiling height. */
export function pushLampModel(
  buf: GeoBuffer,
  d: Pick<DeviceMarker, "x" | "z" | "size" | "base" | "rotation" | "variant" | "roll" | "upright" | "rise"> & { lamp: LampModel },
  H: number,
  shadeCol: number,
  blades = true,
): void {
  const [w, dd, h] = d.size ?? LAMP_SIZE[d.lamp];
  const base = d.base ?? 0;
  const ang = (d.rotation ?? 0) * DEG;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const L = (x: number, z: number): [number, number] => [d.x + x * ca - z * sa, d.z + x * sa + z * ca];
  const cyl = (r: number, y0: number, y1: number, side: number, top: number, n = 14) => {
    const poly: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      poly.push([d.x + Math.cos(a) * r, d.z + Math.sin(a) * r]);
    }
    pushPrism(buf, poly, y0, y1, side, top, { aoFrom: 0, bottom: true });
  };
  const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, side: number, top = side) =>
    pushPrism(buf, [L(x0, z0), L(x1, z0), L(x1, z1), L(x0, z1)], y0, y1, side, top, { aoFrom: 0, bottom: true });
  const r = Math.max(0.05, Math.min(w, dd) / 2);
  switch (d.lamp) {
    case "ceiling":
    {
      // a drum of cloth under a plate: wider at the foot, with a rim, or it is a plain disc in the air (#869)
      const top = H - 0.03, foot = H - Math.max(0.04, h) - 0.035, rim = Math.min(0.012, (top - foot) / 4);
      cyl(r * 0.35, top, H, LAMP_BODY, LAMP_BODY, 16);
      const ring = (k: number, y: number) => ({ y, pts: Array.from({ length: 24 }, (_, i): [number, number] => [d.x + Math.cos((i / 12) * Math.PI) * r * k, d.z + Math.sin((i / 12) * Math.PI) * r * k]) });
      pushRings(buf, [ring(1, foot), ring(1, foot + rim)], LAMP_BODY, LAMP_BODY);
      // the light comes out below: a disc of cloth inside the rim
      pushRings(buf, [ring(0.93, foot - 0.004), ring(0.93, foot + rim)], shadeCol, shadeCol);
      pushRings(buf, [ring(0.985, foot + rim), ring(0.88, top - rim)], shadeCol, shadeCol);
      pushRings(buf, [ring(0.88, top - rim), ring(0.88, top)], shadeCol, shadeCol);
      break;
    }
    case "pendant": {
      const bottom = Math.max(0.4, H - h);
      cyl(0.06, H - 0.02, H, LAMP_BODY, LAMP_BODY, 8);
      const shapeTop = d.variant === "globe" ? bottom + 2 * r : d.variant === "drum" ? bottom + 0.24 : bottom + 0.2;
      cyl(0.008, shapeTop, H - 0.02, LAMP_BODY, LAMP_BODY, 5);
      if (d.variant === "globe") {
        // stacked rings approximate a ball
        const n = 7;
        for (let i = 0; i < n; i++) {
          const a0 = Math.PI * (i / n);
          const a1 = Math.PI * ((i + 1) / n);
          cyl(r * Math.max(0.2, Math.sin((a0 + a1) / 2)), bottom + r - r * Math.cos(a0), bottom + r - r * Math.cos(a1), shadeCol, shadeCol, 14);
        }
      } else if (d.variant === "cone") {
        const n = 4;
        for (let i = 0; i < n; i++) cyl(r * (0.25 + (0.75 * (n - i)) / n), bottom + 0.06 * i, bottom + 0.06 * (i + 1), shadeCol, shadeCol, 16);
      } else if (d.variant === "drum") {
        cyl(r, bottom, bottom + 0.24, shadeCol, shadeCol, 18);
      } else {
        cyl(r * 0.35, bottom + 0.14, bottom + 0.2, shadeCol, shadeCol, 12);
        cyl(r, bottom, bottom + 0.14, shadeCol, shadeCol, 16);
      }
      break;
    }
    case "fan": {
      // a ceiling fan: canopy, downrod, motor housing, the blades and its light bowl underneath
      const bottom = Math.max(0.5, H - Math.max(0.25, h));
      cyl(0.06, H - 0.03, H, LAMP_BODY, LAMP_BODY, 10);
      cyl(0.012, bottom + 0.16, H - 0.03, LAMP_BODY, LAMP_BODY, 6);
      cyl(0.13, bottom + 0.07, bottom + 0.16, LAMP_BODY, LAMP_BODY, 16);
      cyl(0.11, bottom, bottom + 0.07, shadeCol, shadeCol, 16);
      if (blades) pushFanBlades(buf, d.x, fanBladeY(H, h), d.z, w / 2, ang);
      break;
    }
    case "downlight":
      // flush ring in the ceiling with a glowing lens
      cyl(r, H - 0.012, H, LAMP_BODY, LAMP_BODY, 12);
      cyl(r * 0.7, H - 0.02, H - 0.012, shadeCol, shadeCol, 12);
      break;
    case "spot":
      cyl(r * 0.6, H - 0.02, H, LAMP_BODY, LAMP_BODY, 10);
      cyl(r, H - Math.max(0.06, h), H - 0.02, LAMP_BODY, LAMP_BODY, 12);
      cyl(r * 0.8, H - Math.max(0.06, h) - 0.008, H - Math.max(0.06, h), shadeCol, shadeCol, 12);
      break;
    case "panel":
      box(-w / 2, w / 2, -dd / 2, dd / 2, H - Math.max(0.015, h), H, LAMP_BODY, LAMP_BODY);
      box(-w / 2 + 0.02, w / 2 - 0.02, -dd / 2 + 0.02, dd / 2 - 0.02, H - Math.max(0.015, h) - 0.004, H - Math.max(0.015, h), shadeCol);
      break;
    case "uplight":
      cyl(Math.max(0.1, r * 0.6), base, base + 0.03, LAMP_BODY, LAMP_BODY);
      cyl(0.014, base + 0.03, base + h - 0.12, LAMP_BODY, LAMP_BODY, 6);
      // bowl open to the top: dark outside, glowing rim
      cyl(r, base + h - 0.14, base + h - 0.02, LAMP_BODY, LAMP_BODY);
      cyl(r * 0.92, base + h - 0.02, base + h, shadeCol, shadeCol);
      break;
    case "bollard":
      // path light: post with a glowing band under its cap
      cyl(r, base, base + h - 0.14, LAMP_BODY, LAMP_BODY, 10);
      cyl(r * 0.9, base + h - 0.14, base + h - 0.03, shadeCol, shadeCol, 10);
      cyl(r * 1.1, base + h - 0.03, base + h, LAMP_BODY, LAMP_BODY, 10);
      break;
    case "garden":
      // spike in the ground, head pointing up
      cyl(0.012, base, base + h - 0.08, LAMP_BODY, LAMP_BODY, 5);
      cyl(r, base + h - 0.08, base + h - 0.01, LAMP_BODY, LAMP_BODY, 10);
      cyl(r * 0.8, base + h - 0.01, base + h, shadeCol, shadeCol, 10);
      break;
    case "floor":
      cyl(Math.max(0.1, r * 0.7), base, base + 0.03, LAMP_BODY, LAMP_BODY);
      cyl(0.014, base + 0.03, base + h - 0.28, LAMP_BODY, LAMP_BODY, 6);
      cyl(r, base + h - 0.3, base + h, shadeCol, shadeCol);
      break;
    case "table":
      cyl(Math.max(0.05, r * 0.55), base, base + 0.03, LAMP_BODY, LAMP_BODY);
      cyl(0.012, base + 0.03, base + h - 0.16, LAMP_BODY, LAMP_BODY, 6);
      cyl(r, base + h - 0.18, base + h, shadeCol, shadeCol);
      break;
    case "wall": {
      // plate on the wall (back at -z) and a glowing shade in front of it
      const y0 = d.base ?? WALL_LAMP_Y;
      box(-w / 2 + 0.03, w / 2 - 0.03, -dd / 2, -dd / 2 + 0.02, y0, y0 + h, LAMP_BODY);
      box(-w / 2, w / 2, -dd / 2 + 0.02, dd / 2, y0 + h * 0.15, y0 + h * 0.85, shadeCol);
      break;
    }
    case "strip": {
      // a thin bar along the wall: under the ceiling (cove light) or at its mount height; tilted about its
      // length it lies against a slope, standing upright it climbs from its mount height
      const t = Math.max(0.02, h);
      const y1 = d.base != null ? d.base + t : H - 0.04;
      if (!d.roll && !d.upright && !d.rise) {
        box(-w / 2, w / 2, -dd / 2, dd / 2, y1 - t, y1, shadeCol);
        break;
      }
      const roll = (d.roll ?? 0) * DEG;
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const cy = d.upright ? base + w / 2 : y1 - t / 2;
      // local: x along the length, y through the thickness, z across the depth
      // rising along its length (D539): turned about its depth, its middle stays at its height
      const rise = (d.upright ? 0 : (d.rise ?? 0)) * DEG;
      const P = (lx: number, ly: number, lz: number): number[] => {
        let x = lx;
        let y = ly * cr - lz * sr;
        const z = ly * sr + lz * cr;
        if (rise) [x, y] = [x * Math.cos(rise) - y * Math.sin(rise), x * Math.sin(rise) + y * Math.cos(rise)];
        if (d.upright) [x, y] = [-y, x];
        return [d.x + x * ca - z * sa, cy + y, d.z + x * sa + z * ca];
      };
      const c = [P(-w / 2, -t / 2, -dd / 2), P(w / 2, -t / 2, -dd / 2), P(w / 2, -t / 2, dd / 2), P(-w / 2, -t / 2, dd / 2), P(-w / 2, t / 2, -dd / 2), P(w / 2, t / 2, -dd / 2), P(w / 2, t / 2, dd / 2), P(-w / 2, t / 2, dd / 2)];
      const col = new Color(shadeCol);
      const centre = [d.x, cy, d.z];
      const quad = (i: number, j: number, k: number, l: number) => {
        // wound so the face looks outward
        const [a, b, e] = [c[i], c[j], c[k]];
        const n = [(b[1] - a[1]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[1] - a[1]), (b[2] - a[2]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[2] - a[2]), (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0])];
        const out = [a[0] - centre[0], a[1] - centre[1], a[2] - centre[2]];
        const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
        const [p, q, r, s] = flip ? [c[l], c[k], c[j], c[i]] : [c[i], c[j], c[k], c[l]];
        buf.tri(p, q, r, col, col, col);
        buf.tri(p, r, s, col, col, col);
      };
      quad(0, 1, 2, 3);
      quad(4, 5, 6, 7);
      quad(0, 1, 5, 4);
      quad(1, 2, 6, 5);
      quad(2, 3, 7, 6);
      quad(3, 0, 4, 7);
      break;
    }
  }
}

/** Longest wait for shaders compiling in the background (#131): a frame is drawn after it anyway. */
const COMPILE_WAIT_MS = 4000;

/** Longest wait of an opened floor for its programs (#918): the frame after it compiles what is left. */
const FLOOR_HOLD_MS = 1500;

/** So long the first picture stands alone before the page's idle time goes to what an opened floor needs. */
const AHEAD_WAIT_MS = 1500;

/** The materials of a floor that are solid while it stands and see-through while it comes or goes (applyFloor). */
const fadingOf = (m: FloorMaterials): Material[] => [m.floor, m.wall, m.frames, m.blinds, m.lamps, m.earth, m.earthWell];

/**
 * The scene's shaders compiled by `renderer` without blocking the page where the browser compiles them in parallel
 * (KHR_parallel_shader_compile; elsewhere it compiles them at once, as the first frame would have).
 */
function compiled(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): Promise<void> {
  let wait: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    renderer.compileAsync(scene, camera).then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((done) => (wait = setTimeout(done, COMPILE_WAIT_MS))),
  ]).finally(() => clearTimeout(wait));
}
