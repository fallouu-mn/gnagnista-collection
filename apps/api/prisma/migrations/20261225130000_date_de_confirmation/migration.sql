-- La date qui compte pour les ventes : celle de la confirmation.
ALTER TABLE "orders" ADD COLUMN "confirmee_le" TIMESTAMP(3);

-- Les commandes déjà confirmées prennent la date de leur dernier changement, la plus proche que l'on connaisse.
UPDATE "orders" SET "confirmee_le" = "modifie_le" WHERE "statut" IN ('CONFIRMEE', 'LIVREE');

CREATE INDEX "orders_confirmee_le_idx" ON "orders"("confirmee_le");
