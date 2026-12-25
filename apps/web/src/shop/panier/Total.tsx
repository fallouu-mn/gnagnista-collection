import { Montant } from '../../ui';

export const Total = ({ montant }: { montant: number }) => <b className="font-titre text-[34px] leading-none font-normal whitespace-nowrap"><Montant montant={montant} ou="panier" testId="total" /></b>;
