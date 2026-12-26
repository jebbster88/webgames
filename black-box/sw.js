// Black Box service worker: lets the game install as its own app and work offline.
// The caching logic is shared by all games, in ../shared/sw-core.js.
// Bump VERSION only to throw away this game's whole offline cache.
self.GAME = 'black-box';
self.VERSION = 1;
self.EXTRA = ['../shared/puzzle.css', '../shared/puzzle.js'];
importScripts('../shared/sw-core.js');
