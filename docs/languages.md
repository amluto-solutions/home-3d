# Languages

Home 3D is written in English, and English is built in. Every other language comes from a **language pack**: a small folder with the texts of that language. Five languages come with Home 3D (English, German, French, Spanish and Dutch), and 14 more are packs of ours, one tap away. Anybody can make a pack for another language, or correct one that is there.

You do not have to translate everything. A text that is missing shows in English, so a pack with the 200 most common texts is useful already.

- [Make one in 10 minutes](#make-one-in-10-minutes): on a page with a field under each text, no file to write
- [Translate well](#translate-well)
- [Correct a language that is there](#correct-a-language-that-is-there)
- [The files](#the-files) and [how to write them by hand](#write-the-files-by-hand)
- [Texts a pack cannot change](#texts-a-pack-cannot-change)
- [Error messages and what to do](#error-messages-and-what-to-do)
- [A new release](#a-new-release)
- [What others see](#what-others-see)
- [How it works inside](#how-it-works-inside)

## Make one in 10 minutes

In ten minutes you have a pack with your first texts and see them in your own home. All of Home 3D is about 5,200 texts. Do them in as many evenings as you like: the pack works from the first text on. Steps 4 and 5, for sharing, can wait until you want to.

You need Home 3D 2.0.0 or newer. Home Assistant shows the version under **Settings → Devices & services → Home 3D**. If a button from this guide is missing in your Home 3D, ask the person who looks after your Home Assistant: they can update Home 3D and allow you to change the home. A computer is easier than a phone.

### 1. Start the pack

1. Look at [packs.home3d.amluto.com/languages](https://packs.home3d.amluto.com/languages) first. If somebody has started your language, install that pack: you then go on from there.
2. Open Home 3D, so that you see your house. Press **⋯** in the bar at the bottom, then **Change the house** and **Extensions**. Under **Make your own** press **Start a language pack**.
3. Choose your language. If it is not in the list, choose **Another language …** and type its [code](#the-code-of-a-language).
4. Type your name or nickname. Everybody can see it. The rest is filled in for you.
5. Press **Download the pack**. Your browser puts a ZIP file such as `ada.lang-eo.zip` into your downloads.

![Start a language pack: Esperanto is chosen, with the name of the pack, its author and its id](images/guide-lang-start.jpg)

### 2. Translate

1. Unpack the ZIP file. On Windows: right-click it, then **Extract all**. On a Mac: double-click it.
2. In the new folder, open the file `translate.html` with a double click. It opens in your browser and works without internet. (Unpack first: from inside the ZIP file it cannot remember your work.)
3. Type your translation under each text. The grey line says where the text shows and what the parts in curly brackets are. **Search** finds a text you saw in Home 3D.
4. If a text is the same in your language, such as "Editor", press **Same in my language**.
5. Press **Save strings.json** when you want to stop or try it. Your browser puts the file `strings.json` into your downloads. The next time it may be called `strings (1).json`: always take the newest.

What you type also stays in this browser, so you can close the page and go on another day. To go on in another browser, open the page there and press **Load a strings.json**.

![The page translate.html: English texts with a note, and a field under each for the translation](images/guide-lang-translate.jpg)

### 3. Check it and try it

1. In Home 3D open **Extensions** and press **Check my pack**, then **Choose file**, and pick the newest `strings.json` in your downloads.
2. You see how much is translated, and which texts need a change.
3. Press **Try it in my home**, then **Show this language on this device**. Look round: texts that sounded right on the page can be too long on a button.
4. To go on translating, change the texts in `translate.html`, save again and check again. As often as you like.
5. When you are happy, press **Download to share**. This ZIP file holds the finished pack: only your translations, without the English ones that are still open. (**Download to go on translating** gives you `translate.html` once more, with all you have so far.)

![Check my pack: the share of translated texts, one text with a missing part in curly brackets, and the button Try it in my home](images/guide-lang-check.jpg)

### 4. Put the folder on GitHub

GitHub is a website where people keep files for others to use. You need no program and no commands.

1. Unpack the ZIP file from **Download to share**. On Windows: right-click it, then **Extract all**. On a Mac: double-click it. Open the new folder until you see one with the name of your pack, `ada.lang-eo`, that has `pack.json` in it. That is the folder you need.
2. Sign in on [github.com](https://github.com). If you have no account, press **Sign up**. It is free, and asks for an email address, a password, a user name and a code that it sends you.
3. Open [github.com/new](https://github.com/new). A **repository** is a place for files on GitHub. Type a name for yours, for example `home3d-esperanto`. Choose **Public**, so that others can see it. Leave everything else as it is and press **Create repository**.
4. On the page that opens, click **uploading an existing file**. (In a repository that has files already, press **Add file**, then **Upload files**.)
5. Drag the folder `ada.lang-eo` from your computer onto the page. After a moment you see its files, each with the folder in front, such as `ada.lang-eo/pack.json`.
6. Press **Commit changes** below the files. "Commit" is GitHub's word for save.

One repository can hold several packs, each in its own folder.

### 5. Share it on the packs website

1. On GitHub, open the page of your repository and copy its address from the top of the browser, for example `https://github.com/ada/home3d-esperanto`.
2. Open [packs.home3d.amluto.com/add](https://packs.home3d.amluto.com/add). Sign in with your GitHub account, or with an email address: you then get a mail with a link.
3. Paste the address and press **Check**. If something is wrong, you see a list with what to change.
4. Under **Prove this pack is yours**, press the button to sign in with GitHub if the repository is in your own account. That is the quick way. The other way is a line of text that the website shows there: copy it, press **Open README.md on GitHub**, paste the line at the end of the file, press **Commit changes**, then come back and press **Done, look for it**. You can delete the line later.
5. Fill in the listing: title, description and tags. Tick that you made the pack or may share it, and press **Send for approval**.

We look at your first pack ourselves, usually within 3 days. You get a mail when it is live or when something needs a change. Then it is on [packs.home3d.amluto.com/languages](https://packs.home3d.amluto.com/languages), and others add it with one button.

You do not have to use the website. Anybody can paste the address of your repository in Home 3D under **Extensions → From a file or a link**, in the field next to **Install from GitHub**. It takes all kinds of packs.

## Translate well

- **Leave the curly brackets as they are.** Home 3D puts a number or a name there: `{n} lights on` becomes "5 lights on". You may move them to where your language needs them, but not translate, add or leave out one.
- **Keep buttons short.** A button of up to 12 characters in English has room for about 30. The check names texts that are much longer than the English.
- **Use one word for one thing.** Decide early on your words for "pack", "style", "floor", "item" and "card", and search for them now and then.
- **Use the words of Home Assistant** in your language for devices, entities, areas and settings.
- **Talk to people the way Home Assistant does** in your language, formal or informal, and stay with it.
- **Start with what everybody sees.** The page begins with the 3D view and its menus. The long texts for settings and special devices can wait.
- An AI or a translation program can give you a first version. Read every text before you save it: it does not know where the text shows, and you do. Share only what you may share under the MIT licence.

## Correct a language that is there

**Start a language pack** works for a language that Home 3D has already, too. Every field then holds the text as it is now. Change what is wrong and save.

**Check my pack** sees that the language is there and puts only your changes into the pack. The pack goes on top of ours: your texts win, and all others still come from ours, with every later improvement. Installed packs for the same language add up; if two word the same text, the one installed later wins.

For a mistake in one of our languages you can also [write to us](https://github.com/amluto-solutions/home-3d/issues). Then everybody gets the correction.

## The files

```
ada.lang-eo/
├── pack.json      who made the pack, its language and its release
├── strings.json   the texts
├── LICENSE        the MIT licence, needed on the packs website
└── README.md      a few words for people who find it on GitHub
```

A `CHANGELOG.md` is allowed too. Nothing else may be in the folder: no pictures, no programs. (Files and folders whose name starts with a dot, such as `.vscode`, are left out when somebody installs the pack.)

### pack.json

```json
{
  "format": "home3d-pack",
  "version": 2,
  "kind": "language",
  "language": "eo",
  "id": "ada.lang-eo",
  "name": "Esperanto",
  "publisher": "Ada",
  "licence": "MIT",
  "release": 1,
  "description": "Esperanto texts for Home 3D."
}
```

| Field | Needed | What it is |
| --- | --- | --- |
| `format` | yes | Always `"home3d-pack"`. |
| `version` | yes | Always `2`. It is the version of the pack format, not the release of your pack. |
| `kind` | yes | `"language"`. Without it, Home 3D looks for furniture. |
| `language` | yes | The [code of the language](#the-code-of-a-language). |
| `id` | yes | Your short name, a dot and a name for the pack; `lang-` and the code is a good one. Each part has 1 to 30 small letters, digits, `-` or `_`, and starts with a letter or digit. Do not change it later: Home 3D would take it for another pack. |
| `name` | yes | The name of the language in the language itself ("Français", "Suomi"), 1 to 80 characters. |
| `publisher` | yes | Your name or nickname, 1 to 80 characters. |
| `licence` | yes | `"MIT"`. The packs website takes only MIT; Home 3D itself takes any short name of a licence. |
| `release` | no | A whole number from 1 to 100,000, one more for each change. Left out: 1. |
| `description` | no | Up to 400 characters, no links. |
| `release_note` | no | What is new in this release, up to 200 characters. |

### The code of a language

Two or three small letters: `eo`, `gd`, `uk`. It is the first part of the code Home Assistant and browsers use; the [list of codes](https://www.loc.gov/standards/iso639-2/php/code_list.php) has them all. Use the two-letter code when there is one: `uk`, not `ukr`. No screen asks for the long one, so the check refuses it.

- A region has no pack of its own. A screen in `fr-CA`, `de-AT` or `pt-BR` uses `fr`, `de` or `pt`.
- Traditional Chinese is `zh-hant`; `zh` is Simplified Chinese.
- Norwegian is `nb` (bokmål) or `nn` (nynorsk). `no` counts as `nb`, and the old `iw` for Hebrew as `he`.
- English is built in, so there is no pack for `en`.
- Languages written from right to left, such as Arabic and Hebrew, work: Home 3D turns round with them.

### strings.json

One object: on the left the key of a text, on the right your translation.

```json
{
  "all_floors": "Tuta domo",
  "room": "Ĉambro",
  "floor_lights": "{n} lampoj ŝaltitaj"
}
```

- **The key** says which text it is. Copy it, never translate it.
- **The text** has 1 to 2,000 characters. It shows as it is: no HTML, no links. A quotation mark in it is written `\"`, a new line `\n`.
- **A key that is missing** shows in English, or in our translation if there is one.
- **A key that this version does not know** is left aside. A pack for a newer Home 3D still works in an older one, and the other way round.
- **An English text left in the file** is no fault: it shows in English, as without it. **Check my pack** does not count it as translated and leaves it out of the pack to share.

Every key with its English text and a note is in [`schemas/strings.schema.json`](../schemas/strings.schema.json).

### Limits

| What | At most |
| --- | --- |
| Texts in a pack | 10,000 |
| One text | 2,000 characters |
| `strings.json` | 400,000 characters |

That is enough for a complete translation: the English texts take 300,000 characters with their keys, our longest language 350,000.

## Write the files by hand

Copy the folder [`templates/language-pack`](../templates/language-pack): it has ten texts in Esperanto and passes every check. Rename the folder to your pack id and change `pack.json`, `strings.json` and the name in `LICENSE`. Or, with Python and a copy of this repository, make a folder with every text in English:

```
pip install voluptuous
python tools/fp3dpack.py new language eo ada.lang-eo --name "Esperanto" --by "Ada"
```

Then change the text on the right of each line. The texts you leave in English do no harm, but the pack is smaller without them: take their lines out before you share it, or give the folder to **Check my pack** and press **Download to share**, which does it for you.

**An editor that helps.** Unpack the ZIP file from **Start a language pack**, or make a folder with `new` as above, and open the whole folder in [VS Code](https://code.visualstudio.com), a free editor. Point at a key in `strings.json` to read its English text and the note. The editor also underlines what is wrong. The file `.vscode/settings.json` in the folder does this.

**Check it** in Home 3D with **Extensions → Check my pack → Choose folder**, or:

```
python tools/fp3dpack.py validate ada.lang-eo
```

It lists every fault with what to change. A pack that is fine gives a line with `ok`, and then what is still open:

```
ada.lang-eo: ok: ada.lang-eo "Esperanto" by Ada, 10 texts (eo), release 1, MIT
  translated: 10 of 5204 texts, under 1 %
```

## Texts a pack cannot change

Some texts tell people what a button really does. Only Home 3D itself words them, so that no pack can turn "Unlock" into something harmless: locks, alarms and garage doors, the questions before something is deleted, warnings, and everything about installing packs. There are about 350 of them ([the list](../custom_components/home_3d/protected_texts.json)).

You do not have to do anything. **Start a language pack** leaves these texts out. If a pack has them all the same, Home 3D does not use them and shows its own translation, or English. The preview of the pack says how many were left out.

## Error messages and what to do

**Check my pack** says in words what to change and names the line. A text with a fault does not stop the others: it is left out until you change it. An import and `validate` are stricter: they refuse the whole pack and add one of these codes:

| Code | What is wrong | What to do |
| --- | --- | --- |
| `not_a_pack` | There is no `pack.json`, or its `format` is not `home3d-pack`. | Choose the folder of the pack itself, not the one around it. |
| `no_licence` | `pack.json` names no licence. | Add `"licence": "MIT"`. |
| `not_data` | There is a file that does not belong in the pack, or a text with a link. | Take out what the message names. Only `pack.json`, `strings.json`, README, LICENSE and CHANGELOG may be there. |
| `invalid_content` | A file is no valid JSON, `language` is missing, wrong or not the usual code, a key is misspelt, or a text is empty or too long. | The message names the key. For broken JSON the usual reason is a missing comma, one too many after the last text, or a `"` inside a text without `\` in front. |
| `needs_update` | `kind` has a value that this version does not know. | Write `"kind": "language"`. |
| `reserved_id` | The id or the publisher looks like Home 3D itself, such as `amluto`, `home3d` or "Official". | Use your own name. |
| `too_many_items` | There are more than 10,000 texts. | Take out keys that Home 3D does not know. |
| `too_large` | `strings.json` is longer than 400,000 characters, or `pack.json` longer than 50,000. | Shorten long texts. |

Two more are only notes. The pack works, but look at them:

- **A missing or unknown placeholder** (`placeholders`): a text lacks a part in curly brackets that the English has, or has one that is not there. People would see `{name}` instead of a name, or no number at all.
- **Not used**: texts that only Home 3D words, and keys that this version does not know.

"The file is not saved as plain UTF-8" comes from some Windows editors. Choose **Save as** and the encoding **UTF-8** (not "UTF-8 with BOM").

## A new release

Each version of Home 3D brings some new texts. They show in English until your pack has them.

1. Update Home 3D, open **Start a language pack** and choose your language. With your own pack installed, the page has all your texts, and the new ones are under **To do**.
2. Raise the **Release** by one and fill in **What is new in this release**. By hand, these are `release` and `release_note` in `pack.json`.
3. Translate, check and press **Download to share**, as before.
4. Upload the folder to the same repository. The new files take the place of the old ones.

The packs website looks for new releases once a day, or when you press **Check now** in **My packs**. Homes that added your pack see the update on the **Extensions** page and decide themselves, unless they switched on automatic updates. Without a higher `release` nobody gets the change.

## What others see

Before anything is installed, a preview shows the name of the pack, its language, publisher, licence and release, how many texts it has and how many of them are not used. The packs website also shows how much of Home 3D the pack covers.

After that, everybody whose Home Assistant runs in that language sees Home 3D in it, wall tablets too. One device can choose another language in the settings of Home 3D. A pack holds data only, no programs, and Home Assistant checks it again when it is installed.

A pack is installed for the whole home by somebody who may edit it, and removed again under **Extensions**: open its row under **Your packs** and press **Remove**.

## How it works inside

For developers.

- Every page carries the English texts. When Home Assistant runs in another language, the page asks once for the texts of that language (`home_3d/languages/get`, open to everyone who can see Home 3D, such as the user of a wall tablet). The browser keeps them with their hash and sends the hash next time: while nothing changed, Home Assistant answers with the hash alone. With `without` and a pack id, the answer is what the other packs say; **Check my pack** uses it.
- Our own packs come first, then the installed ones in the order in which they were installed. A key in a later pack wins, except for the protected texts.
- An installed pack with the id of one that comes with Home 3D and at least its `release` takes its place; removing it brings the first one back. Only packs from our account may have such an id.
- The panel, the cards and the card editor set `lang` and `dir` to the language their texts are in, not to that of the page around them. Screen readers pick their voice by it, and names in Hebrew or Arabic stay whole inside a text of the other direction.
- The language a device chose is kept by its code (`de`), not by the id of a pack.
- The English texts are in `frontend/src/i18n.ts` and `i18n-late.ts`, the notes for translators in `frontend/src/make-pack/text-notes.json`. After a change run `python tools/pack_schemas.py`; a test compares them. `frontend/src/protected-texts.test.ts` finds new texts that belong on the protected list.
- The names of furniture come from the furniture packs (`name` by language), not from a language pack.

### Our own packs

`amluto.lang-de`, `-es`, `-fr` and `-nl` come with Home 3D (`custom_components/home_3d/bundled_languages/`). The others are in `packs/`: `amluto.lang-cs`, `-da`, `-fi`, `-hu`, `-it`, `-nb`, `-nn`, `-pl`, `-pt`, `-ro`, `-sl`, `-sv`, `-zh` (Simplified Chinese) and `-zh-hant` (Traditional Chinese, for Home Assistant in `zh-Hant` or a browser in `zh-TW`, `zh-HK` or `zh-MO`). Each has every text; a test makes sure of it.

If Home Assistant runs in one of those 14, somebody who may edit the home sees one line in that language, once, with a button to add it. `tools/build_bundled.py` writes the few words of that line into `languages_left.json`, so that Home 3D can say them without the pack.
