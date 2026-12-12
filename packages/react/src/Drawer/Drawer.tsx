import {
  forwardRef,
  useId,
  type ComponentPropsWithoutRef,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { usePortalThemeAttributes } from '../ThemeProvider';
import './Drawer.css';

export type DrawerProps = ComponentPropsWithoutRef<typeof Dialog.Root>;

/** A panel that slides in from an edge, for secondary tasks like filters or details. */
export const Drawer = (props: DrawerProps) => <Dialog.Root {...props} />;
export const DrawerTrigger = Dialog.Trigger;
export const DrawerClose = Dialog.Close;

export interface DrawerContentProps extends Omit<
  ComponentPropsWithoutRef<typeof Dialog.Content>,
  'title'
> {
  /** Heading; names the drawer. */
  title: ReactNode;
  /** Short explanation under the title. */
  description?: ReactNode;
  /**
   * Edge it slides from: `end` (default; right in LTR, left in RTL), `start`, `top` or
   * `bottom` (common on phones).
   */
  side?: 'start' | 'end' | 'top' | 'bottom';
  /** Width of side drawers: `small`, `medium` (default) or `large`, e.g. for a detail panel. */
  size?: 'small' | 'medium' | 'large';
  /** Accessible name of the close button. Default "Close". */
  closeLabel?: string;
  /**
   * Draws the drawer in place instead of sliding over the page, with no scrim or focus trap.
   * Use it for previews, docs and static mockups; real drawers should open as a modal.
   */
  inline?: boolean;
}

export const DrawerContent = forwardRef<HTMLDivElement, DrawerContentProps>(
  (
    {
      title,
      description,
      side = 'end',
      size = 'medium',
      closeLabel = 'Close',
      inline = false,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const themeAttrs = usePortalThemeAttributes();
    const titleId = useId();
    if (inline)
      return (
        <div
          ref={ref}
          role="dialog"
          aria-labelledby={titleId}
          className={[
            'ds-drawer',
            'ds-drawer--inline',
            `ds-drawer--${side}`,
            size !== 'medium' && `ds-drawer--${size}`,
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...themeAttrs}
        >
          <div className="ds-drawer__header">
            <h2 id={titleId} className="ds-drawer__title">
              {title}
            </h2>
            <span className="ds-drawer__close" aria-hidden="true">
              <X aria-hidden="true" />
            </span>
          </div>
          {description && <p className="ds-drawer__description">{description}</p>}
          <div className="ds-drawer__body">{children}</div>
        </div>
      );
    return (
      <Dialog.Portal>
        <Dialog.Overlay className="ds-drawer__scrim" {...themeAttrs} />
        <Dialog.Content
          ref={ref}
          className={[
            'ds-drawer',
            `ds-drawer--${side}`,
            size !== 'medium' && `ds-drawer--${size}`,
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...(description ? {} : { 'aria-describedby': undefined })}
          {...themeAttrs}
          {...props}
        >
          <div className="ds-drawer__header">
            <Dialog.Title className="ds-drawer__title">{title}</Dialog.Title>
            <Dialog.Close className="ds-drawer__close" aria-label={closeLabel}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description className="ds-drawer__description">
              {description}
            </Dialog.Description>
          )}
          <div className="ds-drawer__body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    );
  },
);
DrawerContent.displayName = 'DrawerContent';

/** Actions pinned to the bottom of the drawer. */
export const DrawerFooter = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={['ds-drawer__footer', className].filter(Boolean).join(' ')} {...props} />
);
