# Folder Sort and Filter

Sort notes and folders together in Obsidian’s File Explorer. Give each folder its own order, inherit a parent’s order, or keep Obsidian’s native sorting. Filters control which items appear in each folder.

## Install or restore

Open [Folder Sort and Filter in Obsidian Community](https://community.obsidian.md/plugins/stories-order) for installation status and updates.

### Manual installation

Requires Obsidian Desktop 1.16.2 or later. This plugin uses the local file system for folder timestamps.

1. Download `main.js` and `manifest.json` from the [latest release](https://github.com/Gebort/obsidian-folder-sort-and-filter/releases/latest).
2. In your vault, create the `.obsidian/plugins/stories-order/` directory and put both files inside it. The original plugin ID is retained for compatibility. When updating, keep your existing `data.json`.
3. Restart Obsidian. Enable **Folder Sort and Filter** under **Settings → Community plugins**.
4. Open **Settings → Folder Sort and Filter** to choose your folders.

For a separate backup of your preferences, save a private copy of `data.json` from the same directory. It can contain vault folder names. Restore it with Obsidian closed.

## Example

Set **Default sort order** to **Created · newest first**. Choose **Default** for a projects folder. Expand it and choose **Name · A to Z** for a reference subfolder. All other subfolders set to **Inherit** keep the project order.

- Sort by name, creation time, or modification time in either direction. Name sorting treats numbers naturally.
- **Obsidian order** restores the native sort for a branch. Explicit choices deeper in the tree are preserved.
- The filter icon offers **All items**, **Notes only**, **Folders only**, or **Notes and folders**. A filter affects only the direct contents of that folder. Choose **All items** to reveal hidden items. No files are removed.
- On a fresh install, all folders keep their native order until you choose a sort mode. Existing settings from Folder sort 1.4.0 are preserved.

<img width="631" height="616" alt="image" src="https://github.com/user-attachments/assets/e92f059f-0b19-4bce-a562-8bad7f23dcd6" />

## Privacy

The plugin runs locally. It reads timestamps inside your vault and saves folder preferences in its own settings file. It makes no network requests and collects no analytics.

## Limitations

Creation times depend on the local filesystem and may change after a copy or restore. A folder’s modification time is its directory timestamp. Editing a nested note may leave that timestamp unchanged.

The plugin hooks the internal File Explorer method `getSortedFolderItems`. Obsidian updates or other plugins that replace this method can affect compatibility. Disable Folder Sort and Filter to restore the normal view.

## Development

The plugin source is plain JavaScript. No build step or external packages are required. Run `node --test` for the sorting and filtering checks.

## License

[MIT](LICENSE) © 2026 Gebort.
