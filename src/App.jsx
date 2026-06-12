import { useState, useMemo, useCallback } from "react";

// ─── Sizing (everything flows from these two values) ─────────────

const TOKEN_SIZE = 36;
const CUP_SIZE = 44;
const CUP_MIN = 30;
const CUP_GAP = 5;

const TROUGH_PAD_V = 10;
const TROUGH_PAD_H = 6;
const TROUGH_BORDER = 1;
const ALIGN_PAD = TROUGH_PAD_H + TROUGH_BORDER; // horizontal inset so pegs/labels align with cups

// ─── Configuration ───────────────────────────────────────────────

const CELL_COUNT = 9;
const DEFAULT_PEGS = { free: 3, risky: 6, doomed: 9 };
const ABBREVIATION_LENGTH = 4;

// ─── Theme ───────────────────────────────────────────────────────

const THEME = {
  font: "'Palatino Linotype', Palatino, Georgia, serif",
  board: "linear-gradient(160deg, #4A3228 0%, #5C3D2E 40%, #4A3228 100%)",
  trough: "linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.12) 50%, rgba(0,0,0,0.2) 100%)",
  dialog: "linear-gradient(145deg, #5C3D2E, #4A3228)",
  text: "#D7C4A0",
  textMuted: "#C4B08A",
  glass: (opacity) => `rgba(255,255,255,${opacity})`,
  ink: (opacity) => `rgba(0,0,0,${opacity})`,
};

const TOKENS = {
  clear:  { name: "Action",     color: "#A8C8E8", highlight: "#E0F0FF", shadow: "#5A8AAE", dim: "rgba(168,200,232,0.12)" },
  yellow: { name: "Obstacle",   color: "#F0C040", highlight: "#FFF4CC", shadow: "#B8880A", dim: "rgba(240,192,64,0.12)" },
  red:    { name: "Impediment", color: "#D94040", highlight: "#FFB0B0", shadow: "#8B1A1A", dim: "rgba(217,64,64,0.12)" },
  black:  { name: "Injury",    color: "#3A3A3A", highlight: "#6A6A6A", shadow: "#111111", dim: "rgba(58,58,58,0.12)" },
};

const ZONES = {
  free:   { color: "#5CB85C", dim: "rgba(92,184,92,0.12)",  label: "Free" },
  risky:  { color: "#F0AD4E", dim: "rgba(240,173,78,0.12)", label: "Risky" },
  doomed: { color: "#D9534F", dim: "rgba(217,83,79,0.12)",  label: "Doomed" },
};

const PEG_CONFIG = [
  { key: "free",   label: "Free (green)" },
  { key: "risky",  label: "Risky (yellow)" },
  { key: "doomed", label: "Doomed (red)" },
];

const NON_CLEAR_TYPES = Object.keys(TOKENS).filter((t) => t !== "clear");

const POOL_ROWS = [
  { type: "yellow", max: 5 },
  { type: "red",    max: 3 },
  { type: "black",  max: 1 },
];
const POOL_TOTAL = POOL_ROWS.reduce((sum, r) => sum + r.max, 0);

// ─── Shared style fragments ─────────────────────────────────────

const cupSizing = {
  width: CUP_SIZE,
  minWidth: CUP_MIN,
  flexShrink: 1,
  aspectRatio: "1",
};

const buttonBase = {
  border: "none",
  borderRadius: 8,
  cursor: "pointer",
  fontFamily: "inherit",
  color: THEME.text,
};

const sectionLabel = {
  fontSize: 10,
  textTransform: "uppercase",
  letterSpacing: 1.5,
  opacity: 0.5,
  marginBottom: 5,
};

const inputBase = {
  background: THEME.ink(0.3),
  border: `1px solid ${THEME.glass(0.15)}`,
  borderRadius: 8,
  padding: "8px 12px",
  color: THEME.text,
  fontFamily: "inherit",
  outline: "none",
};

// ─── Hooks ───────────────────────────────────────────────────────

