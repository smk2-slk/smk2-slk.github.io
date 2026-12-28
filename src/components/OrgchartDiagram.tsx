import React from 'react';

type NodeTone =
  | 'navy'
  | 'emerald'
  | 'blue'
  | 'amber'
  | 'teal'
  | 'indigo'
  | 'crimson'
  | 'slate';

interface OrgNodeData {
  role: string;
  members: string[];
  tone: NodeTone;
}

const TONE_STYLES: Record<
  NodeTone,
  { border: string; header: string; divider: string; bodyBg: string; dot: string }
> = {
  navy: {
    border: 'border-[#0B1426]',
    header: 'bg-[#0B1426] text-white border-b-2 border-[#EAB308]',
    divider: 'divide-slate-200',
    bodyBg: 'bg-white',
    dot: 'bg-[#EAB308]',
  },
  emerald: {
    border: 'border-emerald-300',
    header: 'bg-emerald-700 text-white border-b border-emerald-800',
    divider: 'divide-emerald-200/80',
    bodyBg: 'bg-emerald-50',
    dot: 'bg-emerald-500',
  },
  blue: {
    border: 'border-blue-300',
    header: 'bg-[#1E40AF] text-white border-b border-blue-900',
    divider: 'divide-blue-200/80',
    bodyBg: 'bg-blue-50',
    dot: 'bg-blue-500',
  },
  amber: {
    border: 'border-amber-300',
    header: 'bg-amber-700 text-white border-b border-amber-800',
    divider: 'divide-amber-200/80',
    bodyBg: 'bg-amber-50',
    dot: 'bg-amber-500',
  },
  teal: {
    border: 'border-teal-300',
    header: 'bg-teal-700 text-white border-b border-teal-800',
    divider: 'divide-teal-200/80',
    bodyBg: 'bg-teal-50',
    dot: 'bg-teal-500',
  },
  indigo: {
    border: 'border-indigo-300',
    header: 'bg-indigo-700 text-white border-b border-indigo-800',
    divider: 'divide-indigo-200/80',
    bodyBg: 'bg-indigo-50',
    dot: 'bg-indigo-500',
  },
  crimson: {
    border: 'border-red-300',
    header: 'bg-[#B91C1C] text-white border-b border-red-900',
    divider: 'divide-red-200/80',
    bodyBg: 'bg-red-50',
    dot: 'bg-red-500',
  },
  slate: {
    border: 'border-slate-300',
    header: 'bg-slate-700 text-white border-b border-slate-800',
    divider: 'divide-slate-200',
    bodyBg: 'bg-slate-100',
    dot: 'bg-slate-500',
  },
};

const PJBU: OrgNodeData = {
  role: 'PJBU',
  members: ['IKHLAS MAPPATUNRU', 'SUBHAN HASISI'],
  tone: 'navy',
};

const PJK2: OrgNodeData = {
  role: 'PJK2',
  members: ['ANTON HIDAYAT', 'KARIYANTO DP'],
  tone: 'blue',
};

const ADHOC: OrgNodeData = {
  role: 'AD-HOC',
  members: ['MAULANA MUHAMMAD', 'NAPOLIN SIREGAR'],
  tone: 'emerald',
};

const AUDITOR: OrgNodeData = {
  role: 'AUDITOR SMK2',
  members: ['IRHAM F. RAMADHAN', 'NANANG KASIM'],
  tone: 'amber',
};

const BOTTOM_UNITS: OrgNodeData[] = [
  {
    role: 'TEKNISI PENGAWAS K2',
    members: [
      'M. IQBAL SACHJAYA',
      'DODI PURBA',
      'NURHUDA SETA KURNIAWAN',
      'IRFAN ALI',
    ],
    tone: 'teal',
  },
  {
    role: 'ANALIS K2',
    members: [
      'BAGUS ADI PUTRA',
      'PUMA MANGGALA VIRGA A.',
      'LUQMAN HAKIM',
      'ARIE MIFTHAUL RAKMAT',
      'MACHFUD PRIYO',
    ],
    tone: 'indigo',
  },
  {
    role: 'TIM TANGGAP DARURAT K2',
    members: [
      'I WAYAN MARIO P. NURYAWAN',
      'IQBAL NOVIANSYAH',
      'RIZALDY GUNAWAN',
      'MATIUS NATA PAKPAHAN',
      'BAGUS DRAJAT TRIMULYO',
    ],
    tone: 'crimson',
  },
  {
    role: 'ADMINISTRATOR K2',
    members: ['AGAM YUDHI ARIANDA', 'FATHUL RIZAL ARIYANTO'],
    tone: 'slate',
  },
];

