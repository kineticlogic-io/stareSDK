import type { ReactNode, MouseEventHandler, CSSProperties } from 'react'
import { Button, type ButtonVariant } from './Button.js'

/**
 * PopoverMenuButton — the single shared shape for a kebab/dropdown popover menu
 * item (icon + left-reading label, full width of the popover).
 *
 * Every popover menu item renders through here, so left alignment (and ghost/sm/fullWidth
 * chrome) cannot drift per call site.
 */
export interface PopoverMenuButtonProps {
  icon?: ReactNode
  children: ReactNode
  onClick: MouseEventHandler<HTMLButtonElement>
  variant?: ButtonVariant
  disabled?: boolean
  'aria-label'?: string
  /**
   * Optional style override merged onto the underlying Button — e.g. a "text color only"
   * destructive tint (red icon/label, still ghost background) for a genuinely-destructive
   * item that should NOT get `variant="danger"`'s solid filled treatment (e.g. a Delete item).
   * Every other popover item stays uniform ghost — use sparingly.
   */
  style?: CSSProperties
  /** Native tooltip, forwarded to the underlying Button's `title` attribute (e.g. why an item
   *  is disabled). */
  title?: string
  /** Explicit ARIA role, e.g. `role="menuitem"` inside a `role="menu"` popover.
   *  PopoverMenuButtonProps does not extend ButtonHTMLAttributes, so this is the way to set it. */
  role?: string
}

export function PopoverMenuButton({
  icon,
  children,
  onClick,
  variant = 'ghost',
  disabled = false,
  style,
  title,
  role,
  ...rest
}: PopoverMenuButtonProps) {
  return (
    <Button
      variant={variant}
      size="sm"
      fullWidth
      justify="flex-start"
      icon={icon}
      onClick={onClick}
      disabled={disabled}
      style={style}
      title={title}
      role={role}
      {...rest}
    >
      {children}
    </Button>
  )
}