function useBoard() {
  const [cells, setCells] = useState(() => Array(CELL_COUNT).fill(null));
  const [pegs, setPegs] = useState(DEFAULT_PEGS);

  const getZone = useCallback(
    (i) => {
      if (i < pegs.free) return "free";
      if (i < pegs.risky) return "risky";
      if (i < pegs.doomed) return "doomed";
      return "beyond";
    },
    [pegs]
  );

  const derived = useMemo(() => {
    const filledCount = cells.filter(Boolean).length;
    const highestFilled = cells.reduce((h, c, i) => (c ? i : h), -1);
    const currentZone = highestFilled < 0 ? "free" : getZone(highestFilled);
    const isBeyond = highestFilled >= pegs.doomed;

    const actionGroups = {};
    cells.forEach((c, i) => {
      if (c?.type === "clear" && c.label) {
        (actionGroups[c.label] ??= []).push(i);
      }
    });
    const actionNames = Object.keys(actionGroups);

    const zoneSpans = [
      { key: "free", start: 0, end: pegs.free },
      { key: "risky", start: pegs.free, end: pegs.risky },
      { key: "doomed", start: pegs.risky, end: pegs.doomed },
    ].filter((z) => z.end > z.start);

    const cups = cells.map((token, i) => ({
      token,
      zone: getZone(i),
      disabled: i >= pegs.doomed,
    }));

    return { filledCount, currentZone, isBeyond, actionGroups, actionNames, zoneSpans, cups };
  }, [cells, pegs, getZone]);

  const placeToken = useCallback((index, type, label) => {
    setCells((prev) => prev.map((c, i) => (i === index ? { type, label: label || null } : c)));
  }, []);

  const removeToken = useCallback((index) => {
    setCells((prev) => prev.map((c, i) => (i === index ? null : c)));
  }, []);

  const endAction = useCallback((name) => {
    setCells((prev) => prev.map((c) => (c?.type === "clear" && c.label === name ? null : c)));
  }, []);

  const clearAll = useCallback(() => setCells(Array(CELL_COUNT).fill(null)), []);

  const updatePeg = useCallback((zone, val) => {
    const v = parseInt(val);
    setPegs((prev) => {
      const next = { ...prev, [zone]: v };
      if (zone === "free") {
        if (next.risky < v) next.risky = v;
        if (next.doomed < next.risky) next.doomed = next.risky;
      } else if (zone === "risky") {
        if (next.free > v) next.free = v;
        if (next.doomed < v) next.doomed = v;
      } else {
        if (next.risky > v) next.risky = v;
        if (next.free > next.risky) next.free = next.risky;
      }
      return next;
    });
  }, []);

  return { pegs, ...derived, placeToken, removeToken, endAction, clearAll, updatePeg };
}

function useModal() {
  const [state, setState] = useState(null);
  const [tokenType, setTokenType] = useState(null);
  const [nameInput, setNameInput] = useState("");

  const openAdd = useCallback((cellIndex) => {
    setState({ mode: "add", cell: cellIndex });
    setTokenType(null);
    setNameInput("");
  }, []);

  const openView = useCallback((cellIndex) => {
    setState({ mode: "view", cell: cellIndex });
  }, []);

  const close = useCallback(() => {
    setState(null);
    setTokenType(null);
    setNameInput("");
  }, []);

  const pickClear = useCallback(() => setTokenType("clear"), []);

  return { state, tokenType, nameInput, setNameInput, openAdd, openView, close, pickClear };
}

const buildFullPool = () =>
  Object.fromEntries(POOL_ROWS.map(({ type, max }) => [type, Array(max).fill(true)]));

function usePersonalPool() {
  const [slots, setSlots] = useState(buildFullPool);

  const toggle = useCallback((type, index) => {
    setSlots((prev) => ({
      ...prev,
      [type]: prev[type].map((v, i) => (i === index ? !v : v)),
    }));
  }, []);

  const refillAll = useCallback(() => setSlots(buildFullPool()), []);

  const totalRemaining = useMemo(
    () => Object.values(slots).flat().filter(Boolean).length,
    [slots]
  );

  return { slots, totalRemaining, totalMax: POOL_TOTAL, toggle, refillAll };
}

// ─── Presentational Components ───────────────────────────────────

