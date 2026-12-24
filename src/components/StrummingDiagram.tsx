import type { StrummingPattern } from '../lib/strummingPatterns';

interface StrummingDiagramProps {
  pattern: StrummingPattern;
  activeStepIndex?: number | null;
}

function actionGlyph(action: string): { symbol: string; sub: string } {
  switch (action) {
    case 'D':
      return { symbol: '↓', sub: 'quạt xuống' };
    case 'U':
      return { symbol: '↑', sub: 'quạt lên' };
    case 'B':
      return { symbol: '●', sub: 'bass' };
    case 'P':
      return { symbol: '♪', sub: 'tỉa/chập' };
    case 'X':
      return { symbol: '×', sub: 'chặn' };
    default:
      return { symbol: '·', sub: 'nghỉ' };
  }
}

export function StrummingDiagram({ pattern, activeStepIndex = null }: StrummingDiagramProps) {
  const renderSteps = (barNum?: number) => {
    const steps = barNum ? pattern.steps.filter((s) => s.bar === barNum) : pattern.steps;
    return (
      <div className="strum-strip">
        {steps.map((step, i) => {
          const g = actionGlyph(step.action);
          const isActive =
            activeStepIndex !== null &&
            (barNum === 2 ? activeStepIndex === i : activeStepIndex === i);
          return (
            <div
              key={`${barNum || 1}-${i}`}
              className={`strum-slot${step.accent ? ' accent' : ''}${isActive ? ' active' : ''}`}
            >
              <div className="strum-label">{step.label}</div>
              <div className="strum-arrow">{g.symbol}</div>
              <div className="strum-sub">{g.sub}</div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div>
      <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
        Nhịp <strong>{pattern.meter}</strong> — {pattern.description}
      </div>
      {pattern.barsInPattern === 2 ? (
        <>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-soft)' }}>Ô 1</div>
          {renderSteps(1)}
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-soft)' }}>Ô 2</div>
          {renderSteps(2)}
        </>
      ) : (
        renderSteps()
      )}
    </div>
  );
}
