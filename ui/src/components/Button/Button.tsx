import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import './button.css';

export type ButtonVariant = 'default' | 'primary' | 'success' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual variant */
  variant?: ButtonVariant;
  /** Size preset */
  size?: ButtonSize;
  /** Shows spinner and disables interaction */
  loading?: boolean;
  /** Text to show when loading (replaces children) */
  loadingText?: string;
  /** Icon element before text */
  iconLeft?: ReactNode;
  /** Icon element after text */
  iconRight?: ReactNode;
}

/**
 * Reusable Button component with loading state, variants, and press animation.
 *
 * @example
 * <Button variant="success" loading={isSaving} loadingText="Saving...">
 *   Save
 * </Button>
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'default',
      size = 'md',
      loading = false,
      loadingText,
      iconLeft,
      iconRight,
      disabled,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    const classes = [
      'btn',
      `btn--${variant}`,
      `btn--${size}`,
      loading && 'btn--loading',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <button
        ref={ref}
        className={classes}
        disabled={isDisabled}
        aria-busy={loading}
        {...props}
      >
        {loading && <span className="btn__spinner" aria-hidden="true" />}
        {!loading && iconLeft && <span className="btn__icon btn__icon--left">{iconLeft}</span>}
        <span className="btn__text">
          {loading && loadingText ? loadingText : children}
        </span>
        {!loading && iconRight && <span className="btn__icon btn__icon--right">{iconRight}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