function TokenBead({ type, label, size = TOKEN_SIZE }) {
  const t = TOKENS[type];
  const abbr = label ? label.slice(0, ABBREVIATION_LENGTH) : "";
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: `radial-gradient(circle at 38% 32%, ${t.highlight}, ${t.color} 55%, ${t.shadow})`,
        boxShadow: `0 2px 5px ${THEME.ink(0.45)}, inset 0 -2px 3px ${THEME.ink(0.25)}, inset 0 2px 4px ${THEME.glass(0.35)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {abbr && (
        <span
          style={{
            fontSize: Math.max(8, size * 0.24),
            fontWeight: 700,
            color: type === "black" ? "#BBB" : "#2A2A2A",
            lineHeight: 1,
            textAlign: "center",
            overflow: "hidden",
            maxWidth: "80%",
          }}
        >
          {abbr}
        </span>
      )}
    </div>
  );
}

function PegMarker({ zone }) {
  const c = ZONES[zone].color;
  return (
    <div
      style={{
        width: 16,
        height: 16,
        borderRadius: "50%",
        background: `radial-gradient(circle at 38% 32%, ${c}DD, ${c})`,
        boxShadow: `0 1px 3px ${THEME.ink(0.5)}, 0 0 10px ${c}22`,
        border: `1.5px solid ${c}`,
      }}
    />
  );
}

function PegRail({ pegs }) {
  const pegPositions = useMemo(() => {
    const map = {};
    if (pegs.free >= 1) map[pegs.free - 1] = "free";
    if (pegs.risky >= 1) map[pegs.risky - 1] = "risky";
    if (pegs.doomed >= 1) map[pegs.doomed - 1] = "doomed";
    return map;
  }, [pegs]);

  return (
    <div style={{ display: "flex", gap: CUP_GAP, marginBottom: 2, padding: `0 ${ALIGN_PAD}px` }}>
      {Array.from({ length: CELL_COUNT }, (_, i) => (
        <div key={i} style={{ ...cupSizing, display: "flex", justifyContent: "center", height: 22, alignItems: "flex-end" }}>
          {pegPositions[i] && <PegMarker zone={pegPositions[i]} />}
        </div>
      ))}
    </div>
  );
}

function ZoneLabels({ zoneSpans }) {
  const overflow = zoneSpans.length > 0 ? zoneSpans[zoneSpans.length - 1].end : CELL_COUNT;
  return (
    <div style={{ display: "flex", marginBottom: 4, padding: `0 ${ALIGN_PAD}px` }}>
      {zoneSpans.map((z) => (
        <div
          key={z.key}
          style={{
            flex: z.end - z.start,
            textAlign: "center",
            fontSize: 9,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: 2,
            color: ZONES[z.key].color,
            opacity: 0.85,
            padding: "2px 0",
          }}
        >
          {ZONES[z.key].label}
        </div>
      ))}
      {overflow < CELL_COUNT && (
        <div style={{ flex: CELL_COUNT - overflow, textAlign: "center", fontSize: 9, opacity: 0.25, letterSpacing: 1, padding: "2px 0" }}>
          —
        </div>
      )}
    </div>
  );
}

function Cup({ token, tint, disabled, onClick }) {
  const bg = disabled
    ? `radial-gradient(circle at 50% 55%, ${THEME.ink(0.35)}, ${THEME.ink(0.2)})`
    : `radial-gradient(circle at 50% 58%, ${THEME.ink(0.38)} 0%, ${tint || THEME.ink(0.1)} 65%, ${THEME.ink(0.18)} 100%)`;

  return (
    <button
      onClick={disabled ? undefined : onClick}
      style={{
        ...cupSizing,
        borderRadius: "50%",
        border: "none",
        cursor: disabled ? "default" : "pointer",
        background: bg,
        boxShadow: disabled
          ? `inset 0 2px 5px ${THEME.ink(0.3)}`
          : `inset 0 3px 8px ${THEME.ink(0.5)}, inset 0 -1px 2px ${THEME.glass(0.04)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "transform 0.1s ease",
        padding: 0,
        opacity: disabled ? 0.35 : 1,
        fontFamily: "inherit",
      }}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.transform = "scale(1.05)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
    >
      {token ? (
        <TokenBead type={token.type} label={token.label} />
      ) : (
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: THEME.glass(0.06) }} />
      )}
    </button>
  );
}

function Trough({ children }) {
  return (
    <div
      style={{
        display: "flex",
        gap: CUP_GAP,
        padding: `${TROUGH_PAD_V}px ${TROUGH_PAD_H}px`,
        background: THEME.trough,
        borderRadius: 14,
        border: `${TROUGH_BORDER}px solid ${THEME.ink(0.2)}`,
        boxShadow: `inset 0 2px 6px ${THEME.ink(0.3)}`,
      }}
    >
      {children}
    </div>
  );
}

