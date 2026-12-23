import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

export type Base = PrismaClient;

export function ouvrirBase(databaseUrl: string | undefined): Base {
  if (!databaseUrl) throw new Error('DATABASE_URL est vide : collez l’adresse de la base Neon dans .env.');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
}
