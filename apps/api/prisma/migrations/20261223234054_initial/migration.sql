-- CreateEnum
CREATE TYPE "StatutProduit" AS ENUM ('BROUILLON', 'EN_LIGNE', 'MASQUE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('NOUVELLE', 'PAIEMENT_ATTENDU', 'A_VERIFIER', 'CONFIRMEE', 'LIVREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "ModeLivraison" AS ENUM ('LIVRAISON', 'RETRAIT');

-- CreateEnum
CREATE TYPE "MoyenPaiement" AS ENUM ('WAVE', 'ORANGE_MONEY');

-- CreateEnum
CREATE TYPE "TypeMedia" AS ENUM ('PHOTO', 'VIDEO');

-- CreateEnum
CREATE TYPE "TypeAlerte" AS ENUM ('COMMANDE', 'PAIEMENT_A_VERIFIER', 'STOCK_BAS', 'EPUISE', 'PROMO_BIENTOT_FINIE');

-- CreateEnum
CREATE TYPE "Action" AS ENUM ('PAGE', 'RECHERCHE', 'FILTRE', 'PRODUIT_VU', 'PANIER_AJOUT', 'PANIER_RETRAIT', 'ME_PREVENIR', 'PAIEMENT_OUVERT', 'WHATSAPP_OUVERT');

-- CreateTable
CREATE TABLE "admin_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mot_de_passe" TEXT NOT NULL,
    "derniere_connexion" TIMESTAMP(3),

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "admin_id" TEXT NOT NULL,
    "expire_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "image_id" TEXT,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "guide_tailles" JSONB,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "matiere" TEXT,
    "categorie_id" TEXT NOT NULL,
    "prix" INTEGER NOT NULL,
    "prix_promo" INTEGER,
    "promo_debut" TIMESTAMP(3),
    "promo_fin" TIMESTAMP(3),
    "statut" "StatutProduit" NOT NULL DEFAULT 'BROUILLON',
    "archive_le" TIMESTAMP(3),
    "mis_en_avant" BOOLEAN NOT NULL DEFAULT false,
    "publie_le" TIMESTAMP(3),
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_media" (
    "id" TEXT NOT NULL,
    "produit_id" TEXT NOT NULL,
    "type" "TypeMedia" NOT NULL DEFAULT 'PHOTO',
    "cloudinary_id" TEXT NOT NULL,
    "alt" TEXT NOT NULL DEFAULT '',
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" TEXT NOT NULL,
    "produit_id" TEXT NOT NULL,
    "taille" TEXT NOT NULL,
    "couleur" TEXT NOT NULL DEFAULT '',
    "code_couleur" TEXT,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_links" (
    "source_id" TEXT NOT NULL,
    "cible_id" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_links_pkey" PRIMARY KEY ("source_id","cible_id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "jeton" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "mode" "ModeLivraison" NOT NULL,
    "quartier" TEXT,
    "paiement" "MoyenPaiement",
    "statut" "StatutCommande" NOT NULL DEFAULT 'NOUVELLE',
    "total" INTEGER NOT NULL,
    "visiteuse_id" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "commande_id" TEXT NOT NULL,
    "variante_id" TEXT,
    "nom" TEXT NOT NULL,
    "taille" TEXT NOT NULL,
    "couleur" TEXT NOT NULL DEFAULT '',
    "promo" BOOLEAN NOT NULL DEFAULT false,
    "prix_unitaire" INTEGER NOT NULL,
    "quantite" INTEGER NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "numero_whatsapp" TEXT NOT NULL DEFAULT '221783655983',
    "numero_paiement" TEXT NOT NULL DEFAULT '221783655983',
    "beneficiaire" TEXT NOT NULL DEFAULT 'Gnagna Diouf',
    "lien_wave" TEXT,
    "seuil_stock" INTEGER NOT NULL DEFAULT 2,
    "tiktok" TEXT,
    "snapchat" TEXT,
    "accueil" JSONB NOT NULL DEFAULT '{}',
    "apropos" JSONB NOT NULL DEFAULT '{}',
    "modifie_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "testimonials" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "commande_id" TEXT,
    "accord" BOOLEAN NOT NULL DEFAULT false,
    "publie" BOOLEAN NOT NULL DEFAULT false,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "testimonials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "type" "TypeAlerte" NOT NULL,
    "message" TEXT NOT NULL,
    "commande_id" TEXT,
    "produit_id" TEXT,
    "cle" TEXT NOT NULL,
    "lue" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitors" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "provenance" TEXT NOT NULL DEFAULT 'direct',
    "appareil" TEXT NOT NULL DEFAULT 'telephone',
    "premiere" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniere" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_events" (
    "id" TEXT NOT NULL,
    "visiteuse_id" TEXT NOT NULL,
    "action" "Action" NOT NULL,
    "produit_id" TEXT,
    "commande_id" TEXT,
    "detail" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_stats" (
    "jour" DATE NOT NULL,
    "provenance" TEXT NOT NULL,
    "visiteuses" INTEGER NOT NULL DEFAULT 0,
    "produits_vus" INTEGER NOT NULL DEFAULT 0,
    "ajouts_panier" INTEGER NOT NULL DEFAULT 0,
    "whatsapp" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "daily_stats_pkey" PRIMARY KEY ("jour","provenance")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_email_key" ON "admin_users"("email");

-- CreateIndex
CREATE INDEX "sessions_expire_le_idx" ON "sessions"("expire_le");

-- CreateIndex
CREATE UNIQUE INDEX "categories_nom_key" ON "categories"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE INDEX "products_statut_publie_le_idx" ON "products"("statut", "publie_le");

-- CreateIndex
CREATE INDEX "products_categorie_id_idx" ON "products"("categorie_id");

-- CreateIndex
CREATE INDEX "product_media_produit_id_ordre_idx" ON "product_media"("produit_id", "ordre");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_produit_id_taille_couleur_key" ON "product_variants"("produit_id", "taille", "couleur");

-- CreateIndex
CREATE UNIQUE INDEX "orders_numero_key" ON "orders"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "orders_jeton_key" ON "orders"("jeton");

-- CreateIndex
CREATE INDEX "orders_statut_cree_le_idx" ON "orders"("statut", "cree_le");

-- CreateIndex
CREATE INDEX "order_items_commande_id_idx" ON "order_items"("commande_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_cle_key" ON "notifications"("cle");

-- CreateIndex
CREATE INDEX "notifications_lue_cree_le_idx" ON "notifications"("lue", "cree_le");

-- CreateIndex
CREATE UNIQUE INDEX "visitors_numero_key" ON "visitors"("numero");

-- CreateIndex
CREATE INDEX "visitors_derniere_idx" ON "visitors"("derniere");

-- CreateIndex
CREATE INDEX "visitor_events_visiteuse_id_date_idx" ON "visitor_events"("visiteuse_id", "date");

-- CreateIndex
CREATE INDEX "visitor_events_date_idx" ON "visitor_events"("date");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categorie_id_fkey" FOREIGN KEY ("categorie_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_links" ADD CONSTRAINT "product_links_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_links" ADD CONSTRAINT "product_links_cible_id_fkey" FOREIGN KEY ("cible_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_visiteuse_id_fkey" FOREIGN KEY ("visiteuse_id") REFERENCES "visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_events" ADD CONSTRAINT "visitor_events_visiteuse_id_fkey" FOREIGN KEY ("visiteuse_id") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_events" ADD CONSTRAINT "visitor_events_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_events" ADD CONSTRAINT "visitor_events_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Garde-fous écrits à la main : Prisma ne sait pas les décrire dans schema.prisma.
-- Le stock ne devient jamais négatif, même si le code se trompe.
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_stock_positif" CHECK ("stock" >= 0);

-- Un avis se publie seulement avec un texte et l'accord de la cliente.
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_publiable" CHECK (NOT "publie" OR ("accord" AND btrim("message") <> ''));
