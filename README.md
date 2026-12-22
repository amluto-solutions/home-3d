<div align="center">

<img src="docs/brand/home-3d-icon.svg" alt="Home 3D" width="96">

# Home 3D

### Draw your home. Control it in 3D.

A floor plan editor and a live 3D house inside Home Assistant. Free, open source and local.

[![Open your Home Assistant instance and open the Home 3D repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=amluto-solutions&repository=home-3d&category=integration)

[![Latest release](https://img.shields.io/github/v/release/amluto-solutions/home-3d?label=release&color=00e5ff)](https://github.com/amluto-solutions/home-3d/releases)
[![Free and open source](https://img.shields.io/badge/free-open%20source%20(MIT)-2ea44f)](LICENSE)
[![Runs locally](https://img.shields.io/badge/cloud-none%20needed-8a2be2)](#privacy)
[![Home Assistant 2025.1+](https://img.shields.io/badge/Home%20Assistant-2025.1%2B-41BDF5?logo=homeassistant&logoColor=white)](#supported-versions)

**[▶️ Live demo](https://home3d.amluto.com)** · **[📖 Guide](docs/guide.md)** · **[💬 Discussions](https://github.com/amluto-solutions/home-3d/discussions)** · **[🆕 Releases](https://github.com/amluto-solutions/home-3d/releases)**

[![The sample house in 3D: it turns, opens the ground floor, switches its lights off and on and closes again](docs/images/readme-hero.webp)](https://home3d.amluto.com)

</div>

## See it

| Tap a room, control everything in it | Energy and solar at a glance |
|:---:|:---:|
| ![The lounge in 3D with its lights, heating and media beside it](docs/images/readme-room.jpg) | ![The house with solar panels and a floating energy card](docs/images/readme-energy.jpg) |
| **Draw on the plan, watch the house grow** | **Open any floating card large** |
| ![The editor with the plan on the left and the 3D house beside it](docs/images/readme-editor.jpg) | ![The solar card near full screen](docs/images/readme-cardzoom.jpg) |
| **Watch your 3D printers** | **Every Bambu Lab printer, AMS on top** |
| ![Two 3D printers with their cards: progress, time left, the job picture, temperatures and the camera](docs/images/readme-printer-card.jpg) | ![Bambu Lab printers from the A1 mini to the H3C, each with its filament unit](docs/images/readme-printers-range.jpg) |
| **See which filament is in each AMS slot** | **Bring your own 3D models** |
| ![A printer with an orange, a green and a white reel in its AMS, and the card with the four slots](docs/images/readme-ams.jpg) | ![A lounge with an imported sofa, chair and toy car in their own colours](docs/images/readme-models.jpg) |
| **Windows for every gable**<br>Slanted tops, peaks and triangles, under the slope of the roof | **Underfloor heating you can see**<br>Orange while a room is heated, blue while it is cooled |
| ![A loft with a glass front between two sloped windows](docs/images/readme-windows.jpg) | ![A lounge and a kitchen with warm orange floors and an office with a blue floor](docs/images/readme-heating.jpg) |
| **Choose which cards float over the house**<br>Close any card, bring it back from the list | **Plan on one screen, house on the other**<br>The 3D view follows each change you draw |
| ![The sample house with a solar card and the list of floating cards with a switch for each](docs/images/readme-cards.jpg) | ![The plan editor and the 3D house, each in its own window](docs/images/readme-window.jpg) |
| **Show off your home**<br>A picture or a short video, without names, states or the map | **Turn a picture into rooms**<br>Home 3D proposes the rooms it sees, you choose which to keep |
| ![The house in the evening with its floors apart, as the picture that Share makes](docs/images/readme-share.jpg) | ![A floor plan picture in the editor with eight rooms found, numbered, and a switch for each](docs/images/readme-rooms.jpg) |
| **Build a games room**<br>Pool, air hockey, table football, arcade machines and darts | **Plan a home gym**<br>Treadmills, racks, punch bags and a climbing wall |
| ![A games room with a pool table, shuffleboard, air hockey, table football, pinball and arcade machines](docs/images/readme-games.jpg) | ![A home gym with a rower, a treadmill, a bench with a barbell and a climbing wall](docs/images/readme-gym.jpg) |

## One house, many looks

![The same house in the Neon, Cozy, Day, Synthwave, Winter evening and Architectural model styles](docs/images/readme-styles.jpg)

Pick a style for each screen, change it by time of day, voice or automation, or [make your own](docs/guide.md#looks-and-styles).

## Let an AI build your home

You do not need to know anything about AI for this. If you can send a photo in a chat, you can do it. The AI does the drawing, and Home 3D checks its work before anything changes.

| 1. Copy the prompt | 2. Paste the answer and check it | 3. Your home in 3D |
|:---:|:---:|:---:|
| ![The Import a plan window, With an AI tab: copy the prompt, paste the answer, check the plan](docs/images/readme-ai-steps.jpg) | ![The check: two things to look at again, a drawing of the plan with numbered marks, and the device links](docs/images/readme-ai-check.jpg) | ![The imported house in 3D with its two floors, roof, terrace and garden](docs/images/readme-ai-house.jpg) |

**What you need**

- An account with ChatGPT, Claude or Gemini. A free account works, but some free plans limit how many pictures you can send in a day.
- A picture of your floor plan. The one from the estate agent or the builder is best. A clear photo of a hand sketch also works.
- A few photos of each room. Two photos from opposite corners show nearly every wall. Add photos of the outside of the house if you want the roof and the garden.

**How to do it**

1. In Home 3D, open the **Editor** and choose **Import a plan**. You find it under *Start your home*, or in the floor menu.
2. Choose the tab **With an AI** and press **Copy the prompt for an AI**. The prompt tells the AI exactly what Home 3D needs.
3. Open a new chat with your AI. Paste the prompt (Ctrl+V, or tap and hold on a phone), attach the floor plan and your photos, and send.
4. Wait for the answer. It can take a minute or two. Then copy the whole answer: most chats have a copy button under the answer.
5. Back in Home 3D, paste it into the box **Paste the answer** and press **Check the plan**. The text around the plan does not matter.
6. Home 3D draws the plan and lists anything that looks wrong, for example a sofa in front of a door. Press **Copy the check for the AI**, paste it into the same chat, and paste the new answer into Home 3D. Repeat until you are happy with the list.
7. Look at the links to your devices. Tick the ones that are right: a room linked to its area, a door linked to its sensor. Nothing is linked until you tick it.
8. Press **Import**. If you do not like the result, press **Undo** and nothing has changed.

After the import, the plan is yours to change. Drag a wall, move a sofa or swap an item from the library, as with a plan you drew yourself.

**Good to know**

- Your pictures go to the AI service you choose, under its terms. Home 3D never receives them.
- The AI gets the shape of the house right more often than the furniture. Expect to move a few things by hand.
- Already use an AI agent such as Claude Code? It can connect to Home 3D directly and prepare the plan for you to review. This is off until you switch it on. See [AI agents](docs/agents.md).

More detail, and the full prompt: [Let an AI draw your home](docs/ai-import.md).

## In your pocket

| What's going on? | Rooms | One room, all its devices |
|:---:|:---:|:---:|
| [<img src="docs/images/home3d-phone-now.jpg" width="240" alt="The list of what is going on in the house, on a phone">](docs/phone-view.md) | [<img src="docs/images/home3d-phone-rooms.jpg" width="240" alt="The rooms of a floor as tiles on a phone">](docs/phone-view.md) | [<img src="docs/images/readme-phone-room.jpg" width="240" alt="The lounge on a phone with its lights and heating">](docs/phone-view.md) |

## What you get

| | |
|---|---|
| 🤖 **AI drawing** | [Let an AI build your home](#let-an-ai-build-your-home) from your floor plan and photos. Home 3D checks the plan before you import it |
| ✏️ **Plan editor** | Floors, rooms, walls, doors, windows (sloped and triangular too), stairs, roofs, the garden and solar fields; import plans from Sweet Home 3D, RoomPlan scans, CAD (DXF), 3D models, Floorplanner and Valetudo maps. Open the 3D view in its own window on a second screen |
| 🖼️ **Trace a picture** | Paste or drop a floor plan picture on the plan and draw over it. Home 3D straightens a photo taken at an angle, sets the scale from one known length, corrects a stretched scan and proposes the rooms it finds ([how](docs/guide.md#trace-a-floor-plan-picture)) |
| 💡 **Live 3D** | Lights glow in their colours, covers move, doors open, cameras show their picture |
| 🖨️ **3D printers** | Progress ring, chamber light and a card with the job picture, time left, temperatures and camera. A Bambu Lab AMS shows the real reel in each slot ([printers](docs/printers.md)) |
| 🌡️ **Room effects** | A leak turns the floor red, motion lights the room, radiators shade by temperature, underfloor heating glows while it runs |
| 🗺️ **2D plan** | The same house as a flat plan for wall tablets, with the same tap actions |
| 🛋️ **Furniture** | 3,972 items in 20 built-in packs, found by everyday UK and US words, plus [packs you can make and share](docs/packs.md) and your own 3D models (glTF, up to 100 MB), each with a light version for wall tablets |
| 👁️ **Show and hide** | [Rules](docs/show-and-hide.md) decide when an icon or a card shows. Close any floating card, or switch cards on and off from one list |
| 📸 **Share** | Tap **Share** for a clean picture or a short video of your home. It is made on your own device, with names, states and the map left out ([how](docs/guide.md#share-the-house)) |
| 🧩 **Dashboard card** | The whole house or one room, with [templates](docs/card-options.md) for many screens |
| 🎙️ **Voice** | "Style cozy", or ask the house a question |
| 💾 **Backups** | Restore points, and a full backup of plan, pictures, packs and your own 3D models |

## Install

[![Open your Home Assistant instance and open the Home 3D repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=amluto-solutions&repository=home-3d&category=integration)

1. Press the button, or open *Settings → Marketplace → Add from link* and paste `https://github.com/amluto-solutions/home-3d`. Install **Home 3D**. The first time, the Marketplace asks you to connect GitHub.
2. Add it in *Settings → Devices & services → Add integration → Home 3D*.
3. Open **Home 3D** in the sidebar. **Load the sample home** from the home menu to look around first.

On Home Assistant before 2026.11 the button opens HACS: add the link as a custom repository of type **Integration**, install and restart. See [your first 10 minutes](docs/guide.md#your-first-10-minutes) and [updates and install by hand](docs/guide.md#updates-install-by-hand-and-the-sidebar).

The dashboard card registers itself:

```yaml
type: custom:home-3d-card
height: 420
```

### Supported versions

Home Assistant 2025.1.0 or newer, and a browser with WebGL 2 for the 3D view. The 2D plan works without it. [More on tablets and phones](docs/guide.md#tablets-and-phones).

## Privacy

Your plan stays in Home Assistant. No account, no licence check, no shop and no usage reporting. The only outside connections are furniture packs from GitHub (with a daily update check for packs you installed from there, which you can turn off), the neighbourhood map from OpenStreetMap when an admin asks for it, and addresses you enter yourself. [The full detail](docs/guide.md#privacy).

## Documentation

| Use it | Build it |
|---|---|
| [Guide](docs/guide.md) | [Furniture packs](docs/packs.md) |
| [Phone view](docs/phone-view.md) | [Language packs](docs/languages.md) |
| [Card options](docs/card-options.md) | [Themes](docs/THEMES.md) |
| [Settings](docs/settings.md) | [Plan format](docs/plan-format.md) |
| [Let an AI draw your home](docs/ai-import.md) | [AI agents](docs/agents.md) |
| [Show and hide](docs/show-and-hide.md) | |
| [Racks and network gear](docs/racks.md) | [Development](docs/guide.md#development) |
| [3D printers](docs/printers.md) | |

## Licence

Made by [Amluto Solutions Ltd](https://home3d.amluto.com). MIT, see [LICENSE](LICENSE). The bundled fonts are under the SIL Open Font License (licence files next to the fonts).
Home 3D began as a copy of [NeonPlan 3D](https://github.com/Mastershort/neonplan3d) by Mastershort (MIT), and is not
affiliated with it; see [NOTICE](NOTICE).

## Support

Home 3D is free and stays free. If it is useful to you, [buy Amluto a coffee](https://buymeacoffee.com/amluto).

- **Ideas:** [Discussions → Ideas](https://github.com/amluto-solutions/home-3d/discussions/categories/ideas)
- **Questions:** [Discussions → Q&A](https://github.com/amluto-solutions/home-3d/discussions/categories/q-a)
- **Bugs:** [open an issue](https://github.com/amluto-solutions/home-3d/issues/new/choose)
- **What changed:** [Changelog](CHANGELOG.md) · [releases](https://github.com/amluto-solutions/home-3d/releases)
