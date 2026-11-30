// oramara/frontend/src/pages/admin/FollowUpPanel.jsx
// Write a follow up email for one lead from a ready template, send it from your own mail app,
// then log it so the lead moves on and the next follow up date is set for you.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { FOLLOW_UPS, fillFollowUp, stageIndex, suggestedFollowUp } from '../../config/followUps.js';

const SIGNOFF_KEY = 'oramara_followup_signoff';

function readSignoff() {
  try {
    return localStorage.getItem(SIGNOFF_KEY) || '';
  } catch {
    return '';
  }
}

function saveSignoff(value) {
  try {
    localStorage.setItem(SIGNOFF_KEY, value);
  } catch {}
}

export function todayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function niceDate(d = new Date()) {
  return d.toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function FollowUpPanel({ lead, onLogged }) {
  const [templateId, setTemplateId] = useState(() => suggestedFollowUp(lead.status).id);
  const [signoff, setSignoff] = useState(readSignoff);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [logged, setLogged] = useState('');

  const template = useMemo(() => FOLLOW_UPS.find((t) => t.id === templateId) || FOLLOW_UPS[0], [templateId]);

  // Refill the email when the template, the lead or the sign off changes
  useEffect(() => {
    const filled = fillFollowUp(template, lead, signoff.trim());
    setSubject(filled.subject);
    setBody(filled.body);
    setCopied(false);
  }, [template, lead.name, lead.contact_name, lead.type, signoff]);

  const email = (lead.email || '').trim();
  const blocked = lead.suppressed;
  const mailto = email
    ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Could not copy. Select the text and copy it by hand.');
    }
  }

  // Note it on the lead, move the stage forward and set the next follow up
  async function markSent() {
    if (!lead.id) return;
    setBusy(true);
    setError('');
    const line = `${niceDate()}: Emailed "${template.label}"${email ? ` to ${email}` : ''}`;
    const patch = {
      notes: lead.notes ? `${line}\n${lead.notes}` : line,
      next_action: template.nextAction,
      next_action_date: todayIso(template.followDays)
    };
    if (template.moveTo && lead.status !== 'lost' && stageIndex(template.moveTo) > stageIndex(lead.status)) {
      patch.status = template.moveTo;
    }
    try {
      const updated = await api(`/leads/${lead.id}`, { method: 'PATCH', body: patch });
      setLogged(`Logged. Next follow up on ${niceDate(new Date(patch.next_action_date + 'T12:00:00'))}.`);
      onLogged?.(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fu">
      <div className="fu-head">
        <h3>Follow up email</h3>
        <span className="muted small">Sends from your own mail app. Nothing goes out until you press send there.</span>
      </div>

      {blocked && (
        <p className="fu-warn">This address asked not to be contacted. Do not email it.</p>
      )}

      <div className="fu-templates">
        {FOLLOW_UPS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`fu-chip ${t.id === templateId ? 'active' : ''} ${t.stage === lead.status ? 'fit' : ''}`}
            onClick={() => setTemplateId(t.id)}
            title={t.stage === lead.status ? 'Fits this lead’s stage' : undefined}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label>
        Subject
        <input value={subject} onChange={(e) => setSubject(e.target.value)} />
      </label>
      <label>
        Email
        <textarea rows={11} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <label>
        <span>Sign off <span className="muted small">(saved on this computer)</span></span>
        <textarea
          rows={2}
          placeholder={'Your name\nOramara'}
          value={signoff}
          onChange={(e) => {
            setSignoff(e.target.value);
            saveSignoff(e.target.value);
          }}
        />
      </label>

      {error && <p className="error">{error}</p>}
      {logged && <p className="fu-done">{logged}</p>}

      <div className="fu-actions">
        <button type="button" className="btn btn-ghost btn-small" onClick={copy}>
          {copied ? 'Copied' : 'Copy email'}
        </button>
        {blocked ? (
          <span className="btn btn-small fu-disabled">Open in mail app</span>
        ) : (
          <a className="btn btn-small" href={mailto}>Open in mail app</a>
        )}
        <span className="spacer" />
        <button type="button" className="btn btn-small" disabled={busy || !lead.id || blocked} onClick={markSent}>
          {busy ? 'Saving' : 'Mark as sent'}
        </button>
      </div>
      <p className="muted small fu-hint">
        Mark as sent adds a note, sets the next action to "{template.nextAction}" in {template.followDays} days
        {template.moveTo && stageIndex(template.moveTo) > stageIndex(lead.status) && lead.status !== 'lost'
          ? ' and moves the lead on'
          : ''}.
        {!email && ' This lead has no email saved, so add one above or pick the address in your mail app.'}
      </p>
    </div>
  );
}
