import { type CommandeAdmin, PASSAGES, type Statut, STATUTS } from '@gnagnista/shared';
import { describe, expect, it } from 'vitest';
import { retour, trierCommandes } from '../commandes/statuts';

describe('commandes', () => {
  it('« Annuler » ne passe que par des changements permis, et remet statut et stock', () => {
    const possibles: string[] = [];
    for (const avant of STATUTS) for (const apres of Object.keys(PASSAGES[avant]) as Statut[]) {
      const chemin = retour(avant, apres);
      if (!chemin) continue;
      possibles.push(`${avant}>${apres}`);
      let ici: Statut = avant;
      let stock = 0;
      for (const s of [apres, ...chemin]) {
        const effet: number | undefined = PASSAGES[ici][s];
        expect(effet, `${ici} > ${s}`).toBeDefined();
        stock += effet!;
        ici = s;
      }
      expect([ici, stock]).toEqual([avant, 0]);
    }
    expect(possibles).toEqual(['NOUVELLE>CONFIRMEE', 'NOUVELLE>ANNULEE', 'CONFIRMEE>ANNULEE', 'ANNULEE>NOUVELLE']);
  });
  it('met les paiements à vérifier, puis les nouvelles, en premier', () => {
    const l = (['LIVREE', 'NOUVELLE', 'CONFIRMEE', 'A_VERIFIER', 'NOUVELLE'] as Statut[]).map((statut, i) => ({ id: String(i), statut }) as CommandeAdmin);
    expect(trierCommandes(l).map((c) => c.id)).toEqual(['3', '1', '4', '0', '2']);
  });
});
