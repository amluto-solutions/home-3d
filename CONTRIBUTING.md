# Contributing to Home 3D

Thank you for wanting to help. You need not be a programmer for most of it.

## Make a pack

You keep a pack in your own GitHub repository and share it on [packs.home3d.amluto.com](https://packs.home3d.amluto.com). It does not go through this repository, so nobody has to accept it here.

| What | Where to start |
| --- | --- |
| A language | [Languages](docs/languages.md): Home 3D gives you a page with every text to translate |
| A style, a look of the 3D view | [Styles](docs/styles.md): with sliders, and one button for the pack |
| Furniture | [Make a pack](https://packs.home3d.amluto.com/help/authors) on the packs site, all fields in [docs/packs.md](docs/packs.md) |

Folders to start from are in [`templates/`](templates).

## Say what is wrong

- Something does not work: open an [issue](https://github.com/amluto-solutions/home-3d/issues). Say what you did, what you saw and which version you have. A picture helps.
- A wrong or clumsy text in one of our languages: an issue too, with the text and your better one.
- Ideas and questions: [Discussions](https://github.com/amluto-solutions/home-3d/discussions).
- A security problem: open an issue that says only that you found one, without details. We then agree with you on a private way to send them.

## Change the code

How to build and test is in [Development](docs/guide.md#development). Before you open a pull request:

1. Run the tests: `npm test` in `frontend/`, and `pytest` at the top.
2. Texts: every text that people see has a key in `frontend/src/i18n.ts` or `i18n-late.ts` and a translation in all our languages (`custom_components/home_3d/bundled_languages/` and `packs/amluto.lang-*`). Say so in the pull request if you need help with some.
3. After a change of the English texts, of a note for translators or of the rules for packs, run `python tools/pack_schemas.py`. After a change in `packs/`, run `python tools/build_bundled.py`.

By contributing you agree that your work is under the [MIT licence](LICENSE).
