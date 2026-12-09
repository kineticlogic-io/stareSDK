/**
 * The series tones every stareSDK chart uses: `TimeSeriesChart` and MDText's Mermaid charts.
 * A series that names no tone takes the next one in `CHART_TONE_ORDER`: accent first, then
 * distinct status colours.
 */
export type ChartTone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral'

export const CHART_TONE_ORDER: readonly ChartTone[] = ['accent', 'info', 'warning', 'danger', 'neutral', 'success']
