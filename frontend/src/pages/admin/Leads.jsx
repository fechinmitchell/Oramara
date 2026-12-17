// oramara/frontend/src/pages/admin/Leads.jsx
// Every club, course and farm we are talking to. Table or pipeline board, with follow ups due
// shown first and a ready written email for each stage.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { COUNTIES, LEAD_STATUSES, LEAD_TYPES, labelFor } from '../../config/options.js';
import { PIPELINE } from '../../config/followUps.js';
import FollowUpPanel, { todayIso } from './FollowUpPanel.jsx';
import './leads.css';
import Select from '../../components/Select.jsx';
import Loader from '../../components/Loader.jsx';

const BLANK = { name: '', type: 'gaa', county: '', contact_name: '', email: '', phone: '', website: '', address: '', notes: '', next_action: '', next_action_date: '' };
const VIEW_KEY = 'oramara_leads_view';
const BOARD = [...PIPELINE, 'lost'];

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'board' ? 'board' : 'table';
  } catch {
    return 'table';
  }
}

// overdue, today, soon (within 7 days) or empty
function dueState(lead, today) {
  if (!lead.next_action_date || lead.status === 'lost') return '';
  const d = String(lead.next_action_date).slice(0, 10);
  if (d < today) return 'overdue';
  if (d === today) return 'today';
  return d <= todayIso(7) ? 'soon' : '';
}

