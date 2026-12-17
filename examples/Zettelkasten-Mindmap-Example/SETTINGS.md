# Recommended example settings

Open **Settings → Community plugins → Zettelkasten Mindmap** and use these values for the example:

| Setting | Value |
| --- | --- |
| Zettelkasten ID field name | `zettelkasten` |
| Zettelkasten title field name | `zettelkastenTitle` |
| Delimiters | `/,.` |
| Creation date field name | `dateCreated` |
| Creation date format | `YYYYMMDDHHmm` |
| Toolbar position | Auto |
| Default backward expansion layers | MAX (`999`) |
| Default forward expansion layers | `3` |
| Node labels | Zettelkasten ID; optionally enable title and filename |
| Hover tooltip | Zettelkasten Title |
| Same-tree links | On |
| Cross-tree links | On |
| Colors | Keep the theme-aware defaults |

Only **Delimiters** differs from the factory defaults. Adding `.` lets the example demonstrate that `G250/1` and `G250.1` are equivalent IDs.

Settings are stored in `.obsidian/plugins/zk-mindmap/data.json` inside each vault. This example intentionally does not include a `data.json`, so copying it cannot overwrite settings in an existing vault.
