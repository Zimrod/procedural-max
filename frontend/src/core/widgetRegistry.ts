import type {
  WidgetCategory as TaxonomyWidgetCategory,
  WidgetIntent,
  WidgetType as TaxonomyWidgetType,
} from './taxonomy/widgetTaxonomy';

export type WidgetCategory = TaxonomyWidgetCategory;
export type WidgetType = TaxonomyWidgetType;

export type WidgetKeyframeField = {
  key: string;
  label: string;
  kind: 'number' | 'range' | 'palette';
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  sourceKey?: string;
};

export type WidgetKeyframeCapability = {
  key: string;
  tab: 'properties' | 'colors';
  label: string;
  description?: string;
  showSeconds?: boolean;
  fields: WidgetKeyframeField[];
};

export type WidgetParentingCapability = {
  parentIdKey: string;
  parentModeKey: string;
  parentKeyframesKey: string;
};

export type WidgetTransformCapability = {
  keyframesKey: string;
  baseProps?: Partial<Record<'x' | 'y' | 'scaleX' | 'scaleY' | 'rotateDeg' | 'opacity' | 'scale', string>>;
  keyframeProps?: Partial<Record<'x' | 'y' | 'scaleX' | 'scaleY' | 'rotateDeg' | 'opacity', string>>;
  positionMode?: 'pixels' | 'percent';
  applyMode?: 'rig' | 'wrapper';
  defaults?: Partial<{ x: number; y: number; scaleX: number; scaleY: number; rotateDeg: number; opacity: number }>;
};

export type WidgetAnimationCapabilities = {
  /** Every registered widget receives the same animation capability contract. */
  keyframes: WidgetKeyframeCapability[];
  transform: WidgetTransformCapability;
  parenting: WidgetParentingCapability;
  hiddenPropertyKeys?: string[];
};

export type WidgetRegistryEntry = {
  category: WidgetCategory;
  isSubmission?: boolean;
  author?: string;
  description?: string;
  intents: WidgetIntent[];
  purpose: string;
  bestFor: string[];
  avoidFor?: string[];
  previewFileName?: string;
  defaultProps: Record<string, any>;
  editorFields: WidgetEditorField[];
  animation?: WidgetAnimationCapabilities;
  buildFallbackProps: (params: {
    shortSummary: string;
    extractedData?: Record<string, any>;
    durationFrames: number;
    text: string;
    seed?: number;
  }) => Record<string, any>;
};

export type WidgetEditorField = {
  key: string;
  label: string;
  kind: "text" | "number" | "range" | "color" | "boolean" | "json" | "array" | "select";
  options?: string[];
  defaultValue?: any;
  min?: number;
  max?: number;
  step?: number;
};

const field = (
  key: string,
  label: string,
  kind: WidgetEditorField["kind"],
  options?: string[],
  defaultValue?: any,
  min?: number,
  max?: number,
  step?: number
): WidgetEditorField => ({
  key,
  label,
  kind,
  options,
  defaultValue,
  min,
  max,
  step,
});

// Keep newly-added charts renderable before the user supplies real data.
// These shapes mirror the props consumed by the chart rigs.
const PLACEHOLDER_CATEGORY_DATA = {
  labels: ['Q1', 'Q2', 'Q3', 'Q4'],
  values: [42, 68, 55, 84],
};

const PLACEHOLDER_DISTRIBUTION_DATA = {
  labels: ['Product', 'Service', 'Other'],
  values: [45, 30, 25],
};

const PLACEHOLDER_MULTI_SERIES_DATA = {
  labels: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [
    { name: 'Revenue', values: [42, 68, 55, 84] },
    { name: 'Costs', values: [30, 44, 39, 52] },
  ],
};

export const AVAILABLE_COUNTRIES = ['zimbabwe', 'botswana', 'mali', 'kenya', 'zambia'];

