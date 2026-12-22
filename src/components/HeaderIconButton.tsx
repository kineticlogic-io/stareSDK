import type { ReactNode, Ref } from 'react'
import { ToolbarButton } from './ToolbarButton.js'

export interface HeaderIconButtonProps {
  ref?: Ref<HTMLButtonElement>
  /** Accessible name and tooltip. */
  label: string
  /** Whether the popover it opens is showing. */
  open: boolean
  /** The popover's role. */
  haspopup: 'menu' | 'dialog'
  onClick: () => void
  /** The icon, and anything drawn over it (a count). */
  children: ReactNode
}

/** The header's square icon control that opens a popover (the app launcher, notifications). */
export function HeaderIconButton({ ref, label, open, haspopup, onClick, children }: HeaderIconButtonProps) {
  return <ToolbarButton ref={ref} size="header" iconOnly icon={children} label={label} menu={{ haspopup, open }} onClick={onClick} />
}
