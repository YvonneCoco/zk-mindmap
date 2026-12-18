# Changelog

## 0.1.1 — unreleased

- Address community review errors by moving static styles to CSS and using Obsidian icons instead of direct HTML insertion.
- Update the official Obsidian lint rules and compatible versions of several transitive dependencies.

## 0.1.0

- Add Zettelkasten Mindmap and Zettelkasten Overview as Bases views.
- Group equivalent and duplicate ZK IDs into a shared display branch while retaining per-file search, preview, and opening.
- Add focus search, A/B expansion controls, full-tree reset, card preview, link sections, hover details, and configurable colors.
- Add fixed tree statistics, optional Bases property columns, typed sorting, drag reordering, resizing, and horizontal scrolling in Overview.
- Add an adaptive toolbar with manual placement choices and an icon-only refresh button.
- Add settings persistence, sample Base, acceptance vault, automated tests, and CI checks.
- Preserve manual folds, zoom and pan while automatic data updates change only affected mind-map items.
- Sort only top-level tree roots by root-name natural order while preserving established in-tree ordering.
- Replace the separate sample Base and test vaults with one English example package containing notes, both views, recommended settings and usage guidance.
- Clarify Community, GitHub release and source-build installation paths, and document that manual updates preserve `data.json` settings.
- License original project code under GPL-3.0-only and retain the licenses and notices for third-party material.

The minimum Obsidian version is 1.10.3, based on API and dependency checks; it has not been directly tested on that version. The plugin has been tested on Obsidian 1.13.7. A target-vault performance study is optional follow-up work.
