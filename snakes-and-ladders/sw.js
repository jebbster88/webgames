// Snakes and Ladders service worker: lets the game install as its own app and work offline.
// The caching logic is shared by all games, in ../shared/sw-core.js.
// Bump VERSION only to throw away this game's whole offline cache.
self.GAME = 'snakes-and-ladders';
self.VERSION = 1;
importScripts('../shared/sw-core.js');
