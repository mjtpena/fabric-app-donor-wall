import {
  Clock,
  Info,
  Landmark,
  LayoutGrid,
  PenTool,
  Receipt,
  Sparkles,
} from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, React.ReactNode> = {
  '/': <Landmark />,
  '/engraver': <PenTool />,
  '/polish': <Sparkles />,
  '/tables': <LayoutGrid />,
  '/receipts': <Receipt />,
  '/ageing': <Clock />,
  '/about': <Info />,
};

const nav = config.nav.map((item) => ({
  ...item,
  icon: icons[item.to],
}));

mountApp({ ...config, nav }, <App />);