function Panel({ children }) {
  return (
    <div
      style={{
        fontFamily: THEME.font,
        width: "fit-content",
        maxWidth: "100%",
        margin: "0 auto",
        background: THEME.board,
        borderRadius: 18,
        padding: 16,
        boxSizing: "border-box",
        boxShadow: `0 10px 40px ${THEME.ink(0.5)}, inset 0 1px 0 ${THEME.glass(0.06)}, 0 0 0 1px ${THEME.ink(0.3)}`,
        color: THEME.text,
      }}
    >
      {children}
    </div>
  );
}

function ResetButton({ label, enabled, onClick }) {
  return (
    <div style={{ marginTop: 14, textAlign: "center" }}>
      <button
        onClick={enabled ? onClick : undefined}
        style={{
          ...buttonBase,
          padding: "4px 10px",
          fontSize: 11,
          letterSpacing: 1,
          textTransform: "uppercase",
          background: enabled ? THEME.glass(0.08) : "none",
          border: `1px solid ${enabled ? THEME.glass(0.12) : "transparent"}`,
          color: enabled ? THEME.textMuted : THEME.glass(0.15),
          cursor: enabled ? "pointer" : "default",
        }}
      >
        {label}
      </button>
    </div>
  );
}

function CupNumbers({ count }) {
  return (
    <div style={{ display: "flex", gap: CUP_GAP, padding: `3px ${ALIGN_PAD}px 0`, opacity: 0.3 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...cupSizing, textAlign: "center", fontSize: 10 }}>
          {i + 1}
        </div>
      ))}
    </div>
  );
}

function StatusBar({ filledCount, capacity, currentZone, isBeyond }) {
  const zoneColor = isBeyond ? "#E55" : ZONES[currentZone]?.color;
  const zoneBg = isBeyond ? "rgba(200,30,30,0.15)" : ZONES[currentZone]?.dim || "transparent";
  const zoneLabel = isBeyond ? "Beyond Capacity!" : ZONES[currentZone]?.label;
  return (
    <div
      style={{
        marginTop: 14,
        padding: "7px 12px",
        background: zoneBg,
        borderRadius: 8,
        display: "flex",
        alignItems: "center",
        gap: 8,
        border: `1px solid ${zoneColor}22`,
      }}
    >
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: zoneColor, flexShrink: 0 }} />
      <span style={{ fontSize: 13 }}>
        {filledCount} / {capacity} used
        {filledCount > 0 && (
          <>
            {" — "}
            <strong style={{ color: zoneColor }}>{zoneLabel}</strong>
          </>
        )}
      </span>
    </div>
  );
}

function ActionList({ actionGroups, actionNames, onEnd }) {
  if (actionNames.length === 0) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <div style={sectionLabel}>Active Actions</div>
      {actionNames.map((name) => (
        <div
          key={name}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "5px 10px",
            marginBottom: 3,
            background: THEME.glass(0.04),
            borderRadius: 6,
          }}
        >
          <span style={{ fontSize: 13 }}>
            {name} <span style={{ opacity: 0.4 }}>×{actionGroups[name].length}</span>
          </span>
          <button
            onClick={() => onEnd(name)}
            style={{ ...buttonBase, background: THEME.glass(0.08), borderRadius: 4, padding: "3px 10px", color: "#E88", fontSize: 11 }}
          >
            End
          </button>
        </div>
      ))}
    </div>
  );
}

function TokenSummary({ cups }) {
  const counts = useMemo(() => {
    const result = {};
    NON_CLEAR_TYPES.forEach((type) => {
      const count = cups.filter((c) => c.token?.type === type).length;
      if (count > 0) result[type] = count;
    });
    return result;
  }, [cups]);

  const types = Object.keys(counts);
  if (types.length === 0) return null;

  return (
    <div style={{ marginTop: 8, display: "flex", gap: 14, flexWrap: "wrap" }}>
      {types.map((type) => (
        <div key={type} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, opacity: 0.75 }}>
          <TokenBead type={type} size={14} />
          <span>{TOKENS[type].name} ×{counts[type]}</span>
        </div>
      ))}
    </div>
  );
}

