// Saves everything on this device, using the browser's own database.
// Records are only added or updated, never deleted.
import { LAST_BACKUP, mergeBackup } from './backup.js';
import { rescoreMatches } from './match.js';

// Other apps can share this web address, so the name must be this app's own.
const DATABASE = 'up-the-leagues';
const VERSION = 4;
const STORES = ['answers', 'matches', 'seasons', 'settings'];
// waiting lists the records that still have to go online. online holds this
// device's sign-in and how far it has got. aside keeps a club that was swapped
// for the one online. None of them go in backups.
const ONLINE_STORES = ['waiting', 'online', 'aside'];

const idOf = (record) => record.id ?? record.key;
const addressOf = (kind, id) => `${kind}/${id}`;
// Each edit gets a new mark, so one made while the last is being sent isn't lost.
const asWaiting = (kind, record) => ({ address: addressOf(kind, idOf(record)), kind, id: idOf(record), mark: crypto.randomUUID() });
const goesOnline = (kind, record) => !(kind === 'settings' && record.key === LAST_BACKUP);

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
    if (oldVersion < 4) {
      request.result.createObjectStore('waiting', { keyPath: 'address' });
      request.result.createObjectStore('online', { keyPath: 'key' });
      request.result.createObjectStore('aside', { keyPath: 'id' });
    }
  };
  return result(request);
}

export async function openStore() {
  const database = await openDatabase();
  // Lets another tab with a newer version of the app upgrade the database.
  database.onversionchange = () => database.close();

  let onSaved = () => {};

  const read = (name) => database.transaction(name).objectStore(name);

  async function readAll(transaction) {
    const lists = await Promise.all(STORES.map((name) => result(transaction.objectStore(name).getAll())));
    return Object.fromEntries(STORES.map((name, index) => [name, lists[index]]));
  }

  // Resolves only once the record is safely saved.
  async function write(name, method, record) {
    const online = goesOnline(name, record);
    const transaction = database.transaction(online ? [name, 'waiting'] : name, 'readwrite');
    const done = finished(transaction);
    transaction.objectStore(name)[method](record);
    if (online) transaction.objectStore('waiting').put(asWaiting(name, record));
    await done;
    if (online) onSaved();
  }

  // Runs change with every store open. If it fails, nothing is altered.
  async function together(change) {
    const transaction = database.transaction([...STORES, ...ONLINE_STORES], 'readwrite');
    const done = finished(transaction);
    // Reported through change's own error instead.
    done.catch(() => {});
    let outcome;
    try {
      outcome = await change(transaction);
    } catch (error) {
      try { transaction.abort(); } catch { /* It has already stopped. */ }
      throw error;
    }
    await done;
    return outcome;
  }

  // Saves what came from online, which is always the copy to go with. Skips
  // anything edited here since it was sent. Returns how many records changed.
  async function putOnlineRecords(transaction, records) {
    const waiting = new Set(await result(transaction.objectStore('waiting').getAllKeys()));
    const fresh = records.filter(({ kind, id }) => STORES.includes(kind) && !waiting.has(addressOf(kind, id)));
    for (const { kind, data } of fresh) transaction.objectStore(kind).put(data);
    if (fresh.length) {
      const { matches, answers } = await readAll(transaction);
      for (const match of rescoreMatches(matches, answers)) transaction.objectStore('matches').put(match);
    }
    return fresh.length;
  }

  function queue(transaction, records) {
    for (const kind of STORES) {
      for (const record of records[kind]) {
        if (goesOnline(kind, record)) transaction.objectStore('waiting').put(asWaiting(kind, record));
      }
    }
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
      const changes = await together(async (transaction) => {
        const found = mergeBackup(await readAll(transaction), backup);
        for (const name of STORES) {
          for (const record of found[name]) transaction.objectStore(name).put(record);
        }
        queue(transaction, found);
        return found;
      });
      onSaved();
      return Object.fromEntries(STORES.map((name) => [name, changes[name].length]));
    },

    // listener runs after anything that should go online is saved.
    onSaved: (listener) => { onSaved = listener; },

    getOnline: async (key) => (await result(read('online').get(key)))?.value,
    async setOnline(key, value) {
      const transaction = database.transaction('online', 'readwrite');
      const done = finished(transaction);
      if (value === undefined) transaction.objectStore('online').delete(key);
      else transaction.objectStore('online').put({ key, value });
      await done;
    },

    waitingCount: () => result(read('waiting').count()),

    // The next changes to send, with their data.
    async waitingChanges(limit) {
      const transaction = database.transaction([...STORES, 'waiting']);
      const list = await result(transaction.objectStore('waiting').getAll(null, limit));
      return Promise.all(list.map(async ({ kind, id, mark }) =>
        ({ kind, id, mark, data: await result(transaction.objectStore(kind).get(id)) })));
    },

    // Finishes one exchange with the online copy. Returns how many records changed.
    applyOnline: ({ sent, records, cursor }) => together(async (transaction) => {
      const waiting = transaction.objectStore('waiting');
      const marks = new Map((await result(waiting.getAll())).map(({ address, mark }) => [address, mark]));
      for (const { kind, id, mark } of sent) {
        if (marks.get(addressOf(kind, id)) === mark) waiting.delete(addressOf(kind, id));
      }
      const changed = await putOnlineRecords(transaction, records);
      transaction.objectStore('online').put({ key: 'cursor', value: cursor });
      return changed;
    }),

    // Connects this device to a login. With 'combine', everything here joins the
    // online copy. With 'replace', the club here is set aside first.
    connect: ({ session, choice, records, cursor }) => together(async (transaction) => {
      const here = await readAll(transaction);
      transaction.objectStore('waiting').clear();
      if (choice === 'combine') {
        queue(transaction, here);
      } else {
        if (here.answers.length + here.matches.length + here.seasons.length) {
          transaction.objectStore('aside').put({ id: Date.now(), records: here });
        }
        for (const name of STORES) transaction.objectStore(name).clear();
        await putOnlineRecords(transaction, records);
      }
      const online = transaction.objectStore('online');
      online.put({ key: 'session', value: session });
      online.put({ key: 'owner', value: session.userId });
      // Combining starts from the beginning, so the online copy settles any clashes.
      online.put({ key: 'cursor', value: choice === 'combine' ? 0 : cursor });
    }),

    allAside: () => result(read('aside').getAll()),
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
