/** « , taille M », mais rien pour « Taille unique ». */
export const virguleTaille = (taille: string) => (/taille/i.test(taille) ? '' : `, taille ${taille}`);
/** Pour le journal des visites. */
export const detailTaille = (taille: string) => (/taille/i.test(taille) ? taille : `taille ${taille}`);
export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
