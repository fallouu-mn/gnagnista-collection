import { fcfa, pourcentage, prixActif, promoActive } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { jourDe } from '../dates';
import { adresseMedia } from '../medias';
import { afficheVideo, lireVideos } from './videos';

const MARQUE = 'Gnagnista Collection';
/** WhatsApp ignore une image trop lourde ou dans un format récent. */
const POUR_APERCU = 'c_limit,w_800,q_auto,f_jpg';
const POUR_APERCU_VIDEO = 'so_auto,c_limit,w_800,q_auto,f_jpg';

const ENTITES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const echapper = (texte: string) => texte.replace(/[&<>"']/g, (c) => ENTITES[c]!);
/** Du JSON sans aucun « < » : un nom d'article ne peut pas fermer la balise script. */
const jsonDansPage = (valeur: unknown) => JSON.stringify(valeur).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** Titre, prix et photo pour WhatsApp, et les données de l'article pour Google. null si l'article n'est pas en vente. */
export async function apercuProduit({ base, config, maintenant }: Contexte, slug: string): Promise<{ titre: string; description: string; entete: string; /** Celle que la fiche montre en premier. */ photo?: string; /** L'article n'en a pas d'autre. */ seule: boolean } | null> {
  const p = await base.product.findFirst({
    where: { slug, statut: 'EN_LIGNE' }, include: { medias: { where: { type: 'PHOTO' }, orderBy: { ordre: 'asc' } }, variantes: { select: { stock: true } } },
  });
  if (!p) return null;
  const t = maintenant();
  const enPromo = promoActive(p, t);
  const actif = prixActif(p, t);
  const url = `${config.siteUrl}/produit/${encodeURIComponent(p.slug)}`;
  const images = p.medias.map((m) => new URL(adresseMedia(config, m.cloudinaryId, 'image', POUR_APERCU), config.siteUrl).href);
  const titre = `${p.nom}, ${fcfa(actif)}`;
  const prix = enPromo ? `En promo : ${fcfa(actif)} au lieu de ${fcfa(p.prix)} (-${pourcentage(p, t)} %).` : `${fcfa(actif)}.`;
  const description = `${prix} ${p.description}`.replace(/\s+/g, ' ').trim().slice(0, 200);
  const metas: [string, string | undefined][] = [
    ['og:type', 'product'], ['og:site_name', MARQUE], ['og:locale', 'fr_FR'], ['og:title', titre], ['og:description', description], ['og:url', url],
    ['og:image', images[0]], ['og:image:alt', images[0] && (p.medias[0]!.alt || p.nom)], ['product:price:amount', String(actif)], ['product:price:currency', 'XOF'],
  ];
  const donnees = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.nom, sku: p.id, url, brand: { '@type': 'Brand', name: MARQUE },
    ...(p.description && { description: p.description }), ...(p.matiere && { material: p.matiere }), ...(images.length && { image: images }),
    offers: {
      '@type': 'Offer', url, price: actif, priceCurrency: 'XOF', availability: `https://schema.org/${p.variantes.some((v) => v.stock > 0) ? 'InStock' : 'OutOfStock'}`,
      ...(enPromo && p.promoFin && { priceValidUntil: jourDe(p.promoFin) }),
    },
  };
  return {
    titre: `${titre} | ${MARQUE}`, description, photo: p.medias[0] && adresseMedia(config, p.medias[0].cloudinaryId), seule: p.medias.length === 1,
    entete: [
      `<link rel="canonical" href="${echapper(url)}" />`,
      ...metas.flatMap(([nom, valeur]) => (valeur ? `<meta property="${nom}" content="${echapper(valeur)}" />` : [])),
      `<meta name="twitter:card" content="${images.length ? 'summary_large_image' : 'summary'}" />`,
      `<script type="application/ld+json">${jsonDansPage(donnees)}</script>`,
    ].join('\n    '),
  };
}

/** Une vidéo partagée : son image, son titre, et le prix du moment de ses articles. null si elle n'est plus en ligne. */
export async function apercuVideo(ctx: Contexte, id: string): Promise<{ titre: string; description: string; entete: string } | null> {
  const v = (await lireVideos(ctx)).videos.find((x) => x.id === id);
  if (!v) return null;
  const { cloudinaryId } = await ctx.base.video.findUniqueOrThrow({ where: { id }, select: { cloudinaryId: true } });
  const url = `${ctx.config.siteUrl}/video/${encodeURIComponent(id)}`;
  const titre = v.titre || v.articles[0]?.nom || 'Nouveauté en vidéo';
  const prix = v.articles.map((p) => `${p.nom} : ${fcfa(p.prixActif)}${p.pourcentage ? ` au lieu de ${fcfa(p.prix)}` : ''}`).join('. ');
  const description = prix ? `${prix}.` : 'À voir sur le site de Gnagnista Collection.';
  const image = afficheVideo(ctx, cloudinaryId, POUR_APERCU_VIDEO);
  const metas = [['og:type', 'website'], ['og:site_name', MARQUE], ['og:locale', 'fr_FR'], ['og:title', titre], ['og:description', description], ['og:url', url], ['og:image', image], ['og:image:alt', titre]] as const;
  return {
    titre: `${titre} | ${MARQUE}`, description,
    entete: [
      `<link rel="canonical" href="${echapper(url)}" />`,
      ...metas.map(([nom, valeur]) => `<meta property="${nom}" content="${echapper(valeur)}" />`),
      '<meta name="twitter:card" content="summary_large_image" />',
    ].join('\n    '),
  };
}

/** Glisse l'aperçu dans index.html. Les remplacements passent par une fonction : un « $& » dans un nom reste du texte. */
export function habillerPage(page: string, a: { titre: string; description: string; entete: string }): string {
  return page
    .replace(/<title>[^<]*<\/title>/, () => `<title>${echapper(a.titre)}</title>`)
    .replace(/\s*<meta\s+name="description"[^>]*>/, '')
    .replace('</head>', () => `  <meta name="description" content="${echapper(a.description)}" />\n    ${a.entete}\n  </head>`);
}

export async function planDuSite({ base, config }: Contexte): Promise<string> {
  const produits = await base.product.findMany({ where: { statut: 'EN_LIGNE' }, select: { slug: true, modifieLe: true }, orderBy: { publieLe: 'desc' } });
  const pages = [
    ...['/', '/boutique', '/promos', '/a-propos', '/conditions'].map((chemin) => ({ chemin, date: null })),
    ...produits.map((p) => ({ chemin: `/produit/${encodeURIComponent(p.slug)}`, date: jourDe(p.modifieLe) })),
  ];
  const lignes = pages.map((p) => `  <url><loc>${echapper(config.siteUrl + p.chemin)}</loc>${p.date ? `<lastmod>${p.date}</lastmod>` : ''}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lignes.join('\n')}\n</urlset>\n`;
}

/** Pendant l'essai, tout reste lisible : la consigne « noindex » est dans l'en-tête de chaque réponse. */
export const consignesRobots = ({ siteUrl, essai }: Contexte['config']) => essai ? 'User-agent: *\nDisallow:\n' : `User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
