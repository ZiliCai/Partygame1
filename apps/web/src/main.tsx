import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/index.css';
import './styles/club.css';
import './styles/party.css';
import { captureInviteFromUrl } from './lib/api';
import { installPressFx } from './lib/pressFx';

captureInviteFromUrl();
installPressFx();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
