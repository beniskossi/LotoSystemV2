import type { DrawResult } from '../types';

const DB_NAME = 'LoterieDB';
const DB_VERSION = 1;
const STORE_NAME = 'drawResults';

let db: IDBDatabase | null = null;

const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) {
      return resolve(db);
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('Erreur d\'ouverture IndexedDB:', request.error);
      reject('Erreur d\'ouverture IndexedDB');
    };

    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const dbInstance = (event.target as IDBOpenDBRequest).result;
      if (!dbInstance.objectStoreNames.contains(STORE_NAME)) {
        dbInstance.createObjectStore(STORE_NAME, { keyPath: 'drawName' });
      }
    };
  });
};

export const saveResults = async (drawName: string, results: DrawResult[]): Promise<void> => {
  try {
    const dbInstance = await initDB();
    const transaction = dbInstance.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    store.put({ drawName, results, timestamp: new Date().getTime() });
  } catch (error) {
    console.error('Échec de la sauvegarde des résultats dans le cache :', error);
  }
};

export const getResults = async (drawName: string): Promise<DrawResult[] | null> => {
  try {
    const dbInstance = await initDB();
    const transaction = dbInstance.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(drawName);

    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        if (request.result) {
          console.log(`Résultats trouvés dans le cache pour ${drawName}.`);
          resolve(request.result.results);
        } else {
          console.log(`Aucun résultat trouvé dans le cache pour ${drawName}.`);
          resolve(null);
        }
      };
      request.onerror = () => {
        console.error('Erreur de récupération depuis le cache :', request.error);
        reject(request.error);
      };
    });
  } catch (error) {
    console.error('Échec de la récupération des résultats du cache :', error);
    return null;
  }
};

export const clearAllResults = async (): Promise<void> => {
  try {
    const dbInstance = await initDB();
    const transaction = dbInstance.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        console.log('Cache vidé avec succès.');
        resolve();
      };
      request.onerror = () => {
        console.error('Erreur lors du nettoyage du cache :', request.error);
        reject(request.error);
      };
    });
  } catch (error) {
    console.error('Échec du nettoyage du cache :', error);
    throw error;
  }
};
