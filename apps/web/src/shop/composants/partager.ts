import { toast } from '../../ui';

/** Au doigt, le partage du téléphone. Sinon, ou s'il échoue, on copie le lien. */
export async function partager({ titre, texte, url }: { titre: string; texte: string; url: string }): Promise<void> {
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: titre, text: texte, url }); return; } catch (e) {
      // Fermer le partage n'est pas une erreur.
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${texte}\n${url}`);
    toast({ texte: 'Lien copié', detail: 'Collez-le dans une discussion' });
  } catch { toast({ texte: 'Le lien n’a pas pu être copié', detail: 'Copiez l’adresse de la page', erreur: true }); }
}
