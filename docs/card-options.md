# Card options and templates

The dashboard card (`custom:home-3d-card`) takes its options from the card form or from YAML. This page lists the
options that came with Home 3D 1.8.0. The older options are in the [guide](guide.md#dashboard-card).

## Options

| Option | Meaning |
|---|---|
| `surroundings: false` | Draws the house on this card without the neighbourhood from the map. The plan keeps the map, and the OpenStreetMap credit leaves the card too. The card form has the switch under **Show**, and only when the plan has a map. |
| `rooms: [kitchen, lounge]` | Shows only these rooms and outdoor areas, by id. See [Rooms on their own](#rooms-on-their-own). |
| `phone: true` | Uses the [phone view](phone-view.md) on this card. |
| `phone_hide`, `phone_start`, `phone_places` | Parts of the phone bar. See [Phone view](phone-view.md#places-of-your-own). |
| `phone_solo: false` | A room you jump into shows with the rest of the house. Without this option it stands alone in the picture. See below. |
| `template: <id>` | Takes the options from a card template. See [Card templates](#card-templates). |
| `view_buttons: true` / `[names]` | Shows the home's [saved views](guide.md#saved-views) as buttons under the 3D view. `true` shows all of them, and an editor can also save and manage views there. A list shows only the views named, in that order. The card form has the switch **Saved view buttons**. |
| `start_saved_view: <name>` | The card opens with this [saved view](guide.md#saved-views) (name or id) instead of the home's own start view. |
| `device_actions: {…}` | Sets an own tap, hold and double tap per device for this card only. See [Device actions](#device-actions). |
| `view_only: true` | The card only looks, for a wall tablet: it shows everything and switches nothing. See [View only](#view-only). |
| `floor_tabs: true` / `false` | How the card switches floors. Without the option, a card as narrow as a phone (600 px or less) shows the floors as tabs at the top left: **Whole house** first, then each floor from the top down. A wider card shows the small floor pictures at the side, as before. `true` shows tabs at every size, and `false` keeps the pictures on a phone too. With tabs, the name boxes of the floors over the house are left out. When the full names do not fit, the tabs show short names: **House** for the whole house, and each floor without the word that all floor names share at the end or the start (Top floor, First floor and Ground floor become **Top**, **First** and **Ground**). Screen readers still get the full names, and a floor whose short name would be empty or read like another tab keeps its full name. A row of tabs still too long for the card scrolls sideways and fades out at the end that has more. The card form has the choice under **Show**, below **Floor switcher**. A card that has no floor switcher (`floor_thumbs: false`, a start floor without the switcher, `rooms`) and the phone view are not changed. |

Which icons and floating cards show is not a card option: it is a rule of the item, the same on every card and screen
(see [Show and hide rules](show-and-hide.md)). Any dashboard card's floating cards can be
[shown larger](card-zoom.md).

## Device actions

`device_actions` gives a device on this card its own tap, hold and double tap. Each key is an entity id. Each gesture
(`tap`, `hold`, `double_tap`) takes the same action as an item in the plan (the **Taps** row in the item panel), with the same names and fields:

| `action` | What it does | `target` |
|---|---|---|
| `none` | Nothing happens. | |
| `default` | Puts the plan's own action aside for this card and does what the device does by its kind. | |
| `toggle` | Switches the device. | Another entity, else the device itself. |
| `more_info` | Opens the device's sheet. For another entity, or one that is not placed in the plan, it opens Home Assistant's details window. | Another entity, else the device itself. |
| `camera` | Opens the camera menu. | Another camera, else the device itself. |
| `navigate` | Opens a dashboard path. | The path (required). |
| `url` | Opens a link: a path on this Home Assistant, or an `https://` address (another host asks first). | The link (required). |
| `perform_action` | Runs a Home Assistant action. | `domain.service` (required). `data` is sent with it. |

Add `confirm: true` to ask first, and `confirm_text` for your own question.

```yaml
type: custom:home-3d-card
device_actions:
  light.hall:
    tap:
      action: more_info
    hold:
      action: perform_action
      target: script.goodnight
      confirm: true
  cover.roof_window_blind:
    tap:
      action: none
```

How it works:

- The card's setting wins over the plan's own action for that gesture on this card. The other gestures keep the plan's actions. Other cards are not changed.
- A gesture that is not set does what it did before.
- An action that could not run (an unknown `action`, a `navigate` without `target`, a `perform_action` that is not `domain.service`, a link that is not allowed) counts as not set. A typo in the YAML never swallows a tap.
- A card with `view_only: true` and time travel switch nothing. A `toggle` or `perform_action` is left out there and the device does what it did before. Links and `none` still work on a card that only looks.
- A device that asks before switching (**Ask before switching** in the plan) asks before a `toggle` or `perform_action` of the card too.

## View only

With `view_only: true` (in the card form: **View only**) the card shows the house with its states, turns, zooms, opens
rooms and follows links, but a touch switches nothing. The card sends no service call and saves nothing in the plan.
The room panel shows its controls locked, and the device sheets, the all-off button, scenes, swipe dimming and the
microphone are left out. Home Assistant's own details window is not part of the card: a long press still opens it, and
you can switch there. It is a guard against a touch by accident, not a permission: for that, use a Home Assistant user
with fewer rights.

## Rooms on their own

`rooms` shows only the rooms and outdoor areas in the list, with their furniture, devices, doors and windows. The other
rooms, the floors, the roof, the map and the floor pictures are left out. The devices of the hidden rooms are still read,
so counts and warnings stay right. When the list holds one room, the card opens it with its panel.

A wall that a hidden room shares keeps the thickness of an inner wall, and the door of the neighbour stays in it. Our flat
and gable roofs have no frame that keeps the whole footprint, so the roof is left out while rooms stand alone.

On a phone, **More → Views → Room on its own** does the same for the room you jump into. Each device chooses for itself. It is on until a
device or the card switches it off (`phone_solo: false`). The card form has the switch in its phone section.

## Card templates

A card template is a card that you set up once and use on many cards. Use it when several wall tablets or phones must
look the same. The card only names the template:

```yaml
type: custom:home-3d-card
template: hall_tablet
```

Every change to the template reaches each card that uses it, and no reload is needed. An option written in the card's
own YAML wins over the template, so one tablet can differ in one thing. The template is kept in the plan, so a backup
holds it.

![The Card templates page](images/home3d-card-templates.jpg)

### The page

Open **Settings → Card templates**. The page has these parts:

- A list of templates by kind: **Screens** (tablets and large screens) and **Phones**. Each list ends with
  **+ New template**.
- The name of the chosen template. When you change the name, the id follows it, and the old id still works for the cards
  that use it. **Duplicate** copies the template. **Delete** removes it.
- **How to use the template on a dashboard** (folded) shows the YAML to copy.
- The card form in tabs: General, View, Show, Features and Wall tablet.
- A preview beside the form, on a screen you choose (a phone template shows on a phone). The preview turns, zooms and
  opens rooms as the card does, but it calls no service and saves nothing.

The first question on the General tab is what the card is for. A **Tablet or large screen** card has the switches and
floor switcher you choose. A **Phone** card fills the screen and has the options of the phone bar under General. It has
no kiosk options, switches or floor switcher.

A plan holds up to 30 templates.

### On a dashboard

In the card form of a dashboard, a choice of template stands on top. When you choose one, the form folds away, because
the template holds the options.

## Where templates are stored

Templates are stored in the plan under the optional key `card_templates`. See
[plan-format.md](plan-format.md#card-templates).
