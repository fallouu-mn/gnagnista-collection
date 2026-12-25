import { classes } from '../../ui';
import { morceaux } from './changements';

/** Le message tel que WhatsApp l'affichera. */
export function Bulle({ message, className }: { message: string; className?: string }) {
  return <div className={classes('rounded-[18px_4px_18px_18px] bg-bulle px-[22px] py-5 text-[15.5px] leading-normal wrap-anywhere whitespace-pre-line', className)}>{morceaux(message).map((m, i) => (m.gras ? <b key={i}>{m.texte}</b> : m.texte))}</div>;
}