export const widgetRegistry: Partial<Record<WidgetType, WidgetRegistryEntry>> = {
  BAR_CHART: {
    category: 'DATA_REPORTING',
    intents: ['SINGLE_METRIC', 'COMPETITIVE_VERSUS', 'MATRIX_DISTRIBUTION'],
    purpose: 'Display comparative categorical numerical data using animated vertical bars.',
    bestFor: ['product comparison', 'monthly revenue', 'categorical benchmarks'],
    avoidFor: ['text heavy narration'],
    previewFileName: 'bar_chart.mp4',
    defaultProps: { data: PLACEHOLDER_CATEGORY_DATA, barColorKeyframes: [], barTransformKeyframes: [], transformKeyframes: [], parentId: '', parentMode: 'all', parentKeyframes: [] },
    animation: {
      keyframes: [
        { key: 'barColorKeyframes', tab: 'colors', label: 'Bar Color Keyframes', description: 'Colours interpolate between absolute timeline frames.', fields: [{ key: 'colors', label: 'Colours', kind: 'palette', sourceKey: 'barColors' }] },
        { key: 'barTransformKeyframes', tab: 'colors', label: 'Bar Transform Keyframes', description: 'Animates the complete chart canvas, including opacity.', fields: [{ key: 'scaleX', label: 'Scale X', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 }, { key: 'scaleY', label: 'Scale Y', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 }, { key: 'x', label: 'X', kind: 'range', defaultValue: 0, min: -1000, max: 1000, step: 1 }, { key: 'y', label: 'Y', kind: 'range', defaultValue: 0, min: -1000, max: 1000, step: 1 }, { key: 'opacity', label: 'Opacity', kind: 'range', defaultValue: 1, min: 0, max: 1, step: 0.05 }] },
      ],
      transform: { keyframesKey: 'transformKeyframes', applyMode: 'wrapper', baseProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', rotateDeg: 'rotateDeg', opacity: 'opacity' }, keyframeProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', rotateDeg: 'rotateDeg', opacity: 'opacity' }, positionMode: 'pixels', defaults: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 } },
      parenting: { parentIdKey: 'parentId', parentModeKey: 'parentMode', parentKeyframesKey: 'parentKeyframes' },
      hiddenPropertyKeys: ['legacyChartLabels'],
    },
    editorFields: [
      field('data', 'Chart Data', 'json'),
      field('barColors', 'Bar Colors', 'array'),
      field('axisColor', 'Axis Color', 'color'),
      field('gridColor', 'Grid Color', 'color'),
      field('labelColor', 'Label Color', 'color'),
      field('labelFontSize', 'Label Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('backgroundColor', 'Background Color', 'color'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      data: extractedData?.data ?? PLACEHOLDER_CATEGORY_DATA,
      ...(extractedData?.barColors ? { barColors: extractedData.barColors } : {}),
      ...(extractedData?.labelColor ? { labelColor: extractedData.labelColor } : {}),
      ...(extractedData?.axisColor ? { axisColor: extractedData.axisColor } : {}),
      ...(extractedData?.gridColor ? { gridColor: extractedData.gridColor } : {}),
    }),
  },
  LINE_CHART: {
    category: 'DATA_REPORTING',
    intents: ['HISTORICAL_TREND', 'ACCELERATION_VECTOR'],
    purpose: 'Display sequential metric trends over continuous ranges.',
    bestFor: ['time series', 'growth projections', 'performance history'],
    avoidFor: ['unordered static lists'],
    previewFileName: 'line_chart.mp4',
    defaultProps: { data: PLACEHOLDER_CATEGORY_DATA },
    editorFields: [
      field('data', 'Chart Data', 'json'),
      field('lineColor', 'Line Color', 'color'),
      field('pointColors', 'Point Colors', 'array'),
      field('curveType', 'Curve Type', 'select', ['linear', 'curved']),
      field('maxValue', 'Max Value', 'number'),
      field('axisColor', 'Axis Color', 'color'),
      field('gridColor', 'Grid Color', 'color'),
      field('labelColor', 'Label Color', 'color'),
      field('labelFontSize', 'Label Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('backgroundColor', 'Background Color', 'color'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      data: extractedData?.data ?? PLACEHOLDER_CATEGORY_DATA,
      ...(extractedData?.lineColor ? { lineColor: extractedData.lineColor } : {}),
      ...(extractedData?.pointColors ? { pointColors: extractedData.pointColors } : {}),
      ...(extractedData?.curveType ? { curveType: extractedData.curveType } : {}),
      ...(extractedData?.maxValue ? { maxValue: extractedData.maxValue } : {}),
      ...(extractedData?.labelColor ? { labelColor: extractedData.labelColor } : {}),
      ...(extractedData?.axisColor ? { axisColor: extractedData.axisColor } : {}),
      ...(extractedData?.gridColor ? { gridColor: extractedData.gridColor } : {}),
    }),
  },
  DONUT_CHART: {
    category: 'DATA_REPORTING',
    intents: ['PROPORTIONAL_SPLIT', 'MATRIX_DISTRIBUTION'],
    purpose: 'Show proportion splits with an open hollow center ring.',
    bestFor: ['market share', 'budget allocation', 'category composition'],
    avoidFor: ['multi-series time trends'],
    previewFileName: 'donut_chart.mp4',
    defaultProps: { data: PLACEHOLDER_DISTRIBUTION_DATA },
    editorFields: [
      field('data', 'Chart Data', 'json'),
      field('pieColors', 'Pie Colors', 'array'),
      field('labelColor', 'Label Color', 'color'),
      field('labelFontSize', 'Label Font Size', 'number'),
      field('legendFontSize', 'Legend Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('backgroundColor', 'Background Color', 'color'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      data: extractedData?.data ?? PLACEHOLDER_DISTRIBUTION_DATA,
      ...(extractedData?.pieColors ? { pieColors: extractedData.pieColors } : {}),
      ...(extractedData?.labelColor ? { labelColor: extractedData.labelColor } : {}),
    }),
  },
  PIE_CHART: {
    category: 'DATA_REPORTING',
    intents: ['PROPORTIONAL_SPLIT', 'MATRIX_DISTRIBUTION'],
    purpose: 'Show sector shares of a complete whole.',
    bestFor: ['segment share', 'demographic split', 'percentage distributions'],
    avoidFor: ['negative values'],
    previewFileName: 'pie_chart.mp4',
    defaultProps: { data: PLACEHOLDER_DISTRIBUTION_DATA },
    editorFields: [
      field('data', 'Chart Data', 'json'),
      field('pieColors', 'Pie Colors', 'array'),
      field('labelColor', 'Label Color', 'color'),
      field('labelFontSize', 'Label Font Size', 'number'),
      field('legendFontSize', 'Legend Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('backgroundColor', 'Background Color', 'color'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      data: extractedData?.data ?? PLACEHOLDER_DISTRIBUTION_DATA,
      ...(extractedData?.pieColors ? { pieColors: extractedData.pieColors } : {}),
      ...(extractedData?.labelColor ? { labelColor: extractedData.labelColor } : {}),
    }),
  },
  MULTI_LINE_CHART: {
    category: 'DATA_REPORTING',
    intents: ['HISTORICAL_TREND', 'COMPETITIVE_VERSUS'],
    purpose: 'Compare multiple trend series along a common scale.',
    bestFor: ['revenue vs costs', 'multi-product growth', 'competitor trends'],
    avoidFor: ['single value callouts'],
    previewFileName: 'multiline_chart.mp4',
    defaultProps: { data: PLACEHOLDER_MULTI_SERIES_DATA },
    editorFields: [
      field('data', 'Chart Data', 'json'),
      field('curveType', 'Curve Type', 'select', ['linear', 'curved']),
      field('maxValue', 'Max Value', 'number'),
      field('legendPosition', 'Legend Position', 'select', ['right', 'bottom']),
      field('lineWidth', 'Line Width', 'number'),
      field('pointRadius', 'Point Radius', 'number'),
      field('axisColor', 'Axis Color', 'color'),
      field('gridColor', 'Grid Color', 'color'),
      field('labelColor', 'Label Color', 'color'),
      field('labelFontSize', 'Label Font Size', 'number'),
      field('legendFontSize', 'Legend Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('backgroundColor', 'Background Color', 'color'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      data: extractedData?.data ?? PLACEHOLDER_MULTI_SERIES_DATA,
      ...(extractedData?.curveType ? { curveType: extractedData.curveType } : {}),
      ...(extractedData?.maxValue ? { maxValue: extractedData.maxValue } : {}),
      ...(extractedData?.legendPosition ? { legendPosition: extractedData.legendPosition } : {}),
      ...(extractedData?.lineWidth ? { lineWidth: extractedData.lineWidth } : {}),
      ...(extractedData?.pointRadius ? { pointRadius: extractedData.pointRadius } : {}),
      ...(extractedData?.labelColor ? { labelColor: extractedData.labelColor } : {}),
      ...(extractedData?.axisColor ? { axisColor: extractedData.axisColor } : {}),
      ...(extractedData?.gridColor ? { gridColor: extractedData.gridColor } : {}),
    }),
  },
  TITLE_CARD: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Introduce a section or frame with bold typographic emphasis.',
    bestFor: ['intro', 'opening', 'chapter', 'section header', 'topic shift'],
    avoidFor: ['dense charts'],
    previewFileName: 'title_card.mp4',
    defaultProps: {},
    editorFields: [
      field('title', 'Title', 'text'),
      field('subtitle', 'Subtitle', 'text'),
      field('align', 'Align', 'select', ['left', 'center']),
      field('maxWidth', 'Max Width', 'number'),
      field('titleFontSize', 'Title Font Size', 'number'),
      field('subtitleFontSize', 'Subtitle Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('titleColor', 'Title Color', 'color'),
      field('subtitleColor', 'Subtitle Color', 'color'),
      field('accentColor', 'Accent Color', 'color'),
      field('backgroundColor', 'Background Color', 'color'),
      field('revealDirection', 'Reveal Direction', 'select', ['up', 'down', 'left', 'right']),
      field('cinematic', 'Cinematic', 'boolean'),
    ],
    buildFallbackProps: ({ text, shortSummary }) => ({
      title: text || shortSummary,
      subtitle: shortSummary || '',
    }),
  },
  TYPEWRITER: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Reveal text character by character.',
    bestFor: ['typing reveal', 'script style text', 'live narration'],
    avoidFor: ['dense quantitative charts'],
    previewFileName: 'typewriter.mp4',
    defaultProps: {},
    editorFields: [
      field('text', 'Text', 'text'),
      field('boxWidth', 'Box Width', 'number'),
      field('boxHeight', 'Box Height', 'number'),
      field('fontSize', 'Font Size', 'number'),
      field('fontFamily', 'Font Family', 'text'),
      field('textColor', 'Text Color', 'color'),
      field('backgroundColor', 'Background Color', 'color'),
      field('cursorColor', 'Cursor Color', 'color'),
    ],
    buildFallbackProps: ({ text, shortSummary }) => ({
      text: text || shortSummary,
    }),
  },
  TEXT: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Render simple explanatory copy blocks.',
    bestFor: ['summary text', 'caption details', 'context paragraph', 'explanatory statement'],
    avoidFor: ['complex numeric charting'],
    previewFileName: 'text.mp4',
    defaultProps: {},
    editorFields: [
      field('text', 'Text', 'text'),
      field('letterSpacing', 'Letter Spacing', 'number'),
      field('spaceWidth', 'Space Width', 'number'),
      field('startDelay', 'Start Delay', 'number'),
      field('scaleFrom', 'Scale From', 'select', ['ground', 'center']),
      field('baseY', 'Base Y', 'number'),
      field('letterHeight', 'Letter Height', 'number'),
      field('letterScale', 'Letter Scale', 'number'),
      field('color', 'Text Color', 'color'),
      field('maxLineWidthPercent', 'Max Line Width Percent', 'number'),
      field('lineHeight', 'Line Height', 'number'),
      field('textAlign', 'Text Align', 'select', ['left', 'center']),
    ],
    buildFallbackProps: ({ text, shortSummary }) => ({
      text: text || shortSummary,
    }),
  },
  TERMINAL_TYPING_TEXT: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Simulate an IDE developer terminal coding script execution.',
    bestFor: ['code snippets', 'technical walkthroughs', 'developer tools', 'command-line examples'],
    avoidFor: ['creative prose', 'poetry'],
    previewFileName: 'terminal_typing.mp4',
    defaultProps: {},
    editorFields: [
      field('textToAnimate', 'Text to Animate', 'text'),
      field('fontSize', 'Font Size', 'number'),
      field('startFrameOffset', 'Start Frame Offset', 'number'),
      field('durationInFrames', 'Total Duration (Frames)', 'number'),
      field('holdDurationInFrames', 'Hold Duration (Frames)', 'number'),
      field('entranceDurationInFrames', 'Entrance Duration (Frames)', 'number'),
      field('exitDurationInFrames', 'Exit Duration (Frames)', 'number'),
      field('textColor', 'Text Color', 'color'),
      field('cursorColor', 'Cursor Color', 'color'),
      field('backgroundColor', 'Background Color', 'color'),
      field('borderColor', 'Border Color', 'color'),
      field('headerBgColor', 'Header Background Color', 'color'),
      field('titleColor', 'Title Color', 'color'),
      field('terminalTitle', 'Terminal Title', 'text'),
    ],
    buildFallbackProps: ({ shortSummary }) => ({
      textToAnimate: shortSummary,
      terminalTitle: 'bash',
    }),
  },
  TEXT_ANIMATIONS_WORD_HIGHLIGHT: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Highlight a specific keyword within a sentence structure for targeted readability.',
    bestFor: ['key quotes', 'hook sentences', 'marketing copy emphasis', 'social videos'],
    avoidFor: ['long paragraphs'],
    previewFileName: 'word_highlight.mp4',
    defaultProps: {},
    editorFields: [
      field('text', 'Text', 'text'),
      field('highlightWord', 'Highlight Word', 'text'),
      field('fontSize', 'Font Size', 'number'),
      field('fontWeight', 'Font Weight', 'number'),
      field('colorBg', 'Background Color', 'color'),
      field('colorText', 'Text Color', 'color'),
      field('colorHighlight', 'Highlight Color', 'color'),
    ],
    buildFallbackProps: ({ text, shortSummary }) => {
      const words = (text || shortSummary).split(' ');
      return {
        text: text || shortSummary,
        highlightWord: words[0] || '',
      };
    },
  },
  SVG_DRAW_IN_TEXT: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Draw text characters out seamlessly with paths before filling them solid.',
    bestFor: ['premium intros', 'signature fonts', 'logo typography revealing', 'branding accents'],
    avoidFor: ['dense multi-line descriptions'],
    previewFileName: 'svg_draw.mp4',
    defaultProps: {},
    editorFields: [
      field('textToAnimate', 'Text to Animate', 'text'),
      field('size', 'Size', 'number'),
      field('strokeColor', 'Stroke Color', 'color'),
      field('fillColor', 'Fill Color', 'color'),
      field('backgroundColor', 'Background Color', 'color'),
      field('startFrameOffset', 'Start Frame Offset', 'number'),
    ],
    buildFallbackProps: ({ text, shortSummary }) => ({
      textToAnimate: (text || shortSummary).substring(0, 15),
    }),
  },
  SLIDING_WORD_MASK: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Reveal a sequence of words inside a masked text layout.',
    bestFor: ['editorial masking', 'animated titles'],
    defaultProps: {},
    editorFields: [],
    buildFallbackProps: ({ text, shortSummary }) => ({ wordsToCycle: [text || shortSummary || 'Text'] }),
  },
  SEQUENTIAL_ELASTIC_TEXT: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Animate individual characters sequentially using an elastic, bounce-overshoot spring scale rhythm.',
    bestFor: ['playful titles', 'impactful headers', 'attention-grabbing callouts'],
    avoidFor: ['technical documentation summaries'],
    previewFileName: 'sequential_elastic.mp4',
    defaultProps: {},
    editorFields: [
      field('textToAnimate', 'Text to Animate', 'text'),
      field('fontSize', 'Font Size', 'number'),
      field('fontWeight', 'Font Weight', 'text'),
      field('fontFamily', 'Font Family', 'text'),
      field('letterSpacing', 'Letter Spacing', 'text'),
      field('baseColor', 'Base Color', 'color'),
      field('backgroundColor', 'Background Color', 'color'),
      field('startFrameOffset', 'Start Frame Offset', 'number'),
    ],
    buildFallbackProps: ({ text, shortSummary }) => ({
      textToAnimate: text || shortSummary,
    }),
  },
  BULLET_POINTS: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Display a clean layout array list utilizing staggered arrival vectors.',
    bestFor: ['feature lists', 'key takeaways', 'agenda items', 'presentation slides'],
    avoidFor: ['unstructured stories'],
    previewFileName: 'bullet_points.mp4',
    defaultProps: {},
    editorFields: [
      field('items', 'Items', 'array'),
      field('fontSize', 'Font Size', 'number'),
      field('fontWeight', 'Font Weight', 'text'),
      field('fontFamily', 'Font Family', 'text'),
      field('itemGap', 'Item Gap', 'number'),
      field('textColor', 'Text Color', 'color'),
      field('bulletColor', 'Bullet Color', 'color'),
      field('backgroundColor', 'Background Color', 'color'),
      field('startFrameOffset', 'Start Frame Offset', 'number'),
    ],
    buildFallbackProps: ({ text, shortSummary }) => {
      const content = text || shortSummary;
      const items = content
        .split(/\n|•|▪|\u2022|\s*\|\s*|;\s+/)
        .map((line) => line.replace(/^[-*]\s*/, '').trim())
        .filter(Boolean);
      return { items: items.length > 1 ? items : [shortSummary || 'KEY TAKEAWAYS'] };
    },
  },
  GEOMETRIC_QUOTE: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Frame a quote with geometric accents.',
    bestFor: ['testimonials', 'quotes'],
    defaultProps: {},
    editorFields: [],
    buildFallbackProps: ({ text, shortSummary }) => ({ quoteText: text || shortSummary }),
  },
  GRID_PRINCIPLES: {
    category: 'TEXT_TYPOGRAPHY',
    intents: ['CORE_THESIS'],
    purpose: 'Arrange principles in an animated card grid.',
    bestFor: ['company values', 'principle grids'],
    defaultProps: {},
    editorFields: [],
    buildFallbackProps: ({ text, shortSummary }) => ({ sectionTitle: text || shortSummary }),
  },
  COUNTRY_DROP_PIN: {
    category: 'GEOGRAPHY',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Drop a pin on a selected country on an animated world map.',
    bestFor: ['country callouts', 'location highlights', 'geographic context'],
    previewFileName: 'country_drop_pin.mp4',
    defaultProps: { country: 'zimbabwe' },
    editorFields: [
      field('country', 'Country', 'select', AVAILABLE_COUNTRIES),
      field('zoomStartFrame', 'Zoom Start Frame', 'number'),
      field('zoomDurationFrames', 'Zoom Duration Frames', 'number'),
      field('pinDropDelayFrames', 'Pin Drop Delay Frames', 'number'),
      field('startScale', 'Start Scale', 'number'),
      field('endScale', 'End Scale', 'number'),
      field('pinHeightRatio', 'Pin Height Ratio', 'number'),
      field('backgroundColor', 'Background Color', 'color'),
      field('worldOpacity', 'World Opacity', 'number'),
      field('focusedCountryOpacity', 'Focused Country Opacity', 'number'),
      field('labelPosition', 'Label Position', 'select', ['above', 'below', 'left', 'right']),
      field('labelOffset', 'Label Offset', 'number'),
    ],
    buildFallbackProps: ({ extractedData }) => ({ country: extractedData?.country ?? 'zimbabwe' }),
  },
  COUNTRY_FOCUS: {
    category: 'GEOGRAPHY',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Focus and zoom into a selected country on an animated world map.',
    bestFor: ['country focus', 'regional context', 'geographic emphasis'],
    previewFileName: 'country_focus.mp4',
    defaultProps: { country: 'zimbabwe' },
    editorFields: [
      field('country', 'Country', 'select', AVAILABLE_COUNTRIES),
      field('zoomStartFrame', 'Zoom Start Frame', 'number'),
      field('zoomDurationFrames', 'Zoom Duration Frames', 'number'),
      field('startScale', 'Start Scale', 'number'),
      field('endScale', 'End Scale', 'number'),
      field('backgroundColor', 'Background Color', 'color'),
      field('worldOpacity', 'World Opacity', 'number'),
      field('focusedCountryOpacity', 'Focused Country Opacity', 'number'),
    ],
    buildFallbackProps: ({ extractedData }) => ({ country: extractedData?.country ?? 'zimbabwe' }),
  },
  COUNTRY_ROUTE: {
    category: 'GEOGRAPHY',
    intents: ['VALUE_FLOW', 'ACCELERATION_VECTOR'],
    purpose: 'Animate a route between two distinct countries on a world map.',
    bestFor: ['country routes', 'travel paths', 'geographic flows'],
    previewFileName: 'country_route.mp4',
    defaultProps: { fromCountry: 'zimbabwe', toCountry: 'kenya' },
    editorFields: [
      field('fromCountry', 'From Country', 'select', AVAILABLE_COUNTRIES),
      field('toCountry', 'To Country', 'select', AVAILABLE_COUNTRIES),
      field('routeStartFrame', 'Route Start Frame', 'number'),
      field('routeDurationFrames', 'Route Duration Frames', 'number'),
      field('routeLineDelayFrames', 'Route Line Delay Frames', 'number'),
      field('labelRevealDurationFrames', 'Label Reveal Duration Frames', 'number'),
      field('lineColor', 'Line Color', 'color'),
      field('lineWidth', 'Line Width', 'number'),
      field('arcHeight', 'Arc Height', 'number'),
      field('backgroundColor', 'Background Color', 'color'),
      field('showDots', 'Show Dots', 'boolean'),
      field('showLabels', 'Show Labels', 'boolean'),
      field('worldOpacity', 'World Opacity', 'number'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      fromCountry: extractedData?.fromCountry ?? 'zimbabwe',
      toCountry: extractedData?.toCountry ?? 'kenya',
    }),
  },
  PALLET: {
    category: 'INDUSTRIAL',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Show a warehouse pallet as an industrial logistics prop.',
    bestFor: ['warehouse scenes', 'logistics', 'material handling', 'forklift scenes'],
    avoidFor: ['data visualization', 'text-heavy narration'],
    previewFileName: 'pallet.svg',
    defaultProps: { x: 400, y: 400, scale: 1, rotateDeg: 0, opacity: 1, parentId: '', parentMode: 'all', parentKeyframes: [], transformKeyframes: [] },
    animation: {
      keyframes: [{ key: 'transformKeyframes', tab: 'properties', label: 'Transform Keyframes', description: 'Animate position, scale, rotation, and opacity at absolute timeline frames.', fields: [{ key: 'x', label: 'X', kind: 'range', defaultValue: 400, min: -1000, max: 1000, step: 1 }, { key: 'y', label: 'Y', kind: 'range', defaultValue: 400, min: -1000, max: 1000, step: 1 }, { key: 'scaleX', label: 'Scale X', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 }, { key: 'scaleY', label: 'Scale Y', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 }, { key: 'rotateDeg', label: 'Rotation', kind: 'range', defaultValue: 0, min: -360, max: 360, step: 1 }, { key: 'opacity', label: 'Opacity', kind: 'range', defaultValue: 1, min: 0, max: 1, step: 0.05 }] }],
      transform: { keyframesKey: 'transformKeyframes', applyMode: 'rig', baseProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', scale: 'scale', rotateDeg: 'rotateDeg', opacity: 'opacity' }, keyframeProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', rotateDeg: 'rotateDeg', opacity: 'opacity' }, positionMode: 'pixels', defaults: { x: 400, y: 400, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 } },
      parenting: { parentIdKey: 'parentId', parentModeKey: 'parentMode', parentKeyframesKey: 'parentKeyframes' },
      hiddenPropertyKeys: ['x', 'y', 'scale', 'scaleX', 'scaleY', 'rotateDeg', 'opacity'],
    },
    editorFields: [
      field('x', 'X Position', 'number', undefined, 400),
      field('y', 'Y Position', 'number', undefined, 400),
      field('scale', 'Scale', 'number', undefined, 1),
      field('rotateDeg', 'Rotation (°)', 'number', undefined, 0),
      field('opacity', 'Opacity', 'number', undefined, 1),
      field('parentId', 'Parent Asset', 'select'),
      field('parentMode', 'Parent Transform', 'select', ['all', 'position', 'scale', 'rotation', 'opacity'], 'all'),
      field('parentKeyframes', 'Parent Keyframes', 'array'),
      field('transformKeyframes', 'Transform Keyframes', 'array'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      x: extractedData?.x ?? extractedData?.position?.x ?? 400,
      y: extractedData?.y ?? extractedData?.position?.y ?? 400,
      scale: extractedData?.scale ?? 1,
      rotateDeg: extractedData?.rotateDeg ?? 0,
      opacity: extractedData?.opacity ?? 1,
      parentId: extractedData?.parentId ?? '',
      parentMode: extractedData?.parentMode ?? 'all',
      parentKeyframes: extractedData?.parentKeyframes ?? [],
      transformKeyframes: extractedData?.transformKeyframes ?? [],
    }),
  },
  OIL_DRUM: {
    category: 'INDUSTRIAL',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Show an oil drum as an industrial storage or logistics prop.',
    bestFor: ['warehouse scenes', 'oil and gas', 'industrial storage', 'logistics'],
    avoidFor: ['data visualization', 'text-heavy narration'],
    previewFileName: 'oil_drum.svg',
    defaultProps: { x: 400, y: 400, scale: 1, rotateDeg: 0, opacity: 1, parentId: '', parentMode: 'all', parentKeyframes: [], transformKeyframes: [] },
    animation: {
      keyframes: [{ key: 'transformKeyframes', tab: 'properties', label: 'Transform Keyframes', description: 'Animate position, scale, rotation, and opacity at absolute timeline frames.', fields: [{ key: 'x', label: 'X', kind: 'range', defaultValue: 400, min: -1000, max: 1000, step: 1 }, { key: 'y', label: 'Y', kind: 'range', defaultValue: 400, min: -1000, max: 1000, step: 1 }, { key: 'scaleX', label: 'Scale X', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 }, { key: 'scaleY', label: 'Scale Y', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 }, { key: 'rotateDeg', label: 'Rotation', kind: 'range', defaultValue: 0, min: -360, max: 360, step: 1 }, { key: 'opacity', label: 'Opacity', kind: 'range', defaultValue: 1, min: 0, max: 1, step: 0.05 }] }],
      transform: { keyframesKey: 'transformKeyframes', applyMode: 'rig', baseProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', scale: 'scale', rotateDeg: 'rotateDeg', opacity: 'opacity' }, keyframeProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', rotateDeg: 'rotateDeg', opacity: 'opacity' }, positionMode: 'pixels', defaults: { x: 400, y: 400, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 } },
      parenting: { parentIdKey: 'parentId', parentModeKey: 'parentMode', parentKeyframesKey: 'parentKeyframes' },
      hiddenPropertyKeys: ['x', 'y', 'scale', 'scaleX', 'scaleY', 'rotateDeg', 'opacity'],
    },
    editorFields: [
      field('x', 'X Position', 'number', undefined, 400),
      field('y', 'Y Position', 'number', undefined, 400),
      field('scale', 'Scale', 'number', undefined, 1),
      field('rotateDeg', 'Rotation (°)', 'number', undefined, 0),
      field('opacity', 'Opacity', 'number', undefined, 1),
      field('parentId', 'Parent Asset', 'select'),
      field('parentMode', 'Parent Transform', 'select', ['all', 'position', 'scale', 'rotation', 'opacity'], 'all'),
      field('parentKeyframes', 'Parent Keyframes', 'array'),
      field('transformKeyframes', 'Transform Keyframes', 'array'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      x: extractedData?.x ?? extractedData?.position?.x ?? 400,
      y: extractedData?.y ?? extractedData?.position?.y ?? 400,
      scale: extractedData?.scale ?? 1,
      rotateDeg: extractedData?.rotateDeg ?? 0,
      opacity: extractedData?.opacity ?? 1,
      parentId: extractedData?.parentId ?? '',
      parentMode: extractedData?.parentMode ?? 'all',
      parentKeyframes: extractedData?.parentKeyframes ?? [],
      transformKeyframes: extractedData?.transformKeyframes ?? [],
    }),
  },
  FORKLIFT: {
    category: 'INDUSTRIAL',
    intents: ['CORE_THESIS', 'STATUS_BADGE'],
    purpose: 'Animate a forklift moving through a warehouse while its fork raises and lowers.',
    bestFor: ['warehouse scenes', 'logistics', 'material handling', 'loading and unloading', 'forklift motion'],
    avoidFor: ['data visualization', 'text-heavy narration'],
    previewFileName: 'forklift.mp4',
    defaultProps: { distanceCovered: 0, forkPosition: 0, invertDirection: false, positionX: 50, positionY: 50, scale: 0.6, forkliftKeyframes: [], parentId: '', parentMode: 'all', parentKeyframes: [] },
    animation: {
      keyframes: [{ key: 'forkliftKeyframes', tab: 'properties', label: 'Forklift Keyframes', description: 'All forklift sliders are authored at absolute timeline frames.', showSeconds: true, fields: [{ key: 'distanceCovered', label: 'Distance %', kind: 'range', defaultValue: 0, min: 0, max: 100, step: 1 }, { key: 'forkPosition', label: 'Fork height', kind: 'range', defaultValue: 0, min: 0, max: 1, step: 0.1 }, { key: 'positionX', label: 'Position X %', kind: 'range', defaultValue: 0, min: 0, max: 100, step: 1 }, { key: 'positionY', label: 'Position Y %', kind: 'range', defaultValue: 50, min: 0, max: 100, step: 1 }, { key: 'scale', label: 'Scale', kind: 'range', defaultValue: 0.6, min: 0.1, max: 2, step: 0.05 }] }],
      transform: { keyframesKey: 'forkliftKeyframes', applyMode: 'rig', baseProps: { x: 'positionX', y: 'positionY', scaleX: 'scale', scaleY: 'scale', scale: 'scale', rotateDeg: 'rotateDeg', opacity: 'opacity' }, keyframeProps: { x: 'positionX', y: 'positionY', scaleX: 'scale', scaleY: 'scale', rotateDeg: 'rotateDeg', opacity: 'opacity' }, positionMode: 'percent', defaults: { x: 400, y: 400, scaleX: 0.6, scaleY: 0.6, rotateDeg: 0, opacity: 1 } },
      parenting: { parentIdKey: 'parentId', parentModeKey: 'parentMode', parentKeyframesKey: 'parentKeyframes' },
      hiddenPropertyKeys: ['distanceCovered', 'forkPosition', 'invertDirection', 'positionX', 'positionY', 'scale'],
    },
    editorFields: [
      field('distanceCovered', 'Distance Covered (%)', 'range', undefined, 0, 0, 100, 1),
      field('forkPosition', 'Fork Height', 'range', undefined, 0, 0, 1, 0.1),
      field('invertDirection', 'Invert Direction', 'boolean', undefined, false),
      field('positionX', 'Position X', 'range', undefined, 0, 0, 100, 1),
      field('positionY', 'Position Y', 'range', undefined, 50, 0, 100, 1),
      field('scale', 'Scale', 'range', undefined, 0.6, 0.1, 2, 0.05),
      field('forkliftKeyframes', 'Forklift Motion Keyframes', 'array'),
    ],
    buildFallbackProps: ({ extractedData }) => ({
      distanceCovered: extractedData?.distanceCovered ?? 0,
      forkPosition: extractedData?.forkPosition ?? 0,
      invertDirection: extractedData?.invertDirection ?? false,
      positionX: extractedData?.positionX ?? extractedData?.position?.x ?? 50,
      positionY: extractedData?.positionY ?? extractedData?.position?.y ?? 50,
      scale: extractedData?.scale ?? 0.6,
      forkliftKeyframes: extractedData?.forkliftKeyframes ?? [],
    }),
  },
};

