# Template: a language pack for Home 3D

Ten texts in Esperanto, to show the form of the files.

## Make it yours

1. Copy this folder and give the copy the name of your pack id, for example `ada.lang-eo`.
2. In `pack.json`, change `id` (your short name, a dot, a name for the pack), `name`, `publisher`, `language` and `description`.
3. In `strings.json`, put your texts behind the keys. `python tools/fp3dpack.py new language eo ada.lang-eo` makes a
   folder with every text of Home 3D in English.
4. Put your name and the year into `LICENSE`.
5. Check it: in Home 3D open **Extensions** and press **Check my pack**, or run
   `python tools/fp3dpack.py validate path/to/ada.lang-eo` in a copy of the Home 3D repository.
6. Replace this text by a few lines about your pack. Then follow "Share it" in the
   [guide](https://github.com/amluto-solutions/home-3d/blob/main/docs/languages.md).

`.vscode/settings.json` is optional. Open this folder in VS Code, and the editor knows the fields, their ranges and the English text of each key.

An easier way: **Extensions**, **Start a language pack** gives you every text with a note and a page to translate them on.
