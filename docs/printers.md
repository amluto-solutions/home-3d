# 3D printers

Home 3D shows what your 3D printers are doing on their models in the plan. While a printer prints, a ring on its top
fills with the print's progress and its pin shows the status and the per cent. The chamber glows while the printer's
light is on, in the light's colour and brightness. A tap opens the printer's camera through Home Assistant.

This is for watching only. Home 3D never starts, pauses or stops a print and never talks to the printer or its maker's
cloud. Everything comes from the entities that your printer integration already makes in Home Assistant.

![Eight desktop 3D printers side by side, open, enclosed and resin](images/readme-printers-range.jpg)

## Set up a printer

1. Place a printer from the library. The makers pack has enclosed printers (Bambu Lab, Prusa Core One, Creality K1 and
   others), open bed-slingers (Bambu Lab A1, Prusa MK4, Ender 3) and resin printers (Elegoo Mars, Formlabs Form 4).
   Any pack item whose id contains `3d_printer` works the same way.
2. In the item panel, set **3D printer** to one entity of the printer's Home Assistant device. The print status sensor
   is best, but any entity of the device works.
3. Open **Printer monitoring** below it. Home 3D lists what it found on the same device: the print status, the
   progress, the chamber light, the camera and the print preview. **Automatic** shows the entity it picked.
4. If a pick is wrong, choose another entity. Choose **None** if the printer does not have that part.

## Which integrations work

Home 3D does not depend on one integration's entity names. It looks at the domain, the device class, the unit (`%`)
and words in each entity's id and name. It was checked with the entity names of these integrations:

| Integration | Status | Progress | Light | Camera | Print preview |
| --- | --- | --- | --- | --- | --- |
| Bambu Lab (ha-bambulab) | Print status | Print progress | Chamber light | Camera | Cover image (`image`) |
| OctoPrint | Current state, or the Printing binary sensor | Job percentage | none | Camera | none |
| Moonraker (Klipper) | Current print state (not the Klipper "printer state") | Progress | Case light switch | Webcam | Thumbnail (`camera`) |
| PrusaLink | The printer's main sensor | Progress | none | none | Preview (`camera`) |
| Creality (ha_creality_ws) | Print state | Print progress | Light | Camera | Current print preview (`image`) |

Other integrations usually work too. If one does not, set the entities by hand.

## What the printer shows

- **Printing:** a green ring that fills with the progress. The ring stays empty while the progress is unknown. Heating,
  bed levelling and preparing count as printing.
- **Paused:** the ring stays and turns amber.
- **Idle, finished, cancelled, failed or offline:** no ring, whatever the last progress was.
- The pin and the card name the status in your language, the same for every integration: Printing, Paused, Idle,
  Finished, Error or Offline. A state that fits none of them shows as the integration writes it.
- **Unavailable or missing entities** never break the plan. A missing progress, light or camera leaves that part out.

The ring fills and the light fades smoothly. With reduced motion turned on in the system, they change at once.
Several printers each show their own device. Entities that are hidden in Home Assistant
are used only when nothing else fits.

## Filament slots (Bambu Lab AMS)

A printer with one or more AMS units shows what is in each slot. Home 3D finds the units through the printer's device
in Home Assistant, so there is nothing to set up. It works with AMS, AMS 2 Pro, AMS HT and AMS lite, with several units
on one printer, and with the external spool. It was checked with a real P1S and AMS on the Bambu Lab integration
(ha-bambulab).

**On the model:** the reels of the AMS have the colours of the real ones. An empty slot shows no reel, and a reel gets
thinner as its filament is used. While the printer is off, the model keeps the last reels it knew.

**On the card:** a row of reels for each unit, with the slot's number, the type of filament and how much is left. The
slot in use has a green edge. The unit's humidity, temperature and drying show above them.

**More details:** select a slot to see the filament's full name, colour, per cent and grams left, nozzle temperatures,
drying advice and K value. **Open in Home Assistant** shows everything the integration reports.

Only reels with a Bambu tag report how much is left. For other reels the card says that it is not known.

**An AMS on its own:** place an AMS from the makers pack and set **Filament unit (AMS)** to any entity of that unit in
Home Assistant. It gets a card with its own slots. This also suits a printer with more than one AMS: link each model to
its own unit.

To leave the slots out, turn off **Show the filament slots (AMS)** in **Printer monitoring**.

## The printer card

Every printer with a status has a glass card over it, made like the TV and car cards. It is on by default. Turn off
**Show a printer card** in the item panel's **Printer monitoring** section to keep a printer without one. Then a tap on
the printer opens its camera.

The card shows these rows. A row is left out when the integration does not have the value, or when its entity is
unavailable.

- the printer's name and status in the head, and the progress with the time left and a bar while it prints,
- the job's name (its file without the folders and the `.gcode` or `.3mf`) and the layer, for example "Layer 182 / 284",
- the **print preview**, a picture of the model that prints,
- a still of the camera in the corner of the preview, renewed every 10 seconds,
- how long it has printed, and the time of day it finishes (with the weekday when that is not today),
- the nozzle, bed and chamber temperatures,
- the filament in use, with its colour (Bambu Lab's active tray, PrusaLink's material),
- the chamber light (on or off).

A click anywhere on the card opens it large. A click on a filament slot opens it with the details of that slot. In the
large view, tap the camera's still to open the live camera, and a slot to see its details. A tap on the printer in the
house opens the same large view.

The times, layers and job show only while the printer prints or is paused. Home 3D reads the time left in seconds,
minutes, hours or days (from the entity's unit), as "1:02:03", or from a finish time. It reads the time printed from a
duration or from a start time.

Each of these values is found on the printer's device like the status, and can be set by hand or to none in the same
section. Some names they are found by:

| Value | Bambu Lab | OctoPrint | Moonraker | PrusaLink | Creality |
| --- | --- | --- | --- | --- | --- |
| Time left | Remaining time | – | Print time left | – | Print time left |
| Finishes | End time | Estimated finish time | Print ETA | Print finish | – |
| Printing for | Start time | Start time | Print duration | Print start | Print job time |
| Layer / in all | Current layer / Total layer count | – | Current layer / Total layer | – | Working layer / Total layers |
| Job | Task name | – | Filename | Filename | Print filename |
| Nozzle, bed | Nozzle / Bed temperature | Actual tool0 / bed temp | Extruder / Bed temperature | Nozzle / Heatbed temperature | Nozzle / Bed temperature |
| Chamber | Chamber temperature | – | Chamber temperature | – | Box temperature |
| Filament | Active tray | – | – | Material | – |

Target temperatures and the electronics' temperatures are never taken for the heaters.

Fold the card with a tap on its head. ✕ closes the card on this device only. To open it again, tap the printer, or choose **Auto** or **Always** for it under **More → Views → Floating cards**. The
pictures come through Home Assistant's own signed addresses, so no password or key leaves it. The card follows Home
Assistant's states by itself, so a temperature that changes does not make the whole house draw again.

## For pack makers

A pack item is a printer when its id contains `3d_printer` (for example `3d_printer_enclosed` or
`resin_3d_printer`). Give it `"electric": true` and a part with `"glow": true` for the chamber light. The ring lies
on the item's top. See [packs.md](packs.md).

The item keeps its own picks in its `binds` under `print_status`, `print_progress`, `print_light`, `print_camera`
and `print_picture`, and the card switch as `print_card: "on"`. No plan format change was needed.