widgetRegistry.GLASS_PHONE_3D = {
  category: 'SAAS',
  intents: ['SINGLE_METRIC', 'CORE_THESIS'],
  purpose: 'Showcase an app screen or metric on a translucent 3D smartphone.',
  bestFor: ['SaaS product demos', 'mobile apps', 'KPI presentations'],
  defaultProps: {
    title: 'Your product, in focus',
    metric: '98.4%',
    subtitle: 'Performance at a glance',
    glassTint: '#d8f3ff',
    accentColor: '#10b981',
    startRotationY: -28,
    endRotationY: 16,
    tiltX: -6,
    scale: 1,
    floatIntensity: 0.06,
    entranceStyle: 'spring-up',
  },
  editorFields: [
    field('title', 'Title', 'text'),
    field('metric', 'Metric', 'text'),
    field('subtitle', 'Subtitle', 'text'),
    field('glassTint', 'Glass Tint', 'color'),
    field('accentColor', 'Accent Color', 'color'),
    field('backgroundColor', 'Background Color', 'color'),
    field('screenImageUrl', 'Screen Image URL', 'text'),
    field('startRotationY', 'Start Rotation Y (°)', 'number'),
    field('endRotationY', 'End Rotation Y (°)', 'number'),
    field('tiltX', 'Tilt X (°)', 'number'),
    field('scale', 'Phone Scale', 'number'),
    field('floatIntensity', 'Float Intensity', 'number'),
    field('entranceStyle', 'Entrance Style', 'select', ['spring-up', 'spin-in', 'fade-tilt']),
  ],
  buildFallbackProps: ({ text, shortSummary, extractedData }) => ({
    title: text || shortSummary || 'Your product, in focus',
    metric: extractedData?.metric ?? '98.4%',
    subtitle: shortSummary || 'Performance at a glance',
  }),
};

