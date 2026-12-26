# Phone view

On a phone, the first screen of Home 3D answers three questions: is all well, what is on, and what do you want to do next.
There is nothing to switch on.

![The first screen of a phone: the state of the house, the weather, the house, four tiles, the energy and the tab bar](images/view-phone-floor.jpg)

| Part | What it does |
|---|---|
| **The state** | How the house is, in words: "All is well", or the first thing you need to know and where it is. The dot is green, amber or red, and a water leak or smoke colours the whole button. During the cheap rate it says so here. A tap opens **What's going on?** |
| **☰** | Opens the menu of Home Assistant. Switch it off under **Settings → 3D view → Home Assistant menu button**. |
| **The weather** | The symbol and the temperature. A tap opens the hours and the days ahead. |
| **Search** | Finds a device, a room or a command, such as "share". |
| **The floors** | One small button above the tiles with the floor you see, or **House** for all of it. A tap opens the list, from the top floor down. |
| **Four tiles** | The lights that are on with **Off**, the front door, the heating, and **Good night**. When you choose a floor, the tiles are the lights and the rooms of that floor. |
| **The energy** | What the house uses now. A tap shows more. |
| **The tabs** | **House**, **Rooms**, **Cameras** and **More**. A second tap on the open tab goes back to the house. |

**Off** on a tile turns into **Undo** for six seconds. A tap on the empty sky hides everything but the house and the tabs; the
next tap brings it back.

## Your own tiles

<img src="images/view-phone-tiles.jpg" width="300" alt="Tiles of the first screen: two pages of tiles, Add a tile, Show tiles on, and Automatic">

Home 3D fills the tiles with what your home has, and your favourites and own buttons follow on the next pages. To choose for
yourself, hold a tile, or go to **More → Change the house → Tiles of the first screen**. You need the right to edit the plan.

- **Move**: hold a tile and drag it, also to another page. With a mouse, just drag. With a keyboard, use the arrow keys.
- **Add**: tap **Add a tile** and search. Every device, sensor, person, scene, script and automation of Home Assistant is
  there, and so are your rooms and own buttons. You can have 1 to 24 tiles.
- **Change**: tap a tile. Choose what it is for, its name, and whether it shows its name, its value or both.
- **On a tap**: the tile does what fits the device. Or choose another thing: open the details, switch on and off, open a page
  of Home Assistant, perform an action, or nothing. **Ask first** makes it wait for a second tap.
- **Delete** takes a tile away. One tile alone fills the whole width.

**More** on that page has the icon, the value of another device, and the on and off button. Each change is saved at once and
has **Undo**. **Automatic** gives the choice back to Home 3D.

### On a tablet, a computer or an opened foldable

A larger screen has the same tiles in one row above the bar, as many as fit. Swipe the row or press an arrow for the
others. Hold a tile, or click it with the right mouse button, to change it. The row makes room for an open room, the camera wall and time travel.

To have them on phones only, go to **More → Change the house → Tiles of the first screen** on that screen and set **Show tiles
on** to **Phones only**. The same choice is in **Settings → 3D view**. Each device keeps its own choice. A foldable uses it when
it is open, and has its four tiles when it is closed.

![An opened foldable: the floors at the left and the tiles in one row](images/view-foldable.jpg)

The tiles are saved with the plan, so every device shows the same. Only an administrator of Home Assistant can choose an action.
A tile whose device is gone does not show, and the page says which one it is.

## Good night

The tile opens a page that says what it does before it does it: the lights in the house, the lights outside, TVs and music.
Take away what may stay on. Open doors and unlocked locks are named on the page. Home 3D never closes or locks a door by
itself.

## A room and its devices

Tap a room to open it. Round buttons show what is on, open or running. The bar below has the room's name, the ✕ and
**Scenes**. Tap the name, or the room again, for its menu: one slider for all the lights, the scenes and the devices.

<img src="images/view-phone-open.jpg" width="300" alt="The lounge open on a phone"> <img src="images/view-phone-room.jpg" width="300" alt="The menu of the lounge on a phone">

A tap on a lamp switches it. A tap on any other device opens its sheet, with one large control and one main button.
Hold a lamp to open its sheet too.

<img src="images/view-phone-sheet.jpg" width="300" alt="The sheet of a bedside lamp"> <img src="images/view-phone-tv.jpg" width="300" alt="The sheet of a TV with the picture of the film and the remote">

## Cameras, search and power

**Cameras** shows every camera, the front door first. Tap one to see it large. The search button at the top finds rooms
and devices and lets you switch them. A tap on the energy line opens the power of the house and what uses it now.

### The names in "What uses power now"

Each device has the first name that Home 3D finds:

