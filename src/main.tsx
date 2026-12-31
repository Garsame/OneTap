import { lazy, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, createMemoryRouter, Link, RouterProvider } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import OverviewPage from '@/features/overview/OverviewPage';
import '@/styles/index.css';

const page = (load: () => Promise<{ default: React.ComponentType }>) => {
  const C = lazy(load);
  return <C />;
};

function NotFound() {
  return (
    <div className="grid h-full place-items-center p-8 text-center">
      <div><h1 className="text-xl font-semibold">There is no page at this address</h1><p className="mt-1 mb-5">It may have been mistyped.</p><Link to="/" className="btn-dark">Go to the overview</Link></div>
    </div>
  );
}

// Hash routes work from any static host with no server rules. Inside another page's frame the
// address bar is not ours to change, so routes stay in memory there.
const createRouter = window.self === window.top ? createHashRouter : createMemoryRouter;
const router = createRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <OverviewPage /> },
      { path: '/film', element: page(() => import('@/features/film/FilmPage')) },
      { path: '/infrastructure', element: page(() => import('@/features/infrastructure/InfrastructurePage')) },
      { path: '/simulator', element: page(() => import('@/features/simulator/SimulatorPage')) },
      { path: '/api', element: page(() => import('@/features/api-architecture/ApiPage')) },
      { path: '/banking', element: page(() => import('@/features/banking-network/BankingPage')) },
      { path: '/liquidity', element: page(() => import('@/features/liquidity/LiquidityPage')) },
      { path: '/business', element: page(() => import('@/features/business-model/BusinessPage')) },
      { path: '/lab', element: page(() => import('@/features/architecture-lab/LabPage')) },
      { path: '/risk', element: page(() => import('@/features/risk-lab/RiskPage')) },
      { path: '/build', element: page(() => import('@/features/builder/BuilderPage')) },
      { path: '/whatif', element: page(() => import('@/features/what-if/WhatIfPage')) },
      { path: '/regulation', element: page(() => import('@/features/regulation/RegulationPage')) },
      { path: '/docs/:section?', element: page(() => import('@/features/documentation/DocsPage')) },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
