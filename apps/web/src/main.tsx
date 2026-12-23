import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { creerCache } from './donnees/requetes';
import { routeur } from './routeur';
import './styles.css';
import { Toasts } from './ui';

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <QueryClientProvider client={creerCache()}>
      <MotionConfig reducedMotion="user">
        <RouterProvider router={routeur} />
        <Toasts />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
);