// Shared capability defaults. The registry normalizer below ensures every
// widget exposes the same animation object shape while retaining widget-specific
// channels and rig adapters where they already exist.
const UNIVERSAL_TRANSFORM: WidgetTransformCapability = {
  keyframesKey: 'transformKeyframes',
  applyMode: 'wrapper',
  baseProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', rotateDeg: 'rotateDeg', opacity: 'opacity' },
  keyframeProps: { x: 'x', y: 'y', scaleX: 'scaleX', scaleY: 'scaleY', rotateDeg: 'rotateDeg', opacity: 'opacity' },
  positionMode: 'pixels',
  defaults: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 },
};

const UNIVERSAL_TRANSFORM_KEYFRAMES: WidgetKeyframeCapability = {
  key: 'transformKeyframes',
  tab: 'properties',
  label: 'Transform Keyframes',
  description: 'Animate X/Y pixel offsets from canvas centre, scale, rotation and opacity at absolute timeline frames.',
  fields: [
    { key: 'x', label: 'X', kind: 'range', defaultValue: 0, min: -1000, max: 1000, step: 1 },
    { key: 'y', label: 'Y', kind: 'range', defaultValue: 0, min: -1000, max: 1000, step: 1 },
    { key: 'scaleX', label: 'Scale X', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 },
    { key: 'scaleY', label: 'Scale Y', kind: 'range', defaultValue: 1, min: 0.1, max: 3, step: 0.05 },
    { key: 'rotateDeg', label: 'Rotation', kind: 'range', defaultValue: 0, min: -360, max: 360, step: 1 },
    { key: 'opacity', label: 'Opacity', kind: 'range', defaultValue: 1, min: 0, max: 1, step: 0.05 },
  ],
};

