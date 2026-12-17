# Zettelkasten Mindmap

【English ｜ [简体中文](README.zh.md)】

**Turn your Luhmann-style Zettelkasten into a mind map.**

Zettelkasten Mindmap adds two views to [Obsidian Bases](https://help.obsidian.md/bases): a map for following a branch of thought, and a table for comparing trees. Both use the notes in your current Base, so you choose their scope with Base filters.

> Desktop only for now: mobile adaptation and testing have not yet been completed. Requires the **Bases** core plugin and Obsidian 1.10.3 or later. The plugin has been tested on Obsidian 1.13.7; the 1.10.3 minimum is based on API and dependency checks and has not been tested directly.

## The plugin in action

**Full-tree view**

![Full-tree mind map in the example vault](images/Mindmap-FullTree.png)

**Focus mode**

![Focused mind map and note preview](images/Mindmap-Focus.png)

**Overview**

![Overview of Zettelkasten trees](images/Overview.png)

## What is a Luhmann-style Zettelkasten?

Niklas Luhmann (1927–1998) was a German sociologist known for his work on social systems theory. His Zettelkasten, a collection of notes he developed over decades, is preserved and made available by the Niklas Luhmann Archive at Bielefeld University.

Rather than simply collecting conclusions, a Zettelkasten can preserve the path by which an idea developed. Notes can grow from one thought into related branches. When you revisit them, you can follow those connections, engage with your earlier thinking, and continue developing it.

Some examples of numbering styles associated with Zettelkasten practice include:

- **Luhmann-style IDs**, such as `21/3a1p5c4aA11` and `12.5.1.`. See the [Niklas Luhmann Archive](https://niklas-luhmann-archiv.de/bestand/zettelkasten/inhaltsuebersicht#ZK_1_editor_I_1).
- **Folgezettel**, such as `13.8c1c1b3.`. See [How to Use Folgezettel in Your Zettelkasten](https://writing.bobdoto.computer/how-to-use-folgezettel-in-your-zettelkasten-everything-you-need-to-know-to-get-started/).
- **Antinet**, such as `3306/2A/12.`. See [Introducing the Antinet Zettelkasten](https://zettelkasten.de/posts/introduction-antinet-zettelkasten/).

These examples illustrate how a note can continue a branch or sit alongside another note, allowing a sequence of ideas to grow.

![Example of a Zettelkasten numbering scheme](images/ZettelkastenCode.png)

The plugin does not require one particular Zettelkasten numbering style. You can configure one or more delimiters: the part before the first delimiter is the tree root, and subsequent delimiters and transitions between numbers and letters define further levels. See [Mindmap](#mindmap) for details.

For more about Luhmann’s Zettelkasten, see Schmidt, Johannes F. K. (2018). [Niklas Luhmann’s Card Index: The Fabrication of Serendipity](https://doi.org/10.6092/issn.1971-8853/8350). *Sociologica*, 12(1), 53–60.

## What you can do

- **Navigate the map.** Expand branches, search for a note, focus on its surroundings, and open a preview without leaving the Base.
- **See your trees together.** Compare root notes, note counts, creation dates, and selected Base properties in an overview.
- **Spot missing or duplicate IDs.** Missing ancestors appear as placeholders. Files with equivalent IDs share a branch and display a warning.
- **Keep your own structure.** Choose the property names and separators used in your notes. The plugin does not change note IDs or Base filters.

## Get started

### 1. Install

The plugin is not yet available in the community directory. For pre-release testing, build from source or install a test build using the [manual installation steps](#manual-installation). Once listed, you can install it from **Settings → Community plugins → Browse**.

### 2. Try the example

1. Enable the **Bases** core plugin and Zettelkasten Mindmap.
2. Copy the [English example](examples/Zettelkasten-Mindmap-Example/README.md) into a test vault.
3. Apply the [recommended example settings](examples/Zettelkasten-Mindmap-Example/SETTINGS.md), including the delimiters `/,.`.
4. Open **Zettelkasten Mindmap Example.base** and switch between **Zettelkasten Mindmap** and **Zettelkasten Overview** in the Base view menu.

The example contains nine included notes, duplicate IDs, missing ancestors, and two notes excluded by its filter. It does not contain a plugin `data.json`.

### 3. Use your own notes

Add an ID property to your notes. The default field names are:

```yaml
---
zettelkasten: "G250/1a"
zettelkastenTitle: An idea about notes
dateCreated: 202401021230
---
```

Only `zettelkasten` is needed to place a note in the map. Use a non-empty **text** value for the ID; quote numeric-looking IDs so they are read as text. The title falls back to the filename, and the date is optional.

Create a Base filtered to the notes you want, then add **Zettelkasten Mindmap** or **Zettelkasten Overview** from the view menu. If you change the ID field name in plugin settings, update your Base filter to use that field too.

## Mindmap

The map uses IDs to show parents and children. For example, with the default `/` delimiter, `G250/1a` belongs under `G250/1`, which belongs under the `G250` root. A missing ancestor is shown in parentheses; it does not create a file.

- **Open a note:** select a real node to open its preview; select it again to close the preview. Double-click to open the note.
- **Focus on a note:** select the search button, search by ID, title or filename, and select a result or press Enter. Adjust the **↑** and **↓** sliders, then single-click **Refresh** to apply the selection.
- **Choose a range:** **↑** controls ancestor layers in focus mode; **↓** controls descendant layers in focus mode and the initial expansion depth in full-tree mode. `MAX` means no limit.
- **Return to the whole map:** select **Full**.
- **Refresh:** single-click to apply the selection and update the map while keeping the canvas and other folded branches. The path to the focused note is expanded. Double-click to rebuild the map.
- **Keep exploring while editing:** relevant saved note changes update the map automatically; unrelated edits do not trigger a map update.

Separators are configurable. If both `/` and `.` are enabled, `G250/1` and `G250.1` represent the same ID: the map warns about the conflict and shows both files.

## Overview

The overview shows a row for each tree's root note, or a placeholder when the root note is missing.

| Column | Meaning |
| --- | --- |
| **Tree** | Root note or placeholder |
| **ID** | Tree root ID |
| **#** | Number of notes in the tree |
| **Date** | Earliest valid configured creation date in the tree |

Select a column header to sort. Add other root-note properties through the Base **Properties** menu; optional columns can be reordered and resized. When multiple files share a root ID, each root file has its own row, with the same tree count and earliest date.

## Settings

In **Settings → Community plugins → Zettelkasten Mindmap**, you can change the ID, title and date property names, equivalent delimiters, date format, default expansion layers, toolbar position, labels, tooltips, preview links and colors.

The default date field is `dateCreated` with format `YYYYMMDDHHmm`. Invalid or missing dates are ignored. Settings are stored per vault.

## Installation and updates

### Manual installation

When a GitHub Release is available:

1. Download `main.js`, `manifest.json`, and `styles.css` from the **same release**. The automatically generated source archive is not an installation package.
2. Place the files in `<vault>/.obsidian/plugins/zk-mindmap/`.
3. Reload Obsidian, then enable the plugin in **Settings → Community plugins**.

For a manual update, replace those three files with files from the same newer release. Keep `data.json`, which contains your plugin settings.

### Build from source

Use a compatible Node.js LTS release and run:

```bash
npm ci
npm run build
```

Copy the generated `main.js`, together with `manifest.json` and `styles.css`, into the plugin folder above. Development checks are `npm test` and `npm run lint`.

## Privacy and limitations

- The views include only files returned by the current Base. Filtered-out ancestors may appear as virtual placeholders.
- Empty or non-text ID properties are excluded. This is a Bases view, not a standalone vault explorer.
- The plugin reads Base results, metadata, and the selected note for its preview; it writes its own settings.
- It makes no network requests and includes no analytics or telemetry. Mobile is not supported.

## Acknowledgements

Thank you to the projects and people who made this plugin possible:

- [Niklas Luhmann Archive](https://niklas-luhmann-archiv.de/), for preserving and sharing Luhmann's Zettelkasten and providing a valuable resource for understanding his notes and numbering.
- [obsidian-zettelkasten-navigation](https://github.com/PKM-er/obsidian-zettelkasten-navigation), which inspired me to develop Zettelkasten Mindmap.
- [Obsidian Bases](https://help.obsidian.md/bases), the foundation that provides note data, filtering and custom views for this plugin.
- [Markmap](https://markmap.js.org/), which provides the rendering tools used to draw the interactive mind map.

## License

The project is licensed under [GPL-3.0-only](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) and [bundled dependency licenses](BUNDLED_LICENSES.md).

## Thank you

If you enjoy Zettelkasten Mindmap, you can [buy me a coffee](https://ko-fi.com/yvonnecoco) to support its continued development.

<a href="https://ko-fi.com/yvonnecoco"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/kofi_symbol.png" alt="Support me on Ko-fi" width="48"></a>