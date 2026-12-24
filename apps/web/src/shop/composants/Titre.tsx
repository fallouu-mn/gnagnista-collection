import { motion, useReducedMotion } from 'motion/react';
import { DOUX } from '../../ui';

const MONTE = { cache: { y: '110%' }, montre: { y: 0 } };

/** Titre dont chaque ligne monte derrière un cache, la première fois qu'on la voit. */
export function Titre({ niveau: Niveau = 'h2', lignes, className }: { niveau?: 'h1' | 'h2'; lignes: string[]; className?: string }) {
  const reduit = useReducedMotion();
  return (
    <Niveau className={className ?? 'text-grand'}>
      {lignes.map((ligne, i) => (
        <motion.span key={`${i}-${ligne}`} className="block overflow-clip pb-[.12em]" initial={reduit ? false : 'cache'} whileInView="montre" viewport={{ once: true, amount: 0.1 }}>
          <motion.span className="block" variants={MONTE} transition={{ duration: 0.9, ease: DOUX }}>{ligne}{i < lignes.length - 1 && ' '}</motion.span>
        </motion.span>
      ))}
    </Niveau>
  );
}
