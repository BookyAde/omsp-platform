import type { PolicyDocument } from "@/lib/policy-meta";

type PolicyContentProps = {
  doc: Pick<PolicyDocument, "content_html">;
  className?: string;
};

/**
 * Renders sanitised policy HTML (headings, lists, links, tables) with the
 * site's typography. The HTML is cleaned on the server when uploaded.
 */
export default function PolicyContent({ doc, className }: PolicyContentProps) {
  return (
    <div
      className={`policy-prose ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: doc.content_html }}
    />
  );
}
