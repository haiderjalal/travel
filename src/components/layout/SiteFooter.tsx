import type { Dictionary } from "@/lib/i18n/dictionaries";

interface SiteFooterProps {
  dictionary: Dictionary;
}

export function SiteFooter({ dictionary }: SiteFooterProps): React.JSX.Element {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-text-muted sm:px-6">
        {dictionary.footer.note}
      </p>
    </footer>
  );
}
