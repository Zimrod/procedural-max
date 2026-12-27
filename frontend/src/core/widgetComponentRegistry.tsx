'use client';

import React from 'react';
import { WidgetType } from './widgetRegistry';

// Existing Rig Imports
import { TextRig } from '../graphics/TextRig';
import { TitleCardRig } from '../graphics/TitleCardRig';
import { TypewriterRig } from '../graphics/TypewriterRig';

// Newly Integrated Rig Imports
import { TerminalTypingTextRig } from '../graphics/TerminalTypingTextRig';
import { TextAnimationsWordHighlight } from '../graphics/TextAnimationsWordHighlight';
import { SvgDrawInTextRig } from '../graphics/SvgDrawInTextRig';
import { SlidingWordMaskRig } from '../graphics/SlidingWordMaskRig';
import { SequentialElasticTextRig } from '../graphics/SequentialElasticTextRig';
import { BulletPointsRig } from '../graphics/BulletPointsRig';
import { GeometricQuoteRig } from '../graphics/GeometricQuoteRig';
import { GridPrinciplesRig } from '../graphics/GridPrinciplesRig';
import { GlassPhone3D } from '../graphics/GlassPhone3D';

// Chart Rig Imports
import { BarChartRig } from '../graphics/BarChartRig';
import { LineChartRig } from '../graphics/LineChartRig';
import { DonutChartRig } from '../graphics/DonutChartRig';
import { PieChartRig } from '../graphics/PieChartRig';
import { MultiLineChartRig } from '../graphics/MultiLineChartRig';

// Geography Rigs
import { CountryDropPinRig } from '../graphics/CountryDropPinRig';
import { CountryFocusRig } from '../graphics/CountryFocusRig';
import { CountryRouteRig } from '../graphics/CountryRouteRig';
import { PalletRig } from '../graphics/PalletRig';
import { OilDrumRig } from '../graphics/OilDrumRig';
import { Forklift } from '../graphics/ForkliftRig';

export const DiagnosticFallbackRig: React.FC<{ widget: string }> = ({ widget }) => (
  <div
    style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#1a0505',
      border: '4px dashed #ff4444',
      color: '#ff8888',
      fontFamily: 'monospace',
    }}
  >
    <h1 style={{ fontSize: 42 }}>RENDER FAILURE</h1>
    <p style={{ fontSize: 20 }}>Widget Missing: {widget}</p>
  </div>
);

const componentMapping: Record<WidgetType, React.ComponentType<any>> = {
  BAR_CHART: BarChartRig,
  LINE_CHART: LineChartRig,
  DONUT_CHART: DonutChartRig,
  PIE_CHART: PieChartRig,
  MULTI_LINE_CHART: MultiLineChartRig,
  TITLE_CARD: TitleCardRig,
  TYPEWRITER: TypewriterRig,
  TEXT: TextRig,
  TERMINAL_TYPING_TEXT: TerminalTypingTextRig,
  TEXT_ANIMATIONS_WORD_HIGHLIGHT: TextAnimationsWordHighlight,
  SVG_DRAW_IN_TEXT: SvgDrawInTextRig,
  SLIDING_WORD_MASK: SlidingWordMaskRig,
  SEQUENTIAL_ELASTIC_TEXT: SequentialElasticTextRig,
  BULLET_POINTS: BulletPointsRig,
  GEOMETRIC_QUOTE: GeometricQuoteRig,
  GRID_PRINCIPLES: GridPrinciplesRig,
  GLASS_PHONE_3D: GlassPhone3D,
  COUNTRY_DROP_PIN: CountryDropPinRig,
  COUNTRY_FOCUS: CountryFocusRig,
  COUNTRY_ROUTE: CountryRouteRig,
  PALLET: PalletRig,
  OIL_DRUM: OilDrumRig,
  FORKLIFT: Forklift,
};

export function getWidgetComponent(widgetType: string): React.ComponentType<any> {
  const normalized = typeof widgetType === 'string' ? widgetType.toUpperCase() as WidgetType : '' as WidgetType;
  return componentMapping[normalized] || (() => <DiagnosticFallbackRig widget={widgetType} />);
}
