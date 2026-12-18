// oramara/frontend/src/pages/admin/Dashboard.jsx
// The report dashboard for one saved pitch analysis, opened from the Turf analysis list: scores, the pitch month by
// month, rain, ground and air near the pitch, the weakest months and the care programme. Back returns to the list.
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { PITCH_TYPES, labelFor } from '../../config/options.js';
import TurfReport from '../../components/TurfReport.jsx';
import Loader from '../../components/Loader.jsx';
import './analysis.css';
import './venues.css';

export default function Dashboard() {
  const { id } = useParams();
  const location = useLocation();
  const back = location.state?.from || '/admin/analysis?show=analysed';
  const [data, setData] = useState(null);
  const [sat, setSat] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setData(null);
    setError('');
    api(`/analyses/${id}`).then((d) => live && setData(d)).catch((err) => live && setError(err.message));
    api(`/analyses/${id}/satellite`).then((d) => live && setSat(d)).catch(() => live && setSat({ months: [] }));
    window.scrollTo(0, 0);
    return () => {
      live = false;
    };
  }, [id]);

  const a = data?.analysis;
  const date = a ? new Date(a.created_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  return (
    <div>
      <div className="dashboard-back">
        <Link className="btn btn-ghost btn-small" to={back}>‹ Back to Turf analysis</Link>
      </div>
      <section className="turf-dashboard">
        <div className="turf-dashboard-head">
          <div>
            <span className="turf-dashboard-eyebrow">Report dashboard</span>
            <h2>{data?.lead?.name || (a ? a.label || 'Saved analysis' : 'Loading')}</h2>
            {a && <p className="muted small">{a.label || labelFor(PITCH_TYPES, a.pitch_type)} · {date}</p>}
          </div>
          {a && (
            <div className="row-buttons">
              {a.lead_id && <Link className="btn btn-small" to={`/admin/analysis/${a.lead_id}?report=${a.id}`}>Open on the map</Link>}
              <Link className="btn btn-gold btn-small" to={`/admin/report/${a.id}`}>Printable report</Link>
            </div>
          )}
        </div>
        {error ? (
          <p className="error">{error}</p>
        ) : !data ? (
          <Loader label="Loading the report dashboard" />
        ) : (
          <TurfReport
            data={data}
            months={sat?.months || []}
            period={a.imagery?.period || 12}
            loadMonth={(month) => api(`/analyses/${a.id}/satellite/${month}`)}
            loadContext={() => api(`/analyses/${a.id}/context`)}
            loadArea={(month) => api(`/analyses/${a.id}/area/${month}`)}
          />
        )}
      </section>
    </div>
  );
}
