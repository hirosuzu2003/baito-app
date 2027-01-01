import { createRoot } from 'react-dom/client';
import { App, type Restored } from './App';
import { setupPwa } from './lib/install';
import './styles/tokens.css';
import './styles/app.css';

const start = (restored: unknown) => createRoot(document.getElementById('root')!).render(<App restored={(restored ?? {}) as Restored} />);
setupPwa();
const hot = (window as unknown as { claude?: { hot?: { ready?(f: (d: unknown) => void): void; data?: unknown } } }).claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data);
