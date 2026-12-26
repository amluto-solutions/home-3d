# Template: a style pack for Home 3D

Two styles of the 3D view to start from: **Harbour** has colours of its own, **Lamplight** has real materials in evening light.

## Make it yours

1. Copy this folder and give the copy the name of your pack id, for example `ada.harbour-looks`.
2. In `pack.json`, change `id` (your short name, a dot, a name for the pack), `name`, `publisher` and `description`.
3. In `styles.json`, change the styles, add more or take one out. Every field is in the guide.
4. Put your name and the year into `LICENSE`.
5. Check it: in Home 3D open **Extensions** and press **Check my pack**, or run
   `python tools/fp3dpack.py validate path/to/ada.harbour-looks` in a copy of the Home 3D repository.
6. Replace this text by a few lines about your pack. Then follow "Share it" in the
   [guide](https://github.com/amluto-solutions/home-3d/blob/main/docs/styles.md).

`.vscode/settings.json` is optional. Open this folder in VS Code, and the editor knows the fields, their ranges and what they do.

An easier way: make the style in the 3D view with sliders and a live picture, and let Home 3D write this folder for you.
