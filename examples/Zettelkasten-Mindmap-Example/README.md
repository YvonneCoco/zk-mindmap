# Zettelkasten Mindmap example

This is the single English example for both Zettelkasten Mindmap views. It contains one Base, sample notes, and a settings guide. Use it in a test vault first; the plugin does not change the sample files after you copy them.

## Install the example

1. Install and enable Zettelkasten Mindmap, then enable the **Bases** core plugin.
2. Copy `Zettelkasten Mindmap Example.base` and the `Notes` folder into an Obsidian vault. Keeping the folder structure makes the links and test cases easier to recognize.
3. Apply the values in [SETTINGS.md](SETTINGS.md), especially **Delimiters** = `/,.`.
4. Open `Zettelkasten Mindmap Example.base` and switch between **Zettelkasten Mindmap** and **Zettelkasten Overview** in the Base view menu.

The Base filters to Markdown files whose `zettelkasten` property is not empty. It should include nine notes: seven in the G250 tree, one H note with missing ancestors, and one X root. The custom-field and empty-ID notes are intentionally excluded.

## Things to try

- In Mindmap, expand and collapse nodes, pan or zoom the canvas, then edit an ID or title in another pane. Only the changed items should update; the manual fold state and canvas position should remain.
- Search for an ID, title, or filename. Select a result, adjust A/B if needed, and use **Refresh** to apply the focused view. **Full tree** clears the focus immediately.
- `G250/1` and `G250.1` share one displayed branch when `/,.` are configured as delimiters. Both files remain independently searchable and openable; their descendants appear once.
- `H/3a` has no H or H/3 file, so the missing ancestors appear as virtual nodes.
- In Overview, sort the four fixed columns. Use the Base **Properties** menu to add root-note properties, then reorder or resize those optional columns.
- The earliest valid G250 date is `2024-01-02`. The invalid month in `05-G250-1b.md` is ignored.

## Optional edge cases

- Empty result: temporarily add a Base filter for an ID that is not present, then remove it.
- Custom field: change the plugin's **Zettelkasten ID field name** to `customZkId`, change the Base filter from `zettelkasten` to `customZkId`, and confirm that only `10-Custom-field.md` remains. Restore both values afterward.

Your normal vault can use any folder structure and Base filters. Keep your own plugin settings when updating: replace only `main.js`, `manifest.json`, and `styles.css`; do not delete the plugin's `data.json`.
