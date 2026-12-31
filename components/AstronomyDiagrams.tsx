import { ArrowLeft, ArrowRight } from "lucide-react";
import { GraphicGlyph } from "./GraphicGlyph";

const crossings = [
  { expected: 10, shift: 0 },
  { expected: 30, shift: 7 },
  { expected: 50, shift: 0 },
  { expected: 70, shift: -7 },
  { expected: 90, shift: 0 },
] as const;

export function Transit({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div className="cover-transit-timing">
        {["Earlier", "Expected", "Later"].map((label) => <span key={label}>{label}</span>)}
      </div>
    );
  }
  return (
    <div className="transit-scene">
      <div className="transit-track">
        <span className="transit-label">Expected crossing</span>
        <span className="transit-origin" />
        <span className="orbit-marker orbit-marker-early"><i /><b /></span>
        <span className="orbit-marker orbit-marker-late"><b /><i /></span>
        <span className="transit-early">Earlier</span>
        <span className="transit-late">Later</span>
      </div>
      <div className="scene-key"><span /><b>Planet</b> <i /><b>Moon</b></div>
    </div>
  );
}

function ArrivalTrack({ injected }: { injected: boolean }) {
  return (
    <div className="arrival-figure">
      <div className="arrival-track" data-track={injected ? "shifted" : "original"}>
        {crossings.map(({ expected, shift }) => {
          const offset = injected ? shift : 0;
          const Arrow = offset > 0 ? ArrowRight : ArrowLeft;
          return (
            <i className="arrival-mark" data-shifted={offset !== 0 || undefined}
              key={expected} style={{ left: `${expected + offset}%` }}>
              {offset !== 0 && <Arrow size={14} />}
            </i>
          );
        })}
      </div>
      <strong>{injected ? "Inject shifts" : "Simulate transits"}</strong>
    </div>
  );
}

export function TransitMethod() {
  return (
    <div className="transit-method">
      <ArrivalTrack injected={false} />
      <ArrowRight className="arrival-arrow" size={17} />
      <ArrivalTrack injected />
      <div className="arrival-fits">
        <span>Equal weights</span>
        <span>Precision weights</span>
      </div>
    </div>
  );
}

export function TransitWeights() {
  return (
    <div className="uncertainty-diagram">
      <div className="uncertainty-ruler">
        <div className="uncertainty-band uncertainty-narrow"><i /></div>
        <div className="uncertainty-band uncertainty-wide"><i /></div>
      </div>
      <div className="uncertainty-labels"><strong>More weight</strong><strong>Less weight</strong></div>
    </div>
  );
}

export function TransitLimits() {
  return (
    <div className="transit-limits">
      <div className="candidate-causes">
        <div><GraphicGlyph kind="orbit" /><strong>Moon</strong></div>
        <span className="cause-or">or</span>
        <div><span className="second-orbit"><GraphicGlyph kind="orbit" /></span><strong>Other planet</strong></div>
      </div>
      <span className="cause-connector"><ArrowRight size={21} /></span>
      <div className="effect-timing">
        <div className="effect-track"><i /><b /></div>
        <strong>Timing shift</strong>
      </div>
    </div>
  );
}
