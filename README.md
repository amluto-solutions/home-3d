<div align="center">

<img src="docs/brand/home-3d-icon.svg" alt="Home 3D" width="88">

# Home 3D

### Draw your home. Control it in 3D.

A floor plan editor and a live 3D house inside Home Assistant.<br>Free, open source and local.

[![Open your Home Assistant instance and open the Home 3D repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=amluto-solutions&repository=home-3d&category=integration)

[![Latest release](https://img.shields.io/github/v/release/amluto-solutions/home-3d?label=release&color=00e5ff)](https://github.com/amluto-solutions/home-3d/releases)
[![Free and open source](https://img.shields.io/badge/free-open%20source%20(MIT)-2ea44f)](LICENSE)
[![Runs locally](https://img.shields.io/badge/cloud-none%20needed-8a2be2)](#privacy)
[![Home Assistant 2025.1+](https://img.shields.io/badge/Home%20Assistant-2025.1%2B-41BDF5?logo=homeassistant&logoColor=white)](#supported-versions)

**[▶️ Live demo](https://home3d.amluto.com)** · **[🛋️ Packs](https://packs.home3d.amluto.com)** · **[📖 Guide](docs/guide.md)** · **[💬 Discussions](https://github.com/amluto-solutions/home-3d/discussions)** · **[🆕 Releases](https://github.com/amluto-solutions/home-3d/releases)**

[![The sample house on a computer, step by step: the ground floor in the evening, the lounge, its menu, the TV with its remote, and the same floor in the style Neon and by day](docs/images/readme-hero.webp)](https://home3d.amluto.com)

</div>

## Your house, at a glance

Lamps glow where they stand. Below the house, one line says if all is well, and a row of tiles holds what you use most. Choose the tiles yourself: a light, a sensor, a scene, the car, the front door. A tile can also switch the 3D view, for example the power flow on and off.

![The whole house in 3D on a computer, with the rooms at the left, the row of tiles and the line that says all is well](docs/images/view-desktop-house.jpg)

| Tap a room to open it, tap again for its menu | See what is on TV, with the remote beside it |
|:---:|:---:|
| ![The lounge in 3D with its menu: one slider for the lights, three scenes, the TV and the radiator](docs/images/readme-room.jpg) | ![The sheet of a TV: the picture of the film, how far it is, and a remote](docs/images/readme-tv.jpg) |
| **The weather, hour by hour** | **Your power, and what uses it now** |
| ![The weather page: now, the next hours as a curve, and the days ahead](docs/images/readme-weather.jpg) | ![The list Power now beside the house: solar, battery, grid and the largest users](docs/images/readme-energy.jpg) |

## See where your power goes

Tap the power figure at the bottom, and the cables in the house light up: yellow for the sun, green for the battery, blue for the grid. The biggest users show their name and watts.

![The power flow in the evening: the battery in the garage and the grid feed the house, and the hob, the washing machine and the fridge show their watts](docs/images/readme-flow.jpg)

Gas and water have their place too: what you used today, and what it cost.

It also works with a second consumer unit, for example in the garage. You need one consumer unit in your plan and at least one power sensor. [How it works](docs/guide.md#the-power-flow)

## In your pocket and on the wall

| Is all well? | Your own tiles | One sheet for every device |
|:---:|:---:|:---:|
| [<img src="docs/images/view-phone-floor.jpg" width="250" alt="The first screen of a phone: the state of the house, the 3D house, four tiles, the power and the tabs">](docs/phone-view.md) | [<img src="docs/images/view-phone-tiles.jpg" width="250" alt="The page that arranges the tiles of the first screen">](docs/phone-view.md#your-own-tiles) | [<img src="docs/images/view-phone-sheet.jpg" width="250" alt="The sheet of a bedside lamp: brightness, five light colours and a button to turn it off">](docs/phone-view.md#a-room-and-its-devices) |

A wall tablet rests after five quiet minutes. It then shows the house, a large clock and what matters now.

![A wall tablet at rest: a large clock, the date, the temperature outside and the house in the evening](docs/images/view-wall-rest.jpg)

## One house, many looks

![The same floor in six styles: Neon, Winter evening, Cozy, Terracotta, Golden hour and Aurora](docs/images/readme-styles.jpg)

| Make a style of your own in a few taps | Share a picture or a short video |
|:---:|:---:|
| ![Your own style: a name, dark or light, and sliders for the colours, with the house in sight](docs/images/readme-own-style.jpg) | ![The Share page with the styles, the floors, and day or evening](docs/images/readme-share.jpg) |

Each screen can have its own style, and the style can follow the time of day. A shared picture leaves out names, people, cars and cameras. [More about styles](docs/guide.md#looks-and-styles)

## Draw it, then walk through it

| Edit right in the 3D house | Walk at eye height and switch lamps on the way |
|:---:|:---:|
| ![The editor in the 3D house: the furniture library on the left, and an armchair that fits, with green on the floor](docs/images/readme-editor.jpg) | ![The kitchen and the dining table at eye height on a walk](docs/images/readme-walk.jpg) |

Pull a wall, slide a window, drag a sofa from the library into the room. Green shows that it fits. Tile the bathroom, paint the walls, the window frames and the stairs. The flat plan is one tap away. [How the editor works](docs/guide.md#edit-in-the-3d-house)

## New in 2.0

The largest release so far. The house is calmer, and everything on it is closer to your finger.

- **Tiles you arrange yourself**, on every screen.
- **One sheet for every device**, with **Undo** after each tap.
- **What is on TV**, with its title and poster from Plex, Jellyfin or Emby.
- **The weather as a page**, and **Share** in any style.
- **An editor that suits a finger**, and a layout for opened foldables.
- **Undo for settings too**, and up to 100 restore points.
- **A smaller start:** styles, languages and furniture packs are added with one tap.

**[See 2.0 in pictures](docs/releases/2.0.0.md)** · [What moved, if you update](docs/releases/2.0.0.md#if-you-update) · [All releases since then](https://github.com/amluto-solutions/home-3d/releases) · [Every change](CHANGELOG.md)

## Install

[![Open your Home Assistant instance and open the Home 3D repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=amluto-solutions&repository=home-3d&category=integration)

1. Press the button, or open *Settings → Marketplace → Add from link* and paste `https://github.com/amluto-solutions/home-3d`. Install **Home 3D**. The first time, the Marketplace asks you to connect GitHub.
2. Add it in *Settings → Devices & services → Add integration → Home 3D*.
3. Open **Home 3D** in the sidebar. To look around first, choose **Load the sample home** on the empty first screen. It is a furnished house with demo lamps, cameras and solar panels.

**New to Home 3D?** [Getting started](https://home3d.amluto.com/start/) takes you through your first day with pictures: get your house in (with an AI, or draw it yourself), furnish it and link your lamps.

On Home Assistant before 2026.11 the button opens HACS: add the link as a custom repository of type **Integration**, install and restart. See also [updates and install by hand](docs/guide.md#updates-install-by-hand-and-the-sidebar).

The dashboard card registers itself:

```yaml
type: custom:home-3d-card
height: 420
```

### Supported versions

Home Assistant 2025.1.0 or newer, and a browser with WebGL 2 for the 3D view. The 2D plan works without it. [More on tablets and phones](docs/guide.md#tablets-and-phones).

## Let an AI build your home

Do you have a floor plan and a few photos? An AI can draw the first version for you, and Home 3D checks it before anything changes.

| 1. Copy the prompt | 2. Paste the answer and check it | 3. Your home in 3D |
|:---:|:---:|:---:|
| ![The Import a plan window, With an AI tab: copy the prompt, paste the answer, check the plan](docs/images/readme-ai-steps.jpg) | ![The check: two things to look at again, a drawing of the plan with numbered marks, and the device links](docs/images/readme-ai-check.jpg) | ![The imported house in 3D with its two floors, roof, terrace and garden](docs/images/readme-ai-house.jpg) |

You need an account with ChatGPT, Claude or Gemini; a free one works. If you can send a photo in a chat, you can do this. **[Step by step](docs/ai-import.md)**

Your pictures go to the AI service you choose, under its terms. Home 3D never receives them.

## Packs: furniture, styles and languages

Home 3D comes with nine furniture packs: 1,922 items for every room, the garden and the driveway, with smart-home devices and network gear. They work without internet.

13 more packs are free and one tap away: IKEA UK models, UniFi, garden plants, a games room, a gym, a workshop, 3D printers, Christmas and others. The [packs site](https://packs.home3d.amluto.com) shows all 4,052 items with a picture and their size.

| | Comes with Home 3D | Free to add |
|---|:---:|:---:|
| 🛋️ **Furniture and devices** | 9 packs | 13 packs |
| 🎨 **Styles** | 4 | 14 in five packs |
| 🌍 **Languages** | English, German, French, Spanish, Dutch | 14 |

| Add a style, a language or furniture without leaving Home 3D | Or choose on the packs site, and install with one button |
|:---:|:---:|
| ![Get more packs, with five packs of styles and an Add button beside each](docs/images/view-get-packs.jpg) | [![The packs site with its search field and packs of furniture](docs/images/readme-packs-site.jpg)](https://packs.home3d.amluto.com/packs) |

Take a whole pack or only the one lamp you want. You need no account. Anybody can [make a style](docs/styles.md), [translate Home 3D](docs/languages.md) or [build furniture](https://packs.home3d.amluto.com/help/authors), and [share it](https://packs.home3d.amluto.com/add). A pack holds only data, no programs ([how safety works](https://packs.home3d.amluto.com/safety)).

## And there is more

| Watch your 3D printers | See which filament is in each AMS slot |
|:---:|:---:|
| [![3D printers with their cards: progress, time left, the job picture, temperatures and the camera](docs/images/readme-printer-card.jpg)](docs/printers.md) | [![The card of a printer shown large, with the slots of its two AMS units and the details of the orange reel](docs/images/readme-ams.jpg)](docs/printers.md) |

- **Import a plan** from NeonPlan 3D, Sweet Home 3D, RoomPlan scans, CAD (DXF), 3D models, Floorplanner and Valetudo maps, or [trace a picture](docs/guide.md#trace-a-floor-plan-picture) of your floor plan.
- **Real shapes:** sloped and triangular windows, stairs, roofs, the garden and solar fields. [Tilt and turn windows](docs/guide.md#windows-and-blinds) move as yours do, with a motor too. You live in [a flat](docs/guide.md#a-flat)? The rest of the building shows around it. [Your own 3D models](docs/guide.md#your-own-3d-models) too (glTF).
- **TV remote** for Android TV, Samsung, LG, Sony, Philips, Vizio, Roku, Apple TV and Fire TV ([how](docs/guide.md#the-tv-and-its-remote)).
- **Search** finds a room, a device or a command, says how it is and lets you switch it.
- **Cameras** on one page, the front door first.
- **Warnings** where they happen: a leak turns the floor red. [Bins glow](docs/guide.md#bins) from the day before their collection.
- **Quiet by default:** from afar, only what needs you has an icon. [Rules](docs/show-and-hide.md) decide the rest.
- **On your dashboard:** the whole house or one room as a [card](docs/card-options.md), with templates for many screens.
- **By voice and automation:** "Style realistic", or fly every screen to the front door when the bell rings ([how](docs/guide.md#showing-a-place-from-an-automation)).
- **Safe to try:** Undo, restore points, a check that finds broken links, and a full backup.

## Privacy

Your plan stays in Home Assistant. No account, no licence check, no shop and no usage reporting. The only outside connections are packs from GitHub (with a daily update check for packs you installed from there, which you can turn off), the neighbourhood map from OpenStreetMap when an admin asks for it, and addresses you enter yourself. [The full detail](docs/guide.md#privacy).

## Documentation

| Use it | Build it |
|---|---|
| [Guide](docs/guide.md) | [Furniture packs](docs/packs.md) |
| [Phone view](docs/phone-view.md) | [Language packs](docs/languages.md) |
| [Card options](docs/card-options.md) | [Style packs](docs/styles.md) |
| [Settings](docs/settings.md) | [Plan format](docs/plan-format.md) |
| [Let an AI draw your home](docs/ai-import.md) | [AI agents](docs/agents.md) |
| [Show and hide](docs/show-and-hide.md) | [Development](docs/guide.md#development) |
| [Racks and network gear](docs/racks.md) | |
| [3D printers](docs/printers.md) | |

## Licence

Made by [Amluto Solutions Ltd](https://home3d.amluto.com). MIT, see [LICENSE](LICENSE). The bundled fonts are under the SIL Open Font License (licence files next to the fonts).
Home 3D began as a copy of [NeonPlan 3D](https://github.com/Mastershort/neonplan3d) by Mastershort (MIT), and is not
affiliated with it; see [NOTICE](NOTICE).

## Support

Home 3D is free. If you find it useful, you're welcome to [buy us a coffee](https://ko-fi.com/amluto). No need to, but thank you if you do.

- **Ideas:** [Discussions → Ideas](https://github.com/amluto-solutions/home-3d/discussions/categories/ideas)
- **Questions:** [Discussions → Q&A](https://github.com/amluto-solutions/home-3d/discussions/categories/q-a)
- **Bugs:** [open an issue](https://github.com/amluto-solutions/home-3d/issues/new/choose)
- **What changed:** [Changelog](CHANGELOG.md) · [releases](https://github.com/amluto-solutions/home-3d/releases)