const UNIVERSAL_PARENTING: WidgetParentingCapability = {
  parentIdKey: 'parentId',
  parentModeKey: 'parentMode',
  parentKeyframesKey: 'parentKeyframes',
};

for (const entry of Object.values(widgetRegistry)) {
  if (!entry) continue;

  const existingAnimation = entry.animation;
  const hasWidgetTransform = Boolean(existingAnimation?.transform);
  const keyframes = [...(existingAnimation?.keyframes ?? [])];

  // Widgets without a rig-specific transform adapter get the shared wrapper
  // transform channel. Industrial adapters retain their existing channels.
  if (!hasWidgetTransform && !keyframes.some((item) => item.key === UNIVERSAL_TRANSFORM_KEYFRAMES.key)) {
    keyframes.push(UNIVERSAL_TRANSFORM_KEYFRAMES);
  }

  entry.animation = {
    keyframes,
    transform: existingAnimation?.transform ?? UNIVERSAL_TRANSFORM,
    parenting: existingAnimation?.parenting ?? UNIVERSAL_PARENTING,
    ...(existingAnimation?.hiddenPropertyKeys ? { hiddenPropertyKeys: existingAnimation.hiddenPropertyKeys } : {}),
  };

  // Only add universal storage props to widgets that use the wrapper adapter;
  // specialised rigs keep their existing prop contract.
  if (!hasWidgetTransform) {
    entry.defaultProps = {
      ...entry.defaultProps,
      transformKeyframes: [],
      parentId: '',
      parentMode: 'all',
      parentKeyframes: [],
    };
  }
}

export function getWidgetDefinition(widget: string) {
  return widgetRegistry[widget as WidgetType];
}

export function supportsSharedTransform(widget: string) {
  const entry = getWidgetDefinition(widget);
  return (entry?.category === 'TEXT_TYPOGRAPHY' || entry?.category === 'DATA_REPORTING' || entry?.category === 'SAAS') &&
    entry.animation?.transform.applyMode === 'wrapper';
}

export function getManagedEditorPropKeys(entry?: WidgetRegistryEntry): string[] {
  const animation = entry?.animation;
  if (!animation) return [];
  return [
    ...(animation.hiddenPropertyKeys ?? []),
    ...animation.keyframes.map((item) => item.key),
    animation.transform.keyframesKey,
    animation.parenting.parentIdKey,
    animation.parenting.parentModeKey,
    animation.parenting.parentKeyframesKey,
    ...Object.values(animation.transform.baseProps ?? {}).filter((key): key is string => Boolean(key)),
  ];
}
