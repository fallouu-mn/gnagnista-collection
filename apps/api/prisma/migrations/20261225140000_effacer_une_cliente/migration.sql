-- La vendeuse peut effacer les informations d'une cliente : un prénom vide veut dire « effacée ». Rien ne change pour les commandes déjà là.
ALTER TABLE "orders" ALTER COLUMN "prenom" DROP NOT NULL;
