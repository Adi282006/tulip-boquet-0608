import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TulipBouquetEngine } from './tulip/engine';
import { BouquetConfig, DEFAULT_CONFIG } from './tulip/types';
import { CustomizePanel } from './components/CustomizePanel';
import { VsCodePanel } from './components/VsCodePanel';

export default function App() {
  const [config, setConfig] = useState<BouquetConfig>(DEFAULT_CONFIG);
  const [bloomState, setBloomState] = useState<'closed' | 'blooming' | 'open' | 'closing'>('closed');
  const [panelOpen, setPanelOpen] = useState(false);
  const [codeVisible, setCodeVisible] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 900
  );
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [liveEditQueue, setLiveEditQueue] = useState<{ id: number; line: string } | null>(null);
  const liveIdRef = useRef(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TulipBouquetEngine | null>(null);

  const codePanelHeight = codeVisible
    ? Math.round(isMobile ? Math.min(220, viewportHeight * 0.3) : viewportHeight * 0.35)
    : 34;

  // Track viewport size for responsive 35% code panel height
  useEffect(() => {
    const onResize = () => {
      setViewportHeight(window.innerHeight);
      const mobile = window.innerWidth < 640;
      setIsMobile(mobile);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Push live code line into bottom editor
  const queueCodeLine = useCallback((line: string) => {
    liveIdRef.current += 1;
    setLiveEditQueue({ id: liveIdRef.current, line });
  }, []);

  // Initialize Canvas 2D engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new TulipBouquetEngine(canvas, DEFAULT_CONFIG, {
      onBloomStateChange: (nextState) => {
        setBloomState(nextState);
      },
      onFlowerClick: (tulipIndex) => {
        queueCodeLine(`tulips[${tulipIndex}].detachPetals();`);
      },
    });
    engineRef.current = engine;
    engine.start();

    const ro = new ResizeObserver(() => {
      engine.resize();
    });
    if (stageRef.current) {
      ro.observe(stageRef.current);
    }

    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, [queueCodeLine]);

  // Sync config changes instantaneously to the running engine
  useEffect(() => {
    engineRef.current?.updateConfig(config);
  }, [config]);

  const handleConfigChange = useCallback(
    (
      next: BouquetConfig | ((prev: BouquetConfig) => BouquetConfig),
      codeSnippet?: string
    ) => {
      setConfig((prev) => (typeof next === 'function' ? next(prev) : next));
      if (codeSnippet) {
        queueCodeLine(codeSnippet);
      }
    },
    [queueCodeLine]
  );

  const handleBloomClick = () => {
    engineRef.current?.triggerBloom();
    const isOpening = bloomState === 'closed' || bloomState === 'closing';
    queueCodeLine(isOpening ? 'bouquet.bloom();' : 'bouquet.close();');
  };

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
    queueCodeLine('bouquet.resetDefaults();');
  };

  const handleSavePng = () => {
    const dataUrl = engineRef.current?.exportPng();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `tulip-bouquet-${config.theme}.png`;
    link.href = dataUrl;
    link.click();
    queueCodeLine('canvas.exportPNG("tulip-bouquet.png");');
  };

  const isNight = config.theme === 'night';
  const isSunset = config.theme === 'sunset';
  const buttonLabel =
    bloomState === 'open' || bloomState === 'blooming' ? 'Close 🌷' : 'Bloom 🌷';

  return (
    <div
      data-bloom-state={bloomState}
      data-theme={config.theme}
      data-tulip-count={config.tulipCount}
      className="relative h-screen w-screen overflow-hidden select-none"
    >
      {/* Main Interactive Bouquet Stage */}
      <main
        ref={stageRef}
        style={{ bottom: `${codePanelHeight}px` }}
        className="absolute top-0 left-0 right-0 overflow-hidden transition-[bottom] duration-300 ease-out"
      >
        <canvas
          ref={canvasRef}
          data-testid="bouquet-canvas"
          aria-label="Interactive tulip bouquet canvas. Click or tap a tulip to flutter its petals."
          className="block h-full w-full touch-manipulation"
        />

        {/* Subtle editorial wordmark top-left */}
        <header className="pointer-events-none fixed top-4 left-5 z-10 flex flex-col gap-0.5">
          <h1
            className={`font-display text-lg sm:text-xl font-semibold tracking-tight transition-colors ${
              isNight || isSunset ? 'text-white/95' : 'text-stone-800'
            }`}
          >
            Tulip Bouquet
          </h1>
          <p
            className={`text-xs transition-colors ${
              isNight || isSunset ? 'text-white/70' : 'text-stone-500'
            }`}
          >
            Tap any flower to scatter petals
          </p>
        </header>

        {/* Primary Bloom / Close button centered near the bottom of the bouquet scene */}
        <div className="pointer-events-none absolute bottom-4 left-0 right-0 z-10 flex justify-center px-4">
          <button
            type="button"
            onClick={handleBloomClick}
            className={`pointer-events-auto inline-flex items-center justify-center rounded-full px-7 py-2.5 text-sm font-semibold tracking-tight shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 cursor-pointer whitespace-nowrap ${
              isNight
                ? 'bg-white/95 text-slate-900 hover:bg-white'
                : 'bg-white/95 text-stone-900 border border-stone-200/80 hover:bg-white'
            }`}
          >
            {buttonLabel}
          </button>
        </div>
      </main>

      {/* Collapsible Customize Side Panel */}
      <CustomizePanel
        open={panelOpen}
        onToggle={() => setPanelOpen((v) => !v)}
        config={config}
        onChange={handleConfigChange}
        onReset={handleReset}
        onSavePng={handleSavePng}
        codePanelHeight={codePanelHeight}
      />

      {/* VS Code Dark+ Live Code Panel at Bottom */}
      <VsCodePanel
        visible={codeVisible}
        onToggleVisible={() => setCodeVisible((v) => !v)}
        liveEditQueue={liveEditQueue}
        heightPx={codePanelHeight}
      />
    </div>
  );
}
