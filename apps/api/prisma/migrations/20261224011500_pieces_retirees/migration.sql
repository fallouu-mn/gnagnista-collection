-- Pièces vraiment retirées du stock pour chaque ligne : annuler rend exactement ce nombre.
ALTER TABLE "order_items" ADD COLUMN "retire" INTEGER NOT NULL DEFAULT 0;
