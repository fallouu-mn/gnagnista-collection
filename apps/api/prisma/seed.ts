/**
 * npm run db:seed : 5 produits d'exemple, 3 catégories, les réglages et le texte À propos.
 * En production, ou avec « -- --sans-exemples » : seulement les catégories et les réglages, et une seule fois.
 * Relancer ne change rien à ce qui existe déjà : l'hébergeur le fait à chaque mise en ligne.
 */
import { A_DEUX_DEPART } from '@gnagnista/shared';
import { APROPOS, CATEGORIES_EXEMPLE, CLIENTES_A_CONTACTER, produitsExemple, REGLAGES_EXEMPLE } from '@gnagnista/shared/exemples';
import { ouvrirBase } from '../src/base';
import { chargerEnv, lireConfig } from '../src/config';
import { Prisma } from '../src/generated/prisma/client';

chargerEnv();
const config = lireConfig(process.env);
const avecExemples = !config.production && !process.argv.includes('--sans-exemples');
const base = ouvrirBase(config.databaseUrl);
const json = (valeur: unknown) => valeur as Prisma.InputJsonValue;

/** Une boutique déjà ouverte : une catégorie supprimée par la vendeuse ne doit pas revenir. */
const dejaPrete = !avecExemples && (await base.siteSettings.count()) > 0;

try {
  if (!dejaPrete) await base.$transaction(async (tx) => {
    const categorieEnBase = new Map<string, string>();
    for (const [ordre, c] of CATEGORIES_EXEMPLE.entries()) {
      const { id } = await tx.category.upsert({
        where: { slug: c.slug },
        update: {},
        // Le guide des tailles est inventé : il reste réservé aux essais.
        create: { nom: c.nom, slug: c.slug, ordre, guideTailles: avecExemples ? json(c.guideTailles) : Prisma.DbNull },
      });
      categorieEnBase.set(c.id, id);
    }

    const r = REGLAGES_EXEMPLE;
    await tx.siteSettings.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1, numeroWhatsapp: r.numeroWhatsapp, numeroPaiement: r.numeroPaiement, beneficiaire: r.beneficiaire, seuilStock: r.seuilStock,
        tiktok: r.tiktok, snapchat: r.snapchat, apropos: json(APROPOS),
        // Les liens des vidéos et les duos mènent aux produits d'exemple.
        accueil: json({ ...r.accueil, aDeux: avecExemples ? r.accueil.aDeux : A_DEUX_DEPART, videos: r.accueil.videos.map((v) => ({ ...v, lien: avecExemples ? v.lien : null })) }),
      },
    });
    if (!avecExemples) return;

    const produits = produitsExemple();
    const nouveaux = new Set<string>();
    for (const p of produits) {
      if (await tx.product.findUnique({ where: { slug: p.slug }, select: { id: true } })) continue;
      nouveaux.add(p.id);
      await tx.product.create({
        data: {
          id: p.id, nom: p.nom, slug: p.slug, description: p.description, matiere: p.matiere, statut: p.statut, misEnAvant: p.misEnAvant,
          categorieId: categorieEnBase.get(p.categorieId)!, prix: p.prix, prixPromo: p.prixPromo, promoFin: p.promoFin, publieLe: p.publieLe,
          medias: { create: p.medias.map(({ type, cloudinaryId, alt }, ordre) => ({ type, cloudinaryId, alt, ordre })) },
          variantes: { create: p.variantes.map(({ taille, couleur, codeCouleur, stock }, ordre) => ({ taille, couleur, codeCouleur, stock, ordre })) },
        },
      });
    }
    const presents = new Set((await tx.product.findMany({ where: { id: { in: produits.map((p) => p.id) } }, select: { id: true } })).map((p) => p.id));
    await tx.productLink.createMany({
      data: produits.filter((p) => nouveaux.has(p.id)).flatMap((p) => p.lies.filter((id) => presents.has(id)).map((cibleId, ordre) => ({ sourceId: p.id, cibleId, ordre }))),
      skipDuplicates: true,
    });

    // Vraies clientes : la fiche existe, sans texte et non publiée. La vendeuse saisit leurs avis.
    if ((await tx.testimonial.count()) === 0) {
      await tx.testimonial.createMany({ data: CLIENTES_A_CONTACTER.map((nom, ordre) => ({ nom, message: '', ordre })) });
    }
  }, { timeout: 60_000 });

  const [categories, enLigne, avisPublies] = await Promise.all([
    base.category.count(), base.product.count({ where: { statut: 'EN_LIGNE' } }), base.testimonial.count({ where: { publie: true } }),
  ]);
  console.log(`${dejaPrete ? 'Base déjà prête, rien n’a changé' : 'Base prête'} : ${categories} catégories, ${enLigne} produits en ligne, ${avisPublies} avis publié.`);
} finally {
  await base.$disconnect();
}
