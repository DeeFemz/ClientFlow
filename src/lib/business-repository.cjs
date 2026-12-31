// The route-facing business interface. The local implementation remains the
// default until a hosted implementation is available.
function createBusinessRepository(store) {
  return {
    async read() { return store.read(); },
    async change(method, type, id, input) {
      return store.change(method, type, id, input);
    },
    async getSettings() { return store.getSettings(); },
    async saveSettings(input) { return store.saveSettings(input); },
    async getTaskStatuses() { return store.getTaskStatuses(); },
    async saveTaskStatuses(input) { return store.saveTaskStatuses(input); }
  };
}

const repository = createBusinessRepository(require("./business-store.cjs"));
module.exports = { ...repository, createBusinessRepository };
