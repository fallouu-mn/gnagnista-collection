-- Téléphone de la cliente, au format international. Les commandes déjà passées n'en ont pas.
ALTER TABLE "orders" ADD COLUMN "telephone" TEXT;
