import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { creerCache } from './donnees/requetes';
import { routeur } from './routeur';
import './styles.css';
import { Toasts } from './ui';

const racine = createRoot(document.getElementById('racine')!);
const demarrer = () => racine.render(
  <StrictMode>
    <QueryClientProvider client={creerCache()}>
      <MotionConfig reducedMotion="user">
        <RouterProvider router={routeur} />
        <Toasts />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
);
// Le rideau et l'affiche s'affichent d'abord : préparer la boutique occupe le téléphone un moment. Page ouverte en arrière-plan : rien ne s'affiche, on n'attend pas.
if (document.hidden) demarrer();
else requestAnimationFrame(() => setTimeout(demarrer));
