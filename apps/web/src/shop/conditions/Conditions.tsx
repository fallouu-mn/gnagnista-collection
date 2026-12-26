import { lienWhatsApp, numeroAffiche } from '@gnagnista/shared';
import type { ReactNode } from 'react';
import { useReglages } from '../outils';
import { ChoixSuivi } from '../visites/Suivi';
import { useSuivi } from '../visites/visites';

const TEXTE = 'max-w-[66ch] text-lg leading-[1.6]';

function Partie({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mt-12 mb-3 text-[clamp(28px,3.4vw,38px)]">{titre}</h2>
      <div className={`grid gap-3 ${TEXTE}`}>{children}</div>
    </section>
  );
}

/** Le texte de la maquette, fixe, sauf les phrases sur le téléphone et sur le suivi : elles disent tout ce qui est gardé. Seuls la ville, le retrait et le numéro viennent des réglages. */
export function Conditions() {
  const r = useReglages();
  const refuse = useSuivi((s) => s.refuse);
  return (
    <article className="mx-auto min-h-svh max-w-[820px] px-bord pt-[calc(12px+clamp(34px,5vw,70px))] pb-[90px] tablette:pt-[clamp(34px,5vw,70px)]">
      <title>Conditions et confidentialité | Gnagnista Collection</title>
      <h1 className="mb-5 text-[clamp(48px,9vw,104px)] text-balance">Conditions et confidentialité</h1>
      <p className={TEXTE}>Gnagnista Collection est la boutique de Gnagna Diouf, à {r?.apropos.ville || 'Dakar'}. Voici comment se passe une commande, et ce que devient ce que vous nous confiez.</p>
      <Partie titre="Commander">
        <p>Vous choisissez vos articles sur le site, puis la commande part sur WhatsApp. Elle est ferme quand nous vous la confirmons dans la discussion. Les prix sont en francs CFA, hors livraison.</p>
      </Partie>
      <Partie titre="Payer">
        <p>Vous pouvez payer par Wave ou Orange Money, ou convenir du paiement sur WhatsApp. Vérifiez le nom du bénéficiaire avant de valider. Quand nous recevons votre capture, nous vérifions le paiement, puis nous confirmons la commande.</p>
        <p>Le site ne vous demande jamais votre code secret. Nous non plus.</p>
      </Partie>
      <Partie titre="Livraison">
        <p>Nous livrons partout dans le monde. Au Sénégal, comptez moins de 24 heures après la confirmation. Ailleurs, nous vous donnons le délai sur WhatsApp.</p>
        <p>Le prix de la livraison est fixé par le livreur, selon l’endroit. Nous vous le donnons avant l’envoi, et vous êtes libre de l’accepter ou non. Pour l’étranger, des frais de douane peuvent s’ajouter selon le pays.</p>
        {r?.retrait && <p>Vous pouvez aussi venir chercher votre commande à {r.retrait.ville}, sur rendez-vous.</p>}
      </Partie>
      <Partie titre="Échanges et remboursements">
        <p>Un souci de taille, un défaut ou une erreur ? Écrivez-nous sur WhatsApp dès la réception, avec une photo de l’article. Gardez-le non porté, avec son étiquette, et nous cherchons la solution avec vous.</p>
        <p>Si un article déjà payé n’est plus disponible, vous choisissez : un autre article, ou le remboursement complet de cet article.</p>
      </Partie>
      <Partie titre="Vos informations">
        <p>Nous gardons seulement ce qui sert à votre commande : votre prénom, votre numéro de téléphone, votre quartier ou votre ville, les articles choisis et le total. Votre numéro sert seulement à suivre votre commande. Vos échanges et vos captures restent dans WhatsApp.</p>
        <p>Pour améliorer la boutique, le site note aussi les pages et les articles regardés, les recherches, les ajouts au panier et le site d’où vous venez. Votre visite est rangée sous un numéro, sans votre nom. Si vous commandez, elle est reliée à votre commande pendant 30 jours. Dans tous les cas, elle s’efface après 30 jours. Le site n’y associe ni votre position, ni votre adresse internet.</p>
        <p>{refuse ? 'Vos visites ne sont pas comptées.' : 'Vous pouvez refuser ce suivi.'} <ChoixSuivi /></p>
        <ul className="grid list-disc gap-1.5 pl-[22px]">
          <li>Vos informations ne sont ni vendues, ni données à des publicitaires.</li>
          <li>Elles sont stockées chez les hébergeurs du site, qui peuvent se trouver hors du Sénégal.</li>
          <li>Vous pouvez demander à les voir, à les corriger ou à les effacer, par un simple message.</li>
        </ul>
      </Partie>
      <Partie titre="Nous écrire">
        <p>Sur WhatsApp{r && <>, au <a href={lienWhatsApp(r.whatsapp)} className="inline-block py-2 font-semibold text-vif underline">{numeroAffiche(r.whatsapp)}</a></>}.</p>
      </Partie>
      <p className="mt-9 text-lg text-doux">Mis à jour le 25 décembre 2026.</p>
    </article>
  );
}
