import { TbSparkles } from 'react-icons/tb'
import { ToolbarButton } from './ToolbarButton.js'

/** The header's Assistant toggle. Props only: the app owns the assistant state. */
export interface AssistantButtonProps {
  /** Whether the assistant panel is open (drives the pressed state). */
  open: boolean
  onToggle: () => void
}

export function AssistantButton({ open, onToggle }: AssistantButtonProps) {
  return <ToolbarButton size="header" icon={<TbSparkles size={14} />} label="Assistant" pressed={open} onClick={onToggle} />
}