1. the name you gave it in your plan;
2. the name you gave it on Home Assistant's Energy dashboard (**Settings → Dashboards → Energy → Individual devices**);
3. the name of the device in Home Assistant, without words such as "Power".

A circuit whose devices are listed on their own shows only what is left of it, for example "Top floor, other".

<img src="images/view-phone-cameras.jpg" width="260" alt="The cameras on a phone"> <img src="images/view-phone-search.jpg" width="260" alt="A search for lamp with a switch for each"> <img src="images/view-phone-energy.jpg" width="260" alt="The power of the house on a phone">

## The weather

Tap the temperature at the top. The page has the weather now, the next 48 hours as one curve with rain and wind, and the days
ahead. Tap a day for its hours. The forecast comes from the weather entity of your home (**Settings → Scene**).

<img src="images/view-phone-weather.jpg" width="300" alt="The weather page on a phone">

## Rooms and More

**Rooms** starts with the rooms where something is on. Then come all rooms by floor, the ground floor first, with the lights on
and the temperature. Rooms with nothing to control or read are in the last line, **Other rooms**.

**More** has the style of the house, **Views** (with your saved views), your favourites, **Share**, the settings of this phone and **Recent changes**, where you can undo a setting. The last row,
**Change the house**, is for people who may edit: the editor, the extensions and the settings.

To close a page, pull it down with your finger, or tap its ✕. A long page scrolls to its top first.

A tablet or a computer has the same parts in another place: see [The 3D view](guide.md#the-3d-view).

<img src="images/view-phone-more.jpg" width="300" alt="More on a phone">

## What's going on?

Tap the state of the house at the top.

<img src="images/view-phone-now.jpg" width="300" alt="The list What's going on on a phone">

The list puts what needs attention first:

1. warnings (smoke, water, alarm);
2. open windows and doors, and open locks;
3. who is home and the household;
4. lights, cars and energy.

When nothing needs attention, the first line says "All is well" and who is home or out. A tap on a line flies to that place. Some lines have a
button: **Lights off** switches off the lights that are on, and **Lock** locks a lock.

## House check

The house check is a button on the list. Use it before you go out or to bed. It steps through each open window, each
open lock and each lit room in turn. You close, lock or switch off the item, or go on to the next one.

## The phone view on a dashboard card

Set `phone: true` on a card, or use a [card template](card-options.md#card-templates) made for a phone. A phone card fills
the screen, so put it on a view of its own in panel mode. A card has a bar of its own with **Now**, the **rooms** of each
floor as tiles, the **blinds** and **More**.

![The rooms of a floor as tiles on a phone card](images/home3d-phone-rooms.jpg)

### Places of your own

A card can add up to two places of its own to the bar. Set them in the card form under **The bar on the phone**, or in
YAML:

```yaml
type: custom:home-3d-card
phone: true
phone_places:
  - kind: lights
  - kind: action
    name: Evening
    icon: 🌙
    entity: scene.evening
```

![A bar with Lights and Evening as places of its own](images/home3d-phone-places.jpg)

| `kind` | What it does | Other keys |
|---|---|---|
| `lights` | Opens a page with the lamps of the house by floor: all on, all off, and each lamp. The number on the place is the number of lamps that are on. | |
| `climate` | Opens a page with the thermostats of the house by floor. | |
| `action` | Runs a scene, script, button or automation. | `entity` (required) |
| `link` | Opens a page inside Home Assistant. | `path`, for example `/lovelace/energy` (required) |

Each place can have its own word under the symbol (`name`, up to 24 characters) and its own symbol (`icon`, an emoji or
a short sign). A `link` goes only to a path inside Home Assistant, never to another site. A place with nothing to show,
such as Lights in a house with no lamps, stays away.

### Favourites

The favourites of the house (**Settings → Favourites and buttons**) stand as big buttons on top of "What's going on?".

### Leaving parts out, and starting with the list

```yaml
phone_hide: [rooms, covers, favorites]   # leave out the rooms, the blinds or the favourites
phone_start: now                         # open with the list instead of the house
```

Both options are in the card form under **The bar on the phone**.

## Links for notifications

A link into Home 3D can open a place at once. This is useful in the notification of an automation: a tap on the
notification lands in the right place. The links work on `/home_3d`, the address of the panel.

| Link | Result |
|---|---|
| `/home_3d?view=now` | Opens the list "What's going on?". It works on every screen. |
| `/home_3d?room=kitchen` | Opens a room. Use the name or the id of the room. |
| `/home_3d?show=binary_sensor.back_door` | Flies to the device that has this entity. |

```yaml
action: notify.mobile_app_my_phone
data:
  message: The back door is open.
  data:
    url: /home_3d?show=binary_sensor.back_door
```
