/* Initial v0.2 data contract. Kept separate so later modules can evolve safely. */
window.TravelCompanionModels = {
  schemaVersion: 1,
  collections: ['travellers', 'trips', 'activities', 'savedPlaces',
    'issues', 'retrospectives', 'memories', 'feedback'],
  createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
};
