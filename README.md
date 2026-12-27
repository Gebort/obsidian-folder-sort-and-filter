# Folder sort

Sort notes and folders together in Obsidian’s File Explorer. Give each folder its own order, inherit a parent’s order, or keep Obsidian’s native sorting. Filters control which items appear in each folder.

## Install or restore

Requires Obsidian Desktop 1.16.2 or later. This plugin uses the local file system for folder timestamps.

1. Download `main.js` and `manifest.json` from the [latest release](https://github.com/Gebort/obsidian-folder-sort-and-filter/releases/latest).
2. Put both files directly in `<vault>/.obsidian/plugins/stories-order/`. The original plugin ID is retained for compatibility. When updating, keep your existing `data.json`.
3. Restart Obsidian. Enable **Folder sort** under **Settings → Community plugins**.
4. Open **Settings → Folder sort** to choose your folders.

For a separate backup of your preferences, save a private copy of `data.json` from the same directory. It can contain vault folder names. Restore it with Obsidian closed.

## Example

Set **Default sort order** to **Created · newest first**. Choose **Default** for a projects folder. Expand it and choose **Name · A to Z** for a reference subfolder. All other subfolders set to **Inherit** keep the project order.

- Sort by name, creation time, or modification time in either direction. Name sorting treats numbers naturally.
- **Obsidian order** restores the native sort for a branch. Explicit choices deeper in the tree are preserved.
- The filter icon offers **All items**, **Notes only**, **Folders only**, or **Notes and folders**. A filter affects only the direct contents of that folder. Choose **All items** to reveal hidden items. No files are removed.
- On a fresh install, a top-level folder named `Stories` uses the default order. Other top-level folders use Obsidian order.

## Limitations

Creation times depend on the local filesystem and may change after a copy or restore. A folder’s modification time is its directory timestamp. Editing a nested note may leave that timestamp unchanged.

The plugin hooks the internal File Explorer method `getSortedFolderItems`. Obsidian updates or other plugins that replace this method can affect compatibility. Disable Folder sort to restore the normal view.

## Development

The plugin source is plain JavaScript. No build step or external packages are required. Run `node --test` for the sorting and filtering checks.
