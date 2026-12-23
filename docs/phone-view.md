# Phone view

On a phone, the Home 3D page keeps its buttons at the bottom of the screen, within reach of the thumb. The house stays in
the picture above them. There is nothing to switch on.

![A floor on a phone: its rooms, the floors and the four buttons](images/view-phone-floor.jpg)

| Row | What it does |
|---|---|
| **Rooms** | Shows when you choose a floor. Tap a room to open it. The row stays while the room is open, so the next room is one tap away. |
| **Floors** | Always there: **Whole house**, then each floor from the top down. A home with one floor has only the row of rooms. |
| **Search** | Finds a device, a room or a command, such as "share". Before you type, it lists every room with its temperature. |
| **Cameras** | All cameras of the house. The button shows when the plan has a camera. |
| **Favourites** | Your favourites from **Settings → Favourites and buttons**, and all lights and all blinds of the floor you see. |
| **More** | Everything else: what is going on, the energy, 3D or 2D, the style, blinds, walk, time travel, share, the view settings, the editor and Settings. |

A row that is too long scrolls sideways. An arrow shows on the side that has more.

The clock is at the top left. The energy values under it open the energy card. A tablet or a computer has the same rows and
the same **More**, with one line in place of the four buttons: see [The 3D view](guide.md#the-3d-view).

![More on a phone](images/view-phone-more.jpg)

## What's going on?

Open it from **More**. When something needs you, a line above the floors says so, and a tap on it opens the list.

![The list "What's going on?" on a phone](images/view-phone-now.jpg)

The list puts what needs attention first:

1. warnings (smoke, water, alarm);
2. open windows and doors, and open locks;
3. who is home and the household;
4. lights, cars and energy.

When nothing needs attention, the list says "All is well". A tap on a line flies to that place. Some lines have a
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
