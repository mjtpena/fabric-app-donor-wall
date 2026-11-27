import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { AgeingPage } from './pages/AgeingPage';
import { EngraverPage } from './pages/EngraverPage';
import { HomePage } from './pages/HomePage';
import { PolishPage } from './pages/PolishPage';
import { ReceiptBookPage } from './pages/ReceiptBookPage';
import { TablePlanPage } from './pages/TablePlanPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell immersive><HomePage /></AppShell>} />
      <Route path="/engraver" element={<AppShell><EngraverPage /></AppShell>} />
      <Route path="/polish" element={<AppShell><PolishPage /></AppShell>} />
      <Route path="/tables" element={<AppShell wide><TablePlanPage /></AppShell>} />
      <Route path="/receipts" element={<AppShell><ReceiptBookPage /></AppShell>} />
      <Route path="/ageing" element={<AppShell><AgeingPage /></AppShell>} />
      <Route path="/about" element={<AppShell><AboutPage /></AppShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
