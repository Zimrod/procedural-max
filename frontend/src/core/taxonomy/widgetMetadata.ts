import { widgetRegistry, WidgetType } from '../widgetRegistry';

export type WidgetMetadata = {
  type: WidgetType;
  category: string;
  description: string;
  bestForKeywords: string[];
  visualStyle: string;
};

const manualDescriptions: Record<WidgetType, { description: string; visualStyle: string; bestForKeywords: string[] }> = {
  GLASS_PHONE_3D: {
    description: 'Showcase a SaaS metric on an animated 3D glass smartphone.',
    visualStyle: 'Translucent studio-lit phone with a customizable product screen.',
    bestForKeywords: ['saas', 'smartphone', 'product demo', 'mobile app', 'kpi'],
  },
  BAR_CHART: {
    description: 'Displays comparative categorical numeric values using animated vertical bars.',
    visualStyle: 'Vector SVG layout with spring-eased bouncing vertical bar reveals and grid axes.',
    bestForKeywords: ['bar chart', 'comparison', 'categorical comparison', 'revenue by product', 'metrics'],
  },
  LINE_CHART: {
    description: 'Displays continuous trend data over time or sequential categories using line paths.',
    visualStyle: 'Animated line drawing stroke with staggered point dots and grid axes.',
    bestForKeywords: ['line chart', 'trend', 'time series', 'historical trend', 'growth rate'],
  },
  DONUT_CHART: {
    description: 'Shows proportional segment distribution with a hollow center ring.',
    visualStyle: 'Spring-animated radial slices with internal/external percentage callouts and a side legend.',
    bestForKeywords: ['donut chart', 'market share', 'proportional split', 'percentage distribution', 'allocation'],
  },
  PIE_CHART: {
    description: 'Presents proportional slice distribution across a filled circular area.',
    visualStyle: 'Radial sector paths popping in sequence with smart pointer leaders and aligned key entries.',
    bestForKeywords: ['pie chart', 'share of total', 'breakdown', 'proportional breakdown', 'slice allocation'],
  },
  MULTI_LINE_CHART: {
    description: 'Compares multiple distinct numeric series over a shared timeline or category axis.',
    visualStyle: 'Multi-colored layered animated paths with staggered point reveals and interactive legend position.',
    bestForKeywords: ['multi line chart', 'comparative trend', 'multiple metrics', 'series comparison', 'revenue vs costs'],
  },
  TITLE_CARD: {
    description: 'Introduces a major section, timeline milestone, or concept shift with bold typography.',
    visualStyle: 'Large centralized block text lands on screen with a clean editorial presentation.',
    bestForKeywords: ['intro', 'opening', 'chapter header', 'section title', 'milestone'],
  },
  TYPEWRITER: {
    description: 'Reveals script sentences or long-form paragraphs character by character simulating real-time typing.',
    visualStyle: 'Text symbols paint sequentially with an active terminal or writing rhythm.',
    bestForKeywords: ['typing reveal', 'script narration', 'live transcription', 'storytelling copy'],
  },
  TEXT: {
    description: 'Renders straightforward explanatory paragraphs or detailed context summaries.',
    visualStyle: 'Clean typographic layout with generous block line-height and high readability.',
    bestForKeywords: ['summary details', 'context paragraph', 'explanatory note', 'caption body'],
  },
  TERMINAL_TYPING_TEXT: {
    description: 'Simulates a code console or hacker environment with monospaced character stamping.',
    visualStyle: 'Monospaced font typing with solid cursor blinks and technical line execution breaks.',
    bestForKeywords: ['code block', 'developer theme', 'terminal logging', 'tech specification'],
  },
  TEXT_ANIMATIONS_WORD_HIGHLIGHT: {
    description: 'Highlights text blocks incrementally word-by-word synchronizing to audio speech tracks.',
    visualStyle: 'Dynamic color transitions cross over single words or phrases as focus moves forward.',
    bestForKeywords: ['audio transcription', 'karaoke captions', 'lyric emphasize', 'word tracking'],
  },
  SVG_DRAW_IN_TEXT: {
    description: 'Draws the vector paths or outlines of typography strokes before filling them solid.',
    visualStyle: 'Sleek geometric line strokes trace outward before solid color weights ease in.',
    bestForKeywords: ['logo typography', 'outline trace', 'creative branding', 'artistic header'],
  },
  SLIDING_WORD_MASK: {
    description: 'Reveals full phrase blocks sliding horizontally or vertically from behind solid bounding layout borders.',
    visualStyle: 'Sleek layout bounds mask clipping where sentences rise smoothly from empty space.',
    bestForKeywords: ['editorial masking', 'cinematic title', 'sleek entrance', 'magazine layout'],
  },
  SEQUENTIAL_ELASTIC_TEXT: {
    description: 'Staggers isolated word or letter containers using an elastic spring overshoot behavior.',
    visualStyle: 'Bouncy spring-loaded transformations where tokens overshoot layout boundaries and settle down cleanly.',
    bestForKeywords: ['high energy pop', 'kinetic display', 'playful bounce', 'impact tracking'],
  },
  BULLET_POINTS: {
    description: 'Renders structured vertically stacked informational summaries or core lists.',
    visualStyle: 'List parameters stagger sequentially with staggered layout index tracking adjustments.',
    bestForKeywords: ['ordered steps', 'feature summary', 'core key list', 'bullet take-aways'],
  },
  GEOMETRIC_QUOTE: {
    description: 'Frames important thesis viewpoints or impactful user quotes using structural block accents.',
    visualStyle: 'Large graphic callout quote-marks frame centered italicized focal points.',
    bestForKeywords: ['testimonial copy', 'profound statement', 'thesis highlight', 'founder voice'],
  },
  GRID_PRINCIPLES: {
    description: 'Arranges multi-column grids or product matrix cards to illustrate layout constraints or values.',
    visualStyle: 'Structured card layout boundaries span column spaces with consistent internal padding rules.',
    bestForKeywords: ['company values', 'framework matrices', '3-column overview', 'modular descriptions'],
  },
  COUNTRY_DROP_PIN: {
    description: 'Drops an animated pin on a selected country.',
    visualStyle: 'World map with a spring-dropped location pin and country label.',
    bestForKeywords: ['country location', 'map pin', 'geography callout'],
  },
  COUNTRY_FOCUS: {
    description: 'Zooms the world map into a selected country.',
    visualStyle: 'Animated world-map camera push with highlighted country geometry.',
    bestForKeywords: ['country focus', 'zoom map', 'geographic context'],
  },
  COUNTRY_ROUTE: {
    description: 'Draws an animated route between two countries.',
    visualStyle: 'Glowing curved route line with endpoint dots and labels.',
    bestForKeywords: ['country route', 'travel path', 'geographic flow'],
  },
  PALLET: {
    description: 'Shows a warehouse pallet as an industrial logistics prop.',
    visualStyle: 'Loaded SVG asset pinned to a configurable position with scale and opacity controls.',
    bestForKeywords: ['pallet', 'warehouse', 'logistics', 'forklift', 'material handling'],
  },
  OIL_DRUM: {
    description: 'Shows an oil drum as an industrial storage or logistics prop.',
    visualStyle: 'Loaded SVG asset pinned to a configurable position with scale and opacity controls.',
    bestForKeywords: ['oil drum', 'barrel', 'warehouse', 'oil and gas', 'industrial storage'],
  },
  FORKLIFT: {
    description: 'Animates a forklift travelling across the canvas with independently controlled fork elevation.',
    visualStyle: 'Pivot-aware outlined SVG vehicle with rotating wheels and a liftable fork.',
    bestForKeywords: ['forklift', 'warehouse', 'logistics', 'material handling', 'loading bay'],
  },
};

export const widgetMetadata: Record<WidgetType, WidgetMetadata> = Object.keys(widgetRegistry).reduce((acc, key) => {
  const type = key as WidgetType;
  const manual = manualDescriptions[type];

  acc[type] = {
    type,
    category: widgetRegistry[type]?.category ?? 'TEXT_TYPOGRAPHY',
    description: manual?.description ?? 'Typography or data visualizer element.',
    visualStyle: manual?.visualStyle ?? 'Restrained motion layout utilizing strict design parameters.',
    bestForKeywords: manual?.bestForKeywords ?? [],
  };
  return acc;
}, {} as Record<WidgetType, WidgetMetadata>);