function ConfigPanel({ pegs, onUpdate }) {
  return (
    <div
      style={{
        background: THEME.ink(0.25),
        borderRadius: 12,
        padding: 14,
        marginBottom: 14,
        border: `1px solid ${THEME.glass(0.06)}`,
      }}
    >
      {PEG_CONFIG.map(({ key, label }) => (
        <div key={key} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <PegMarker zone={key} />
          <span style={{ flex: 1, fontSize: 13 }}>{label}</span>
          <span style={{ fontSize: 12, opacity: 0.5 }}>ends at</span>
          <select
            value={pegs[key]}
            onChange={(e) => onUpdate(key, e.target.value)}
            style={{ ...inputBase, padding: "4px 8px", borderRadius: 6, fontSize: 14 }}
          >
            {Array.from({ length: CELL_COUNT }, (_, i) => (
              <option key={i} value={i + 1}>{i + 1}</option>
            ))}
          </select>
        </div>
      ))}
      <div style={{ fontSize: 11, opacity: 0.4, marginTop: 6 }}>
        Cells past the red peg are beyond capacity.
      </div>
    </div>
  );
}

// ─── Personal Pool Components ────────────────────────────────────

function PoolRow({ type, slots, onToggle }) {
  return (
    <Trough>
      {slots.map((filled, i) => (
        <Cup key={i} token={filled ? { type } : null} tint={TOKENS[type].dim} onClick={() => onToggle(type, i)} />
      ))}
    </Trough>
  );
}

