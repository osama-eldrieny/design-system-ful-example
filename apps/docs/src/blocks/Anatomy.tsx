import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ThemeProvider } from '@ds/react';
import type { ComponentMeta } from '../../../../packages/react/src/meta';
import { layoutAnatomy, type AnatomyLayout } from './anatomy-layout';
import { useDocsTheme } from './theme-globals';
import './blocks.css';

/**
 * Numbered diagram: renders a live example and points a numbered marker at each part.
 *
 * The parts, their order and the CSS selector that finds each one in the example all come
 * from `meta.anatomy`, so the diagram and the table below it can never disagree. A part with
 * no `selector` (a scrim, a hover-only layer) is listed in the table as "not shown".
 */
export function Anatomy({
  meta,
  children,
}: {
  meta: ComponentMeta;
  /** The live example to number. Overlays (tooltips, toasts) leave it out: parts table only. */
  children?: ReactNode;
}) {
  const [theme] = useDocsTheme();
  const canvas = useRef<HTMLDivElement>(null);
  const subject = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<AnatomyLayout | null>(null);

  useLayoutEffect(() => {
    const host = canvas.current;
    const inner = subject.current;
    if (!host || !inner) return;
    const place = () => setLayout(layoutAnatomy(host, inner, meta.anatomy));
    place();
    const resize = new ResizeObserver(place);
    resize.observe(host);
    resize.observe(inner);
    // Images, fonts and async content change the example after first paint.
    const mutation = new MutationObserver(place);
    mutation.observe(inner, { childList: true, subtree: true, attributes: true });
    void document.fonts?.ready.then(place);
    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, [meta.anatomy, theme]);

  const shown = new Set(layout?.markers.map((m) => m.index));
  const missing = layout?.missing ?? [];

  return (
    <div
      className="docs-block docs-anatomy"
      data-anatomy-missing={missing.length ? missing.join('|') : undefined}
      data-anatomy-shown={children ? [...shown].length : undefined}
    >
      {children && (
        <ThemeProvider theme={theme} className="ds-canvas docs-anatomy__stage">
          <div
            ref={canvas}
            className="docs-anatomy__canvas"
            style={{ minBlockSize: layout?.minHeight }}
            role="group"
            aria-label="Example with numbered parts, listed in the table below"
          >
            <div ref={subject} className="docs-anatomy__subject">
              {children}
            </div>
            {layout && (
              <svg
                className="docs-anatomy__overlay"
                width={layout.width}
                height={layout.height}
                aria-hidden="true"
              >
                {layout.markers.map((m) => (
                  <g
                    key={m.index}
                    data-part={m.index + 1}
                    data-side={m.side}
                    data-blocked={m.blocked}
                  >
                    <polyline className="docs-anatomy__halo" points={m.points} />
                    <polyline className="docs-anatomy__leader" points={m.points} />
                    <circle className="docs-anatomy__dot" cx={m.ax} cy={m.ay} r={3.5} />
                    <circle className="docs-anatomy__badge" cx={m.mx} cy={m.my} r={11} />
                    <text className="docs-anatomy__number" x={m.mx} y={m.my}>
                      {m.index + 1}
                    </text>
                  </g>
                ))}
              </svg>
            )}
          </div>
        </ThemeProvider>
      )}
      <div className="docs-table-wrap docs-anatomy__parts">
        <table className="docs-table docs-anatomy__table">
          <thead className="docs-sr-only">
            <tr>
              <th scope="col">Number</th>
              <th scope="col">Part</th>
              <th scope="col">Description</th>
            </tr>
          </thead>
          <tbody>
            {meta.anatomy.map((part, i) => {
              const drawn = !children || shown.has(i);
              return (
                <tr key={part.name}>
                  <td className="docs-anatomy__num-cell">
                    <span className="docs-num" data-hollow={children && !drawn ? '' : undefined}>
                      {i + 1}
                    </span>
                  </td>
                  <th scope="row" className="docs-anatomy__name">
                    {part.name}
                    {part.optional && <span className="docs-anatomy__tag">Optional</span>}
                    {children && !drawn && (
                      <span className="docs-anatomy__tag docs-anatomy__tag--quiet">Not shown</span>
                    )}
                  </th>
                  <td>{part.description}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
