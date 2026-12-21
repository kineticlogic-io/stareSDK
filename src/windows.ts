// staresdk/windows — WindowLayout lives in its own entry point because dockview-react is an
// optional peer dependency; importing the main barrel never loads it.
export * from './components/WindowLayout.js'
