// oramara/frontend/src/fieldfalcon/FieldFalconApp.jsx
// The pages of the FieldFalcon website. The club portal and report links work on both sites,
// so a report link sent from either one opens wherever it is clicked. The app (/app) is the account home:
// logging in, signing up and the portal's own home all lead there.
import { Navigate, Route, Routes } from 'react-router-dom';
import FFHome from './FFHome.jsx';
import FFAuth from './FFAuth.jsx';
import FFApp from './FFApp.jsx';
import PortalAccept from '../pages/portal/PortalAccept.jsx';
import PortalLayout from '../pages/portal/PortalLayout.jsx';
import PortalReport from '../pages/portal/PortalReport.jsx';
import PortalLink from '../pages/portal/PortalLink.jsx';

export default function FieldFalconApp() {
  return (
    <Routes>
      <Route path="/" element={<FFHome />} />
      <Route path="/r/:token" element={<PortalLink />} />
      <Route path="/signup" element={<FFAuth mode="signup" />} />
      <Route path="/login" element={<FFAuth mode="login" />} />
      <Route path="/app" element={<FFApp />} />
      <Route path="/start" element={<Navigate to="/app" replace />} />
      {/* The portal sends people here when they are logged out, so it shows the FieldFalcon log in */}
      <Route path="/portal/login" element={<FFAuth mode="login" />} />
      <Route path="/portal/accept/:token" element={<PortalAccept />} />
      <Route path="/portal" element={<PortalLayout />}>
        {/* The account home is the app itself: the map, the results and the year in one place */}
        <Route index element={<Navigate to="/app" replace />} />
        <Route path="report/:id" element={<PortalReport />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
