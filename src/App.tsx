import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Shell } from '@/components/app/Shell';
import Approvals from '@/pages/Approvals';
import Audit from '@/pages/Audit';
import Governance from '@/pages/Governance';
import { IncidentDetail, IncidentList } from '@/pages/Incidents';
import Inventory from '@/pages/Inventory';
import KeyDetail from '@/pages/KeyDetail';
import NewRequest from '@/pages/NewRequest';
import NotFound from '@/pages/NotFound';
import Overview from '@/pages/Overview';
import Landing from '@/pages/Landing';
import RequestDetail from '@/pages/RequestDetail';
import Requests from '@/pages/Requests';
import Scenarios from '@/pages/Scenarios';

const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { element: <Shell />, children: [
    { path: 'overview', element: <Overview /> },
    { path: 'keys', element: <Inventory /> }, { path: 'keys/:id', element: <KeyDetail /> },
    { path: 'requests', element: <Requests /> }, { path: 'requests/new', element: <NewRequest /> }, { path: 'requests/:id', element: <RequestDetail /> },
    { path: 'approvals', element: <Approvals /> },
    { path: 'incidents', element: <IncidentList /> }, { path: 'incidents/:id', element: <IncidentDetail /> },
    { path: 'governance', element: <Governance /> }, { path: 'audit', element: <Audit /> }, { path: 'scenarios', element: <Scenarios /> },
    { path: '*', element: <NotFound /> },
  ] },
]);

export default function App() { return <RouterProvider router={router} />; }