function PersonalPool() {
  const pool = usePersonalPool();

  return (
    <Panel>
      <h2 style={{ fontSize: 14, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", margin: "0 0 12px", color: THEME.textMuted, textAlign: "center" }}>
        Personal Pool
      </h2>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        {POOL_ROWS.map(({ type }) => (
          <PoolRow key={type} type={type} slots={pool.slots[type]} onToggle={pool.toggle} />
        ))}
      </div>

      <ResetButton label="Refill" enabled={pool.totalRemaining < pool.totalMax} onClick={pool.refillAll} />
    </Panel>
  );
}

// ─── Modal Components ────────────────────────────────────────────

function ModalOverlay({ onClose, children }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: THEME.ink(0.55), display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: THEME.dialog,
          borderRadius: 18,
          padding: 22,
          width: 280,
          maxWidth: "90vw",
          border: `1px solid ${THEME.glass(0.08)}`,
          boxShadow: `0 20px 60px ${THEME.ink(0.6)}`,
          color: THEME.text,
          fontFamily: THEME.font,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function ModalTitle({ children }) {
  return <div style={{ fontSize: 14, fontWeight: 700, textAlign: "center", marginBottom: 16, letterSpacing: 1 }}>{children}</div>;
}

function TokenPicker({ cellIndex, onPickClear, onPlace }) {
  return (
    <>
      <ModalTitle>Cell {cellIndex + 1} — Place Token</ModalTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {Object.entries(TOKENS).map(([type, info]) => (
          <button
            key={type}
            onClick={() => (type === "clear" ? onPickClear() : onPlace(type))}
            style={{
              ...buttonBase,
              background: `linear-gradient(135deg, ${info.color}33, ${info.shadow}33)`,
              border: `1.5px solid ${info.color}66`,
              borderRadius: 12,
              padding: "14px 8px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <TokenBead type={type} size={28} />
            {info.name}
          </button>
        ))}
      </div>
    </>
  );
}

function ActionNamer({ existingNames, nameInput, onNameChange, onConfirm }) {
  const valid = nameInput.trim().length > 0;
  return (
    <>
      <ModalTitle>Name This Action</ModalTitle>
      <input
        autoFocus
        value={nameInput}
        onChange={(e) => onNameChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && valid) onConfirm(nameInput.trim()); }}
        placeholder="e.g. Pick the lock"
        style={{ ...inputBase, width: "100%", boxSizing: "border-box", padding: "10px 12px", fontSize: 14, marginBottom: 10 }}
      />
      {existingNames.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={sectionLabel}>Add to existing</div>
          {existingNames.map((n) => (
            <button
              key={n}
              onClick={() => onConfirm(n)}
              style={{
                ...buttonBase,
                display: "block",
                width: "100%",
                background: THEME.glass(0.05),
                border: `1px solid ${THEME.glass(0.08)}`,
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 13,
                textAlign: "left",
                marginBottom: 4,
              }}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      <button
        disabled={!valid}
        onClick={() => { if (valid) onConfirm(nameInput.trim()); }}
        style={{
          ...buttonBase,
          width: "100%",
          padding: 10,
          fontSize: 14,
          fontWeight: 600,
          background: valid ? "rgba(92,184,92,0.25)" : THEME.glass(0.04),
          border: `1px solid ${valid ? "rgba(92,184,92,0.45)" : THEME.glass(0.08)}`,
          color: valid ? "#A5D6A7" : THEME.glass(0.25),
          cursor: valid ? "pointer" : "default",
        }}
      >
        Place Token
      </button>
    </>
  );
}

function TokenViewer({ token, cellIndex, zone, onRemove }) {
  const zoneColor = ZONES[zone]?.color || "#888";
  const zoneLabel = zone === "beyond" ? "Beyond" : ZONES[zone]?.label;
  return (
    <>
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{ margin: "0 auto 12px", width: 52 }}>
          <TokenBead type={token.type} label={token.label} size={52} />
        </div>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{TOKENS[token.type].name}</div>
        {token.label && <div style={{ fontSize: 16, marginTop: 4, fontStyle: "italic" }}>{token.label}</div>}
        <div style={{ fontSize: 12, opacity: 0.55, marginTop: 4, color: zoneColor }}>
          Cell {cellIndex + 1} — {zoneLabel} zone
        </div>
      </div>
      <button
        onClick={onRemove}
        style={{
          ...buttonBase,
          width: "100%",
          padding: 10,
          fontSize: 14,
          fontWeight: 600,
          background: "rgba(217,83,79,0.18)",
          border: "1px solid rgba(217,83,79,0.35)",
          color: "#E88",
        }}
      >
        Remove Token
      </button>
    </>
  );
}

// ─── Main Component ──────────────────────────────────────────────

function ConcentrationTracker() {
  const board = useBoard();
  const modal = useModal();
  const [showConfig, setShowConfig] = useState(false);

  const handleCellClick = (i) => {
    if (board.cups[i].token) {
      modal.openView(i);
    } else {
      modal.openAdd(i);
    }
  };

  const handlePlace = (type, label) => {
    board.placeToken(modal.state.cell, type, label);
    modal.close();
  };

  const handleRemove = () => {
    board.removeToken(modal.state.cell);
    modal.close();
  };

  const renderModalContent = () => {
    if (!modal.state) return null;
    const { mode, cell } = modal.state;

    if (mode === "add" && !modal.tokenType) {
      return (
        <TokenPicker
          cellIndex={cell}
          onPickClear={modal.pickClear}
          onPlace={(type) => handlePlace(type)}
        />
      );
    }

    if (mode === "add" && modal.tokenType === "clear") {
      return (
        <ActionNamer
          existingNames={board.actionNames}
          nameInput={modal.nameInput}
          onNameChange={modal.setNameInput}
          onConfirm={(name) => handlePlace("clear", name)}
        />
      );
    }

    if (mode === "view" && board.cups[cell].token) {
      return (
        <TokenViewer
          token={board.cups[cell].token}
          cellIndex={cell}
          zone={board.cups[cell].zone}
          onRemove={handleRemove}
        />
      );
    }

    return null;
  };

  return (
    <Panel>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ fontSize: 16, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", margin: 0, color: THEME.textMuted }}>
          Concentration
        </h1>
        <button
          onClick={() => setShowConfig((v) => !v)}
          style={{ ...buttonBase, background: THEME.glass(0.08), border: `1px solid ${THEME.glass(0.12)}`, padding: "5px 12px", color: THEME.textMuted, fontSize: 13 }}
        >
          ⚙ Pegs
        </button>
      </div>

      {showConfig && <ConfigPanel pegs={board.pegs} onUpdate={board.updatePeg} />}

      <PegRail pegs={board.pegs} />
      <ZoneLabels zoneSpans={board.zoneSpans} />
      <Trough>
        {board.cups.map((cup, i) => (
          <Cup key={i} token={cup.token} tint={ZONES[cup.zone]?.dim} disabled={cup.disabled} onClick={() => handleCellClick(i)} />
        ))}
      </Trough>
      <CupNumbers count={CELL_COUNT} />

      <StatusBar
        filledCount={board.filledCount}
        capacity={board.pegs.doomed}
        currentZone={board.currentZone}
        isBeyond={board.isBeyond}
      />

      <ActionList actionGroups={board.actionGroups} actionNames={board.actionNames} onEnd={board.endAction} />
      <TokenSummary cups={board.cups} />

      <ResetButton label="Clear Board" enabled={board.filledCount > 0} onClick={board.clearAll} />

      {modal.state && (
        <ModalOverlay onClose={modal.close}>
          {renderModalContent()}
        </ModalOverlay>
      )}
    </Panel>
  );
}

// ─── App Wrapper ─────────────────────────────────────────────────

export default function GameTracker() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "16px 0" }}>
      <ConcentrationTracker />
      <PersonalPool />
    </div>
  );
}