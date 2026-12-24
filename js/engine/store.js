// Saves everything on this device, using the browser's own database.
// Records are only added or updated, never deleted.
import { mergeBackup } from './backup.js';

// Other apps can share this web address, so the name must be this app's own.
const DATABASE = 'up-the-leagues';
const VERSION = 3;
const STORES = ['answers', 'matches', 'seasons', 'settings'];

function finished(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase() {
  const request = indexedDB.open(DATABASE, VERSION);
  // Each version adds to the one before, so nobody loses what they have.
  request.onupgradeneeded = ({ oldVersion }) => {
    if (oldVersion < 1) {
      request.result.createObjectStore('answers', { keyPath: 'id' });
      request.result.createObjectStore('settings', { keyPath: 'key' });
    }
    if (oldVersion < 2) request.result.createObjectStore('matches', { keyPath: 'id' });
    if (oldVersion < 3) request.result.createObjectStore('seasons', { keyPath: 'id' });
  };
  return result(request);
}

export async function openStore() {
  const database = await openDatabase();
  // Lets another tab with a newer version of the app upgrade the database.
  database.onversionchange = () => database.close();

  const read = (name) => database.transaction(name).objectStore(name);

  async function readAll(transaction) {
    const lists = await Promise.all(STORES.map((name) => result(transaction.objectStore(name).getAll())));
    return Object.fromEntries(STORES.map((name, index) => [name, lists[index]]));
  }

  // Resolves only once the record is safely saved.
  async function write(name, method, record) {
    const transaction = database.transaction(name, 'readwrite');
    const done = finished(transaction);
    transaction.objectStore(name)[method](record);
    await done;
  }

  return {
    // Answers are the player's history. add() refuses to overwrite one.
    addAnswer: (answer) => write('answers', 'add', answer),
    allAnswers: () => result(read('answers').getAll()),

    // A match is saved when it starts and again when it finishes.
    saveMatch: (match, now = Date.now()) => write('matches', 'put', { ...match, updatedAt: now }),
    allMatches: () => result(read('matches').getAll()),

    // A season is saved once, when it starts. add() refuses to overwrite one.
    addSeason: (season) => write('seasons', 'add', season),
    allSeasons: () => result(read('seasons').getAll()),

    async getSetting(key) {
      return (await result(read('settings').get(key)))?.value;
    },
    // The edit time lets the latest change win when copies are merged.
    setSetting: (key, value, now = Date.now()) =>
      write('settings', 'put', { key, value, updatedAt: now }),

    allRecords: () => readAll(database.transaction(STORES)),

    // Adds a backup's records in one go, so a failure changes nothing.
    // Returns how many of each were added or updated.
    async mergeRecords(backup) {
      const transaction = database.transaction(STORES, 'readwrite');
      const done = finished(transaction);
      const changes = mergeBackup(await readAll(transaction), backup);
      for (const name of STORES) {
        for (const record of changes[name]) transaction.objectStore(name).put(record);
      }
      await done;
      return Object.fromEntries(STORES.map((name) => [name, changes[name].length]));
    },
  };
}

// Asks the browser not to clear the data by itself. It may say no.
export async function protectStorage() {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
