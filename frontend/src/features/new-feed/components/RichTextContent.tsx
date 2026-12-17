import { useMemo, useState, type MouseEvent } from "react";
import Lightbox from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import MentionText from "@/features/mention/components/MentionText";
import {
  containsMentionHtml,
  hasMentionTokens,
  replaceMentionTokensWithHtml,
} from "@/features/mention/utils/mention";
import {
  resolveContentFormat,
  sanitizePostHtml,
  type PostContentFormat,
} from "@/features/new-feed/utils/rich-text";
import "@/features/new-feed/styles/rich-text.css";

type RichTextContentProps = {
  content: string;
  contentFormat?: PostContentFormat | null;
  className?: string;
  zoomImages?: boolean;
};

const RICH_TEXT_DISPLAY_CLASS =
  "rich-text-display text-slate-700 dark:text-slate-300 leading-relaxed text-sm break-words " +
  "[&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic " +
  "[&_u]:underline [&_s]:line-through [&_strike]:line-through " +
  "[&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-2 [&_h1]:mb-1 " +
  "[&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-2 [&_h2]:mb-1 " +
  "[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-1.5 [&_h3]:mb-0.5 " +
  "[&_p]:mb-1 [&_p:last-child]:mb-0 [&_br]:leading-normal " +
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 " +
  "[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1 " +
  "[&_a]:text-blue-600 [&_a]:underline dark:[&_a]:text-blue-400 " +
  "[&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:my-1 " +
  "[&_code]:font-mono [&_code]:text-[0.85em] [&_code]:bg-slate-100 [&_code]:rounded [&_code]:px-1 dark:[&_code]:bg-slate-800 " +
  "[&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-100 [&_pre]:p-3 [&_pre]:my-1 dark:[&_pre]:bg-slate-800 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 " +
  "[&_hr]:my-3 [&_hr]:border-slate-200 " +
  "[&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg";

const RichTextContent = ({
  content,
  contentFormat,
  className = "",
  zoomImages = false,
}: RichTextContentProps) => {
  const [slides, setSlides] = useState<{ src: string }[]>([]);
  const [index, setIndex] = useState(-1);
  const rendered = useMemo(() => {
    if (!content?.trim()) return null;

    const format = resolveContentFormat(content, contentFormat);

    if (format === "PLAIN") {
      if (containsMentionHtml(content)) {
        return {
          type: "html" as const,
          html: sanitizePostHtml(content),
        };
      }

      if (hasMentionTokens(content)) {
        return { type: "plain-mentions" as const, text: content };
      }

      return { type: "plain" as const, text: content };
    }

    return {
      type: "html" as const,
      html: sanitizePostHtml(replaceMentionTokensWithHtml(content)),
    };
  }, [content, contentFormat]);

  if (!rendered) return null;

  if (rendered.type === "plain") {
    return (
      <p
        className={`${RICH_TEXT_DISPLAY_CLASS} whitespace-pre-wrap ${className}`}
      >
        {rendered.text}
      </p>
    );
  }

  if (rendered.type === "plain-mentions") {
    return (
      <p className={`${RICH_TEXT_DISPLAY_CLASS} ${className}`}>
        <MentionText content={rendered.text} />
      </p>
    );
  }

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLImageElement)) return;
    const images = Array.from(event.currentTarget.querySelectorAll("img"));
    event.preventDefault();
    event.stopPropagation();
    setSlides(images.map((image) => ({ src: image.src })));
    setIndex(images.indexOf(event.target));
  };

  if (!zoomImages) {
    return (
      <div
        className={`${RICH_TEXT_DISPLAY_CLASS} ${className}`}
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />
    );
  }

  return (
    <>
      <div
        className={`${RICH_TEXT_DISPLAY_CLASS} [&_img]:cursor-zoom-in ${className}`}
        onClick={handleClick}
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />
      <Lightbox
        index={index}
        open={index >= 0}
        close={() => setIndex(-1)}
        slides={slides}
      />
    </>
  );
};

export default RichTextContent;
