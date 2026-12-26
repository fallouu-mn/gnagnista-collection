import { lienWhatsApp, MOYENS, NOM_MOYEN, numeroAffiche } from '@gnagnista/shared';
import { Link } from 'react-router';
import { LogoPaiement } from '../../ui';
import { useReglages } from '../outils';
import { Suivi } from '../visites/Suivi';
import { LIENS } from './liens';

const LIEN = 'flex min-h-touche items-center font-medium hover:text-vif';

function Reseau({ nom, icone, href }: { nom: string; icone: string; href: string }) {
  return (
    <a href={href} aria-label={nom} title={nom} className="grid size-[46px] flex-none place-items-center rounded-full bg-vif transition-[transform,background-color] duration-250 ease-doux hover:-translate-y-[3px] hover:bg-noir tablette:size-[52px]">
      <span aria-hidden="true" style={{ maskImage: `url(/icones/${icone}.svg)` }} className="size-6 bg-blanc mask-contain mask-center mask-no-repeat" />
    </a>
  );
}

export function Pied() {
  const r = useReglages();
  return (
    <footer className="bg-voile pt-[clamp(48px,7vw,90px)] pb-[76px] tablette:pb-[100px]">
      <div className="page grid grid-cols-2 items-center gap-x-[clamp(28px,6vw,90px)] gap-y-10 tablette:grid-cols-[1.2fr_1fr_.8fr_1fr]">
        <img src="/marque/logo.webp" alt="Gnagnista Collection" width="944" height="760" loading="lazy" className="col-span-full h-auto w-full max-w-[260px] justify-self-center mix-blend-multiply tablette:col-span-1 tablette:max-w-none" />
        <nav aria-label="Pied de page">{LIENS.slice(1).map((l) => <Link key={l.vers} to={l.vers} className={LIEN}>{l.nom}</Link>)}<Link to="/conditions" className={LIEN}>Conditions et confidentialité</Link></nav>
        <div>
          <b>Paiement</b>
          {MOYENS.map((m) => <span key={m} className="flex min-h-touche items-center gap-2.5 whitespace-nowrap"><LogoPaiement moyen={m} differe className="size-[30px]" />{NOM_MOYEN[m]}</span>)}
        </div>
        <div>
          <b>Suivez Gnagnista</b>
          {r && (
            <>
              <a href={lienWhatsApp(r.whatsapp)} className={LIEN}>{numeroAffiche(r.whatsapp)}</a>
              <div className="mt-1.5 flex gap-2 tablette:gap-3">
                <Reseau nom="WhatsApp" icone="whatsapp" href={lienWhatsApp(r.whatsapp)} />
                {r.reseaux.tiktok && <Reseau nom="TikTok" icone="tiktok" href={r.reseaux.tiktok} />}
                {r.reseaux.snapchat && <Reseau nom="Snapchat" icone="snapchat" href={r.reseaux.snapchat} />}
              </div>
            </>
          )}
        </div>
        {(r?.apropos.zones || r?.apropos.echanges) && (
          <div className="col-span-full grid gap-1">
            {r.apropos.zones && <p><b>Zones livrées : </b>{r.apropos.zones}</p>}
            {r.apropos.echanges && <p><b>Échanges : </b>{r.apropos.echanges}</p>}
          </div>
        )}
        <Suivi />
        <div className="col-span-full flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-noir/13 pt-[22px]">
          <span>
            Fait avec <svg viewBox="0 0 24 22" role="img" aria-label="cœur" className="mx-0.5 inline h-[18px] w-5 fill-vif align-[-3px]"><path d="M12 21C5 15.500 1 11.800 1 7a5.800 5.800 0 0 1 11-2.600A5.800 5.800 0 0 1 23 7c0 4.800-4 8.500-11 14z" /></svg>{' '}
            par <a href="https://falloumn.netlify.app" className="inline-block py-2.5 font-bold underline decoration-ruban decoration-3 underline-offset-5 hover:text-vif">Fallou Mbacké Ndiaye</a>
          </span>
          <span className="text-note text-doux">
            {import.meta.env.VITE_MOCK === '1' && 'Site d’essai : noms, prix et stocks d’exemple. '}
            <Link to="/admin" className="inline-flex min-h-touche items-center font-bold underline decoration-ruban decoration-3 underline-offset-5 hover:text-vif">Espace vendeuse</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
