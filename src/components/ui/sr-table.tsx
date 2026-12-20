// The numbers of a chart for screen readers, since the chart itself is a picture (WCAG 1.1.1). The sr-only box is
// a div around the table: a table ignores overflow, so on its own it would stick out and scroll the page sideways
// on a phone. Server-safe: no state, no handlers.

export interface ScreenReaderRow {
  key: string;
  label: string;
  value: number | string;
}

export function ScreenReaderTable({ caption, rows }: { caption: string; rows: ScreenReaderRow[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}><th scope="row">{row.label}</th><td>{row.value}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
