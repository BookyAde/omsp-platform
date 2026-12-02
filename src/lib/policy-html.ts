/**
 * lib/policy-html.ts
 *
 * Converts an uploaded Word (.docx) file to clean, safe HTML that keeps
 * headings, emphasis, lists, links and tables. Server-side only.
 */

import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";

export const MAX_POLICY_FILE_BYTES = 5 * 1024 * 1024;

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function isLikelyDocx(file: File, bytes: Uint8Array): boolean {
  const nameOk = file.name.toLowerCase().endsWith(".docx");
  const mimeOk = file.type === DOCX_MIME || file.type === "";
  // .docx files are zip archives, which start with "PK".
  const magicOk = bytes[0] === 0x50 && bytes[1] === 0x4b;

  return nameOk && mimeOk && magicOk;
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "hr",
    "strong",
    "em",
    "u",
    "s",
    "sup",
    "sub",
    "blockquote",
    "ul",
    "ol",
    "li",
    "a",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const isExternal = /^https?:/i.test(attribs.href ?? "");

      return {
        tagName,
        attribs: {
          ...attribs,
          ...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {}),
        },
      };
    },
  },
  // Drop empty paragraphs that Word leaves behind as spacing.
  exclusiveFilter: (frame) =>
    frame.tag === "p" && !frame.text.trim() && !frame.mediaChildren.length,
};

export async function convertDocxToHtml(buffer: Buffer): Promise<string> {
  const result = await mammoth.convertToHtml(
    { buffer },
    {
      styleMap: [
        "p[style-name='Title'] => h1:fresh",
        "p[style-name='Subtitle'] => p.policy-subtitle:fresh",
      ],
      // Policies are text and tables only; skip embedded images.
      convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
    }
  );

  const clean = sanitizeHtml(result.value, SANITIZE_OPTIONS)
    // Wrap tables so wide ones scroll sideways on phones instead of
    // breaking the page layout.
    .replace(/<table/g, '<div class="policy-table-wrap"><table')
    .replace(/<\/table>/g, "</table></div>");

  return clean.trim();
}
