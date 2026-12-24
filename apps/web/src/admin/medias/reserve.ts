/** Photos réduites, gardées sur l'appareil tant que la fiche n'est pas enregistrée. Une coupure ne les perd pas. */
const BASE = 'gc-admin';
const RANGEMENT = 'photos';
/** Si l'appareil refuse IndexedDB (navigation privée), les photos vivent le temps de la page. */
const secours = new Map<string, Blob>();

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, non) => {
    const demande = indexedDB.open(BASE, 1);
    demande.onupgradeneeded = () => { demande.result.createObjectStore(RANGEMENT); };
    demande.onsuccess = () => ok(demande.result);
    demande.onerror = () => non(demande.error);
  });
}

async function agir<T>(mode: IDBTransactionMode, faire: (r: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await ouvrir();
  try {
    return await new Promise<T>((ok, non) => {
      const t = base.transaction(RANGEMENT, mode);
      const demande = faire(t.objectStore(RANGEMENT));
      t.oncomplete = () => ok(demande.result);
      t.onerror = t.onabort = () => non(t.error);
    });
  } finally {
    base.close();
  }
}

export const reserve = {
  async garder(cle: string, photo: Blob): Promise<void> {
    secours.set(cle, photo);
    try { await agir('readwrite', (r) => r.put(photo, cle)); } catch { /* gardée en mémoire seulement */ }
  },
  async lire(cle: string): Promise<Blob | null> {
    const enMemoire = secours.get(cle);
    if (enMemoire) return enMemoire;
    try { return (await agir('readonly', (r) => r.get(cle) as IDBRequest<Blob | undefined>)) ?? null; } catch { return null; }
  },
  async effacer(cles: string[]): Promise<void> {
    for (const cle of cles) secours.delete(cle);
    try { for (const cle of cles) await agir('readwrite', (r) => r.delete(cle)); } catch { /* rien à effacer */ }
  },
};
