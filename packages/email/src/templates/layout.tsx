import { privacyUrl } from './privacy.ts';
import { base } from './styles.ts';

import type { CSSProperties, ReactNode } from 'react';

/*
 * The few building blocks our emails need. Email apps only lay out tables reliably (Outlook for
 * Windows still renders with Word), so every block is a one-cell presentation table with inline
 * styles. React Email's own components moved into its `react-email` package in version 6, which
 * also installs its preview server (esbuild, Babel, socket.io), so we keep these small ones and
 * use React Email only to render.
 */

interface BlockProps {
  readonly children: ReactNode;
  readonly style?: CSSProperties;
  readonly className?: string;
}

/** A full-width block: one table, one cell. */
export function Block({ children, style, className }: BlockProps) {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} border={0}>
      <tbody>
        <tr>
          <td className={className} style={style}>
            {children}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export interface CellProps extends BlockProps {
  /** Unique within the row, e.g. `home`. */
  readonly id: string;
  readonly width?: string;
  readonly align?: 'left' | 'center' | 'right';
}

/** One row of cells side by side, such as home | v | away. */
export function Columns({
  cells,
  style,
  className,
}: {
  readonly cells: readonly CellProps[];
  readonly style?: CSSProperties;
  readonly className?: string;
}) {
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      className={className}
      style={{ borderCollapse: 'separate', ...style }}
    >
      <tbody>
        <tr>
          {cells.map((cell) => (
            <td
              key={cell.id}
              width={cell.width}
              align={cell.align}
              className={cell.className}
              style={cell.style}
            >
              {cell.children}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** The inbox preview line: hidden in the email itself. */
export function PreviewText({ children }: { readonly children: string }) {
  return (
    <div
      style={{
        display: 'none',
        overflow: 'hidden',
        lineHeight: '1px',
        opacity: 0,
        maxHeight: 0,
        maxWidth: 0,
      }}
    >
      {children}
    </div>
  );
}

/**
 * The whole document: color-scheme hints, a style block for dark mode, a centred column, and the
 * Privacy link under it all (#643).
 */
export function EmailDocument({
  preview,
  css,
  bodyStyle,
  bodyClassName,
  width,
  appLink,
  children,
}: {
  readonly preview: string;
  readonly css: string;
  readonly bodyStyle: CSSProperties;
  readonly bodyClassName: string;
  /** Column width in px. */
  readonly width: number;
  /** Any link to the app in this email: the Privacy link goes to the same site. */
  readonly appLink: string;
  readonly children: ReactNode;
}) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{css}</style>
      </head>
      <body
        className={bodyClassName}
        style={{ margin: 0, backgroundColor: bodyStyle.backgroundColor }}
      >
        <PreviewText>{preview}</PreviewText>
        <Block className={bodyClassName} style={bodyStyle}>
          <table
            role="presentation"
            align="center"
            width="100%"
            cellPadding={0}
            cellSpacing={0}
            border={0}
            style={{ maxWidth: `${String(width)}px` }}
          >
            <tbody>
              <tr>
                <td>
                  {children}
                  <p className="kc-muted" style={base.footer}>
                    <a
                      href={privacyUrl(appLink)}
                      style={{ color: 'inherit', textDecoration: 'underline' }}
                    >
                      Privacy
                    </a>
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </Block>
      </body>
    </html>
  );
}
