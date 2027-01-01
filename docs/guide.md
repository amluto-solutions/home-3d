# Home 3D guide

Everything in more detail than the [README](../README.md).

**Start:** [Your first 10 minutes](#your-first-10-minutes) · [Trace a floor plan picture](#trace-a-floor-plan-picture) · [Draw with a finger](#draw-with-a-finger) · [Updates and install by hand](#updates-install-by-hand-and-the-sidebar) · [Supported versions](#supported-versions)

**Use it:** [The 3D view](#the-3d-view) · [Tablets and phones](#tablets-and-phones) · [Walk](#walk-through-the-house) · [Share](#share-the-house) · [The TV](#the-tv-and-its-remote) · [Dashboard card](#dashboard-card) · [Settings](#settings) · [Looks and styles](#looks-and-styles)

**More:** [Furniture packs](#furniture-packs) · [Your own 3D models](#your-own-3d-models) · [Privacy](#privacy) · [Development](#development)

## Your first 10 minutes

The website has the same with pictures: [Getting started](https://home3d.amluto.com/start/).

Want to look around before you build? Choose **Load the sample home** on the empty first screen. It adds a furnished house with demo devices, and its power flow follows the sun of your Home Assistant. Later you find the same button under **More → Change the house → Settings → Homes**. Your own plan is left alone.

1. **Draw one floor (about 3 minutes).** On a new home, press **Open editor**. Later it is **More → Open editor**. Press **Draw a room** (or **Build → Rectangle room**) and drag a rectangle. Then use **Build → Door or window** and tap a wall. Name each room in the panel at the side. Press **?** to see the keyboard shortcuts and what the plan symbols mean. A box may offer to **Load the map** of your street. You can press **Not now**.
2. **Add furniture (2 minutes).** Press **Furniture**, search for a sofa, a lamp or a radiator, tap a room and then the item. The search understands UK and US words. Select an item to move, turn or resize it.
3. **Link a device (2 minutes).** Press **Done**, then select a lamp, cover, sensor or camera and pick its Home Assistant entity in the panel at the side. Lights glow in 3D when they are on.
4. **Look around (1 minute).** Go back with **← 3D** at the top. Drag to turn the house, scroll or pinch to zoom, and tap a room to open it. In the room, tap a lamp to switch it and any other device to open its sheet. Hold a lamp for its brightness and colours.
5. **Try the 2D plan and the dashboard card (2 minutes).** **More → Views → 2D** shows the flat plan, which suits a wall tablet (`?view=2d` opens it directly). To put the house on a dashboard, add the [dashboard card](#dashboard-card).

Home 3D keeps restore points of the plan, so you can go back to an earlier version. It can also make a full backup of the plan, its pictures and the packs; take one before big changes.

Under **Settings → Backup** you choose how many restore points stay (5 to 100, normally 20) and whether old ones go after 7, 30 or 90 days or a year. That holds for every home. Tap a restore point to go back to it, to **Keep** it or to delete it. The newest one and those you keep never go by themselves. If a lower number would delete some, Home 3D says how many and asks first. Only administrators can change this. The same two numbers are under the integration's **Configure**.

A background or screen picture that only a restore point still uses is kept for 90 days after that restore point was made. Change the number of days under the integration's **Configure**. A restore point whose picture has gone restores without it and tells you so.

## Trace a floor plan picture

Draw over a scan, a screenshot or a photo of your floor plan. In the editor, choose the floor and nothing on it, then open **Template (floor plan image)** in the side panel.

1. **Bring in the picture.** Use **Choose image**, paste a screenshot with Ctrl+V, or drop a picture file on the plan (PNG, JPEG or WebP).
2. **Straighten a photo.** If the photo was taken at an angle, press **Straighten a photo taken at an angle** and tap the four corners of the sheet, in any order. The frame shows what stays. Then press **Straighten the photo**.
3. **Turn it level.** For a picture that is only a little crooked, press **Straighten** and tap both ends of one wall.
4. **Set the scale.** Press **Scale with a ruler**, tap both ends of a length you know, for example a wall with its measurement, and enter it.
5. **Check the other direction.** Press **Measure a second stretch** and measure a known length across the first one. If the picture is stretched, Home 3D says by how much, and **Correct the picture** puts it right.

6. **Find the rooms.** Press **Find the rooms**. Home 3D reads the walls on your device and lays its proposal over the plan, with a number for each room. Compare it with the picture, leave out what is wrong with a tap, and press **Add rooms**.

You can also draw the rooms over the picture yourself. Finding rooms works best on a clean plan with solid, dark walls. Dark furniture against a wall, walls drawn as two thin lines and wide openings without a door can lead to a wrong or a missing room. **Undo** takes back any of these steps, and **Remove template** takes the picture away when you are done.

![A floor plan picture in the editor with eight rooms found, numbered, and a switch for each](images/readme-rooms.jpg)

![A photo of a floor plan with its four corners marked, and the same plan pulled straight](images/release-1210-straighten.jpg)

## Edit in the 3D house

At the top of the editor, choose **Plan**, **3D** or **Both**. It opens with the one you used last.

- **Move an item:** tap it, then drag it. Drag beside it to turn the house, and use two fingers or the wheel to zoom.
- **Green or red:** green means the item fits, with the distance to what is beside it. Red says why it does not. Press **Nearest free place**, or leave it where it is: nothing is blocked.
- **The bar beside the item:** move, turn, copy, swap, colour, lock and delete. Drag the dot on the ring to turn it. With Shift or Ctrl, or with **Select several**, you choose more than one.
- **Walls, doors and windows:** select a room and pull an arrow on its wall. Select a door or a window to slide it, or to make it wider or higher.
- **The library:** open **Furniture**, then drag an item into the house or tap it. **Fits the room** hides what is too large. Packs, size and order are beside the search.
- **Curtains, blinds and shutters:** drag one to a window or a glazed door. It takes the place and the size, and goes with the window when you move it. **Fits the window** in its panel turns this off.
- **Colours:** press **Colours**, choose one and tap a room. **Tiles**, **Floor** and **One wall** are there too. Hold to paint every room of the storey.
- **Warnings:** the amber counter lists blocked doors, items in each other, devices in no room and rooms that overlap. Press a line to fly there, **Repair** to put it right, or **Put aside**.

Lock what must stay. A locked item does not move, and a tap on it offers **Unlock**.

![The editor in the 3D house with the furniture library on the left](images/readme-editor.jpg)

## Draw with a finger

The plan works the same with a finger, a pen and a mouse. Nothing moves by accident.

- **One finger** moves the plan, **two fingers** zoom. With a mouse, drag the empty plan and turn the wheel.
- **A tap** chooses a thing. Only the thing you chose can move. Tap again for the thing below it.
- **Hold a thing** to lift it and move it at once. A dashed line leads back to where it stood.
- **Pull a wall:** choose a room and pull one of its walls. The room gets wider and the room beside it narrower, and doors and windows go along.
- **Delete:** choose the thing or the room and press **Delete** at the end of its panel, or the Del key. The furniture of a deleted room stays; the message offers to delete it too.
- **After a change**, "Moved · Undo" or "Deleted · Undo" stands on the plan. A locked thing says so and has **Unlock** beside it.

Close or open a foldable, and the same place of the plan stays in view.

<img src="images/view-phone-editor.jpg" width="300" alt="The editor on a phone with a kitchen unit chosen: turn, copy, lock, delete and more">

## Updates, install by hand and the sidebar

**How do I get the latest update?** Open *Settings → System → Updates*. The Marketplace (or HACS) looks for new versions
only every few hours, so a fresh release may not show there yet; look again a little later. With HACS you can ask at
once: HACS → Home 3D → ⋮ → **Update information** → **Download**. Then restart Home Assistant and reload the page
(Ctrl+F5; in the Companion app: *Settings → Companion app → reset frontend cache*).

To install by hand, copy `custom_components/home_3d` into your `config/custom_components/` folder, restart, and add
the integration under *Settings → Devices & services*.

To keep Home 3D out of the sidebar for everyone, open the integration's **Configure** and turn off **Show in sidebar**. This takes effect at once, and the panel link (`/home_3d`) and the dashboard card keep working. Each user can also hide the entry in Home Assistant's own sidebar settings.

## Supported versions

- Home Assistant 2025.1.0 or newer (the same minimum is set in `hacs.json`).
- A browser with WebGL 2: current Chrome, Edge, Firefox, Safari, and the Home Assistant Companion app on Android and iOS.
- Only the 3D view needs WebGL. The 2D plan and the editor's plan drawing work without it.

## Tablets and phones

- **At rest:** after five quiet minutes a tablet shows the house, a large clock, the date and what matters now. The first touch only wakes it. Change this under **Settings → Screen and controls → Rest when nobody uses this screen**.
- **Wall tablets** should use the 2D plan or set the quality to **Tablet** (**More → Views → What shows**, or `quality` on the card). Tablet is the lightest level. Moving decorations rest after 30 seconds without a touch, and shadows and weather are reduced. **Auto** picks it for Fire tablets it recognises, such as the Fire HD 10.
- **Locked tablet mode:** add `?tablet` to the panel address (for example in a kiosk browser's start URL) and the panel shows the floors, the rooms and a short **More**: no editor, no time travel and no Settings. `?tablet=0` turns it off again. You can also tick users for tablet mode in the settings. After a quiet spell the tablet returns to the whole house; `?idle=<seconds>` changes the wait and `?idle=0` disables it.
- **WebGL:** the 3D view needs hardware WebGL. If a tablet shows a blank 3D view, check that the browser is up to date and that hardware acceleration is on (Android System WebView and Fully Kiosk Browser use the system's WebView, so update that). Old or very cheap tablets can run out of graphics memory; use the 2D plan there.
- **Phones** can view and control the house, with a layout of their own: see [Phone view](#phone-view). You can draw there too: see [Draw with a finger](#draw-with-a-finger). A large plan is easier on a computer or a tablet.

## The 3D view

The house fills the screen, and what you use most is at the bottom.

- **The tiles** stand in one row above the line: the lights that are on, the front door, the heating and **Good night**, until you choose others. Swipe the row or press an arrow for more. Hold a tile, or click it with the right mouse button, to change it. See [Your own tiles](phone-view.md#your-own-tiles).
- **The line** at the bottom says how the house is, for example "All is well · 7 lights on", and shows the power now. Tap it to open **What's going on?** **All lights off** beside it turns into **Undo** for six seconds.
- **The rooms** stand at the left on a computer, by floor, the ground floor first, with the lights on and the temperature. A dot marks a room where something is on. Rooms with nothing to control or read are in the last line, **Other rooms**.
- **On a tablet** or an opened foldable the floors are at the left. The arrow above them shows them as pictures. With a floor or a room open, the line has **House**, the rooms beside it and **All rooms**.
- **Cameras**, on the line, opens one page with every camera: the front door first, then outside, then the rooms. Tap a picture to open Home Assistant's own view of that camera. The small house on a picture shows where the camera is.
- **Search** (`/` or Ctrl+K) finds a room, a device or a command. A result says how it is and has its switch.
- **The weather** stands beside the clock. A tap opens it as a page: now, the next 48 hours as one curve with rain and wind, and the days ahead. Tap a day for its hours. It shows what your weather entity gives, so choose that entity under **Settings → Scene**.
- **The roof** opens as you come closer to the house. Choose **Early**, **Normal**, **Late** or **Never** under **Settings → 3D view → The roof opens as you zoom in**.
- **Floor colours** show the temperature of each room from the start, blue for cool and red for warm, when two rooms or more have a temperature sensor or a thermostat. Choose another value or **Nothing** under **More → Views → What shows**. Each device keeps its own choice.
- **The clock** is on from the start. Choose its corner, its size and what it shows under **More → Views → What shows → Clock**, or switch it off there.
- **A room:** one tap on it opens it, also with the whole house in view, and a second tap opens its menu with every device. A double tap does both. Its name then stands at the bottom, with an ✕ that closes the room. A tap beside the room closes it too, and so do Escape and Back. You are then back where you were: at the floor or the whole house. A tap on a roof or an outer wall opens the floor. See [An open room](#an-open-room).
- **More** has the style of the house, **Views** (2D, **Walk**, **Time travel**, your saved views, the floating cards and **What shows**), your favourites, blinds, **Share** and the settings of this screen. The last row, **Change the house**, has the editor, the extensions and the settings.
- **A warning**, such as a water leak, takes the place of the state on the line, in red.
- **Back** and **Escape** close what you opened last, one step each.
- **Floating cards:** choose for each one when it shows, under **More → Views → Floating cards**. See [Floating cards](#floating-cards).
- **Home Assistant's menu** has a button on the line when Home Assistant hides its sidebar, as on a phone. Turn it off under **Settings → 3D view → Home Assistant menu button**, and it is under **More**.
- **Hide controls**, under **More → Views**, leaves only the house and the clock. The eye in the corner brings the controls back.

With a keyboard, press `/` or Ctrl+K to search, and Tab to reach the line, the floors and the rooms. Escape goes one step back.

![The whole house on a computer: the rooms at the left and the line at the bottom](images/view-desktop-house.jpg)

![The ground floor on a computer in the evening](images/view-desktop-floor.jpg)

![An opened foldable: the floors at the left, the tiles, and the rooms of the floor in the line](images/view-foldable.jpg)

![The weather page: now, the next hours as a curve, and the days ahead](images/readme-weather.jpg)

![A water leak: the floor of the room is red, and one red line at the bottom says what and where](images/view-warning.jpg)

### SpaceMouse

A SpaceMouse is a knob on the desk that you push, turn and tilt. Home 3D can move the house with it.

**This is new, and nobody has tried it with a real SpaceMouse yet.** It was built from a description of the device and tested with a simulated one. If you have a SpaceMouse, please [tell us](https://github.com/amluto-solutions/home-3d/issues/new/choose) how it works.

1. Use Chrome or Edge on a computer, and open Home Assistant on a secure address (`https://`). The browser gives a page on another address no access to the device. Firefox and Safari cannot read one, so the setting does not show there.
2. Open **Settings → Screen and controls → SpaceMouse** and press **Connect**. The browser asks which device to use. Only SpaceMouse devices are on its list.
3. Push the cap to move over the house, turn and tilt it to turn the house, press it down to come closer and lift it to go back.

- **Turn the other way** swaps the direction of turning and tilting.
- **Disconnect** stops it and takes back the page's access to the device.
- The view that you used last moves, and only while the page is visible and has the focus. The 3D lock and the limits of the view apply as for the mouse. The keys on the SpaceMouse do nothing, and it does not steer **Walk**.
- The setting is for this browser only. Other people see no change.

### An open room

An open room shows icons only for what matters now: a light that is on, a window that is open, a device that runs, a warning. There are five at most; warnings, and devices you set to **Always**, are never left out. More than three lamps that are on share one icon with their number. Tap it for the lights of the room: the dimmer for all, then each lamp. On a phone they are round buttons without words.

- **The chip** beside the room's name, for example **+2**, counts the other devices. One that cannot be reached has no icon: the room's menu names it. Tap the chip to show them all, and once more to hide them. They hide by themselves when you close the room.
- **Choose what shows:** while all icons show, the button beside the chip opens a list of the room's devices. **Auto** shows an icon while the device is in use, **Always** and **Never** do what they say. The choice is saved in the plan, for everybody. You need the right to edit the plan.
- **A device without an icon still works:** tap the lamp, the TV or the blind itself in the 3D view, or use the room's menu.
- **Scenes:** up to three stand in the same row. With more, **Scenes** opens them in a panel.

### Icons on the house and a floor

From afar Home 3D shows only what needs you: an open door or window, an unlocked lock, a warning, a machine that has
finished. A lamp that is on simply glows. Open a room to see the rest.

To change this, open **More → Views → What shows → Device icons**. **As needed** is the behaviour above. **All devices**
puts icons on the house too. On a floor with 13 devices or more, the ones that are not on or open are then counted in a
number for each room. Tap the number to open the room. The other choices are **Important only**, **Only in the room I open**
and **None**. A choice you made before stays. A dashboard card has the same setting in its form.

## Walk through the house

**Walk**, under **More → Views**, puts you inside the house at eye height, where you see the most of the room.

- **Walk** with W A S D or the arrow keys. The letters go by their place on the keyboard, so on a French one they are Z Q S D. Q and E turn you, and Shift walks faster. On a touch screen use the stick. A click or a tap on the floor takes you there.
- **Look** by dragging. With a mouse or a touchpad you can also press **Look with the mouse** at the top. The view then follows the mouse, and a click counts for the point in the middle. When a device is there, its name shows. If the browser does not allow this, a line says so and dragging works as before.
- **Use a device** with a click or a tap on it. A lamp switches, every other device opens its sheet, as in the normal view: your own actions, the question before switching and view only all count. What is behind a wall or a shut door is not hit.
- **Change floors** by walking up or down a stair, also one from the Stair Kit. Keep walking and the view turns with the steps. The arrows at the top, or Page Up and Page Down, take you a floor up or down without a stair. They show where there is such a floor. You arrive near the same spot, in a free place, and look into the room.
- **Escape** does one thing at a time. It closes what is open, then it frees the mouse, then it ends the walk. **Exit walk** and Back end it too.

![The kitchen and the dining table at eye height on a walk](images/readme-walk.jpg)

## Share the house

**Share**, under **More** in the 3D view, makes a picture or a video of one slow turn round the house. The first picture is what was on your screen. The small pictures show your home from outside by day and at night, a floor, and the rooms with most to show. Pick one, drag the house to turn it, and tap **Share**. The symbol at the top changes the shape: portrait, square or landscape.

**Style and floor** at the top has every style of your home, the whole house or one floor, day or evening, and the roof on or off. Your screen keeps its own style.

![The Share page with Style and floor open](images/readme-share.jpg)

Left out are names, labels, readings, people, pets, cars, cameras and safes. Only the first picture shows which lamps are on and whether it is day or night at your home. In the others the lamps are lit for the picture. Under **⋯** you can add the surroundings from the map (the streets can show where the house is) and your own 3D models; both are off until you turn them on. The file is made on your device and goes only where you send it.

Where the browser has no share sheet, the button downloads the file. If the browser cannot make a video, only the picture is offered.

![The same house as a landscape picture by day and as a portrait picture in the evening](images/release-1220-share.jpg)

## The 3D view on a second screen

On a computer, **More → 3D in its own window** in the editor opens the 3D view in its own browser window. Put it on a second screen: every change in the plan shows there before you save, and you can select and drag items and devices in it. Close either window to get the 3D pane back. If nothing opens, allow pop-ups for your Home Assistant address in the browser.

![The plan editor and the 3D house, each in its own window](images/readme-window.jpg)

## Phone view

A phone has the state of the house at the top, the floors behind one small button, four tiles for what you do most, and the tabs
**House**, **Rooms**, **Cameras** and **More**. One tap opens a room, a second one its menu. There is nothing to switch on. A link can open a place at once, for example in a notification:
`/home_3d?view=now`, `/home_3d?room=kitchen` and `/home_3d?show=<entity>`. Everything about it, and about the phone view of a
dashboard card, is in [docs/phone-view.md](phone-view.md).

## Dashboard card

The card is registered automatically. All options can be set in the card's visual editor; a minimal YAML example:

```yaml
type: custom:home-3d-card
height: 420
```

To start the card as the 2D plan, with a button to switch to 3D (a wall tablet, say):

```yaml
type: custom:home-3d-card
view: 2d
controls: [view]
```

Other options that came with 1.8.0:

```yaml
type: custom:home-3d-card
surroundings: false      # leave the neighbourhood from the map out on this card
rooms: [kitchen, lounge] # show only these rooms (by id), with their devices
phone: true              # the phone view on this card
template: hall_tablet    # take the options from a card template
```

A **card template** is a card you set up once in *Settings → Card templates* and use on many cards. A change to the
template reaches each card that uses it, and an option in the card's own YAML wins. See
[Card options and templates](card-options.md).

## Show and hide, and larger cards

In the editor, an item's **Show and hide** section says when its icon and its floating card show. Pick a ready choice
(**When on**, **When off**, **At set times**, **When dark**) or **Custom**, and copy a rule onto many items at once. In
the 3D view, a click on a [floating card](#floating-cards) opens it near full screen. See [Show and hide rules](show-and-hide.md)
and [Show a card larger](card-zoom.md).

## The TV and its remote

Tap a TV to see its card, and tap the card to open its sheet: the title, the app and how far it is, with a remote.
**Turn off** or **Turn on** is at the bottom. After a press it says "Turning off …" until the TV answers, for 30 seconds at most. When you had closed the TV's card, a tap on the TV also brings it back.

![The sheet of a TV: the picture of the film, how far it is, and the remote](images/readme-tv.jpg)

**In an opened room** the TV is in the room's menu with what plays or its state. A tap on it opens the same sheet.

**One TV is one icon and one card,** however many players Home Assistant has for it. Place the TV item, then place its
players at it. A player of Music Assistant, Cast or DLNA within 40 cm of the TV item belongs to that TV. The icon shows the
best state of them all, and *Unavailable* only when none answers. A soundbar stays a device of its own.

Home 3D finds the TV's `remote.` entity by itself, also when Home Assistant lists the TV as several devices. The arrow
pad works with Android TV Remote, Samsung Smart TV, Philips TV, LG webOS, Sony Bravia, Vizio, Roku, Apple TV and
Android Debug Bridge (Fire TV). Without a known remote you still get play, volume and the source, as far as the TV's
media player offers them.

- **Keyboard:** the arrow keys, **Enter** (OK) and **Backspace** (back) go to the TV. **Escape** closes the sheet.
- **Hold** an arrow or a volume button to repeat it.
- **Power** turns the TV on or off through Home Assistant. Home 3D never sends the remote's power key, because on a
  Samsung Frame that key switches between art mode and TV.

**The picture** is the artwork of what plays. When no player has artwork, it is a screenshot, if your TV has the
[Android Debug Bridge](https://www.home-assistant.io/integrations/androidtv/) integration. Home Assistant takes one when
another app comes to the front, and again after the minutes you set in the options of that integration (5 by default, 1 at the least).
Some apps protect their films: their screenshot is black, and the sheet then says the name of the app. A TV that is off
keeps its remote in sight, at rest.

In the editor, choose the TV and open **TV view** to pick another remote (or none), a camera that sees the TV, whose
live picture then shows in place of the artwork, and a script or another entity for the power button. To open a
dashboard page instead of this sheet, give the TV an own action for a tap. It counts for the TV and for its card.

Some TVs tell Home Assistant too little. **On or off, from** takes another entity that knows whether the TV is on, such as
a smart socket, a ping or a sensor. **What plays, from** takes the media player that knows the title and the poster. A Plex,
Jellyfin or Emby player is found by itself when it is in the same room in Home Assistant and its app is on the TV.

## Settings

Settings (**More → Change the house → Settings**) opens as one compact dialog over the page you came from. **Settings → Plan and units → Check the plan** lists links to things Home Assistant no longer has, and repairs them. Its topics are in five groups: House & plan, Appearance,
Screens, Live & extensions and System. The search box takes everyday words ("screen saver", "bin day", "how do I change the language") and forgives a typing mistake. It also finds what is on the **Extensions** page, in the editor and in the menu of the 3D view, and leads there. The Scene topic can also give the neighbours' houses from the map a gable roof. See [docs/settings.md](settings.md).

**A house and a barn?** Make a second home in **Settings → Homes** and draw it like the first. With two or more homes you can turn on the **Home switcher** there: a button in the bar then changes between them on the screen you use. **Button shows** sets its text to the name of the home or to "Homes". It is off by default, and wall tablets keep showing the active home.

![The Settings dialog](images/home3d-settings-dialog.jpg)

### Undo and Recent changes

After you change a setting, a line such as "Weather outside: off · Undo" stands at the bottom for 10 seconds. **More → Recent changes** keeps the last ones with the old and the new value. Each has its **Undo**, also after a reload. If somebody changed the setting again since, Home 3D asks first. Changes of the plan have [restore points](#your-first-10-minutes).

## Looks and styles

A style is the whole look of the 3D view and the plan: colours, materials, lighting and background. Each screen can use a different one. Four styles come with Home 3D: **Neon** (the default), **Day**, **Realistic** and **High contrast**. More are in [packs](packs.md#style-packs), free and one tap away: choose **More styles …** at the end of a list of styles.

![The four styles that come with Home 3D: Neon, Day, Realistic and High contrast](images/view-styles.jpg)

- **Cozy looks:** Cozy, Cozy evening and Winter evening. Cozy and the two evening styles build the house once in natural materials: wood and tile floors, light walls, white window frames, a grey roof, darker wall feet and soft shadows. The evening styles also dim the light.
- **Studio looks:** Architectural model, Pastel and Wood and paper.
- **Night looks:** Focus and Synthwave. They recolour the house with a palette.
- **Southern light:** Terracotta, Aegean and Olive grove.
- **Dusk to dawn:** Golden hour, Aurora and Ember.
- **Own styles:** the ones you make (see below).

The styles of the first three packs came with Home 3D 1.x. If a screen, a card, the house's style plan or an automation of yours uses one, it looks as before, without the pack and without internet. You need the pack only to choose the style somewhere else. When you remove a pack of somebody else, the screens that used its style show the style it was made from: Neon, Day, Realistic or High contrast.

Switching style does not reload the 3D view, and two cards on one dashboard can each keep their own style.

### Wall and facade colours

In the editor, a room's **Walls** fold sets one colour for all its walls. Each wall's own settings can override it for the room's side of that wall, so a wall between two rooms shows each room's colour. **Facade colour** in the Settings page colours the outside of the walls and the gables. **Floor colour**, under the floor material in the room form, colours the floor over its material; the planks, tiles or other pattern stay. Wall and floor colours show in Realistic and in the styles with natural materials, such as Cozy. Neon and the other styles ignore them. The first time you colour a wall or a floor, the 3D view beside the plan switches to Cozy so you can see the result, and tells you so.

### Tiles, frames, stairs and lamp shades

- **Tiles:** in a room's **Walls** fold choose **Whole wall** or **Up to a height**, for all walls or for one. **Tiled from** starts the tiles above the floor, for a splashback over a worktop. One wall also has **Begins** and **Ends**, for tiles behind a hob or a basin only; the label names the corner they are measured from. Then set the size of a tile and the colours of the tiles and the joints. In the 3D editor press **Colours** and **Tiles**, choose one and tap a room; **One wall** and **Half height** are there too.
- **Window and door frames:** **Window and door frames** in the Settings page colours them all. A window or door with its own **Frame colour** keeps that.
- **Doors and garage doors:** **Inside doors** in the Settings page colours all doors inside the house. A door with its own **Door colour** keeps that, and a second one is for the other side or the outside. An open door stays orange.
- **Glass doors:** a door of the type glass door has **Panes across**, **Panes down** and **Solid lower part**. A window with glazing bars has the panes too.
- **Solid doors:** **Panes at the top** puts a row of up to six panes in the top of the door, on both sides.
- **Stairs:** under **Appearance** the steps, the risers and the handrail each take a colour.
- **Lamps:** under **Appearance** the shade takes a colour. The lamp glows in it when it is on.

The colours that you choose for tiles, frames, doors, stairs and lamp shades show in every style, Day and High contrast too. The dark styles, such as Neon, show light colours a little softer. A part without a colour of its own follows the style.

### Own styles

Choose **More → Style of the house**. The page shows every style as a small house in its colours, and the one that is on is marked. A tap puts a style on this device, with **Undo**.

An editor can press **Make your own**. It starts from the style that is on; the house stays in sight while you choose a name, dark or light, and three colours. **More** has the rest: wood and tiles, shade at the foot of walls, evening light, floor pattern, dark tops of cut walls and the background. **Save** puts it on and first under **Your styles**. There you can change, copy and delete it, **Save as a file**, or **Share** it with others. **Open a style file** adds a style from such a file. [Styles](styles.md) shows each step.

A plan keeps up to 40 own styles. They appear in every style list, and you can name them in `home_3d.set_style` and by voice.

### Choosing a style per device or card

The **Appearance** setting of a device lists **Automatic** (follow Home Assistant's theme, follow the sun, or follow the house's style plan), then the styles that come with Home 3D, those of your packs and your own. A wall tablet can show Realistic while a desktop shows Neon.

On a dashboard card, set the style in the card editor or in YAML:

```yaml
type: custom:home-3d-card
theme: cozy              # a style id: neon, blueprint, day, realistic, one of your own (my_...),
                         # one of a pack (acme.looks/harbour), or focus, synthwave, cozy,
                         # evening, winter, model, pastel, warm (they work without their pack)
theme_evening: evening   # optional: the style from sunset on
theme_night: focus       # optional: the style at night
style_entity: input_select.sample_style   # optional, see below
```

`theme` also takes `auto` (Day while the sun is up, Neon after) and `house` (the house's style plan). Without `theme`, the card follows the Home Assistant theme. With `theme_evening` or `theme_night` set, `theme` is the day style. `style_entity` names an `input_select` or `input_text` whose state is a style id or name; while it names a style, it wins over the card's own choice.

### Zoom style

The house can switch to a second style as you zoom in. Choose it under **More → Views → What shows → Appearance → When zooming in**: any style except Realistic, one of your own, or the house's style plan. From afar the house keeps its style; as you zoom towards a room it blends into the zoom style. **Sets in** moves the start from early (an opened floor) to late (close up in a room, the default). **Only the room** limits the blend to the opened room, or the room in the middle of the view, and the rest of the house keeps its style. On a card:

```yaml
zoom_style: cozy     # any style id but realistic, my_..., or house
zoom_late: 70        # optional: 0 (early) … 100 (late)
zoom_scope: room     # optional: all (default) or room
```

### The house's style plan

**Settings → Scene → House plan style** holds one style for the day, one for the evening and one for the night. Every screen set to **Follow the house's style plan** uses it. Choose how it switches: by the sun (day while the sun is up, evening after sunset, night from the night time) or by the clock (three times you enter). An optional helper entity (an `input_select` or `input_text` that names a style, for example `cozy`) wins over the plan while it names a style. A device or card that has its own choice keeps it.

### Changing the style from an automation

The action `home_3d.set_style` shows a style on the named screens, then ends:

```yaml
action: home_3d.set_style
data:
  style: evening
  screens: ["Hallway tablet"]   # names set in the view's settings; leave out for every open screen
  minutes: 30                   # leave out to keep it until a style is chosen on that screen
```

Use `style: reset` to put the screens back to their own setting at once. A style chosen on a screen afterwards, in the device setting or on a card, ends one set this way.

### Saved views

A saved view keeps what a screen shows: the camera (angle, distance and the point it looks at), the floor, the open room, a style set from outside (`home_3d.set_style` or voice) and the layers (floating cards, power flow, heatmap). The home keeps up to 30 of them.

- **Save a view.** In the 3D view of the panel, turn and zoom to the picture you want, then choose **More → Views → Save this view**. It gets a name by itself, which you can change. Only editors see it. On a dashboard card, tap **+** in the bar of buttons.
- **Show a view.** Each has a small picture, its name and its floor under **More → Views**. Tap it. The floor and room open and the camera flies there in one smooth, eased flight.
- **Rename, sort, delete, start view.** Press **Edit** beside **Saved views**. **Opens with** chooses the view Home 3D opens with. On a card, **⋯** opens the same: ☆ opens the panel and the cards with this view, ✎ renames it and ✕ deletes it.
- **On a dashboard card.** Set `view_buttons: true` for all views, or a list of names. Set `start_saved_view: <name>` to open the card with a view. See [Card options](card-options.md).

A view whose room was removed opens its floor; a view whose floor was removed opens the whole house.

### Showing a place from an automation

The action `home_3d.show` flies the open screens to a saved view, a floor, a room or an entity. Give exactly one of `view`, `floor`, `room` and `entity`:

```yaml
action: home_3d.show
data:
  room: Hallway                 # or view: "Garden watch", floor: "First floor" (house: the whole house), entity: binary_sensor.front_door
  screens: ["Kitchen tablet"]   # names set in the view's settings or the card's option screen; leave out for every open screen
  minutes: 2                    # optional: then the screen flies back to where it was
```

A room matches its name, id, area or an alias. An entity shows its device, or else the room of its area. A view, floor or room that no home knows is an error that the automation trace shows. With no screen open, nothing happens. Screens in time travel and the editor ignore the action. A tap on a view button cancels a pending return.

### Voice

With the card's voice option on, say a sentence with a style word and a style: "style cozy", "switch the look to winter evening", "set style to realistic". "Reset the style" goes back to the screen's own style. The style names of your language work too (for example "Stil Wohnlich" in German).

### Windows and blinds

A window can have a sloped top, a triangular shape or a peak for a gable. Open the window's **Type** row and pick **Window with a sloped top**, **Triangular window** or **Gable window with a peak**, or choose the outline under **Shape**. Left and right are as you see them from the room. **Height** is the highest point and **Height of the low side** the lowest, measured from the sill; 0 makes a triangle. In a wall under a roof the top ends below the slope, so a height that is too large simply follows the roof. A shaped window has one sash. A triangle with two sharp lower corners has no side for hinges, so its sash tips into the room when it is open.

A cover that reports a slat tilt (a venetian blind) shows single slats in 3D. They turn with `current_tilt_position`, lie level when open and look like a shut shutter when closed, and the sunlight in the room follows them. If your integration reports the slats the other way round, tick **Invert slats (0 = open)** in the window's form. The 3D view, the sheet, the room panel and the value sent all turn round. For a roller shade that hangs inside the room, set **Blind sits** to **Inside the room**; the cassette and cloth then sit on the room's side of the wall.

![A loft with a glass front between two sloped windows](images/readme-windows.jpg)

**Tilt, turn and motors.** A window opens at its hinge side. It tilts too when it has a **Handle sensor** (open, tilted, closed) or a **Tilt sensor**. For a window that only tilts, pick **Tilt-only window** under **Type**: its hinge is at the bottom, and a contact, a tilt sensor or a motor shows it open. **Window motor** takes the cover that opens the window itself; say if it turns or tilts it. The window moves in 3D as far as the motor reports, and a tap opens its sheet with Open and Close, and Stop while it moves. The blind stays a field of its own: with both, the sheet has **Window** and **Blind**.

**How a door stands.** Link its sensor under **Contact**, and the door opens and closes in 3D with the real one. A **Drive** moves it as far as it reports. A door with neither stands as you choose under **Without a sensor**: **Closed**, **Half open**, **Open**, or **Own %** for a share you type. Garage doors and glass doors that open have the same choice. It only changes how the door looks: a door without a sensor never counts as open in the lists and warnings.

**Doors and windows that slide or fold.** The **Type** row has a picture for each kind. **Sliding glass doors** and **Bifold glass doors** are under **Glass down to the floor**. For a kind that slides or folds, **Opens** says if it goes to one side or from the middle, **Opens to** is the side as you see it from the room, and **Panels** is how many it has. With **From the middle**, each half can have its own sensor; without a second sensor both halves move together. A **Pocket door** goes into the wall, and a **Barn door** hangs on a rail in this room or on the other side. A **Stable door** has a field **Contact of the upper half**: link it, and the upper half opens alone. A **Fixed window** has no sensor, because it never opens. A **Round window** is a circle while width and height are the same, otherwise an oval; for a cross in it, pick **Window with glazing bars** first and then **Round** under **Shape**. An **Opening (no glass)** is a hole in the wall with wall under it, such as a serving hatch: **Sill height** says how high it starts. For a wall that does not reach the floor, pick **Opening (no door)**, make it as wide as the wall, and set its height to where the wall starts. **Side-hinged** and **side-sliding** garage doors follow the garage door's cover, as the other garage doors do.

![Sliding, bifold and arched glass in one wall, some of them open](images/guide-openings.jpg)

### Rooms inside the roof

Is the ceiling of your top floor the slope of the roof? Draw its rooms out to the low side walls. In the editor choose nothing, open **Details** in the floor's panel and tick **This floor is inside the roof**. **Low side walls** is the height from the floor to where the slope starts, 1 m at first. The roof moves with it, and the walls at both ends go up to the ridge. A roof you have keeps its shape and its pitch. Without one you get a gable roof of 35°. Take the tick away and the roof stands on walls of full height again.

Do the slopes start at different heights? The panel shows both, and **Edit in the roof tool** opens the roof, where each side has its own height.

Press **+ Roof window** and tap the plan for each window, then **Done**. Each one lies whole on the slope. The plan shows them as dashed outlines, because they are above the room. Size, blind, sensor and motor are in the **Roof** tool. In the 2D plan an open roof window is red.

A plan from a file or from an AI can have all this too, see [the plan format](plan-format.md#an-attic-rooms-inside-the-roof).

### A flat

Turn on **My home is a flat** in **Settings → Scene → Flat**, and say which floor you live on (0 is the ground floor) and how many floors the building has. The rest of the building shows around your home, with windows and an entrance. The floors below are solid. The floors above are light, and they show only when you move away, so they are never between you and your rooms. None of them is in the list of floors. With the neighbourhood map on, the building takes its real outline, and your home sits at its height in it. The rest of your own floor stays empty.

![A flat on the third floor of six, with the street map on](images/guide-flat-day.jpg)

### Underfloor heating

Open a room in the editor, unfold **Underfloor heating** and tick *This room has underfloor heating*. The floor glows warm while the room's thermostat heats, and blue while it cools. If something else switches your floor, such as a relay, a valve or a pump, choose it under *Shows when it heats*.

![A lounge and a kitchen with warm orange floors and an office with a blue floor](images/readme-heating.jpg)

### Bins

Place a waste bin from the library and link it to its calendar or to a sensor with the days left. It glows in the colour of its lid from 14:00 on the day before its collection until 12:00 on the day itself, and the list of the household says, for example, "Garden waste: Tomorrow". Change both times under **Settings → Household**.

### Finding a device and a starting floor

A floating card has a target button: it opens the floor of its device and flies to it. Under **Settings → Plan and units** you can choose the *Floor that opens first*. The Home 3D page and its wall tablets then open with that floor instead of the whole house. A dashboard card has its own `floor` option.

### Floating cards

The same rule holds for every card: solar, devices, TVs and speakers, 3D printers, cars, racks and modules.

- **A click opens the card large.** It can be anywhere on the card except on its buttons. A tap does the same, and so does Enter with the keyboard on the card's name. A click on a filament slot of a printer opens the card with the details of that slot. A TV opens [its sheet with a remote](#the-tv-and-its-remote) and a speaker its sheet with volume and sources: the controls grow out of the card.
- **Small in the house**, a button in a card's large view, keeps only its main figure over the house. This device remembers it for each card.
- **Nothing moves by itself.** A card moves only when the house moves. It stays where it is while you point at it, when a value changes and when you change its size. At an edge it moves in to grow, only as far as it must, and goes back when you make it smaller. It always lies fully inside the view, clear of the clock, the line, the floors and an open room.
- **A tap on a TV or a speaker shows its card first,** also when it is off, idle or paused, on a phone too. The tap switches nothing. The card says how the device is and has one button: turn on, play or pause. A second tap, or a tap on the card, opens the full controls. The ✕, a tap beside the card and Back close it.
- **A left and a right speaker are one card** when they play the same, and the controls are for both: a group of Home Assistant, or two speakers of one room whose names differ only in the side ("Desk left" and "Desk right"). With different music each has its own. A card that you pause stays for half a minute, so that you can play again.
- **A card is readable from every side.** It hangs to the right of its device and is never mirrored. The card of a TV or a speaker hangs close to it, above it where there is room.
- **One window at a time.** A card shown large, a device's sheet, a camera, a menu or a list closes the one before it. Each of them closes with ✕, with a click beside it and with Escape. Escape closes one step per press.
- **A card shows when you can read it.** When the house is too far away for that, the card waits; zoom in or open the room. Only what plays, prints, runs, charges or warns has a card. A device that is off has its icon behind the chip of its room, and a tap on the icon opens its sheet. A phone shows a card only for the TV or speaker you tapped, and for those you set to **Always**; for the others tap the icon, or open the menu of the room.
- **An opened room shows its own cards:** its TV and its speakers while they play, its 3D printer and its car. The cards of other rooms stay away. A TV or speaker whose card is closed shows its icon.
- **Tags on bins, mailboxes and plants** open what Home 3D knows about the item.

**When a card shows** is your choice, under **More → Views → Floating cards**. **Auto** shows it only while there is something to see, such as a film or a print. **Always** shows it from afar too, while the device is off and on a phone. **Never** keeps it away. **All cards** hides them all with one switch. Each device keeps its own choice.

![The list of floating cards with Auto, Always and Never for each](images/readme-cards.jpg)

To close one card on this device, use its ✕ at the top right. To get it back, tap the device, or choose **Auto** in the list. On a dashboard card, the **Cards** button in the energy row opens the list.

### The power flow

Tap the power figure in the bar at the foot, for example **House uses 1.4 kW**. The house steps back and its cables light up: the light runs from the source to what uses the power, faster and thicker with more watts. Sun is yellow, battery green, grid blue; a cable that carries power from two of them shows both.

![The power flow by day: the sun feeds the house, the car and the battery, and the rest goes to the grid](images/guide-flow-day.jpg)

- The biggest users carry their name and watts. Open a floor or a room to see the small ones too, or tap the end of a cable. Tap a name to open the sheet of that device.
- The key at the top says what the sun, the battery and the grid do now. A full circle gives power, a ring takes it: a battery that charges, or power you sell. A tap on the key opens **Power now** with the whole list; its bars have the colours of what gives the power. **House uses** leaves the car out: it has its own line. **Not measured** is what no sensor tells. A device always shows what its own sensor says. A source without a sensor stands in the list as **not measured**, and one whose sensor gives no value as **no reading**: then the house shows at least what its devices use. With two batteries of which one gives no value, the key says **1 of 2 measured**.
- A consumer unit is called a board here. With two or more boards the picture names them, and the cable between two of them has a white edge and says which way the power runs, for example **Garage board → Main board 2.3 kW**. On a phone, where both boards carry their name, an arrow and the figure say it.
- Tap a board to see what gives it power and where that goes, the biggest first. Escape or Back closes that card first, then the power flow.

  ![The garage board tapped: 1.5 kW from the battery, and all of it goes to the main board](images/guide-flow-board.jpg)

- While you turn the house the names go with it. They find their best places when it stands still.
- An open floor or room shows its own cables, and what runs through the inverter. Where one leaves the room it says where it leads.
- The ✕ beside the key brings back the view you had. So do Back and Escape. The same switch is under More → Views → What shows → **Power flow**, and a tile of the first screen can have it: see [A tile for the 3D view](phone-view.md#a-tile-for-the-3d-view).

It needs a board in the plan and at least one power sensor. When one is missing, a line says which; **Add a board** puts one in the plan and opens it. A plan without a board opens **Power now** from the figure as before. A second board that nobody has connected yet stays out of the picture until you say what feeds it: a line offers **Set up**, or hide it for good.

#### Gas and water

Choose a gas or water meter in **Settings → Energy**: a counter in m³ or litres, or in kWh for gas. When your Energy dashboard has one, Home 3D offers it. **Power now** and the key of the power flow then show what was used today, and **Power now** the cost too when the Energy dashboard knows it. Put a gas or water meter from the library in the plan, and the power flow shows the figure there as well. Both are only totals of the day: nothing flows through the cables, and they never count as electricity.

#### Boards and circuits

In the editor, choose **Energy** and open **Boards and circuits**. It lists every board with its circuits, their devices and the watts of each now. Tap a row to change it. A line under each board says where its power comes from, and **Not measured** is what no sensor tells.

![Boards and circuits in the editor: the two boards with their circuits and watts, and the same boards in the plan](images/guide-flow-editor.jpg)

- **Add a board** puts one more consumer unit beside the last one and opens it. Move it to its place in the plan.
- **Gets power from** says what feeds a board: the grid or another board. One that is an isolator only is **Not part of the power flow**.
- A board fed by another one can have the sensor on its feed. Above 0 means that power runs into it. Without a sensor its feed is what hangs on it, less what its battery or panels give.
- A circuit has a name, a power sensor if there is one, and rooms: whatever stands in those rooms is connected to it. **Add a device** in an open circuit puts one there, and **Connected to** beside a device moves it to another circuit, or straight to a board. Tap the name of a device to see it in the plan.
- The main board has the sensor of the grid (**Grid power**).
- Home 3D offers the devices that the Energy dashboard counts inside another one, and the channels of a circuit monitor. Nothing changes until you tap **Use this**.
- **Cables (Energy)** in the same panel lets you lay the cable between two boards by hand. Under **More** each point can have its own height, for a cable that comes down a wall or runs along a lower roof. **Reset route** gives the cable its own way back.

Deleting a circuit leaves its devices on the board. Deleting a board hands its circuits to the one that fed it; without the main board the next one takes its place with the sensor of the grid, and a message says which. Undo brings everything back. A plan without any of this works as before.

### The sheet of a device

A tap on a lamp switches it. A tap on any other device opens its sheet: on a phone from the bottom, on a wide window at the lower right. Hold a lamp to open its sheet too.

- **One large control**, by the kind of device: a bar for brightness or volume, plus and minus for the heating, a tall slider for a blind, the remote of a TV, the rooms a vacuum can clean, the picture of a camera.
- **A fan** has all its speeds, for example "1 of 6".
- **One main button** at the same place in every sheet, for example **Turn off**. After a tap it offers **Undo** for 6 seconds. A lamp that you switch in the 3D view shows the same offer at the bottom. Undo also brings back the brightness and the colour.
- **Last hours** shows the last day of the device. **All settings** opens Home Assistant's own window.
- **A lock** opens with a slide, so that no stray touch unlocks a door.
- **Plugs that must stay on**, such as the one of a freezer or the network, never switch from an icon or a list. Mark them in the editor with **Ask before switching**. Only their sheet switches them, and it asks first.
- **Close it** with the ✕, a pull down, a tap beside it, Escape or Back. Back and Escape always close what you opened last, and only that.

A tap action that you set yourself for a device still wins.

### Wall tablets: switch devices only in the opened room

Under **Settings → Screen and controls**, **Switch devices only in the opened room** helps on a wall tablet, where a stray touch can switch the wrong thing. With a room open, a tap on a device of another room opens that room and switches nothing. A tap on a device inside the opened room works as usual, and so does any tap when no room is open. The setting is per device and off by default.

## Privacy

The plan, its pictures and the packs are stored in Home Assistant's `.storage`, and the frontend only talks
to your own Home Assistant. There is no account, no licence check, no shop and no usage reporting.

Only the optional packs reach outside, and only to GitHub. Home Assistant (never your browser) asks
`api.github.com` and `raw.githubusercontent.com` when:

- an editor opens **Get more packs**, or **Browse packs** in the library (the list is kept for six hours),
- you install a pack from a GitHub link, or an editor opens an install link (`/home_3d?add=…`) or a set of packs, which
  shows a preview,
- it checks packs you installed from GitHub for updates, once a day by default. Set this to never under
  the row about updates on the **Extensions** page, under **Check for new releases**.

**Browse packs** ends with a link to the packs site, [packs.home3d.amluto.com](https://packs.home3d.amluto.com). It is
only a link: Home 3D never contacts the site and loads nothing from it. When you press the link, your browser opens the
site in a new tab and does not tell it which page you came from.

The neighbourhood map is the one other exception, and only when an admin asks for it. **Load surroundings** (and
**Load again**, and **Load the map** in the Start with the map note on an empty ground floor) sends one request from your browser to the public OpenStreetMap server `overpass-api.de`, or to
`overpass.kumi.systems` when the first one is busy. The request holds a box of the chosen radius (100, 150 or 250 m)
around the location set in Home Assistant, and nothing else. Home 3D stores the answer in your plan, so it shows the
map with no connection and asks again only when you tap Load again. Map data © OpenStreetMap contributors, under the
Open Database Licence ([copyright](https://www.openstreetmap.org/copyright)). The Sample Home has no map.

The only other outside addresses Home 3D loads are ones you enter yourself, such as a background picture by URL.

### People and the room sensors

With locating on, Home 3D creates one room sensor per tracked device. Those sensors carry the room and the person, and every Home Assistant user can read them, so "Show people to admins only" only hides the figure in Home 3D: it does not protect the data. Households that want the room hidden for real can tick "Do not create a room sensor per person" in the locating setup (`person_sensors: false`): devices that belong to a person then get no sensor (and no figure), and sensors made earlier are removed. Things without a person, such as keys, keep theirs. The default is unchanged.

## Furniture packs

Home 3D comes with nine packs, 1,924 items, ready to use offline: Living, Bedroom & kids, Kitchen & bath, Office & tech,
Decor & plants, Household & building, Garden & outdoor, Smart-home devices, and IT & network. The other packs (IKEA UK
range, UniFi, plants, games, hobbies, workshop, makers, festive and more) are added with one tap. All of them are free:
Home 3D does not sell item packs or put models behind a payment.

**From Home 3D 1.x?** 20 packs came with those versions. Your home has not changed: every item you placed is still
there, with its colours, lights, cars and racks, also without internet. To place *more* items of a pack that no longer
comes with Home 3D, add that pack. Home 3D says once which of them your home uses, with one button that adds them all.

### The Extensions page

Open **More → Change the house → Extensions**. It is one short page of rows. A tap on a row opens its details.

| Part | What is there |
|---|---|
| **Updates** | Shows only while a pack has one, with an **Update** button |
| **Get more packs** | The list of packs; **More styles** and **More languages** stand below it |
| **Your packs** | What you added. In a pack's row: **See what changes**, **Keep this release**, **Choose items** or **Add all**, **Roll back**, **Remove** |
| **Comes with Home 3D** | The 9 packs, 4 styles and 5 languages |
| **Make your own** | **Share my styles as a pack**, **Start a language pack**, **Check my pack**, **Your own items** and **Kits** (staircase, kitchen, wardrobe, bathroom) |
| **From a file or a link** | **Import pack files …**, **Import a pack folder …**, **Install from GitHub** |
| **The row about updates** | Says "All up to date" and when it last looked. Inside: **Check now** and **Check for new releases** |
| **Extras** | Your extensions with their settings, **Pets**, **Holidays** and **Easter eggs** |

**Help** and **Report a problem** are at the end.

![The Extensions page: Get more packs, your packs, what comes with Home 3D and make your own](images/view-extensions.jpg)

![Get more packs, with five packs of styles and an Add button beside each](images/view-get-packs.jpg)

You can add packs in five ways:

- **The packs site,** [packs.home3d.amluto.com](https://packs.home3d.amluto.com), shows every pack and every item with
  a picture and its size, also those of the packs you have. Press **Install** there, and Home 3D opens with a preview.
  The first time, the site asks for the address of your Home Assistant, which stays in your browser. This needs Home 3D
  1.24 or newer. See [install help](https://packs.home3d.amluto.com/help/install).
- **Browse packs** in the editor's library lists our packs without leaving Home 3D: furniture, styles and languages. Before
  anything installs, you see what it adds, changes and removes. **Sets** add several packs that belong together with one
  button. The library's search also finds items in our packs that you have not installed: **Add this item** adds that one,
  **Add the pack** all of them. Each group says how many free packs have more for it; press that line to see them. Tick
  **Only packs I have** to leave all of that out: it is kept on this screen.
- **A link** can open Home 3D with a preview of the packs it names. Check where each pack comes from. Nothing is added
  until you press the button, and only people who may edit the plan can add packs.
- **Extensions → From a file or a link → Install from GitHub** takes the link of any public pack. Home Assistant fetches only the pack's data
  files, checks them, and installs the version you were shown.
- **Extensions → From a file or a link → Import a pack folder …** takes a folder you downloaded yourself. Nothing is fetched. Old single-file
  packs still import.

You need not take a whole pack. Every preview has the list of its items with tick boxes; untick what you do not want.
The library then shows only the items you chose, and the pack's row on **Extensions** says, for example, "3 of 23 items". In that row, **Add all** adds the
rest without a new download, and **Choose items** adds or takes out single ones. An item that stands in a home is taken
out only after a question, and it stays in the plan. Updates bring new versions of your items, never new items. The
packs that come with Home 3D stay whole.

A pack is a folder of plain JSON: a `pack.json` that names the pack and its licence, and one file per item (see
[docs/packs.md](packs.md)). Packs are data only, with no code, pictures or links, and Home Assistant checks every
file on import. `python tools/fp3dpack.py validate <folder>` checks a pack before you import or publish it. A new pack
release changes nothing in your house until you update the items; auto-update is off by default.

Want to add something the library is missing? Build a pack and put it in a public GitHub repository of yours. Then
[add its address to the packs site](https://packs.home3d.amluto.com/add), so that others can find it. The site explains
[how to make a pack](https://packs.home3d.amluto.com/help/authors) and [what it checks](https://packs.home3d.amluto.com/safety).
All fields are in [docs/packs.md](packs.md). For a style or a language you write no file: Home 3D makes the pack for you, see
[Styles](styles.md) and [Languages](languages.md). The files of our own packs are in
[amluto-solutions/home-3d-packs](https://github.com/amluto-solutions/home-3d-packs). Pack ideas and questions belong in
[Discussions](https://github.com/amluto-solutions/home-3d/discussions); report bugs in the
[issue tracker](https://github.com/amluto-solutions/home-3d/issues/new/choose).

| A games room from the pack Games & sport | A home gym from the pack Hobby & fitness |
|:---:|:---:|
| ![A games room with a pool table, shuffleboard, air hockey, table football, pinball and arcade machines](images/readme-games.jpg) | ![A home gym with a rower, a treadmill, a bench with a barbell and a climbing wall](images/readme-gym.jpg) |

Racks, rack-mount gear, links to Home Assistant, the rack card and voice questions are in [docs/racks.md](racks.md).

3D printers with a live progress ring, chamber light, camera and an optional printer card are in
[docs/printers.md](printers.md).

## Your own 3D models

Bring a model of your own sofa: a glTF file (`.glb` or `.gltf`) of up to 100 MB. Open **More → Change the house → Extensions → Your own items**, start an item and press **Import a 3D model …**. Only administrators of Home Assistant can upload one. Home 3D makes it lighter in your browser and adds a simple version for wall tablets. The details are in [Own 3D models](packs.md#own-3d-models).

![A lounge with an imported sofa, chair and toy car in their own colours](images/readme-models.jpg)

## Development

```bash
cd frontend
npm ci
npm test
npm run typecheck
npm run build   # writes the bundles to custom_components/home_3d/frontend (committed)
```

Python tests use `pytest-homeassistant-custom-component` (`pip install -r requirements_test.txt`, then `pytest`).
Home Assistant does not run on Windows; use Linux, WSL or CI for the Python tests.
