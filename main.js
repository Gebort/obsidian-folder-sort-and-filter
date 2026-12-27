const { Plugin, Notice, PluginSettingTab, Setting, TFolder, setIcon } = require("obsidian");
const fs = require("fs");
const path = require("path");

const orders = {
  createdAsc: "Created · oldest first",
  createdDesc: "Created · newest first",
  modifiedDesc: "Modified · newest first",
  modifiedAsc: "Modified · oldest first",
  nameAsc: "Name · A to Z",
  nameDesc: "Name · Z to A"
};
const filters = {
  all: "All items",
  notes: "Notes only",
  folders: "Folders only",
  content: "Notes and folders"
};

module.exports = class FolderSortAndFilter extends Plugin {
  orderFor(folder) {
    for (let current = folder; current && !current.isRoot(); current = current.parent) {
      const mode = this.rules.get(current.path)?.order;
      if (mode) return mode === "default" ? this.defaultOrder : mode;
    }
    return "off";
  }

  updateFolder(folder, key, value) {
    const rule = { ...this.rules.get(folder.path) };
    if (value === "inherit" || value === "all" ||
        (value === "off" && folder.parent.isRoot())) delete rule[key];
    else rule[key] = value;
    if (Object.keys(rule).length) this.rules.set(folder.path, rule);
    else this.rules.delete(folder.path);
    this.applyRules();
  }

  refreshViews() {
    for (const view of this.views.keys()) view.requestSort();
  }

  applyRules() {
    this.refreshViews();
    const settings = { rules: Object.fromEntries(this.rules), defaultOrder: this.defaultOrder };
    this.pending = this.pending.then(() => this.saveData(settings)).catch(() => {
      new Notice("Folder Sort and Filter — Could not save folder settings");
    });
  }

  async onload() {
    const data = await this.loadData();
    this.defaultOrder = data?.defaultOrder ?? (data?.newestFirst ? "createdDesc" : "createdAsc");
    this.rules = new Map(Object.entries(data?.rules ?? {}).map(([key, value]) =>
      [key, typeof value === "boolean" ? { order: value ? "default" : "off" } : value]));
    this.pending = Promise.resolve();
    this.addSettingTab(new FolderSettings(this.app, this));
    const { workspace, vault } = this.app;
    const base = vault.adapter.getBasePath();
    const dates = new WeakMap();
    const views = this.views = new Map();
    const plugin = this;
    this.registerEvent(vault.on("rename", (file, oldPath) => {
      if (!(file instanceof TFolder)) return;
      let changed = false;
      for (const [key, value] of [...this.rules]) {
        if (key === oldPath || key.startsWith(oldPath + "/")) {
          this.rules.delete(key);
          this.rules.set(file.path + key.slice(oldPath.length), value);
          changed = true;
        }
      }
      if (changed) this.applyRules();
    }));
    this.registerEvent(vault.on("modify", file => {
      if (this.orderFor(file.parent).startsWith("modified")) this.refreshViews();
    }));
    const names = new Intl.Collator("ru", { numeric: true });
    function modified(file) {
      if (file.stat) return file.stat.mtime;
      try {
        return fs.statSync(path.join(base, file.path)).mtimeMs;
      } catch {
        return 0;
      }
    }
    function created(file) {
      if (!dates.has(file)) {
        // Obsidian folders lack file.stat. Use the same clock for both types.
        try {
          dates.set(file, fs.statSync(path.join(base, file.path)).birthtimeMs);
        } catch {
          return file.stat?.ctime ?? Infinity;
        }
      }
      return dates.get(file);
    }
    function attach() {
      const current = new Set(workspace.getLeavesOfType("file-explorer").map(l => l.view));
      for (const [view, restore] of views) {
        if (!current.has(view)) {
          restore();
          views.delete(view);
        }
      }
      for (const view of current) {
        if (views.has(view) || view.getViewType() !== "file-explorer") continue;
        const original = view.getSortedFolderItems;
        if (typeof original !== "function") {
          new Notice("Folder Sort and Filter — Unsupported File Explorer version");
          continue;
        }
        function sorted(folder) {
          let items = original.call(this, folder);
          const filter = plugin.rules.get(folder.path)?.filter;
          if (filter && filter !== "all") {
            items = items.filter(({ file }) => {
              const dir = file instanceof TFolder;
              const note = file.extension?.toLowerCase() === "md";
              if (filter === "notes") return note;
              if (filter === "folders") return dir;
              return filter !== "content" || dir || note;
            });
          }
          const order = plugin.orderFor(folder);
          if (order === "off") return items;
          const direction = order.endsWith("Desc") ? -1 : 1;
          const byName = (a, b) => names.compare(a.file.name, b.file.name);
          if (order.startsWith("name")) return items.sort((a, b) => direction * byName(a, b));
          const time = order.startsWith("modified") ? modified : created;
          const times = new Map(items.map(item => [item, time(item.file)]));
          return items.sort((a, b) => direction * (times.get(a) - times.get(b)) || byName(a, b));
        }
        view.getSortedFolderItems = sorted;
        views.set(view, () => {
          if (view.getSortedFolderItems === sorted) view.getSortedFolderItems = original;
        });
        view.requestSort();
      }
    }
    this.register(() => {
      for (const [view, restore] of views) {
        restore();
        view.requestSort();
      }
      views.clear();
    });
    this.registerEvent(workspace.on("layout-change", attach));
    workspace.onLayoutReady(attach);
  }
};

class FolderSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl, plugin } = this;
    containerEl.empty();
    containerEl.createEl("h3", { text: "Sorting and filters" });
    new Setting(containerEl)
      .setName("Default sort order")
      .setDesc("Used by folders set to Default and their subfolders.")
      .addDropdown(menu => menu.addOptions(orders).setValue(plugin.defaultOrder)
        .onChange(value => {
          plugin.defaultOrder = value;
          plugin.applyRules();
          for (const update of refresh) update();
        }));
    containerEl.createEl("p", {
      text: "Expand a folder to set overrides. Use the filter icon to choose what appears directly inside one folder. Filters only hide items in File Explorer."
    });
    const expanded = new Set();
    const names = new Intl.Collator("ru", { numeric: true });
    const children = folder => folder.children.filter(f => f instanceof TFolder)
      .sort((a, b) => names.compare(a.name, b.name));
    let query = "";
    new Setting(containerEl).setName("Find a folder").addSearch(search => {
      search.setPlaceholder("Name or path").onChange(value => {
        query = value.trim().toLowerCase();
        render();
      });
    });
    const list = containerEl.createDiv();
    const refresh = [];

    function row(parent, folder) {
      const setting = new Setting(parent);
      const nested = !folder.parent.isRoot();
      const subfolders = children(folder);
      const label = setting.nameEl;
      label.style.cssText = "display:flex;align-items:center;gap:6px;overflow-wrap:anywhere";
      if (!query && subfolders.length) {
        const button = label.createEl("button", { cls: "clickable-icon" });
        const group = parent.createDiv();
        group.style.cssText = "margin-inline-start:14px;padding-inline-start:10px;border-inline-start:1px solid var(--background-modifier-border)";
        let populated = false;
        function disclose(open) {
          if (open && !populated) {
            populated = true;
            for (const child of subfolders) row(group, child);
          }
          group.toggle(open);
          setIcon(button, open ? "chevron-down" : "chevron-right");
          button.setAttribute("aria-expanded", String(open));
          button.setAttribute("aria-label", (open ? "Collapse " : "Expand ") + folder.name);
        }
        disclose(expanded.has(folder.path));
        button.onclick = () => {
          if (expanded.has(folder.path)) expanded.delete(folder.path);
          else expanded.add(folder.path);
          disclose(expanded.has(folder.path));
        };
      } else if (!query) {
        label.style.paddingInlineStart = "30px";
      }
      label.createSpan({ text: query ? folder.path : folder.name });
      const rule = plugin.rules.get(folder.path);
      const details = setting.settingEl.createDiv();
      setting.settingEl.after(details);
      details.hide();
      setting.controlEl.style.flexWrap = "wrap";
      setting.addDropdown(menu => {
        if (nested) menu.addOption("inherit", "Inherit");
        menu.addOption("off", "Obsidian order").addOption("default", "Default")
          .addOptions(orders).setValue(rule?.order ?? (nested ? "inherit" : "off"));
        menu.selectEl.setAttribute("aria-label", "Sort order for " + folder.path);
        menu.onChange(value => {
          plugin.updateFolder(folder, "order", value);
          for (const update of refresh) update();
        });
      });
      let open = false;
      setting.addExtraButton(button => {
        button.setIcon("filter").setTooltip("Filter items in " + folder.path)
          .onClick(() => {
            open = !open;
            details.toggle(open);
            button.extraSettingsEl.setAttribute("aria-expanded", String(open));
          });
        const update = () => {
          const local = plugin.rules.get(folder.path);
          const summary = [];
          if (nested && !local?.order) summary.push(orders[plugin.orderFor(folder)] ?? "Obsidian order");
          if (local?.filter) summary.push(filters[local.filter]);
          setting.setDesc(summary.join(" · "));
          setting.descEl.toggle(summary.length > 0);
          button.extraSettingsEl.style.color = local?.filter ? "var(--text-accent)" : "";
        };
        refresh.push(update);
        update();
      });
      new Setting(details).setName("Show in this folder")
        .addDropdown(menu => menu.addOptions(filters).setValue(rule?.filter ?? "all")
          .onChange(value => {
            plugin.updateFolder(folder, "filter", value);
            for (const update of refresh) update();
          }));
    }

    function render() {
      list.empty();
      refresh.length = 0;
      const folders = query
        ? plugin.app.vault.getAllLoadedFiles().filter(f => f instanceof TFolder
          && !f.isRoot() && f.path.toLowerCase().includes(query))
          .sort((a, b) => names.compare(a.path, b.path))
        : children(plugin.app.vault.getRoot());
      for (const folder of folders) row(list, folder);
      if (!folders.length) list.createEl("p", { text: "No folders found" });
    }
    render();
  }
}
