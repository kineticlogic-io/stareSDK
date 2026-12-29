// staresdk/graph-view — GraphView lives in its own entry point because @deck.gl/core,
// @deck.gl/layers, d3-force and @dagrejs/dagre are optional peer dependencies; importing the main
// barrel never loads them.
export { GraphView, type GraphViewNode, type GraphViewLink, type GraphViewIcons, type GraphViewLegendItem, type GraphViewLayout, type GraphViewHandle, type GraphViewProps } from './components/GraphView.js'
export { HIERARCHY_MAX_NODES, LABEL_MAX_NODES } from './components/GraphView.helpers.js'
