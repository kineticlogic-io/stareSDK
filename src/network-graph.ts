// staresdk/network-graph — NetworkGraph lives in its own entry point because @deck.gl/core,
// @deck.gl/layers, d3-force and @dagrejs/dagre are optional peer dependencies; importing the main
// barrel never loads them.
export { NetworkGraph, type NetworkGraphNode, type NetworkGraphLink, type NetworkGraphIcons, type NetworkGraphProps } from './components/NetworkGraph.js'
export { HIERARCHY_MAX_NODES, LABEL_MAX_NODES } from './components/NetworkGraph.helpers.js'
