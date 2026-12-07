import { StageRecord } from '../types';

const DB_NAME = 'oekaki-matigaisagashi-db';
const DB_VERSION = 1;
const STORE_NAME = 'stages';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDBを開けませんでした'));
  });
}

export async function listStages(): Promise<StageRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as StageRecord[]).slice();
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('ステージ一覧の読み込みに失敗しました'));
  });
}

export async function getStage(id: string): Promise<StageRecord | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as StageRecord | undefined);
    req.onerror = () => reject(req.error ?? new Error('ステージの読み込みに失敗しました'));
  });
}

export async function saveStage(stage: StageRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(stage);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('ステージの保存に失敗しました'));
  });
}

export async function deleteStage(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('ステージの削除に失敗しました'));
  });
}

export async function recordStageClear(
  id: string,
  elapsedSec?: number
): Promise<StageRecord | undefined> {
  const stage = await getStage(id);
  if (!stage) return undefined;
  const updated: StageRecord = {
    ...stage,
    clearedCount: (stage.clearedCount || 0) + 1,
    bestTimeSec:
      elapsedSec !== undefined
        ? stage.bestTimeSec === undefined
          ? elapsedSec
          : Math.min(stage.bestTimeSec, elapsedSec)
        : stage.bestTimeSec,
  };
  await saveStage(updated);
  return updated;
}
