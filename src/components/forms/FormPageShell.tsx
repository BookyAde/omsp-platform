import { formatDate, isExpired } from "@/lib/utils";
import { normaliseTheme } from "@/lib/form-themes";

interface ShellForm {
  title: string;
  description: string | null;
  deadline: string | null;
  theme?: string | null;
}

interface Props {
  form: ShellForm;
  /** Preview mode: contained inside the builder, header not sticky. */
  preview?: boolean;
  children: React.ReactNode;
}

/**
 * The whole public form page (header, hero, footer) in the form's theme.
 * The live public page and the builder preview both render this, so they
 * can never look different.
 */
export default function FormPageShell({ form, preview = false, children }: Props) {
  const theme = normaliseTheme(form.theme);
  const expired = isExpired(form.deadline);

  return (
    <div
      data-form-theme={theme}
      className={`ft-root ${preview ? "overflow-hidden rounded-2xl border border-ocean-700/60" : "min-h-screen"}`}
    >
      <div className="ft-bg" aria-hidden />

      <header
        className={`${preview ? "" : "sticky top-0 z-30"} border-b-2 backdrop-blur`}
        style={{ borderColor: "var(--ft-top)", background: "var(--ft-surface)" }}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <a href={preview ? undefined : "/"} className="ft-link font-display text-xl">
            OMSP
          </a>
          <a
            href={preview ? undefined : "/opportunities"}
            className="ft-soft font-mono text-xs uppercase tracking-[0.16em]"
          >
            Opportunities
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-6 py-10 lg:py-14">
        <section className="ft-surface ft-top mb-8 p-6 sm:p-8">
          <p className="ft-link mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.22em]">
            OMSP Application Portal
          </p>

          <h1 className="ft-text font-display text-3xl leading-tight lg:text-5xl">
            {form.title || "Untitled form"}
          </h1>

          {form.description && (
            <p className="ft-soft mt-4 max-w-3xl whitespace-pre-line text-sm leading-7 sm:text-base">
              {form.description}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="ft-tag px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em]">
              Professional Application
            </span>

            {form.deadline && (
              <span className="ft-tag px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em]">
                {expired
                  ? `Closed: ${formatDate(form.deadline)}`
                  : `Deadline: ${formatDate(form.deadline)}`}
              </span>
            )}
          </div>
        </section>

        {children}
      </main>

      <footer className="py-6" style={{ borderTop: "1px solid var(--ft-border)" }}>
        <p className="ft-muted text-center text-xs">
          Powered by OMSP &mdash; Organization of Marine Science Professionals
        </p>
      </footer>
    </div>
  );
}
