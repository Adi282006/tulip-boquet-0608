import React from 'react';
import {
  Download,
  RotateCcw,
  Settings,
  Shuffle,
  X,
} from 'lucide-react';
import {
  BUTTERFLY_OPTIONS,
  BouquetConfig,
  BowStyle,
  ButterflyStyle,
  PRESET_PALETTES,
  ThemeMode,
  WrappingStyle,
} from '../tulip/types';

interface CustomizePanelProps {
  open: boolean;
  onToggle: () => void;
  config: BouquetConfig;
  onChange: (
    next: BouquetConfig | ((prev: BouquetConfig) => BouquetConfig),
    codeSnippet?: string
  ) => void;
  onReset: () => void;
  onSavePng: () => void;
  codePanelHeight: number;
}

export const CustomizePanel: React.FC<CustomizePanelProps> = ({
  open,
  onToggle,
  config,
  onChange,
  onReset,
  onSavePng,
  codePanelHeight,
}) => {
  const isNight = config.theme === 'night';

  const updateField = <K extends keyof BouquetConfig>(
    key: K,
    value: BouquetConfig[K],
    codeLine: string
  ) => {
    onChange((prev) => ({ ...prev, [key]: value }), codeLine);
  };

  const applyPalette = (name: string, colors: string[]) => {
    onChange(
      (prev) => {
        const nextColors = Array.from({ length: 15 }, (_, i) => colors[i % colors.length]);
        return {
          ...prev,
          tulipColors: nextColors.slice(0, Math.max(prev.tulipCount, nextColors.length)),
        };
      },
      `tulips.setPalette("${name.toLowerCase()}");`
    );
  };

  const randomizeColors = () => {
    const pool = [
      '#e94e80', '#f48fb1', '#c92a42', '#e04f5f', '#f1c232',
      '#f7d86c', '#f7f2e8', '#8d5cc4', '#a982dc', '#eb7a38', '#f4a261',
    ];
    onChange(
      (prev) => {
        const next = Array.from({ length: Math.max(prev.tulipCount, 15) }, () =>
          pool[Math.floor(Math.random() * pool.length)]
        );
        return { ...prev, tulipColors: next };
      },
      `tulips.randomizeColors();`
    );
  };

  const updateTulipColor = (idx: number, hex: string) => {
    onChange(
      (prev) => {
        const next = [...prev.tulipColors];
        next[idx] = hex;
        return { ...prev, tulipColors: next };
      },
      `tulips[${idx}].color = "${hex}";`
    );
  };

  const surfaceCls = isNight
    ? 'bg-slate-900/88 text-slate-100 border-slate-700/80'
    : 'bg-white/90 text-slate-800 border-stone-200/90';

  const subTextCls = isNight ? 'text-slate-300' : 'text-stone-600';
  const dividerCls = isNight ? 'border-slate-700/70' : 'border-stone-200/80';
  const segWrapCls = isNight ? 'bg-slate-800/90' : 'bg-stone-100';
  const segActiveCls = isNight
    ? 'bg-slate-700 text-white shadow-sm'
    : 'bg-white text-stone-900 shadow-sm';
  const segIdleCls = isNight
    ? 'text-slate-300 hover:text-white'
    : 'text-stone-600 hover:text-stone-900';

  return (
    <>
      {/* Gear toggle trigger in top-right */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={open ? 'Close customization panel' : 'Open customization panel'}
        className={`fixed top-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium backdrop-blur-md transition-all shadow-md hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 cursor-pointer whitespace-nowrap shrink-0 ${
          isNight
            ? 'bg-slate-900/85 border-slate-700 text-slate-100 hover:bg-slate-800'
            : 'bg-white/88 border-stone-200 text-stone-800 hover:bg-white'
        }`}
      >
        {open ? <X className="h-4 w-4" /> : <Settings className="h-4 w-4 text-pink-500" />}
        <span>Customize</span>
      </button>

      {/* Collapsible side drawer */}
      <aside
        aria-label="Customize tulip bouquet"
        aria-hidden={!open}
        style={{ bottom: `${codePanelHeight}px` }}
        className={`fixed top-0 right-0 z-30 w-80 max-w-[92vw] border-l shadow-2xl transition-transform duration-300 ease-out flex flex-col ${surfaceCls} ${
          open ? 'translate-x-0 backdrop-blur-xl' : 'translate-x-full pointer-events-none'
        }`}
      >
        <div className={`px-5 pt-16 pb-3 border-b ${dividerCls}`}>
          <h2 className="text-base font-semibold tracking-tight">Customize Bouquet</h2>
          <p className={`text-xs mt-0.5 ${subTextCls}`}>
            Changes update the canvas and live code instantly
          </p>
        </div>

        <div className="slim-scroll flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          {/* Background theme */}
          <section className="space-y-2">
            <div className="font-medium">Background Theme</div>
            <div className={`grid grid-cols-3 gap-1 rounded-lg p-1 ${segWrapCls}`}>
              {(['day', 'sunset', 'night'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateField('theme', mode, `scene.theme = "${mode}";`)}
                  className={`rounded-md px-2 py-1.5 font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    config.theme === mode ? segActiveCls : segIdleCls
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </section>

          {/* Tulip count & flower size */}
          <section className={`space-y-3 pt-4 border-t ${dividerCls}`}>
            <label className="block space-y-1.5">
              <div className="flex justify-between font-medium">
                <span>Number of Tulips</span>
                <span className="tabular-nums opacity-75">{config.tulipCount}</span>
              </div>
              <input
                type="range"
                min={3}
                max={15}
                step={1}
                value={config.tulipCount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  const nextColors = [...config.tulipColors];
                  while (nextColors.length < val) {
                    nextColors.push(PRESET_PALETTES[nextColors.length % PRESET_PALETTES.length].swatch);
                  }
                  onChange(
                    { ...config, tulipCount: val, tulipColors: nextColors },
                    `bouquet.tulipCount = ${val};`
                  );
                }}
                className="tulip-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between font-medium">
                <span>Flower Size</span>
                <span className="tabular-nums opacity-75">{Math.round(config.flowerSize * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.35}
                step={0.05}
                value={config.flowerSize}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateField('flowerSize', val, `bouquet.flowerSize = ${val.toFixed(2)};`);
                }}
                className="tulip-slider"
              />
            </label>
          </section>

          {/* Tulip color presets, randomize & per-tulip pickers */}
          <section className={`space-y-2.5 pt-4 border-t ${dividerCls}`}>
            <div className="flex items-center justify-between">
              <span className="font-medium">Tulip Colors</span>
              <button
                type="button"
                onClick={randomizeColors}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${segWrapCls} ${segIdleCls}`}
              >
                <Shuffle className="h-3 w-3" />
                <span>Randomize</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {PRESET_PALETTES.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  title={p.name}
                  aria-label={`${p.name} tulip palette`}
                  onClick={() => applyPalette(p.name, p.colors)}
                  className="h-7 rounded-md border border-black/15 shadow-xs transition-transform hover:scale-105 cursor-pointer"
                  style={{ backgroundColor: p.swatch }}
                />
              ))}
            </div>

            <div className="grid grid-cols-5 gap-2 pt-1">
              {Array.from({ length: config.tulipCount }, (_, i) => (
                <label
                  key={i}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                  title={`Tulip ${i + 1} color`}
                >
                  <input
                    type="color"
                    aria-label={`Tulip ${i + 1} color`}
                    value={config.tulipColors[i] ?? '#df4d7b'}
                    onChange={(e) => updateTulipColor(i, e.target.value)}
                    className="h-7 w-full cursor-pointer rounded border border-black/15 bg-transparent p-0"
                  />
                  <span className="text-[10px] tabular-nums opacity-65">#{i + 1}</span>
                </label>
              ))}
            </div>
          </section>

          {/* Ribbon & bow */}
          <section className={`space-y-2.5 pt-4 border-t ${dividerCls}`}>
            <div className="flex items-center justify-between">
              <span className="font-medium">Ribbon Color</span>
              <input
                type="color"
                aria-label="Ribbon color"
                value={config.ribbonColor}
                onChange={(e) =>
                  updateField('ribbonColor', e.target.value, `ribbon.color = "${e.target.value}";`)
                }
                className="h-7 w-12 cursor-pointer rounded border border-black/15 bg-transparent p-0"
              />
            </div>

            <div className="space-y-1">
              <span className={`text-[11px] ${subTextCls}`}>Bow Style</span>
              <div className={`grid grid-cols-3 gap-1 rounded-lg p-1 ${segWrapCls}`}>
                {([
                  ['classic', 'Classic'],
                  ['double', 'Double'],
                  ['simple', 'Knot'],
                ] as Array<[BowStyle, string]>).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updateField('bowStyle', val, `ribbon.style = "${val}";`)}
                    className={`rounded-md px-2 py-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      config.bowStyle === val ? segActiveCls : segIdleCls
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Wrapping paper */}
          <section className={`space-y-2.5 pt-4 border-t ${dividerCls}`}>
            <div className="flex items-center justify-between">
              <span className="font-medium">Wrapping Paper</span>
              <input
                type="color"
                aria-label="Wrapping paper color"
                value={config.wrappingColor}
                onChange={(e) =>
                  updateField('wrappingColor', e.target.value, `wrapping.color = "${e.target.value}";`)
                }
                className="h-7 w-12 cursor-pointer rounded border border-black/15 bg-transparent p-0"
              />
            </div>

            <div className={`grid grid-cols-3 gap-1 rounded-lg p-1 ${segWrapCls}`}>
              {([
                ['cone', 'Cone'],
                ['flat', 'Flat'],
                ['kraft', 'Kraft'],
              ] as Array<[WrappingStyle, string]>).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    onChange((prev) => {
                      const nextWrapColor =
                        val === 'kraft' && prev.wrappingColor.toLowerCase() === '#f8f6f2'
                          ? '#d8b58a'
                          : val !== 'kraft' && prev.wrappingColor.toLowerCase() === '#d8b58a'
                            ? '#f8f6f2'
                            : prev.wrappingColor;
                      return { ...prev, wrappingStyle: val, wrappingColor: nextWrapColor };
                    }, `wrapping.style = "${val}";`);
                  }}
                  className={`rounded-md px-2 py-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    config.wrappingStyle === val ? segActiveCls : segIdleCls
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Butterfly settings */}
          <section className={`space-y-3 pt-4 border-t ${dividerCls}`}>
            <div className="font-medium">Butterfly</div>
            <div className="flex flex-wrap gap-1.5">
              {BUTTERFLY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    updateField(
                      'butterflyStyle',
                      opt.id as ButterflyStyle,
                      `butterfly.style = "${opt.id}";`
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    config.butterflyStyle === opt.id
                      ? 'border-pink-400 bg-pink-500/12'
                      : isNight
                        ? 'border-slate-700 hover:border-slate-500'
                        : 'border-stone-200 hover:border-stone-400'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: opt.primary }}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between font-medium">
                <span>Count</span>
                <span className="tabular-nums opacity-75">{config.butterflyCount}</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={config.butterflyCount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateField('butterflyCount', val, `butterfly.count = ${val};`);
                }}
                className="tulip-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between font-medium">
                <span>Flying Speed</span>
                <span className="tabular-nums opacity-75">{config.butterflySpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={config.butterflySpeed}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateField('butterflySpeed', val, `butterfly.speed = ${val.toFixed(1)};`);
                }}
                className="tulip-slider"
              />
            </label>
          </section>

          {/* Motion & Effects */}
          <section className={`space-y-3 pt-4 border-t ${dividerCls}`}>
            <label className="block space-y-1.5">
              <div className="flex justify-between font-medium">
                <span>Bloom Speed</span>
                <span className="tabular-nums opacity-75">{config.bloomSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.2}
                step={0.1}
                value={config.bloomSpeed}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateField('bloomSpeed', val, `bouquet.bloomSpeed = ${val.toFixed(1)};`);
                }}
                className="tulip-slider"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer py-0.5">
              <span className="font-medium">Petal-Fall Effect</span>
              <input
                type="checkbox"
                checked={config.petalFall}
                onChange={(e) =>
                  updateField('petalFall', e.target.checked, `bouquet.petalFall = ${e.target.checked};`)
                }
                className="h-4 w-4 accent-pink-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer py-0.5">
              <span className="font-medium">Sparkle Effects</span>
              <input
                type="checkbox"
                checked={config.sparkles}
                onChange={(e) =>
                  updateField('sparkles', e.target.checked, `bouquet.sparkles = ${e.target.checked};`)
                }
                className="h-4 w-4 accent-pink-500 cursor-pointer"
              />
            </label>
          </section>
        </div>

        {/* Footer actions */}
        <div className={`px-5 py-3 border-t flex items-center gap-2 ${dividerCls}`}>
          <button
            type="button"
            onClick={onReset}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              isNight
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-stone-200 hover:bg-stone-100'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onSavePng}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-pink-600 px-3 py-2 text-xs font-medium text-white shadow-sm hover:bg-pink-700 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save PNG</span>
          </button>
        </div>
      </aside>
    </>
  );
};
