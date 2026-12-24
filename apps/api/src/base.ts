import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from './generated/prisma/client';

export type Base = PrismaClient;
/** Une transaction en cours. */
export type Tx = Prisma.TransactionClient;

export function ouvrirBase(databaseUrl: string | undefined): Base {
  if (!databaseUrl) throw new Error('DATABASE_URL est vide : collez l’adresse de la base Neon dans .env.');
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
    // Neon met quelques secondes à se réveiller.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
}

/** Une valeur déjà vérifiée par Zod, prête pour une colonne Json. */
export const json = (valeur: unknown) => valeur as Prisma.InputJsonValue;

/** Vrai si l'erreur vient d'une valeur unique déjà prise, comme deux articles créés en même temps avec le même nom. */
export const dejaPris = (erreur: unknown): boolean => erreur instanceof Error && 'code' in erreur && erreur.code === 'P2002';
