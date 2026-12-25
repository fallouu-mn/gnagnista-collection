-- La cliente a répondu « Oui, c'est envoyé ». Vide : le site ne sait pas si son message WhatsApp est parti.
ALTER TABLE "orders" ADD COLUMN "envoi_confirme_le" TIMESTAMP(3);
