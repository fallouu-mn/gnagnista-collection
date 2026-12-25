-- « Vendu » hors du site : une ligne par pièce, avec la copie du nom, de la taille et du prix du moment.
CREATE TABLE "direct_sales" (
    "id" TEXT NOT NULL,
    "produit_id" TEXT,
    "variante_id" TEXT,
    "nom" TEXT NOT NULL,
    "taille" TEXT NOT NULL,
    "couleur" TEXT NOT NULL DEFAULT '',
    "promo" BOOLEAN NOT NULL DEFAULT false,
    "prix_unitaire" INTEGER NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "direct_sales_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "direct_sales_cree_le_idx" ON "direct_sales"("cree_le");

ALTER TABLE "direct_sales" ADD CONSTRAINT "direct_sales_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "direct_sales" ADD CONSTRAINT "direct_sales_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
