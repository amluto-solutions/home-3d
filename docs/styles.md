# Styles

A style is a look of the 3D view: its colours or materials, its background and its light. Home 3D comes with four (Neon, Day, Realistic and High contrast). Any other style is one you make at home, or comes from a **style pack**: a small folder with one or more styles that anybody can make and share.

- [Make your own](#make-your-own): three colours and a name
- [Save it as a file, open a file](#save-it-as-a-file-open-a-file): to keep it or give it to a friend
- [Share it with everybody](#share-it-with-everybody): on the packs website
- [What a style can do](#what-a-style-can-do): every field, its range and what you see
- [Write the files by hand](#write-the-files-by-hand)
- [Error messages and what to do](#error-messages-and-what-to-do)
- [A new release](#a-new-release)
- [What others see](#what-others-see)

## Make your own

1. Open Home 3D, so that you see your house. Press **More**, then **Style of the house**.
2. Press **Make your own**. It starts from the style that is on now, and the house stays in sight: every change shows at once. On a phone, pull the sheet down to see more of the house and up to see more of the settings.
3. Type a name. Choose **Dark** or **Light**.
4. Tap **House**, **Lines** or **Background** and move the three sliders: **Colour**, **Strength** and **Lightness**. The arrow at the top takes back the last change.
5. Press **Save**. Your style is on, and it stands first under **Your styles**.

![A style in work: its name, Dark and Light, three colours with their sliders, and the house behind it](images/guide-style-make.jpg)

If you close the page with changes, it asks once whether to save them. **More** has everything else: wood and tiles in place of colours, how much of their own colour things keep, brightness and contrast, the shade at the foot of walls, evening light. [What a style can do](#what-a-style-can-do) explains each one.

A tap on a style puts it on this device, with **Undo**. Another phone or tablet keeps its own choice. Beside each of your styles, **⋯** opens what you can do with it: **Change**, **Save as a file**, **Share**, **Copy** and **Delete**. A home holds up to 40 styles of its own.

You see **Make your own** only if you may change the home. If it is missing, ask the person who looks after your Home Assistant. You need Home 3D 2.0.0 or newer.

## Save it as a file, open a file

Press **⋯** beside your style, then **Save as a file**. You get a small file such as `harbour.style.json`, and the page says where it is:

- On a computer, and in the browser of an Android phone, it is in the downloads.
- On an iPhone or iPad the share sheet opens. Choose **Save to Files**, or send it to somebody.
- In the Home Assistant app for Android, the app saves it to the downloads of the phone. If it is not there, open Home Assistant in the browser of the phone and save it from there.

To use such a file, open the same page, press **Open a style file** and choose it. The style is added, comes first under **Your styles** and is on at once. The ZIP file of a style pack works too. The file holds only colours, numbers and a name.

## Share it with everybody

This is for a style that others should find on [packs.home3d.amluto.com](https://packs.home3d.amluto.com). It is easier on a computer. With a new GitHub account and a first look at everything it may take 20 minutes.

### 1. Get the pack

1. Press **⋯** beside your style, then **Share**.
2. Type your name or nickname. Everybody can see it.
3. Press **Get the file**. Your browser puts a ZIP file such as `ada.harbour.zip` into your downloads, and the page says what to do next.

![Share a style: its name, who made it, and the three steps that follow](images/guide-style-share.jpg)

Everything else has a value already. Under **More** you can add other styles to the same pack, give the pack a name of its own and choose the ids. If something needs a change, a red line under the field says what. (**Share my styles as a pack**, under **Extensions → Make your own**, opens the same page.)

### 2. Try it

1. In Home 3D press **More**, then **Extensions**. Under **Make your own** press **Check my pack**, then **Choose file**, and pick the ZIP file.
2. Press **Try it in my home**. The styles are now in the list of styles, under the name of your pack. **Remove it from my home** takes them out again.

### 3. Put the folder on GitHub

GitHub is a website where people keep files for others to use. You need no program and no commands.

1. Unpack the ZIP file. On Windows: right-click it, then **Extract all**. On a Mac: double-click it. Open the new folder until you see one with the name of your pack, `ada.harbour`, that has `pack.json` in it. That is the folder you need.
2. Sign in on [github.com](https://github.com). If you have no account, press **Sign up**. It is free, and asks for an email address, a password, a user name and a code that it sends you.
3. Open [github.com/new](https://github.com/new). A **repository** is a place for files on GitHub. Type a name for yours, for example `home3d-styles`. Choose **Public**, so that others can see it. Leave everything else as it is and press **Create repository**.
4. On the page that opens, click **uploading an existing file**. (In a repository that has files already, press **Add file**, then **Upload files**.)
5. Drag the folder `ada.harbour` from your computer onto the page. After a moment you see its files, each with the folder in front, such as `ada.harbour/pack.json`.
6. Press **Commit changes** below the files. "Commit" is GitHub's word for save.

One repository can hold several packs, each in its own folder.

### 4. Put it on the packs website

1. On GitHub, open the page of your repository and copy its address from the top of the browser, for example `https://github.com/ada/home3d-styles`.
2. Open [packs.home3d.amluto.com/add](https://packs.home3d.amluto.com/add). Sign in with your GitHub account, or with an email address: you then get a mail with a link.
3. Paste the address and press **Check**. If something is wrong, you see a list with what to change.
4. Under **Prove this pack is yours**, press the button to sign in with GitHub if the repository is in your own account. That is the quick way. The other way is a line of text that the website shows there: copy it, press **Open README.md on GitHub**, paste the line at the end of the file, press **Commit changes**, then come back and press **Done, look for it**. You can delete the line later.
5. Fill in the listing: title, description and tags. Tick that you made the pack or may share it, and press **Send for approval**.

We look at your first pack ourselves, usually within 3 days. You get a mail when it is live or when something needs a change. Then it is on [packs.home3d.amluto.com/styles](https://packs.home3d.amluto.com/styles), and others add it with one button.

You do not have to use the website. Anybody can paste the address of your repository in Home 3D under **Extensions → From a file or a link**, in the field next to **Install from GitHub**. It takes all kinds of packs.

## What a style can do

A style pack is a folder:

```
ada.harbour-looks/
├── pack.json      who made the pack, its name and its release
├── styles.json    the styles
├── LICENSE        the MIT licence, needed on the packs website
└── README.md      a few words for people who find it on GitHub
```

A `CHANGELOG.md` is allowed too. Nothing else may be in the folder: no pictures, no programs. (Files and folders whose name starts with a dot, such as `.vscode`, are left out when somebody installs the pack.)

### pack.json

```json
{
  "format": "home3d-pack",
  "version": 2,
  "kind": "style",
  "id": "ada.harbour-looks",
  "name": "Harbour looks",
  "publisher": "Ada",
  "licence": "MIT",
  "release": 1,
  "description": "Two quiet looks in the colours of a harbour."
}
```

| Field | Needed | What it is |
| --- | --- | --- |
| `format` | yes | Always `"home3d-pack"`. |
| `version` | yes | Always `2`. It is the version of the pack format, not the release of your pack. |
| `kind` | yes | `"style"`. Without it, Home 3D looks for furniture. |
| `id` | yes | Your short name, a dot and a name for the pack. Each part has 1 to 30 small letters, digits, `-` or `_`, and starts with a letter or digit. Do not change it later: Home 3D would take it for another pack. |
| `name` | yes | The name people see, 1 to 80 characters. |
| `publisher` | yes | Your name or nickname, 1 to 80 characters. |
| `licence` | yes | `"MIT"`. The packs website takes only MIT; Home 3D itself takes any short name of a licence. |
| `release` | no | A whole number from 1 to 100,000, one more for each change. Left out: 1. |
| `description` | no | Up to 400 characters, no links. |
| `release_note` | no | What is new in this release, up to 200 characters. |

### styles.json

```json
{
  "styles": [
    {
      "id": "harbour",
      "name": { "en": "Harbour", "de": "Hafen" },
      "base": "neon",
      "palette": { "line": "#6fd3e8", "dark": "#10222c", "light": "#8fb3c4", "hue": 0.2, "lift": 0.1, "contrast": 2.5 },
      "ao": 0.3,
      "bg": ["#04090c", "#0b1a22"]
    },
    {
      "id": "lamplight",
      "name": { "en": "Lamplight", "de": "Lampenlicht" },
      "base": "day",
      "natural": true,
      "floors": 0.8,
      "cutDark": true,
      "ao": 0.2,
      "dim": 0.5,
      "bg": ["#1c140e", "#33241a"]
    }
  ]
}
```

![The same floor in Harbour, a palette in blue, and in Lamplight, real materials in evening light](images/guide-style-two.jpg)

`styles` holds 1 to 40 styles. Each has these three fields:

| Field | What it is |
| --- | --- |
| `id` | 1 to 30 small letters, digits or `_`, different for each style in the pack. Screens remember the chosen style by it, so do not change it later. The pack id, a `/` and this id have at most 54 characters together. |
| `name` | The name by language: `{ "en": "Harbour", "de": "Hafen" }`. 1 to 10 languages, 1 to 40 characters each. No `<` or `>`, and no space in front. People with another language see the English name, or the first one if there is no English. |
| `base` | The look underneath: `"neon"` (dark), `"blueprint"` (dark, called High contrast in the menus), `"day"` (light) or `"realistic"`. It decides whether menus and cards are dark or light, how the ground looks, and what shows if somebody removes your pack. Choose the one that is closest to yours. |

Then choose **one** of these:

- **a palette** (`palette`): three colours for the whole house;
- **natural materials** (`"natural": true`): wood, tiles, fabric and the wall colours of the rooms;
- **neither**: the colours of the base look stay, and you change only the background or the wall feet.

A style cannot have both.

#### With a palette

| Field | In Home 3D | Range | What you see | Left out |
| --- | --- | --- | --- | --- |
| `line` | Lines | a colour | All edges and outlines. | needed |
| `dark` | House, dark parts | a colour | The darkest surfaces. | needed |
| `light` | House, light parts | a colour | The lightest surfaces. Everything between dark and light gets a mix of the two. | needed |
| `hue` | Things keep their own colour | 0 to 1 | How much of its own colour a thing keeps. At 0 the house has only your colours, at 1 a red sofa stays clearly red. | 0 |
| `lift` | Brightness | 0 to 0.6 | How bright the darkest surfaces start. Higher: everything moves towards `light`. | 0.2 |
| `contrast` | Contrast | 0.5 to 4 | How far dark and light surfaces lie apart. Low: calm and even. High: crisp. | 2.5 |

These six are inside `palette`. A colour is `#` and six digits or letters from `a` to `f`, such as `#2f6f8f`. Every program for pictures shows a colour this way, and so does the colour field in Home 3D.

#### With natural materials

| Field | In Home 3D | Range | What you see | Left out |
| --- | --- | --- | --- | --- |
| `floors` | Floor pattern | 0 to 1 | How strongly planks, tile joints and grain show on the floors. | 0 (none) |
| `dim` | Evening light | 0 to 0.9 | Warm evening light: at 0 the house is as bright as by day, at 0.9 it is almost dark and the lamps stand out. | 0 |
| `cutDark` | Dark tops of cut walls | `true` or `false` | The cut tops of the walls are dark, as in an architect's model. | `false` |

With a palette, or without `natural`, these three do nothing.

#### With any style

| Field | In Home 3D | Range | What you see | Left out |
| --- | --- | --- | --- | --- |
| `ao` | Shade at the foot of walls | 0 to 0.7 | Walls and cabinets get darker towards the floor. | 0 |
| `signal` | Lit lamps and open windows keep their colour | `true` or `false` | `true`: lit lamps, open windows and screens keep their bright colours. `false`: in a palette they take its colours too, which looks calm but hides what is on. With natural materials they always keep them. | `true` |
| `bg` | Own background | two colours | The background behind the house: `["top", "bottom"]`. | that of the base look |

The background does not show when the owner of the home chose their own, with the base `realistic`, or with natural materials without `dim`: then the sky with its sun and clouds is there instead. That sky can be switched off in the settings, and then your background shows.

#### What has no effect

- `shadows` (`true` or `false`) and `sun` (0 to 0.7) are allowed, because older files have them, but Home 3D draws nothing with them. Leave them out.
- A style cannot change what warns people. Water, smoke, open locks and alarms keep the colours of Home 3D in every style.
- A style does not change furniture, fonts, menus or cards. `base` only chooses between the dark and the light menus.

### Enough contrast

A palette is refused when people could not see the house in it. Home 3D measures the contrast as web designers do (WCAG): 1 is the same colour, 21 is black on white.

| Compared | At least |
| --- | --- |
| `line` with `dark` or with `light`, the better of the two | 1.5 |
| `dark` with `light` | 1.2 |
| `line` with both colours of `bg` | 1.3 |

Without `bg` nobody measures the lines against the background, so look at the style yourself: white lines on the light background of `day` are hard to see.

These limits are low. For lines that are easy to see, aim for 3 or more.

### Limits

| What | At most |
| --- | --- |
| Styles in a pack | 40 |
| Names of a style | 10 languages, 40 characters each |
| Pack id, `/` and style id together | 54 characters |
| One file | 50,000 characters |

## Write the files by hand

Copy the folder [`templates/style-pack`](../templates/style-pack): it has the two styles from above and passes every check. Rename the folder to your pack id and change `pack.json`, `styles.json` and the name in `LICENSE`. Our own packs are more examples: [Dusk to dawn](../packs/amluto.style-dusk/styles.json) and [Southern light](../packs/amluto.style-southern/styles.json).

**An editor that helps.** Open your folder in [VS Code](https://code.visualstudio.com), a free editor. The template, and every folder that `new` makes (see below), has a file `.vscode/settings.json`. Open the whole folder in the editor: with that file, the editor offers the fields, says what each one does and underlines what is wrong. For a folder without it, the schemas are in [`schemas/`](../schemas).

**Check it** in Home 3D with **Extensions → Check my pack → Choose folder**. (**Choose file** is for a ZIP file.) Or, with Python and a copy of this repository:

```
pip install voluptuous
python tools/fp3dpack.py new style ada.harbour-looks --by "Ada"
python tools/fp3dpack.py validate ada.harbour-looks
```

`new` makes a folder from the template. `validate` lists everything that is wrong and says what to change, for example:

```
ada.harbour-looks: invalid:
  style 1: invalid_content: "ao" has to be from 0 to 0.7
  style 2: style_name_taken: "Night" is a style of Home 3D
    Home 3D has a style with that name. Choose another one.
```

A pack that is fine gives one line:

```
ada.harbour-looks: ok: ada.harbour-looks "Harbour looks" by Ada, 2 styles, release 1, MIT
```

## Error messages and what to do

**Check my pack** says in words what to change and names the line. An import and `validate` also show one of these codes:

| Code | What is wrong | What to do |
| --- | --- | --- |
| `not_a_pack` | There is no `pack.json`, or its `format` is not `home3d-pack`. | Choose the folder of the pack itself, not the one around it. |
| `no_licence` | `pack.json` names no licence. | Add `"licence": "MIT"`. |
| `not_data` | There is a file that does not belong in the pack, or a text with a link. | Take out what the message names. Only `pack.json`, `styles.json`, README, LICENSE and CHANGELOG may be there. |
| `invalid_content` | A file is no valid JSON, a field is unknown or missing, or a value is outside its range. | The message names the field; compare it with the tables above. For broken JSON the usual reason is a missing comma, or one too many after the last entry. |
| `needs_update` | `base` or `kind` has a value that this version does not know. | Check the spelling: `neon`, `day`, `blueprint` or `realistic`. |
| `style_name_taken` | Home 3D has a style with that name or id: Cozy, Night, Winter, Model, Auto and others. | Choose another one. "Night harbour" is fine, "Night" is not: "set the style to night" must mean one style only. |
| `style_contrast` | Two colours are too close to each other. | See [Enough contrast](#enough-contrast). The message says which two and by how much. |
| `reserved_id` | The id, the publisher or a style name looks like one of Home 3D itself, such as `amluto`, `home3d` or "Official". | Use your own name. |
| `too_many_items` | There are more than 40 styles. | Make two packs. |
| `too_large` | A file is longer than 50,000 characters. | Make two packs. |

When somebody installs the pack, Home 3D can also ask a question, for example when it is older than the one they have (`older_release`), or comes from another author with the same id (`other_author`).

## A new release

1. Change the style in Home 3D and press **Share** again. Home 3D remembers the pack on this device and raises the release by one. If you write the files by hand, raise `release` in `pack.json` yourself.
2. Say in one line what is new: under **What is new in this release**, or as `release_note` in `pack.json`.
3. Upload the folder to the same repository, as in step 3 above. The new files take the place of the old ones.

The packs website looks for new releases once a day, or when you press **Check now** in **My packs**. Homes that added your pack see the update on the **Extensions** page and decide themselves, unless they switched on automatic updates. Without a higher `release` nobody gets the change.

Keep the pack id and the ids of the styles. A screen remembers `ada.harbour-looks/harbour`: with another id it goes back to the base look. If you take a style out of the pack, the same happens on the screens that use it.

## What others see

Before anything is installed, a preview shows the name of the pack, its publisher, licence and release, and each style with its colours. The packs website shows more: the description, what is new in the release, and pictures of a house in each style.

After that, the styles are in every list of styles under the name of your pack: in the 3D view, on dashboard cards, for the time of day and for automations. To change one, people put it on and press **Make your own**: they get a copy. A pack holds data only, no programs, and Home Assistant checks it again when it is installed.
