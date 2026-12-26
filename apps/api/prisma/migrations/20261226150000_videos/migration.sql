-- « Nouveautés en vidéo » : seulement des tables en plus. Rien d'existant n'est modifié ni effacé.
-- CreateTable
CREATE TABLE "videos" (
    "id" TEXT NOT NULL,
    "cloudinary_id" TEXT NOT NULL,
    "titre" TEXT NOT NULL DEFAULT '',
    "recue_le" TIMESTAMP(3),
    "prete_le" TIMESTAMP(3),
    "reglage" TEXT NOT NULL DEFAULT '',
    "duree" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "largeur" INTEGER NOT NULL DEFAULT 0,
    "hauteur" INTEGER NOT NULL DEFAULT 0,
    "sonore" BOOLEAN NOT NULL DEFAULT false,
    "poids" INTEGER NOT NULL DEFAULT 0,
    "poids_montre" INTEGER NOT NULL DEFAULT 0,
    "publiee" BOOLEAN NOT NULL DEFAULT false,
    "publiee_le" TIMESTAMP(3),
    "supprimee_le" TIMESTAMP(3),
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_products" (
    "video_id" TEXT NOT NULL,
    "produit_id" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "video_products_pkey" PRIMARY KEY ("video_id","produit_id")
);

-- CreateTable
CREATE TABLE "video_views" (
    "video_id" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "vues" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "video_views_pkey" PRIMARY KEY ("video_id","jour")
);

-- CreateTable
CREATE TABLE "site_alerts" (
    "cle" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lue" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_alerts_pkey" PRIMARY KEY ("cle")
);

-- CreateIndex
CREATE UNIQUE INDEX "videos_cloudinary_id_key" ON "videos"("cloudinary_id");

-- CreateIndex
CREATE INDEX "videos_publiee_publiee_le_idx" ON "videos"("publiee", "publiee_le");

-- CreateIndex
CREATE INDEX "video_products_produit_id_idx" ON "video_products"("produit_id");

-- AddForeignKey
ALTER TABLE "video_products" ADD CONSTRAINT "video_products_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_products" ADD CONSTRAINT "video_products_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_views" ADD CONSTRAINT "video_views_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

