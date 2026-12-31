import { htmlToText } from "html-to-text";
import mammoth from "mammoth";

export class DocumentReadError extends Error {}

function readTxt(buffer: Buffer) {
  const isUtf16 = buffer[0] === 0xff && buffer[1] === 0xfe;
  try {
    return new TextDecoder(isUtf16 ? "utf-16le" : "utf-8", {
      fatal: true,
    }).decode(buffer);
  } catch {
    throw new DocumentReadError(
      "Không đọc được tệp .txt, hãy lưu lại với bảng mã UTF-8",
    );
  }
}

async function readDocx(buffer: Buffer) {
  let html: string;
  try {
    const result = await mammoth.convertToHtml(
      { buffer },
      { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    html = result.value;
  } catch {
    throw new DocumentReadError("Tệp .docx bị hỏng hoặc không đúng định dạng");
  }

  const text = htmlToText(html, {
    wordwrap: false,
    formatters: {
      cell: (element, walk, builder) => {
        walk(element.children, builder);
        builder.addInline(" | ");
      },
      paragraph: (element, walk, builder) => {
        const inCell = ["td", "th"].includes(element.parent?.name ?? "");
        if (!inCell) builder.openBlock({ leadingLineBreaks: 1 });
        walk(element.children, builder);
        if (inCell) builder.addInline(" ");
        else builder.closeBlock({ trailingLineBreaks: 1 });
      },
    },
    selectors: [
      { selector: "img", format: "skip" },
      { selector: "a", options: { ignoreHref: true } },
      { selector: "ul", options: { itemPrefix: "- " } },
      ...["h1", "h2", "h3", "h4", "h5", "h6"].map((selector) => ({
        selector,
        options: { uppercase: false },
      })),
      { selector: "table", format: "block" },
      {
        selector: "tr",
        format: "block",
        options: { leadingLineBreaks: 1, trailingLineBreaks: 1 },
      },
      { selector: "td", format: "cell" },
      { selector: "th", format: "cell" },
      { selector: "p", format: "paragraph" },
    ],
  });
  return text.replace(/[ \t]*\|[ \t]*$/gm, "");
}

export async function readDocument(fileName: string, buffer: Buffer) {
  const extension = fileName.split(".").pop()?.toLowerCase();
  let text: string;
  if (extension === "txt") text = readTxt(buffer);
  else if (extension === "docx") text = await readDocx(buffer);
  else throw new DocumentReadError("Chỉ hỗ trợ tệp .txt và .docx");

  const cleaned = text
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!cleaned) throw new DocumentReadError("Tệp không có nội dung chữ");
  return cleaned;
}