function dueLabel(lead, today) {
  if (!lead.next_action_date) return '';
  const d = String(lead.next_action_date).slice(0, 10);
  const days = Math.round((new Date(d + 'T12:00:00') - new Date(today + 'T12:00:00')) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days < 0) return `${-days} days late`;
  if (days < 14) return `In ${days} days`;
  return new Date(d + 'T12:00:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'short' });
}

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [filters, setFilters] = useState({ status: '', type: '', county: '', q: '' });
  const [dueOnly, setDueOnly] = useState(false);
  const [view, setView] = useState(readView);
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('details');
  const [dragId, setDragId] = useState(null);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const today = todayIso();

  async function load() {
    try {
      const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
      const [rows, s] = await Promise.all([api(`/leads?${params}`), api('/leads/stats')]);
      setLeads(rows);
      setStats(s);
    } catch (err) {
      setError(err.message);
    }
    setLoaded(true);
  }

  useEffect(() => {
    load();
  }, [filters.status, filters.type, filters.county]);

  function switchView(next) {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {}
    // The board shows every stage, so a stage filter only gets in the way there
    if (next === 'board' && filters.status) setFilters({ ...filters, status: '' });
  }

  const dueCount = useMemo(() => leads.filter((l) => ['overdue', 'today'].includes(dueState(l, today))).length, [leads, today]);
  const shown = dueOnly ? leads.filter((l) => ['overdue', 'today'].includes(dueState(l, today))) : leads;

  async function quickStatus(lead, status) {
    if (lead.status === status) return;
    try {
      const updated = await api(`/leads/${lead.id}`, { method: 'PATCH', body: { status } });
      setLeads((ls) => ls.map((l) => (l.id === lead.id ? { ...l, ...updated } : l)));
      api('/leads/stats').then(setStats).catch(() => {});
    } catch (err) {
      flash(setError, err.message);
    }
  }

  function open(lead, startTab = 'details') {
    setTab(lead.id ? startTab : 'details');
    setEditing({ ...BLANK, ...nullsToEmpty(lead) });
  }

  async function save(e) {
    e.preventDefault();
    const { id, analysis_count, created_at, updated_at, source, osm_id, suppressed, pitch_profile, ...body } = editing;
    if (body.next_action_date) body.next_action_date = String(body.next_action_date).slice(0, 10);
    try {
      if (id) await api(`/leads/${id}`, { method: 'PATCH', body });
      else await api('/leads', { method: 'POST', body });
      setEditing(null);
      load();
    } catch (err) {
      flash(setError, err.message);
    }
  }

  async function remove() {
    if (!editing?.id) return;
    if (!window.confirm(`Delete ${editing.name}? This cannot be undone.`)) return;
    await api(`/leads/${editing.id}`, { method: 'DELETE' });
    setEditing(null);
    load();
  }

  // A follow up was logged: keep any unsaved edits and take the new note, stage and date
  function onLogged(updated) {
    const fresh = nullsToEmpty(updated);
    setEditing((ed) => ed && { ...ed, notes: fresh.notes, status: fresh.status, next_action: fresh.next_action, next_action_date: fresh.next_action_date });
    setLeads((ls) => ls.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));
    api('/leads/stats').then(setStats).catch(() => {});
  }

  const set = (key) => (e) => setEditing({ ...editing, [key]: e.target.value });

  return (
    <div>
      <div className="page-head">
        <h1>Leads</h1>
        <div className="leads-head-actions">
          <div className="seg" role="tablist" aria-label="View">
            <button type="button" className={view === 'table' ? 'active' : ''} onClick={() => switchView('table')}>Table</button>
            <button type="button" className={view === 'board' ? 'active' : ''} onClick={() => switchView('board')}>Pipeline</button>
          </div>
          <button className="btn" onClick={() => open(BLANK)}>Add lead</button>
        </div>
      </div>

      {view === 'table' && (
        <div className="stat-row">
          {LEAD_STATUSES.map((s) => (
            <button
              key={s.value}
              className={`stat ${filters.status === s.value ? 'active' : ''}`}
              onClick={() => setFilters({ ...filters, status: filters.status === s.value ? '' : s.value })}
            >
              <strong>{stats[s.value] ?? 0}</strong>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      )}

      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <button
          type="button"
          className={`due-chip ${dueOnly ? 'active' : ''} ${dueCount ? 'has' : ''}`}
          onClick={() => setDueOnly(!dueOnly)}
        >
          <strong>{dueCount}</strong> follow up{dueCount === 1 ? '' : 's'} due
        </button>
        <input placeholder="Search name or contact" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
          <option value="">All types</option>
          {LEAD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <Select value={filters.county} onChange={(e) => setFilters({ ...filters, county: e.target.value })}>
          <option value="">All counties</option>
          {COUNTIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <button className="btn btn-ghost">Search</button>
      </form>

      {error && <p className="error">{error}</p>}

      {view === 'table' ? (
        <div className="table-wrap">
          <table className="table table-cards">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>County</th>
                <th>Contact</th>
                <th>Next action</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => {
                const due = dueState(l, today);
                return (
                  <tr key={l.id} className={due ? `due-${due}` : ''}>
                    <td className="card-title">
                      <button className="link" onClick={() => open(l)}>{l.name}</button>
                      {l.source === 'inbound' && <span className="tag">Website</span>}
                      {l.suppressed && <span className="tag tag-stop">Do not contact</span>}
                    </td>
                    <td data-label="Type">{labelFor(LEAD_TYPES, l.type)}</td>
                    <td data-label="County">{l.county}</td>
                    <td className="small" data-label="Contact">
                      {l.contact_name && <div>{l.contact_name}</div>}
                      {l.phone && <div>{l.phone}</div>}
                      {l.email && <div>{l.email}</div>}
                      {!l.contact_name && !l.phone && !l.email && l.website && (
                        <a href={l.website} target="_blank" rel="noreferrer">Website</a>
                      )}
                    </td>
                    <td className="small" data-label="Next action">
                      {l.next_action}
                      {l.next_action_date && <div className={`due-label ${due}`}>{dueLabel(l, today)}</div>}
                    </td>
                    <td data-label="Status">
                      <Select value={l.status} onChange={(e) => quickStatus(l, e.target.value)}>
                        {LEAD_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </Select>
                    </td>
                    <td className="nowrap card-actions">
                      <button className="btn btn-small" onClick={() => open(l, 'follow')} disabled={l.suppressed}>
                        Follow up
                      </button>{' '}
                      <button className="btn btn-small btn-ghost" onClick={() => open(l)}>Open</button>
                    </td>
                  </tr>
                );
              })}
              {!shown.length && (
                <tr>
                  <td colSpan={7} className="muted center">
                    {!loaded ? <Loader label="Loading leads" /> : dueOnly ? 'Nothing due. Nice work.' : 'No leads yet. Use the lead finder or add one.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : !loaded ? (
        <Loader label="Loading leads" />
      ) : (
        <div className="board">
          {BOARD.map((status) => {
            const col = shown.filter((l) => l.status === status);
            return (
              <section
                key={status}
                className={`board-col ${status === 'lost' ? 'lost' : ''} ${dragId ? 'droppable' : ''}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const lead = leads.find((l) => l.id === dragId);
                  setDragId(null);
                  if (lead) quickStatus(lead, status);
                }}
              >
                <header>
                  <span>{labelFor(LEAD_STATUSES, status)}</span>
                  <strong>{col.length}</strong>
                </header>
                {col.map((l) => {
                  const due = dueState(l, today);
                  const i = BOARD.indexOf(l.status);
                  return (
                    <article
                      key={l.id}
                      className={`board-card ${due ? `due-${due}` : ''}`}
                      draggable
                      onDragStart={() => setDragId(l.id)}
                      onDragEnd={() => setDragId(null)}
                    >
                      <button type="button" className="link board-name" onClick={() => open(l)}>{l.name}</button>
                      <div className="muted small">
                        {labelFor(LEAD_TYPES, l.type)}{l.county ? `, ${l.county}` : ''}
                      </div>
                      {l.next_action && (
                        <div className="small board-next">
                          {l.next_action}
                          {l.next_action_date && <span className={`due-label ${due}`}>{dueLabel(l, today)}</span>}
                        </div>
                      )}
                      <div className="board-actions">
                        <button
                          type="button"
                          className="board-move"
                          aria-label="Move back a stage"
                          disabled={i <= 0}
                          onClick={() => quickStatus(l, BOARD[i - 1])}
                        >
                          ‹
                        </button>
                        <button type="button" className="board-follow" onClick={() => open(l, 'follow')} disabled={l.suppressed}>
                          {l.suppressed ? 'Do not contact' : 'Follow up'}
                        </button>
                        <button
                          type="button"
                          className="board-move"
                          aria-label="Move on a stage"
                          disabled={i >= PIPELINE.length - 1}
                          onClick={() => quickStatus(l, BOARD[i + 1])}
                        >
                          ›
                        </button>
                      </div>
                    </article>
                  );
                })}
                {!col.length && <p className="muted small board-empty">Drop a lead here</p>}
              </section>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="modal-bg" onClick={() => setEditing(null)}>
          <div className="card modal lead-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lead-modal-head">
              <h2>{editing.id ? editing.name || 'Edit lead' : 'New lead'}</h2>
              {editing.id && (
                <div className="seg">
                  <button type="button" className={tab === 'details' ? 'active' : ''} onClick={() => setTab('details')}>Details</button>
                  <button type="button" className={tab === 'follow' ? 'active' : ''} onClick={() => setTab('follow')}>Follow up</button>
                </div>
              )}
            </div>

            {tab === 'follow' && editing.id ? (
              <>
                <FollowUpPanel lead={editing} onLogged={onLogged} />
                <div className="modal-actions lead-modal-foot">
                  <Link className="btn btn-ghost btn-small" to={`/admin/club/${editing.id}`}>Club account</Link>
                  <span className="spacer" />
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Close</button>
                </div>
              </>
            ) : (
              <form className="form-grid" onSubmit={save}>
                <label className="span-2">Name<input required value={editing.name} onChange={set('name')} /></label>
                <label>Type
                  <Select value={editing.type} onChange={set('type')}>
                    {LEAD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </Select>
                </label>
                <label>County
                  <Select value={editing.county} onChange={set('county')}>
                    <option value="">Choose</option>
                    {COUNTIES.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </label>
                <label>Contact name<input value={editing.contact_name} onChange={set('contact_name')} /></label>
                <label>Phone<input value={editing.phone} onChange={set('phone')} /></label>
                <label>Email<input type="email" value={editing.email} onChange={set('email')} /></label>
                <label>Website<input value={editing.website} onChange={set('website')} /></label>
                <label className="span-2">Address<input value={editing.address} onChange={set('address')} /></label>
                {editing.id && (
                  <label>Status
                    <Select value={editing.status} onChange={set('status')}>
                      {LEAD_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </Select>
                  </label>
                )}
                <label className={editing.id ? '' : 'span-2'}>Next action<input value={editing.next_action} onChange={set('next_action')} placeholder="e.g. Call chairperson" /></label>
                <label>Date<input type="date" value={String(editing.next_action_date || '').slice(0, 10)} onChange={set('next_action_date')} /></label>
                {editing.id && (
                  <div className="quick-dates">
                    <span className="muted small">Follow up in</span>
                    {[[2, '2 days'], [7, '1 week'], [14, '2 weeks'], [30, '1 month']].map(([d, label]) => (
                      <button key={d} type="button" className="fu-chip" onClick={() => setEditing({ ...editing, next_action_date: todayIso(d) })}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                <label className="span-2">Notes<textarea rows={5} value={editing.notes} onChange={set('notes')} /></label>
                <div className="span-2 modal-actions">
                  {editing.id && <button type="button" className="btn btn-danger btn-small" onClick={remove}>Delete</button>}
                  <span className="spacer" />
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
                  <button className="btn">Save</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function nullsToEmpty(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === null ? '' : v]));
}

function flash(setError, message) {
  setError(message);
  setTimeout(() => setError(''), 5000);
}
