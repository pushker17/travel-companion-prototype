/* Travel Companion v0.2 browser storage foundation.
   The current UI uses the same storage key and safe read/write behaviour.
   This file is a reusable adapter for subsequent feature modules. */
(function (global) {
  'use strict';
  const KEY = 'travel-companion-v02';
  const adapter = {
    read() {
      try {
        const value = JSON.parse(global.localStorage.getItem(KEY) || '{}');
        return value && typeof value === 'object' ? value : {};
      } catch (_) { return {}; }
    },
    write(patch) {
      try {
        const current = this.read();
        global.localStorage.setItem(KEY, JSON.stringify({
          ...current, ...patch, schemaVersion: 1,
          updatedAt: new Date().toISOString()
        }));
        return true;
      } catch (_) { return false; }
    },
    clear() {
      try { global.localStorage.removeItem(KEY); return true; }
      catch (_) { return false; }
    }
  };
  global.TravelCompanionStorage = adapter;
})(window);
