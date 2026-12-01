/** The header every signed-in page shares: one line, an underlined accent word, tools to the side. */
export default function PageHeader({ title, accent, subtitle, children }) {
  return (
    <header className="pg-head">
      <div className="pg-head-text">
        <h1>
          {title} <em>{accent}</em>
        </h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children ? <div className="pg-head-tools">{children}</div> : null}
    </header>
  );
}
