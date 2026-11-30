import { useEffect, useState, type RefObject } from "react";
import { BALANCE, TOOL_IDS } from "../../features/inkit/config.ts";
import { inkForRound, roundInk, speedCost, type InkItSheet } from "../../features/inkit/engine.ts";

interface InkDebugPanelProps {
    sheet: RefObject<InkItSheet>;
    lastStrokeCost: RefObject<number>;
    round: number;
}

/** Playtest numbers. Only mounted in dev builds with ?debug=1; never part of a production bundle. */
const InkDebugPanel = ({ sheet, lastStrokeCost, round }: InkDebugPanelProps) => {
    const [seconds, setSeconds] = useState(0);

    // The sheet lives in a ref: this tick is what re-reads it.
    useEffect(() => {
        const startedAt = performance.now();
        const timer = window.setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 250);

        return () => window.clearInterval(timer);
    }, []);

    const state = sheet.current;
    const inkSource = round <= BALANCE.inkByRound.length ? "table" : "late";
    const hintInk = state.hint1Used ? BALANCE.hint1.bonusInk : 0;

    return (
        <aside
            data-testid="inkit-debug"
            className="pointer-events-none fixed right-3 bottom-3 z-150 w-56 p-3 rounded-2xl border-2 border-(--ink) bg-(--menu-bg) font-mono text-[11px] leading-relaxed text-(--chip-ink)"
        >
            <div>round {round} · {Math.round(seconds)}s</div>
            <div>ink {state.inkLeft.toFixed(1)} / {state.inkMax.toFixed(0)}</div>
            <div>= {inkForRound(round)} {inkSource} + {hintInk} hint</div>
            <div>next round: {roundInk(round + 1, state.hint1Used)}</div>
            {TOOL_IDS.map((tool) => (
                <div key={tool}>{tool}: {state.spentByTool[tool].toFixed(1)} (×{BALANCE.tools[tool].cost})</div>
            ))}
            <div>last stroke: {lastStrokeCost.current.toFixed(1)}</div>
            <div>speed: {state.speed.toFixed(2)} · penalty ×{speedCost(state.speed, state.input).toFixed(2)}</div>
            <div>input: {state.input}</div>
        </aside>
    );
};

export default InkDebugPanel;
