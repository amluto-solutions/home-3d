# Home 3D guide

Everything in more detail than the [README](../README.md).

[Your first 10 minutes](#your-first-10-minutes) · [Updates and install by hand](#updates-install-by-hand-and-the-sidebar) · [Supported versions](#supported-versions) · [Tablets and phones](#tablets-and-phones) · [Dashboard card](#dashboard-card) · [Settings](#settings) · [Looks and styles](#looks-and-styles) · [Privacy](#privacy) · [Furniture packs](#furniture-packs) · [Development](#development)

## Your first 10 minutes

Want to look around before you build? Open the home menu, at the end of **More** in the 3D view, and choose **Load the sample home**. It adds a small demo house with placeholder devices, and your own plan is left alone.

1. **Draw one floor (about 3 minutes).** Choose **More → Edit**, then draw the outer walls and split them into rooms. Doors and windows go on the walls. Name each room. Press **?** to see the keyboard shortcuts and what the plan symbols mean.
2. **Add furniture (2 minutes).** Open the library, search for a sofa, a lamp or a radiator, and drop it in a room. The search understands UK and US words. Select an item to move, turn or resize it.
3. **Link a device (2 minutes).** Select a lamp, cover, sensor or camera and pick its Home Assistant entity in the item panel. Lights glow in 3D when they are on, and a tap toggles them.
4. **Look around (1 minute).** Go back with **← 3D** at the top. Drag to orbit, scroll or pinch to zoom, tap an item to use it, and hold or double-tap for the item's other actions.
5. **Try the 2D plan and the dashboard card (2 minutes).** **More → 2D** shows the flat plan, which suits a wall tablet (`?view=2d` opens it directly). To put the plan on a dashboard, add the [dashboard card](#dashboard-card).

Home 3D keeps restore points of the plan, so you can go back to an earlier version. It can also make a full backup of the plan, its pictures and the packs; take one before big changes.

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

![A photo of a floor plan with its four corners marked, and the same plan pulled straight](images/release-1210-straighten.jpg)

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

- **Wall tablets** should use the 2D plan or set the quality to **Tablet** (**More → View**, or `quality` on the card). Tablet is the lightest level. Moving decorations rest after 30 seconds without a touch, and shadows and weather are reduced. **Auto** picks it for Fire tablets it recognises, such as the Fire HD 10.
- **Locked tablet mode:** add `?tablet` to the panel address (for example in a kiosk browser's start URL) and the panel shows the floors, the rooms and a short **More**: no editor, no time travel and no Settings. `?tablet=0` turns it off again. You can also tick users for tablet mode in the settings. After a quiet spell the tablet returns to the whole house; `?idle=<seconds>` changes the wait and `?idle=0` disables it.
- **WebGL:** the 3D view needs hardware WebGL. If a tablet shows a blank 3D view, check that the browser is up to date and that hardware acceleration is on (Android System WebView and Fully Kiosk Browser use the system's WebView, so update that). Old or very cheap tablets can run out of graphics memory; use the 2D plan there.
- **Phones** can view and control the house, with a layout of their own: see [Phone view](#phone-view). Drawing works best on a computer or a tablet.

## The 3D view

The house fills the screen, and what you use most is at the bottom.

- **The line** says how the house is, for example "All is well · 7 lights on", and shows the power now. Tap it to open **More**.
- **The floors** stand above the line: **Whole house** first, then each floor from the top down.
- **The rooms** of a floor show above the floors when you choose the floor. They stay while a room is open. A row that is too long scrolls sideways, and an arrow shows on the side that has more.
- **The clock** is on from the start. Choose its corner, its size and what it shows under **More → View → Clock**, or switch it off there.
- **More** has a search field and everything else: "What's going on?", the energy, 3D or 2D, the styles, cameras, favourites, blinds, **Walk**, **Time travel**, **Share**, your saved views, the switch for floating cards, **View** (what this screen shows), the editor, Extensions and Settings.
- **The Cards button**, at the end of the line, hides all floating cards with one tap and brings them back with the next. On a phone it is at the top left, under the clock. See [Floating cards](#floating-cards).
- **Hide controls**, in More, leaves only the house and the clock. The eye in the corner brings the controls back.

With a keyboard, press `/` to search, Tab to reach the line, the floors and the rooms, and the arrow keys to move along a row. Escape goes one step back.

![A floor on a computer: its rooms, the floors and the line](images/view-desktop-floor.jpg)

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

### Icons on a floor with many devices

A floor with 13 devices or more would be full of icons. There Home 3D shows only the devices that are on, open, unlocked or in alarm. Each room has a number for the rest. Tap the number to open the room, which shows all its icons. They also show when you zoom in close to a room. To change this, open **More → View → Device icons**: **As needed** is this behaviour. **All devices** does the same on such a floor, and its numbers also count the lamps and other devices that have a 3D model. The other choices are **Important only**, **Only in the room I open** and **None**. A choice you made before stays. A dashboard card has the same setting in its form.

![A floor of a home with 150 devices](images/view-many-devices.jpg)

## Walk through the house

**Walk**, under **More**, puts you inside the house at eye height, where you see the most of the room.

- **Walk** with W A S D or the arrow keys. The letters go by their place on the keyboard, so on a French one they are Z Q S D. Q and E turn you, and Shift walks faster. On a touch screen use the stick. A click or a tap on the floor takes you there.
- **Look** by dragging. With a mouse or a touchpad you can also press **Look with the mouse** at the top. The view then follows the mouse, and a click counts for the point in the middle. When a device is there, its name shows. If the browser does not allow this, a line says so and dragging works as before.
- **Use a device** with a click or a tap on it. A lamp switches, a TV opens its view, and so on, as in the normal view: your own actions, the question before switching and view only all count. What is behind a wall or a shut door is not hit.
- **Change floors** by walking up or down a stair, also one from the Stair Kit. Keep walking and the view turns with the steps. The arrows at the top, or Page Up and Page Down, take you a floor up or down without a stair. They show where there is such a floor. You arrive near the same spot, in a free place, and look into the room.
- **Escape** does one thing at a time. It closes what is open, then it frees the mouse, then it ends the walk. **Exit walk** and Back end it too.

## Share the house

**Share**, under **More** in the 3D view, makes a picture or a video of one slow turn round the house. Pick a look from the small pictures (the whole house, the floors apart or one floor, by day or in the evening), drag the house to turn it, and tap **Share**. The symbol at the top changes the shape: portrait, square or landscape.

Left out are names, labels, device states, people, pets, cars, cameras and safes. The lamps are lit for the picture and do not show which ones are on. Under **⋯** you can add the surroundings from the map (the streets can show where the house is) and your own 3D models; both are off until you turn them on. The file is made on your device and goes only where you send it.

Where the browser has no share sheet, the button downloads the file. If the browser cannot make a video, only the picture is offered.

![The same house as a landscape picture by day and as a portrait picture in the evening](images/release-1220-share.jpg)

## The 3D view on a second screen

On a computer, **More → 3D in its own window** in the editor opens the 3D view in its own browser window. Put it on a second screen: every change in the plan shows there before you save, and you can select and drag items and devices in it. Close either window to get the 3D pane back. If nothing opens, allow pop-ups for your Home Assistant address in the browser.

## Phone view

A phone has the floors, the rooms and four buttons at the bottom of the screen: **Search**, **Cameras**, **Favourites** and
**More**. There is nothing to switch on. A link can open a place at once, for example in a notification:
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

## The TV view

Click a TV, or its card, to open it large: the picture, the title, the app and how far it is, with a remote beside it.
The power button is at the top. A TV that is off shows only that button. The view also opens when you closed the
TV's card, and the card stays closed until you bring it back under [Cards](#floating-cards).

**In an opened room** the TV has the first row of the room's panel, with what plays or its state. A click on it opens the
same view.

**One TV is one icon and one card,** however many players Home Assistant has for it. Place the TV item, then place its
players at it. A player of Music Assistant, Cast or DLNA within 40 cm of the TV item belongs to that TV. The icon shows the
best state of them all, and *Unavailable* only when none answers. A soundbar stays a device of its own. Set a player's
icon to *Always* to keep it beside the TV's.

Home 3D finds the TV's `remote.` entity by itself, also when Home Assistant lists the TV as several devices. The arrow
pad works with Android TV Remote, Samsung Smart TV, Philips TV, LG webOS, Sony Bravia, Vizio, Roku, Apple TV and
Android Debug Bridge (Fire TV). Without a known remote you still get play, volume and the source, as far as the TV's
media player offers them.

- **Keyboard:** the arrow keys, **Enter** (OK) and **Backspace** (back) go to the TV. **Escape** closes the view.
- **Hold** an arrow or a volume button to repeat it.
- **Power** turns the TV on or off through Home Assistant. Home 3D never sends the remote's power key, because on a
  Samsung Frame that key switches between art mode and TV.

In the editor, choose the TV and open **TV view** to pick another remote (or none), a camera that sees the TV, whose
live picture then shows in place of the artwork, and a script or another entity for the power button. To open a
dashboard page instead of this view, give the TV an own action for a tap. It counts for the TV and for its card.

## Settings

Settings opens as one compact dialog over the page you came from. Its topics are in five groups: House & plan, Appearance,
Screens, Live & extensions and System. The search box finds a setting by name. The Scene topic can also give the neighbours' houses from the map a gable roof. See [docs/settings.md](settings.md).

![The Settings dialog](images/home3d-settings-dialog.jpg)

## Looks and styles

A style is the whole look of the 3D view and the plan: colours, materials, lighting and background. Each screen can use a different one. The styles come in groups:

- **Neon and classic:** Neon (the default), High contrast, Day, Focus and Synthwave. Focus and Synthwave recolour the house with a palette.
- **Homely:** Realistic, Cozy, Cozy evening and Winter evening. Cozy and the two evening styles build the house once in natural materials: wood and tile floors, light walls, white window frames, a grey roof, darker wall feet and soft shadows. The evening styles also dim the light.
- **Designed:** Architectural model, Pastel and Wood and paper.
- **Own styles:** the ones you make (see below).

Switching style does not reload the 3D view, and two cards on one dashboard can each keep their own style.

### Wall and facade colours

In the editor, a room's **Walls** fold sets one colour for all its walls. Each wall's own settings can override it for the room's side of that wall, so a wall between two rooms shows each room's colour. **Facade colour** in the Settings page colours the outside of the walls and the gables. **Floor colour**, under the floor material in the room form, colours the floor over its material; the planks, tiles or other pattern stay. Wall and floor colours show in the Homely styles and in Realistic. Neon and the other classic styles ignore them. The first time you colour a wall or a floor, the 3D view beside the plan switches to Cozy so you can see the result, and tells you so.

### Own styles

Choose **More → Styles**. The dialog shows a tile for every style, with the house drawn large in the style you point at. An editor can choose **Make an own style from it** to copy a style and change it: a colour palette or natural materials, darker wall feet, soft shadows, evening dimming, floor structure, dark cut wall tops and the background. A plan keeps up to 40 own styles. They appear in every style list, and you can name them in `home_3d.set_style` and by voice.

### Choosing a style per device or card

The **Appearance** setting of a device lists **Automatic** (follow Home Assistant's theme, follow the sun, or follow the house's style plan), then the styles by group. A wall tablet can show Cozy while a desktop shows Neon.

On a dashboard card, set the style in the card editor or in YAML:

```yaml
type: custom:home-3d-card
theme: cozy              # a style id: neon, blueprint, day, realistic, focus, synthwave, cozy,
                         # evening, winter, model, pastel, warm, or one of your own (my_...)
theme_evening: evening   # optional: the style from sunset on
theme_night: focus       # optional: the style at night
style_entity: input_select.sample_style   # optional, see below
```

`theme` also takes `auto` (Day while the sun is up, Neon after) and `house` (the house's style plan). Without `theme`, the card follows the Home Assistant theme. With `theme_evening` or `theme_night` set, `theme` is the day style. `style_entity` names an `input_select` or `input_text` whose state is a style id or name; while it names a style, it wins over the card's own choice.

### Zoom style

The house can switch to a second style as you zoom in. Choose it under **More → View → Appearance → When zooming in**: any style except Realistic, one of your own, or the house's style plan. From afar the house keeps its style; as you zoom towards a room it blends into the zoom style. **Sets in** moves the start from early (an opened floor) to late (close up in a room, the default). **Only the room** limits the blend to the opened room, or the room in the middle of the view, and the rest of the house keeps its style. On a card:

```yaml
zoom_style: cozy     # any style id but realistic, my_..., or house
zoom_late: 70        # optional: 0 (early) … 100 (late)
zoom_scope: room     # optional: all (default) or room
```

### The house's style plan

**Settings → Scene → House plan style** holds one style for the day, one for the evening and one for the night. Every screen set to **Follow the house's style plan** uses it. Choose how it switches: by the sun (day while the sun is up, evening after sunset, night from the night time) or by the clock (three times you enter). An optional helper entity (an `input_select` or `input_text` that names a style, for example `cozy`) wins over the plan while it names a style. A device or card that has its own choice keeps it. The plan format is now version 4: an older Home 3D opens such a plan read-only.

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

- **Save a view.** In the 3D view of the panel, turn and zoom to the picture you want, then choose **More → Save this view**. Enter a name. Only editors see it. On a dashboard card, tap **+** in the bar of buttons.
- **Show a view.** Tap its name under **More**. The floor and room open and the camera flies there in one smooth, eased flight.
- **Rename, delete, start view.** Tap the pencil beside the names (**⋯** on a card). Each view then shows ☆ (open the panel and the cards with this view; tap again to stop), ✎ (rename) and ✕ (delete).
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

A cover that reports a slat tilt (a venetian blind) shows single slats in 3D. They turn with `current_tilt_position`, lie level when open and look like a shut shutter when closed, and the sunlight in the room follows them. If your integration reports the slats the other way round, tick **Invert slats (0 = open)** in the window's form. The 3D view, the quick menu, the room panel and the value sent all turn round. For a roller shade that hangs inside the room, set **Blind sits** to **Inside the room**; the cassette and cloth then sit on the room's side of the wall.

### Underfloor heating

Open a room in the editor, unfold **Underfloor heating** and tick *This room has underfloor heating*. The floor glows warm while the room's thermostat heats, and blue while it cools. If something else switches your floor, such as a relay, a valve or a pump, choose it under *Shows when it heats*.

### Finding a device and a starting floor

A floating card has a target button: it opens the floor of its device and flies to it. Under **Settings → Plan and units** you can choose the *Floor that opens first*. The Home 3D page and its wall tablets then open with that floor instead of the whole house. A dashboard card has its own `floor` option.

### Floating cards

The same rule holds for every card: solar, devices, TVs and speakers, 3D printers, cars, racks and modules.

- **A click opens the card large.** A tap does the same, and so does Enter with the keyboard on the card's name. A click on a filament slot of a printer opens the card with the details of that slot. A TV opens [its own view with a remote](#the-tv-view), from its card and from the TV itself.
- **The solar card has three sizes.** Each click goes to the next one: normal, with every detail, small. The size with every detail needs a solar forecast or an export meter in the energy dashboard. The ⤢ button opens the card large. On a phone a tap opens it large at once.
- **− and + on the other cards** make a card small or normal in the house. On a touch screen a card in the Home 3D page is a small sign without these buttons.
- **This device remembers the size of each card.** The pointer alone never changes a size.
- **Nothing moves by itself.** A card moves only when the house moves. It stays where it is while you point at it, when a value changes and when you change its size. At an edge it moves in to grow, only as far as it must, and goes back when you make it smaller. It always lies fully inside the view, clear of the clock, the line, the floors and an open room.
- **A card is readable from every side.** It hangs to the right of its device and is never mirrored.
- **One window at a time.** A card shown large, the TV view, a camera, a menu or a list closes the one before it. Each of them closes with ✕, with a click beside it and with Escape. Escape closes one step per press.
- **An opened room shows its own cards:** its TV (also when it is off), its speakers that play, its 3D printer and its car. The cards of other rooms stay away. A TV or speaker whose card is closed shows its icon.
- **Tags on bins, mailboxes and plants** open what Home 3D knows about the item.

To hide all cards, use the **Cards** button. To close one card on this device, use its ✕. To get it back, open **More** and tap **Cards** (on a dashboard card, the **Cards** button is in the energy row). The list has a switch for each card, **Show all** and **Hide all**. A number, for example 2/3, says how many cards show. A card you closed yourself stays closed when the Cards button brings the others back.

### Wall tablets: switch devices only in the opened room

Under **Settings → Screen and controls**, **Switch devices only in the opened room** helps on a wall tablet, where a stray touch can switch the wrong thing. With a room open, a tap on a device of another room opens that room and switches nothing. A tap on a device inside the opened room works as usual, and so does any tap when no room is open. The setting is per device and off by default.

## Privacy

The plan, its pictures and the furniture packs are stored in Home Assistant's `.storage`, and the frontend only talks
to your own Home Assistant. There is no account, no licence check, no shop and no usage reporting.

Only the optional furniture packs reach outside, and only to GitHub. Home Assistant (never your browser) asks
`api.github.com` and `raw.githubusercontent.com` when:

- an editor opens **Browse packs** in the library (the list is kept for six hours),
- you install a pack from a GitHub link, or an editor opens an install link (`/home_3d?add=…`) or a set of packs, which
  shows a preview,
- it checks packs you installed from GitHub for updates, once a day by default. Set this to never under
  **Extensions → Pack updates**.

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

Home 3D includes 3,982 items in 20 built-in packs, ready to use offline. Furniture packs are free: Home 3D does not
sell item packs or put models behind a payment. You can add packs in five ways:

- **The packs site,** [packs.home3d.amluto.com](https://packs.home3d.amluto.com), shows every pack and every item with
  a picture and its size, also those of the packs you have. Press **Install** there, and Home 3D opens with a preview.
  The first time, the site asks for the address of your Home Assistant, which stays in your browser. This needs Home 3D
  1.24 or newer. See [install help](https://packs.home3d.amluto.com/help/install).
- **Browse packs** in the editor's library lists our packs without leaving Home 3D. Before
  anything installs, you see what it adds, changes and removes. **Sets** add several packs that belong together with one
  button. The library's search also finds items in our packs that you have not installed: **Add this item** adds that one,
  **Add the pack** all of them.
- **A link** can open Home 3D with a preview of the packs it names. Check where each pack comes from. Nothing is added
  until you press the button, and only people who may edit the plan can add packs.
- **Extensions → Install from GitHub** takes the link of any public pack. Home Assistant fetches only the pack's data
  files, checks them, and installs the version you were shown.
- **Extensions → Import a pack folder** takes a folder you downloaded yourself. Nothing is fetched. Old single-file
  packs still import.

You need not take a whole pack. Every preview has the list of its items with tick boxes; untick what you do not want.
The library then shows only the items you chose, and **Extensions** says, for example, "3 of 23 items". There, **Add all** adds the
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
All fields are in [docs/packs.md](packs.md). The files of our own packs are in
[amluto-solutions/home-3d-packs](https://github.com/amluto-solutions/home-3d-packs). Pack ideas and questions belong in
[Discussions](https://github.com/amluto-solutions/home-3d/discussions); report bugs in the
[issue tracker](https://github.com/amluto-solutions/home-3d/issues/new/choose).

Racks, rack-mount gear, links to Home Assistant, the rack card and voice questions are in [docs/racks.md](racks.md).

3D printers with a live progress ring, chamber light, camera and an optional printer card are in
[docs/printers.md](printers.md).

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
