import { create } from 'zustand';

/** public/rideau.js décide s'il se montre : une seule fois par visite, et jamais si les animations sont réduites. Le titre, les panneaux et la musique attendent leur tour derrière lui. */
export const useRideau = create<{ etat: 'baisse' | 'monte' | 'fini' }>(() => ({ etat: document.getElementById('rideau') ? 'baisse' : 'fini' }));
