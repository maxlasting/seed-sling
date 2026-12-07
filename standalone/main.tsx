import { createRoot } from 'react-dom/client';
import SeedSling from '../game/game';
import '../app/globals.css';
import './screen.css';

const icon = new URL('../public/seed-mark.svg', import.meta.url).href;

createRoot(document.getElementById('root')!).render(<SeedSling standalone icon={icon} />);