const OrgCard: React.FC<{ node: OrgNodeData; className?: string }> = ({ node, className = '' }) => {
  const style = TONE_STYLES[node.tone];
  return (
    <div
      className={`rounded-lg overflow-hidden border shadow-sm transition-shadow hover:shadow-md ${style.border} ${style.bodyBg} ${className}`}
    >
      <div
        className={`px-3 py-2 text-center font-display text-xs font-bold tracking-[0.04em] leading-snug ${style.header}`}
      >
        {node.role}
      </div>
      <ul className={`bg-white divide-y ${style.divider}`}>
        {node.members.map((name) => (
          <li
            key={name}
            className={`px-2.5 py-1.5 text-center text-[11px] font-semibold text-slate-800 tracking-[0.01em] leading-snug ${style.bodyBg}`}
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
};

interface OrgchartDiagramProps {
  companyName: string;
  note?: string;
}

export const OrgchartDiagram: React.FC<OrgchartDiagramProps> = ({ companyName, note }) => {
  return (
    <div className="w-full">
      {/* Diagram Heading */}
      <div className="text-center pb-6 mb-6 border-b border-slate-100">
        <p className="font-display text-sm sm:text-base font-bold text-[#0B1426] uppercase tracking-[0.03em]">
          {companyName}
        </p>
        {note && <p className="mt-1 font-mono text-xs text-slate-500">({note})</p>}
      </div>

      {/* Desktop Hierarchical Chart (lg+) — exact pixel-aligned SVG connectors */}
      <div className="hidden lg:block overflow-x-auto pb-2">
        <div className="w-[920px] mx-auto">
          <div className="relative h-[404px]">
            {/* Crisp orthogonal SVG connector layer */}
            <svg
              viewBox="0 0 920 404"
              className="absolute inset-0 w-full h-full pointer-events-none"
              fill="none"
              aria-hidden="true"
            >
              {/* PJBU right -> AD-HOC top */}
              <polyline points="590,48 800,48 800,130" stroke="#64748B" strokeWidth="1.75" />
              {/* PJK2 right -> AD-HOC left */}
              <line x1="590" y1="176" x2="682" y2="176" stroke="#64748B" strokeWidth="1.75" />
              {/* PJBU bottom -> PJK2 top */}
              <line x1="460" y1="94" x2="460" y2="130" stroke="#64748B" strokeWidth="1.75" />
              {/* PJK2 bottom -> bottom bar */}
              <line x1="460" y1="222" x2="460" y2="380" stroke="#64748B" strokeWidth="1.75" />
              {/* Spine -> AUDITOR SMK2 left */}
              <line x1="460" y1="304" x2="682" y2="304" stroke="#64748B" strokeWidth="1.75" />
              {/* Bottom horizontal distribution bar across 4 columns */}
              <line x1="107.5" y1="380" x2="812.5" y2="380" stroke="#64748B" strokeWidth="1.75" />
              {/* 4 vertical drops */}
              <line x1="107.5" y1="380" x2="107.5" y2="404" stroke="#64748B" strokeWidth="1.75" />
              <line x1="342.5" y1="380" x2="342.5" y2="404" stroke="#64748B" strokeWidth="1.75" />
              <line x1="577.5" y1="380" x2="577.5" y2="404" stroke="#64748B" strokeWidth="1.75" />
              <line x1="812.5" y1="380" x2="812.5" y2="404" stroke="#64748B" strokeWidth="1.75" />
              {/* Subtle junction dots */}
              <circle cx="460" cy="304" r="3" fill="#B45309" />
              <circle cx="460" cy="380" r="3" fill="#0B1426" />
              <circle cx="107.5" cy="380" r="2.5" fill="#0F766E" />
              <circle cx="342.5" cy="380" r="2.5" fill="#3730A3" />
              <circle cx="577.5" cy="380" r="2.5" fill="#B91C1C" />
              <circle cx="812.5" cy="380" r="2.5" fill="#334155" />
            </svg>

            {/* PJBU */}
            <div className="absolute left-[330px] top-0 w-[260px] h-[96px] flex items-center z-10">
              <OrgCard node={PJBU} className="w-full" />
            </div>

            {/* PJK2 */}
            <div className="absolute left-[330px] top-[128px] w-[260px] h-[96px] flex items-center z-10">
              <OrgCard node={PJK2} className="w-full" />
            </div>

            {/* AD-HOC */}
            <div className="absolute left-[680px] top-[128px] w-[240px] h-[96px] flex items-center z-10">
              <OrgCard node={ADHOC} className="w-full" />
            </div>

            {/* AUDITOR SMK2 */}
            <div className="absolute left-[680px] top-[256px] w-[240px] h-[96px] flex items-center z-10">
              <OrgCard node={AUDITOR} className="w-full" />
            </div>
          </div>

          {/* 4 Bottom Operational Units */}
          <div className="grid grid-cols-4 gap-[20px]">
            {BOTTOM_UNITS.map((unit) => (
              <OrgCard key={unit.role} node={unit} className="w-full h-full" />
            ))}
          </div>
        </div>
      </div>

      {/* Tablet & Mobile Structured Layout (< lg) */}
      <div className="lg:hidden space-y-6">
        <div className="flex flex-col items-center">
          <OrgCard node={PJBU} className="w-full max-w-sm" />
          <div className="w-0.5 h-6 bg-slate-400" aria-hidden="true" />
          <OrgCard node={PJK2} className="w-full max-w-sm" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <OrgCard node={ADHOC} />
          <OrgCard node={AUDITOR} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          {BOTTOM_UNITS.map((unit) => (
            <OrgCard key={unit.role} node={unit} />
          ))}
        </div>
      </div>

      {/* Subtle Color Legend */}
      <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-medium text-slate-600">
        {[
          { label: 'Pimpinan (PJBU)', color: 'bg-[#0B1426]' },
          { label: 'Penanggung Jawab K2', color: 'bg-[#1E40AF]' },
          { label: 'Tim Ad-Hoc', color: 'bg-emerald-700' },
          { label: 'Auditor SMK2', color: 'bg-amber-700' },
          { label: 'Teknisi Pengawas', color: 'bg-teal-700' },
          { label: 'Analis K2', color: 'bg-indigo-700' },
          { label: 'Tanggap Darurat', color: 'bg-[#B91C1C]' },
          { label: 'Administrator K2', color: 'bg-slate-700' },
        ].map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className={`w-2.5 h-2.5 rounded-sm ${item.color}`} aria-hidden="true" />
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
