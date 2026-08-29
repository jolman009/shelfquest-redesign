import React, { useRef } from 'react';

/**
 * MD3 Button — premium, full-featured
 * Variants: filled | elevated | tonal | outlined | text
 * Sizes:    small | medium | large
 * Density:  default | comfortable | compact
 * Features: leading/trailing icons, loading, disabled, fullWidth, href (link), ripple, a11y focus ring
 */
const VARIANT_TOKENS = {
  filled:   { bg:'var(--md-sys-color-primary)',  fg:'var(--md-sys-color-on-primary)',  border:'none' },
  elevated: { bg:'var(--md-sys-color-surface-container-low)',  fg:'var(--md-sys-color-primary)',  border:'none',     shadow:'0 2px 6px rgba(0,0,0,.18)' },
  tonal:    { bg:'var(--md-sys-color-secondary-container, #eaddff)',  fg:'var(--md-sys-color-on-secondary-container, #21005d)',  border:'none' },
  outlined: { bg:'transparent', fg:'var(--md-sys-color-primary)', border:'1px solid var(--md-sys-color-outline, #79747e)' },
  text:     { bg:'transparent', fg:'var(--md-sys-color-primary)', border:'none' },
  glass:    { bg:'rgba(255,255,255,.16)', fg:'#fff', border:'1px solid rgba(255,255,255,.32)' },
  ghost:    { bg:'transparent', fg:'#fff', border:'1px solid transparent' },
};

const SIZE_TOKENS = {
  small:  { pad:'8px 14px',  radius:20, font:13, icon:16, gap:8 },
  medium: { pad:'12px 20px', radius:24, font:14, icon:18, gap:10 },
  large:  { pad:'16px 24px', radius:28, font:16, icon:20, gap:12 },
};

const DENSITY_TOKENS = {
  default:      0,
  comfortable: -2,
  compact:     -4,
};

function useRipple() {
  const ref = useRef(null);
  const onPointerDown = (e) => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const ripple = document.createElement('span');
    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    ripple.style.cssText = `
      position:absolute; left:${x}px; top:${y}px; width:${size}px; height:${size}px;
      border-radius:50%; background:currentColor; opacity:.12; transform:scale(0);
      pointer-events:none; transition:transform .4s ease, opacity .6s ease;
    `;
    el.appendChild(ripple);
    requestAnimationFrame(() => { ripple.style.transform = 'scale(1)'; });
    setTimeout(() => { ripple.style.opacity = '0'; }, 200);
    setTimeout(() => { ripple.remove(); }, 800);
  };
  return { ref, onPointerDown };
}

const MD3Button = React.forwardRef(({
  variant='filled',
  size='medium',
  density='default',
  icon,
  leadingIcon,
  trailingIcon,
  disabled=false,
  loading=false,
  fullWidth=false,
  href,
  target,
  rel,
  type='button',
  children,
  className='',
  style={},
  'aria-label': ariaLabel,
  ...props
}, ref) => {
  const v = VARIANT_TOKENS[variant] || VARIANT_TOKENS.filled;
  const s = SIZE_TOKENS[size] || SIZE_TOKENS.medium;
  const densAdj = DENSITY_TOKENS[density] ?? 0;
  const { ref: rippleRef, onPointerDown } = useRipple();

  const Comp = href ? 'a' : 'button';

  const baseStyle = {
    position:'relative',
    display:'inline-flex',
    alignItems:'center',
    justifyContent:'center',
    gap:s.gap,
    padding: adjustPadding(s.pad, densAdj),
    borderRadius:s.radius,
    border:v.border || 'none',
    background:v.bg,
    color:v.fg,
    boxShadow:v.shadow || 'none',
    textDecoration:'none',
    width: fullWidth ? '100%' : undefined,
    minHeight:'var(--sq-control-min-size, 44px)',
    cursor: (disabled || loading) ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.38 : 1,
    pointerEvents: (disabled || loading) ? 'none' : 'auto',
    userSelect:'none',
    WebkitUserSelect:'none',
    WebkitAppearance:'none',
    MozAppearance:'none',
    fontWeight:600,
    fontSize:s.font,
    lineHeight:1,
    transition:'box-shadow var(--sq-motion-duration-standard, .2s) ease, filter var(--sq-motion-duration-standard, .2s) ease',
    ...style
  };

  const handleKeyDown = (e) => {
    if (disabled || loading) return;
    // jsdom / fireEvent.keyDown does not synthesize the native click that
    // real browsers fire for Enter/Space on <button>. Activate here for both
    // buttons and href-rendered <a> tags, and preventDefault to avoid a second native activation.
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
    props.onKeyDown?.(e);
  };

  const handleFocus = (e) => {
    const ring = e.currentTarget.querySelector('.md3-focus-ring');
    if (ring) ring.style.opacity = '1';
    props.onFocus?.(e);
  };

  const handleBlur = (e) => {
    const ring = e.currentTarget.querySelector('.md3-focus-ring');
    if (ring) ring.style.opacity = '0';
    props.onBlur?.(e);
  };

  const {
    onKeyDown: _ignoredOnKeyDown,
    onFocus: _ignoredOnFocus,
    onBlur: _ignoredOnBlur,
    ...restProps
  } = props;

  return (
    <Comp
      ref={(node) => { rippleRef.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; }}
      className={`md3-button md3-button--${variant} md3-button--${size} ${className}`}
      style={baseStyle}
      disabled={href ? undefined : (disabled || loading)}
      aria-disabled={href ? (disabled || loading) : undefined}
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      href={href}
      type={href ? undefined : type}
      target={target}
      rel={rel}
      onPointerDown={disabled || loading ? undefined : onPointerDown}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      onBlur={handleBlur}
      {...(loading || disabled ? {...restProps, onClick: undefined} : restProps)}
    >
      <span
        className="md3-focus-ring"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          boxShadow: '0 0 0 2px color-mix(in srgb, var(--md-sys-color-primary) 35%, transparent)',
          pointerEvents: 'none',
          opacity: 0,
        }}
      />
      {loading ? (
        <span aria-hidden className="loading-spinner" style={{
          width:s.icon, height:s.icon, border:'2px solid currentColor', borderTopColor:'transparent',
          borderRadius:'50%', animation:'spin 1s linear infinite'
        }}/>
      ) : (icon || leadingIcon) ? (
        <span aria-hidden="true" className="md3-button__icon" style={{ fontSize:s.icon, lineHeight:1, display:'inline-grid', placeItems:'center' }}>{icon || leadingIcon}</span>
      ) : null}

      <span className="md3-button__label" style={{ whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
        {children}
      </span>

      {trailingIcon && !loading && (
        <span aria-hidden="true" className="md3-button__trailing" style={{ fontSize:s.icon, lineHeight:1, display:'inline-grid', placeItems:'center' }}>
          {trailingIcon}
        </span>
      )}
    </Comp>
  );
});

MD3Button.displayName = 'MD3Button';
export default MD3Button;

// helpers
function adjustPadding(pad, adj) {
  // "12px 20px" => reduce vertical by adj, keep horizontal
  const [py, px] = pad.split(' ').map(v => parseInt(v));
  const clamp = (v, min) => Math.max(v, min);
  const py2 = clamp(py + adj, 6);
  return `${py2}px ${px}px`;
}
