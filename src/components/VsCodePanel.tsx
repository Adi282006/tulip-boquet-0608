import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  CODE_FILES,
  VSCODE_TOKEN_COLOR,
  tokenizeCodeLine,
} from '../tulip/codeSnippets';
import { CodeTab, TypingSpeed } from '../tulip/types';

interface VsCodePanelProps {
  visible: boolean;
  onToggleVisible: () => void;
  liveEditQueue: { id: number; line: string } | null;
  heightPx: number;
}

const SPEED_DELAY: Record<TypingSpeed, number> = {
  slow: 54,
  normal: 24,
  fast: 7,
};

export const VsCodePanel: React.FC<VsCodePanelProps> = ({
  visible,
  onToggleVisible,
  liveEditQueue,
  heightPx,
}) => {
  const [activeTab, setActiveTab] = useState<CodeTab>('script.js');
  const [speed, setSpeed] = useState<TypingSpeed>('normal');
  const [baseText, setBaseText] = useState<string>(CODE_FILES['script.js'].content);
  const [typedLength, setTypedLength] = useState<number>(0);
  const [replayNonce, setReplayNonce] = useState(0);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastLiveIdRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  // Switch tabs resets editor source and replays human-paced typing
  const handleTabClick = (tab: CodeTab) => {
    setActiveTab(tab);
    setBaseText(CODE_FILES[tab].content);
    setTypedLength(0);
    setReplayNonce((n) => n + 1);
  };

  const handleReplay = () => {
    setBaseText(CODE_FILES[activeTab].content);
    setTypedLength(0);
    setReplayNonce((n) => n + 1);
  };

  // Append matching live code line whenever Customize panel updates an option
  useEffect(() => {
    if (!liveEditQueue || liveEditQueue.id === lastLiveIdRef.current) return;
    lastLiveIdRef.current = liveEditQueue.id;

    setActiveTab('script.js');
    setBaseText((prev) => {
      const current = prev.includes('// Live customization') || prev === CODE_FILES['script.js'].content
        ? prev
        : CODE_FILES['script.js'].content;
      const prefix = current.includes('// Live customization')
        ? current
        : `${current}\n\n// Live customization`;
      setTypedLength(prefix.length + 1);
      return `${prefix}\n${liveEditQueue.line}`;
    });
  }, [liveEditQueue]);

  // Human-paced character-by-character typing effect with tiny natural pauses
  useEffect(() => {
    if (!visible) return;
    if (typedLength >= baseText.length) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setTypedLength(baseText.length);
      return;
    }

    const ch = baseText[typedLength];
    const baseDelay = SPEED_DELAY[speed];
    const pause =
      ch === '\n'
        ? baseDelay * 4.5
        : ch === ';' || ch === '{' || ch === '}'
          ? baseDelay * 2.8
          : baseDelay * (0.65 + Math.random() * 0.9);

    timerRef.current = window.setTimeout(() => {
      setTypedLength((len) => Math.min(len + 1, baseText.length));
    }, pause);

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, [typedLength, baseText, speed, visible, replayNonce]);

  const displayedText = baseText.slice(0, typedLength);
  const lines = useMemo(() => displayedText.split('\n'), [displayedText]);
  const allLinesForMinimap = useMemo(() => baseText.split('\n'), [baseText]);

  const cursorLine = lines.length;
  const cursorCol = (lines[lines.length - 1]?.length ?? 0) + 1;

  // Auto-scroll editor smoothly to active typing line
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !visible) return;
    el.scrollTop = el.scrollHeight;
  }, [lines.length, visible]);

  const languageLabel = CODE_FILES[activeTab].language;

  return (
    <section
      aria-label="Live code editor panel"
      data-testid="vscode-panel"
      style={{ height: visible ? `${heightPx}px` : '34px' }}
      className="fixed bottom-0 left-0 right-0 z-20 flex flex-col bg-[#1e1e1e] text-[#d4d4d4] border-t border-[#333333] transition-[height] duration-300 ease-out select-text"
    >
      {/* Top tab bar & editor controls */}
      <div className="flex h-[34px] shrink-0 items-center justify-between bg-[#252526] border-b border-[#1b1b1c] pr-2 overflow-hidden">
        <div role="tablist" aria-label="Source files" className="flex h-full items-center overflow-x-auto">
          {(['index.html', 'style.css', 'script.js'] as CodeTab[]).map((tab) => {
            const active = activeTab === tab;
            const dotColor =
              tab === 'index.html'
                ? '#e37933'
                : tab === 'style.css'
                  ? '#519aba'
                  : '#cbcb41';
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleTabClick(tab)}
                className={`inline-flex h-full items-center gap-2 px-3.5 text-xs border-r border-[#1b1b1c] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1e1e1e] text-white border-t-2 border-t-[#007acc]'
                    : 'bg-[#2d2d2d] text-[#969696] hover:bg-[#2a2d2e] hover:text-[#cccccc]'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: dotColor }}
                  aria-hidden="true"
                />
                <span>{tab}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pl-2">
          <div className="hidden sm:flex items-center rounded bg-[#1e1e1e] p-0.5 text-[11px]">
            {(['slow', 'normal', 'fast'] as TypingSpeed[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`rounded px-2 py-0.5 capitalize cursor-pointer transition-colors ${
                  speed === s
                    ? 'bg-[#007acc] text-white'
                    : 'text-[#a0a0a0] hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay typing animation"
            title="Replay"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#cccccc] hover:bg-[#37373d] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Replay</span>
          </button>

          <button
            type="button"
            onClick={onToggleVisible}
            aria-label={visible ? 'Hide code panel' : 'Show code panel'}
            title={visible ? 'Hide panel' : 'Show panel'}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#cccccc] hover:bg-[#37373d] transition-colors cursor-pointer whitespace-nowrap"
          >
            {visible ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{visible ? 'Hide' : 'Code'}</span>
          </button>
        </div>
      </div>

      {/* Main editor body: line numbers + highlighted typing code + minimap */}
      {visible && (
        <div className="relative flex flex-1 min-h-0 overflow-hidden bg-[#1e1e1e]">
          <div
            ref={scrollRef}
            className="slim-scroll flex-1 overflow-y-auto py-2.5 pr-4 font-code text-[12.5px] leading-[1.55]"
          >
            {lines.map((line, i) => {
              const tokens = tokenizeCodeLine(line, activeTab);
              const isLast = i === lines.length - 1;
              return (
                <div
                  key={i}
                  className={`flex min-w-0 ${isLast ? 'bg-[#2a2d2e]/45' : ''}`}
                >
                  <span className="w-11 shrink-0 select-none pr-3 text-right tabular-nums text-[#858585]">
                    {i + 1}
                  </span>
                  <div className="whitespace-pre break-words min-w-0 flex-1">
                    {tokens.map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{ color: VSCODE_TOKEN_COLOR[tok.kind] }}
                      >
                        {tok.text}
                      </span>
                    ))}
                    {isLast && <span className="vscode-cursor" aria-hidden="true" />}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Minimap-like overview strip on the right */}
          <div
            aria-hidden="true"
            className="hidden md:flex w-20 shrink-0 flex-col gap-[3px] overflow-hidden border-l border-[#2b2b2b] bg-[#1e1e1e]/90 px-2 py-3 select-none"
          >
            {allLinesForMinimap.slice(0, 56).map((mLine, idx) => {
              const isActive = idx < lines.length;
              const trimmed = mLine.trim();
              const widthPct = Math.min(100, Math.max(12, trimmed.length * 1.9));
              const barColor = trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('<!--')
                ? '#6a9955'
                : trimmed.includes('"') || trimmed.includes("'")
                  ? '#ce9178'
                  : trimmed.includes('function') || trimmed.includes('const')
                    ? '#569cd6'
                    : '#9cdcfe';
              return (
                <div
                  key={idx}
                  className="h-[2.5px] rounded-full transition-opacity"
                  style={{
                    width: trimmed ? `${widthPct}%` : '0%',
                    backgroundColor: barColor,
                    opacity: isActive ? 0.52 : 0.16,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Classic VS Code blue status bar */}
      {visible && (
        <div className="flex h-[22px] shrink-0 items-center justify-between bg-[#007acc] px-3 text-[11px] text-white select-none">
          <div className="flex items-center gap-3 tabular-nums">
            <span>
              Ln {cursorLine}, Col {cursorCol}
            </span>
            <span className="hidden sm:inline opacity-90">Spaces: 2</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">UTF-8</span>
            <span>{languageLabel}</span>
            <span className="hidden sm:inline">Prettier</span>
          </div>
        </div>
      )}
    </section>
  );
};
