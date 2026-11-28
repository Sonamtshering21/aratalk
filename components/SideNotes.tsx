/** Desktop-only margin column: the house rules, pinned like a notice. */
export function SideNotes() {
  return (
    <aside aria-label="House rules" className="hidden lg:block">
      <div className="sticky top-24 border-t-2 border-espresso pt-3 text-sm leading-relaxed text-ink-soft">
        <h2 className="font-serif text-lg font-semibold text-espresso">At this table</h2>
        <ol className="mt-3 space-y-3">
          <li>
            <span className="font-semibold text-ink">No names.</span> Not yours, not anyone
            else&apos;s.
          </li>
          <li>
            <span className="font-semibold text-ink">Be kind.</span> Argue with the idea, not the
            person.
          </li>
          <li>
            <span className="font-semibold text-ink">Five reports</span> and a post or comment
            goes quiet on its own.
          </li>
          <li>
            <span className="font-semibold text-ink">Text only,</span> with two links at most.
          </li>
        </ol>
        <div className="weave-rule mt-5" aria-hidden="true" />
      </div>
    </aside>
  );
}
