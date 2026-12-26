# Settings

Open it with **More → Change the house → Settings**. Settings opens as one compact dialog over the page you came from. The 3D view, the editor or Extensions stay as they
were behind it. When you close the dialog, you are back where you were.

![Settings with a search for bin day: four settings match](images/home3d-settings-dialog.jpg)

After a change, a line at the bottom says what is new, with **Undo**, for 10 seconds. **More → Recent changes** keeps the last
changes with the old and the new value, also after a reload.

## The five groups

The topics are on the left, in five groups. The topic you choose is on the right. The dialog keeps its size from one
topic to the next.

| Group | Topics |
|---|---|
| **House & plan** | Homes, Plan and units, Scene, Energy, Favourites and buttons |
| **Appearance** | Appearance, 3D view, Live effects |
| **Screens** | Screen and controls, Wall tablets, Card templates, Cameras and doorbell |
| **Live & extensions** | Warnings, Household, People, Voice, Pack updates |
| **System** | Who can edit, Backup, Advanced |

Each topic says at the top who its settings affect: the whole home, or this device only. The old switch between "This home"
and "This device" is gone. The topics of both sides are in the one list.

The longer explanations are hidden. Press **Help** at the top to show them under each setting; press it again to hide them.

## Search

Type in the search box what you look for, in your own words: "screen saver", "bin day" or "how do I change the language". What fits best is at the top. A plural or a typing mistake does no harm. The choices of a setting ("analogue") and the fields inside a part ("gas meter") count too.

Settings also finds what is somewhere else: on the **Extensions** page, in the editor (the roof, a TV, a robot vacuum) or in
the menu of the 3D view (**Share**, **Walk**). Its button leads there. Use the arrow keys to move, **Enter** to open a result
and **Escape** to close the dialog. A result opens its topic and marks the setting. A link can open a topic or a setting
directly:

```
#settings/<topic>/<setting>
```

## Closing

Press **Escape** or the close button ("Back to 3D" or "Back to Editor"). While the dialog is open, no key reaches the plan
behind it.

## Card templates take the whole width

[Card templates](card-options.md#card-templates) need room for the form and the preview. The topic uses the whole width of
the dialog, and the list of topics folds away. **All settings** brings the list back.

![Card templates in the dialog](images/home3d-card-templates.jpg)

## Narrow windows

In a narrow window the topics become a choice under the search box.

## Check the plan

**Settings → Plan and units → Check the plan** lists links to things Home Assistant no longer has, letters broken by an
import and what Home 3D linked by itself. Each line has its repair beside it.

## Rest when nobody uses this screen

**Settings → Screen and controls** has this switch for the device you are on. Tablets rest by themselves after five
minutes; a computer or a phone only when you switch it on. You can set the time, a dimmer screen at night, only the
clock late at night, one or two sentences that matter now, and a slow turn of the house.

## A screen that shows by itself what happens

**Settings → Screen and controls → Live director on this screen** is for a wall screen. When the doorbell
rings, the view looks through the camera at the door, or flies to the room of the doorbell when no camera is on the plan.
For that, the doorbell needs an area in Home Assistant or a place on the plan. A new warning shows its room. The view goes
back after 30 seconds. It is off on every screen until you
switch it on there. The doorbell and warnings are on from the start. Movement at a camera, finished appliances and live
pictures are your choice, under **Settings → Cameras and doorbell**.

## The 3D view on this device

**Settings → 3D view** has these choices for the device you are on:

- **The roof opens as you zoom in:** **Early**, **Normal**, **Late** or **Never**.
- **Show tiles on:** **Phones only** or **All screens**. See [Your own tiles](phone-view.md#your-own-tiles).
- **Home Assistant menu button:** the button that opens Home Assistant's menu when its sidebar is hidden. When it is off, you find it under **More**.

## Restore points

**Settings → Backup** has the earlier versions of your plan. Choose how many stay and for how long, and **Keep** the ones
that must never go. See [Your first 10 minutes](guide.md#your-first-10-minutes).

## Card times for this device

**Settings → 3D view** has two times, in seconds, that belong to the device you are on:

- **Close a card shown larger after** closes a [card shown larger](card-zoom.md) after this time without a touch. Empty:
  it stays open.
- **A touched card follows its rule again after** says how long a touched card stays although its
  [show rule](show-and-hide.md#a-card-you-touch) would hide it. Empty: 30 seconds.

## Surroundings: gable roofs for the neighbours

**Settings → Scene → Surroundings → Neighbours' houses with a gable roof** gives the houses from the map a simple gable
roof. The ridge runs along the longer side of the house, and the height from the map is the height of the ridge. The
setting is off by default. Halls, blocks of flats and winding buildings stay blocks. The setting does nothing while the
neighbours are drawn as flat outlines. It is stored as the optional key `roofs` in the surroundings (see
[plan-format.md](plan-format.md)).
