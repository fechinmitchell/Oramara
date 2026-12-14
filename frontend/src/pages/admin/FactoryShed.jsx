// oramara/frontend/src/pages/admin/FactoryShed.jsx
// Plan view of the shed drawn to scale in metres. Click a machine to jump to its stage.
const PAD = 40;

const ZONE_FILL = {
  wet: '#e3eef3',
  process: '#eef4f3',
  tanks: '#f6efe0',
  fill: '#f3f6f1',
  util: '#ececec',
  office: '#f4f0f7',
  spare: '#ffffff'
};

export default function FactoryShed({ values, selected, onSelect, shed: SHED, stages: STAGES }) {
  const S = 1080 / SHED.length; // pixels per metre, so every shed fills the same width
  const fs = Math.max(10, Math.min(15, S * 0.3)); // label size grows a little on small sheds
  const bar = SHED.length <= 20 ? 2 : SHED.length <= 60 ? 5 : 10; // scale bar step in metres
  const W = SHED.length * S + PAD * 2;
  const H = SHED.width * S + PAD * 2 + 30;
  const showPhase2 = (e) => {
    if (!e.phase2) return 'full';
    if (e.stage === 'react') return values.reactors >= 2 ? 'full' : 'ghost';
    if (e.stage === 'evap') return values.evaporator ? 'full' : 'ghost';
    return 'ghost';
  };
  const stageName = (id) => STAGES.find((s) => s.id === id)?.short || (id === 'utilities' ? 'Utilities' : id === 'evap' ? 'Evaporator' : id);

  return (
    <div className="fs">
      <svg viewBox={`0 0 ${W} ${H}`} className="fs-svg" role="img" aria-label="Shed layout plan">
        <g transform={`translate(${PAD},${PAD})`}>
          {/* Zones */}
          {SHED.zones.map((z) => (
            <g key={z.id}>
              <rect x={z.x * S} y={z.y * S} width={z.w * S} height={z.h * S} fill={ZONE_FILL[z.kind]} stroke="#c9d6d3" strokeDasharray={z.kind === 'spare' ? '6 4' : ''} />
              <text x={z.x * S + 6} y={(z.y + z.h) * S - 7} className="fs-zone" fontSize={fs + 1}>{z.name}</text>
            </g>
          ))}
          {/* Building outline */}
          <rect x="0" y="0" width={SHED.length * S} height={SHED.width * S} fill="none" stroke="#0d1f22" strokeWidth="4" />
          {/* Doors */}
          {SHED.doors.map((d) => {
            if (d.side === 'west') {
              return (
                <g key={d.label}>
                  <line x1="0" y1={d.y * S} x2="0" y2={(d.y + d.len) * S} stroke="#fff" strokeWidth="6" />
                  <text x="-6" y={(d.y + d.len / 2) * S} className="fs-door" textAnchor="end" transform={`rotate(-90 -6 ${(d.y + d.len / 2) * S})`}>{d.label}</text>
                </g>
              );
            }
            if (d.side === 'south') {
              return (
                <g key={d.label}>
                  <line x1={d.x * S} y1={SHED.width * S} x2={(d.x + d.len) * S} y2={SHED.width * S} stroke="#fff" strokeWidth="6" />
                  <text x={(d.x + d.len / 2) * S} y={SHED.width * S + 18} className="fs-door" textAnchor="middle">{d.label}</text>
                </g>
              );
            }
            return null;
          })}
          {/* Equipment */}
          {SHED.equipment.map((e, i) => {
            const mode = showPhase2(e);
            const on = selected === e.stage;
            const cls = `fs-eq${mode === 'ghost' ? ' ghost' : ''}${on ? ' sel' : ''}`;
            const clickable = STAGES.some((s) => s.id === e.stage);
            const handle = clickable ? () => onSelect(e.stage) : undefined;
            return e.r != null ? (
              <g key={i} className={cls} onClick={handle}>
                <circle cx={e.cx * S} cy={e.cy * S} r={e.r * S} />
                <text x={e.cx * S} y={e.cy * S + 4} textAnchor="middle" fontSize={fs}>{e.label}</text>
                <title>{`${e.label} (${stageName(e.stage)})`}</title>
              </g>
            ) : (
              <g key={i} className={cls} onClick={handle}>
                <rect x={e.x * S} y={e.y * S} width={e.w * S} height={e.h * S} rx="4" />
                <text x={(e.x + e.w / 2) * S} y={(e.y + e.h / 2) * S + 4} textAnchor="middle" fontSize={fs}>{e.label}</text>
                <title>{`${e.label} (${stageName(e.stage)})`}</title>
              </g>
            );
          })}
          {/* Dimensions */}
          <g className="fs-dim">
            <line x1="0" y1="-18" x2={SHED.length * S} y2="-18" />
            <text x={(SHED.length * S) / 2} y="-24" textAnchor="middle">{SHED.length} m</text>
            <line x1={SHED.length * S + 18} y1="0" x2={SHED.length * S + 18} y2={SHED.width * S} />
            <text x={SHED.length * S + 24} y={(SHED.width * S) / 2} transform={`rotate(90 ${SHED.length * S + 24} ${(SHED.width * S) / 2})`} textAnchor="middle">{SHED.width} m</text>
          </g>
          {/* Scale bar and north */}
          <g transform={`translate(0, ${SHED.width * S + 36})`} className="fs-dim">
            <rect x="0" y="-6" width={bar * S} height="6" fill="#0d1f22" />
            <rect x={bar * S} y="-6" width={bar * S} height="6" fill="#fff" stroke="#0d1f22" />
            <text x="0" y="12">0</text>
            <text x={bar * S} y="12" textAnchor="middle">{bar}</text>
            <text x={2 * bar * S} y="12" textAnchor="middle">{2 * bar} m</text>
          </g>
        </g>
      </svg>
      <p className="fs-key">
        Dashed outlines are items you add later, shown solid once the settings include them. Click a machine to see its stage.
      </p>
    </div>
  );
}
