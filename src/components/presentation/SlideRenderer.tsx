import React from 'react';
import {
  ApprovedSlideVisual,
  DECK_FONTS,
  DECK_THEMES,
  DeckFontId,
  DeckThemeId,
  PresentationSlide,
  sanitizeSvgForDataUri,
  SlideFocusSection,
} from '../../utils/presentationStudio';

interface SlideRendererProps {
  slide: PresentationSlide;
  themeId: DeckThemeId;
  fontId: DeckFontId;
  slideIndex: number;
  totalSlides: number;
  isPresenting?: boolean;
  onFocusSection?: (section: SlideFocusSection) => void;
}

const ChartDataVisual: React.FC<{
  visual: ApprovedSlideVisual;
  accentHex: string;
  headingColor: string;
  mutedColor: string;
  surfaceBg: string;
}> = ({ visual, accentHex, headingColor, mutedColor, surfaceBg }) => {
  try {
    const parsed = JSON.parse(visual.content);
    const series: { label: string; value: number }[] = Array.isArray(parsed?.series)
      ? parsed.series.slice(0, 8)
      : [];
    const maxVal = Math.max(1, ...series.map((s) => Number(s.value) || 0));

    return (
      <div
        className="w-full h-full rounded-lg p-3 flex flex-col justify-between border border-white/10"
        style={{ backgroundColor: surfaceBg }}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold truncate" style={{ color: headingColor }}>
            {String(parsed.title || visual.title)}
          </span>
          <span className="text-[10px] font-mono opacity-80 whitespace-nowrap" style={{ color: mutedColor }}>
            Sandbox Chart
          </span>
        </div>

        <div className="flex-1 flex items-end gap-3 pt-3 pb-1 min-h-[110px]">
          {series.map((item, idx) => {
            const pct = Math.max(8, Math.round(((Number(item.value) || 0) / maxVal) * 100));
            return (
              <div key={`${item.label}-${idx}`} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[11px] font-mono tabular-nums" style={{ color: headingColor }}>
                  {item.value}
                </span>
                <div
                  className="w-full max-w-[44px] rounded-t transition-all duration-300"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: accentHex,
                    opacity: 0.88,
                  }}
                />
                <span className="text-[10px] truncate max-w-full" style={{ color: mutedColor }}>
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  } catch {
    return null;
  }
};

export const SlideRenderer: React.FC<SlideRendererProps> = ({
  slide,
  themeId,
  fontId,
  slideIndex,
  totalSlides,
  isPresenting = false,
  onFocusSection,
}) => {
  const theme = DECK_THEMES[themeId];
  const font = DECK_FONTS[fontId];
  const accent = slide.accentHex || theme.accentHex;

  const transitionCls =
    slide.transition === 'slide'
      ? 'animate-fade-in'
      : slide.transition === 'zoom'
      ? 'animate-fade-in'
      : slide.transition === 'fade'
      ? 'animate-fade-in'
      : '';

  const interactiveWrap = (section: SlideFocusSection) =>
    onFocusSection
      ? {
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            onFocusSection(section);
          },
          role: 'button' as const,
          tabIndex: 0,
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onFocusSection(section);
            }
          },
          title: `Click to inspect ${section} controls`,
        }
      : {};

  const safeSvg =
    slide.visualArtifact?.kind === 'svg' ? sanitizeSvgForDataUri(slide.visualArtifact.content) : null;

  const renderApprovedVisual = () => {
    if (!slide.visualArtifact) return null;
    if (slide.visualArtifact.kind === 'svg' && safeSvg) {
      return (
        <div
          {...interactiveWrap('style')}
          className="rounded-lg border overflow-hidden p-2 flex flex-col items-center justify-center cursor-pointer"
          style={{ borderColor: theme.borderHex, backgroundColor: theme.surfaceBg }}
        >
          <img
            src={`data:image/svg+xml;utf8,${encodeURIComponent(safeSvg)}`}
            alt={slide.visualArtifact.title}
            className="max-h-44 w-auto object-contain"
          />
          <div className="mt-1.5 text-[10px] font-mono" style={{ color: theme.mutedColor }}>
            {slide.visualArtifact.title} · Sandbox Approved
          </div>
        </div>
      );
    }
    if (slide.visualArtifact.kind === 'chart-data') {
      return (
        <div {...interactiveWrap('style')} className="cursor-pointer h-full">
          <ChartDataVisual
            visual={slide.visualArtifact}
            accentHex={accent}
            headingColor={theme.headingColor}
            mutedColor={theme.mutedColor}
            surfaceBg={theme.surfaceBg}
          />
        </div>
      );
    }
    return null;
  };

  return (
    <div
      key={slide.id}
      className={`w-full aspect-video rounded-xl border shadow-2xl overflow-hidden flex flex-col justify-between p-6 sm:p-8 select-none ${transitionCls}`}
      style={{
        backgroundColor: theme.canvasBg,
        borderColor: theme.borderHex,
        fontFamily: font.bodyFamily,
        maxHeight: isPresenting ? '82vh' : '100%',
      }}
    >
      {/* Top Kicker & Slide Index */}
      <div className="flex items-center justify-between gap-4">
        <span
          {...interactiveWrap('content')}
          className="text-xs font-semibold tracking-wider uppercase cursor-pointer"
          style={{ color: accent }}
        >
          {slide.kicker || 'Presentation'}
        </span>
        <span
          {...interactiveWrap('motion')}
          className="text-xs font-mono tabular-nums cursor-pointer"
          style={{ color: theme.mutedColor }}
        >
          {String(slideIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
        </span>
      </div>

      {/* Main Slide Body by Layout */}
      <div className="flex-1 flex flex-col justify-center min-h-0 py-3">
        {slide.layout === 'title-hero' && (
          <div className="max-w-3xl space-y-4">
            <h2
              {...interactiveWrap('content')}
              className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight cursor-pointer"
              style={{ color: theme.headingColor, fontFamily: font.headingFamily, textWrap: 'balance' }}
            >
              {slide.title}
            </h2>
            <p
              {...interactiveWrap('content')}
              className="text-sm sm:text-base leading-relaxed max-w-2xl cursor-pointer"
              style={{ color: theme.bodyColor }}
            >
              {slide.narrative}
            </p>
            {slide.bullets.length > 0 && (
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {slide.bullets.slice(0, 3).map((b, idx) => (
                  <div
                    key={idx}
                    {...interactiveWrap('content')}
                    className="rounded-lg border p-3 text-xs leading-relaxed cursor-pointer"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      borderColor: theme.borderHex,
                      color: theme.bodyColor,
                    }}
                  >
                    {b}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {slide.layout === 'two-column' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center min-h-0">
            <div className="md:col-span-6 space-y-3">
              <h2
                {...interactiveWrap('content')}
                className="text-xl sm:text-3xl font-bold tracking-tight leading-snug cursor-pointer"
                style={{ color: theme.headingColor, fontFamily: font.headingFamily }}
              >
                {slide.title}
              </h2>
              <p
                {...interactiveWrap('content')}
                className="text-xs sm:text-sm leading-relaxed cursor-pointer"
                style={{ color: theme.bodyColor }}
              >
                {slide.narrative}
              </p>
            </div>
            <div className="md:col-span-6 space-y-2.5">
              {slide.visualArtifact ? (
                renderApprovedVisual()
              ) : (
                <ul className="space-y-2">
                  {slide.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      {...interactiveWrap('content')}
                      className="rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm leading-snug cursor-pointer flex items-start gap-2.5"
                      style={{
                        backgroundColor: theme.surfaceBg,
                        borderColor: theme.borderHex,
                        color: theme.bodyColor,
                      }}
                    >
                      <span className="font-mono text-xs shrink-0" style={{ color: accent }}>
                        0{idx + 1}.
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {slide.layout === 'metrics-grid' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h2
                {...interactiveWrap('content')}
                className="text-xl sm:text-2xl font-bold tracking-tight cursor-pointer"
                style={{ color: theme.headingColor, fontFamily: font.headingFamily }}
              >
                {slide.title}
              </h2>
              <p
                {...interactiveWrap('content')}
                className="text-xs sm:text-sm cursor-pointer"
                style={{ color: theme.bodyColor }}
              >
                {slide.narrative}
              </p>
            </div>

            {slide.metrics && slide.metrics.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {slide.metrics.map((m, idx) => (
                  <div
                    key={idx}
                    {...interactiveWrap('content')}
                    className="rounded-lg border p-3.5 cursor-pointer"
                    style={{ backgroundColor: theme.surfaceBg, borderColor: theme.borderHex }}
                  >
                    <div className="text-[11px]" style={{ color: theme.mutedColor }}>
                      {m.label}
                    </div>
                    <div
                      className="text-lg sm:text-xl font-bold font-mono tabular-nums mt-1"
                      style={{ color: theme.headingColor }}
                    >
                      {m.value}
                    </div>
                    {m.delta && (
                      <div className="text-[11px] font-mono mt-0.5" style={{ color: accent }}>
                        {m.delta}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {slide.visualArtifact && renderApprovedVisual()}
          </div>
        )}

        {slide.layout === 'visual-focus' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            <div className="md:col-span-5 flex flex-col justify-center space-y-2.5">
              <h2
                {...interactiveWrap('content')}
                className="text-xl sm:text-2xl font-bold tracking-tight cursor-pointer"
                style={{ color: theme.headingColor, fontFamily: font.headingFamily }}
              >
                {slide.title}
              </h2>
              <p
                {...interactiveWrap('content')}
                className="text-xs sm:text-sm leading-relaxed cursor-pointer"
                style={{ color: theme.bodyColor }}
              >
                {slide.narrative}
              </p>
              <ul className="space-y-1.5 pt-1">
                {slide.bullets.slice(0, 3).map((b, i) => (
                  <li key={i} className="text-xs" style={{ color: theme.mutedColor }}>
                    • {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-7 flex items-center justify-center">
              {slide.visualArtifact ? (
                <div className="w-full">{renderApprovedVisual()}</div>
              ) : (
                <div
                  {...interactiveWrap('style')}
                  className="w-full h-44 rounded-lg border border-dashed flex flex-col items-center justify-center p-4 text-center cursor-pointer"
                  style={{ borderColor: theme.borderHex, backgroundColor: theme.surfaceBg }}
                >
                  <span className="text-xs font-medium" style={{ color: theme.headingColor }}>
                    Visual Artifact Slot
                  </span>
                  <span className="text-[11px] mt-1 max-w-xs" style={{ color: theme.mutedColor }}>
                    Run a script in the Sandbox Host and click &ldquo;Attach to Slide&rdquo; to display a verified chart here.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {slide.layout === 'closing' && (
          <div className="max-w-2xl mx-auto text-center space-y-4">
            <h2
              {...interactiveWrap('content')}
              className="text-2xl sm:text-3xl font-bold tracking-tight cursor-pointer"
              style={{ color: theme.headingColor, fontFamily: font.headingFamily, textWrap: 'balance' }}
            >
              {slide.title}
            </h2>
            <p
              {...interactiveWrap('content')}
              className="text-xs sm:text-sm leading-relaxed cursor-pointer"
              style={{ color: theme.bodyColor }}
            >
              {slide.narrative}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {slide.bullets.map((b, i) => (
                <div
                  key={i}
                  {...interactiveWrap('content')}
                  className="rounded-lg border px-3 py-1.5 text-xs cursor-pointer"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    borderColor: theme.borderHex,
                    color: theme.bodyColor,
                  }}
                >
                  {b}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Strip */}
      <div
        className="flex items-center justify-between text-[11px] pt-2 border-t"
        style={{ borderColor: theme.borderHex, color: theme.mutedColor }}
      >
        <span>Transition: {slide.transition}</span>
        <span>Layout: {slide.layout}</span>
      </div>
    </div>
  );
};
