import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { poser } from '../donnees';

describe('poser', () => {
  const cache = new QueryClient();
  const lire = (domaine: string) => cache.getQueryData(['admin', domaine]);

  it('remplace l’article enregistré à sa place, sans toucher aux autres listes', () => {
    cache.setQueryData(['admin', 'produits'], [{ id: 'a', prix: 1 }, { id: 'b', prix: 2 }]);
    cache.setQueryData(['admin', 'categories'], [{ id: 'b', nom: 'Robes' }]);
    poser(cache, ['produits', 'categories'], { id: 'b', prix: 3 });
    expect([lire('produits'), lire('categories')]).toEqual([[{ id: 'a', prix: 1 }, { id: 'b', prix: 3 }], [{ id: 'b', nom: 'Robes' }]]);
    poser(cache, ['produits'], [{ id: 'a', prix: 4 }, { id: 'inconnu', prix: 5 }]);
    expect(lire('produits')).toEqual([{ id: 'a', prix: 4 }, { id: 'b', prix: 3 }]);
  });

  it('ne fait rien d’une réponse vide, ni d’une liste pas encore lue', () => {
    poser(cache, ['produits'], undefined);
    poser(cache, ['avis'], { id: 'x' });
    expect([lire('produits'), lire('avis')]).toEqual([[{ id: 'a', prix: 4 }, { id: 'b', prix: 3 }], undefined]);
  });
});
