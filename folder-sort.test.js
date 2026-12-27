const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
class TFolder {
  constructor(path, parent) { this.path = this.name = path; this.parent = parent; }
  isRoot() { return !this.parent; }
}
const load = Module._load;
Module._load = function (id, ...args) {
  if (id === "obsidian") return { Plugin: class {}, PluginSettingTab: class {}, TFolder };
  return load.call(this, id, ...args);
};
const Plugin = require("./main.js");
Module._load = load;

test("legacy settings, inheritance, local filters and persistence", async () => {
  const parent = new TFolder("Projects", new TFolder("/"));
  const child = new TFolder("Projects/Archive", parent);
  const items = [
    { name: "B10.md", extension: "md", stat: { ctime: 2, mtime: 1 } },
    { name: "B2.md", extension: "md", stat: { ctime: 1, mtime: 3 } },
    { name: "A.png", extension: "png", stat: { ctime: 3, mtime: 2 } }, child
  ].map(file => ({ file }));
  const noop = () => {};
  const view = { getViewType: () => "file-explorer", requestSort: noop,
    getSortedFolderItems: () => items.slice() };
  const plugin = new Plugin();
  let saved = { rules: { Projects: true }, newestFirst: true };
  Object.assign(plugin, {
    app: { vault: { adapter: { getBasePath: () => process.cwd() }, on: noop },
      workspace: { getLeavesOfType: () => [{ view }], on: noop, onLayoutReady: f => f() } },
    loadData: () => saved, saveData: data => { saved = data; },
    register: noop, registerEvent: noop, addSettingTab: noop
  });
  await plugin.onload();
  const ids = folder => view.getSortedFolderItems(folder).map(item => items.indexOf(item));
  assert.equal(plugin.orderFor(child), "createdDesc");
  for (const [mode, expected] of Object.entries({created: [1,0,2], modified: [0,2,1], name: [2,1,0]})) {
    plugin.updateFolder(parent, "order", mode + "Asc");
    assert.deepEqual(ids(child).filter(i => i !== 3), expected);
    plugin.updateFolder(parent, "order", mode + "Desc");
    assert.deepEqual(ids(child).filter(i => i !== 3), expected.slice().reverse());
  }
  plugin.updateFolder(parent, "order", "off");
  for (const [filter, expected] of Object.entries({notes: [0,1], folders: [3], content: [0,1,3], all: [0,1,2,3]})) {
    plugin.updateFolder(parent, "filter", filter);
    assert.deepEqual(ids(parent), expected);
    assert.deepEqual(ids(child), [0,1,2,3]);
  }
  plugin.updateFolder(child, "order", "nameAsc");
  plugin.updateFolder(child, "filter", "notes");
  await plugin.pending;
  assert.deepEqual(ids(child), [1,0]);
  assert.deepEqual(saved.rules[child.path], {order: "nameAsc", filter: "notes"});
});
