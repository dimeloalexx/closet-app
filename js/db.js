const DB_NAME = "closet-app";
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("items")) {
        db.createObjectStore("items", { keyPath: "id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("outfits")) {
        db.createObjectStore("outfits", { keyPath: "id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("profile")) {
        db.createObjectStore("profile", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore(storeName, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = fn(store);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
  });
}

function requestToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const ItemsDB = {
  async add(item) {
    return withStore("items", "readwrite", (store) => store.add(item));
  },
  async getAll() {
    const db = await openDB();
    const tx = db.transaction("items", "readonly");
    return requestToPromise(tx.objectStore("items").getAll());
  },
  async delete(id) {
    return withStore("items", "readwrite", (store) => store.delete(id));
  },
};

export const OutfitsDB = {
  async add(outfit) {
    return withStore("outfits", "readwrite", (store) => store.add(outfit));
  },
  async getAll() {
    const db = await openDB();
    const tx = db.transaction("outfits", "readonly");
    return requestToPromise(tx.objectStore("outfits").getAll());
  },
  async delete(id) {
    return withStore("outfits", "readwrite", (store) => store.delete(id));
  },
};

export const ProfileDB = {
  async set(photoBlob) {
    return withStore("profile", "readwrite", (store) =>
      store.put({ key: "me", photo: photoBlob, updatedAt: Date.now() })
    );
  },
  async get() {
    const db = await openDB();
    const tx = db.transaction("profile", "readonly");
    return requestToPromise(tx.objectStore("profile").get("me"));
  },
};
