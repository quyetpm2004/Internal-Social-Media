import { useState } from "react";
import { Download, FileText } from "lucide-react";
import Lightbox from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import { useTranslation } from "react-i18next";
import type { Post } from "@/features/new-feed/types/post.type";

type PostAttachmentsProps = {
  attachments: NonNullable<Post["attachments"]>;
};

export default function PostAttachments({ attachments }: PostAttachmentsProps) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(-1);

  const images = attachments.filter((item) => item.attachmentType === "IMAGE");
  const videos = attachments.filter((item) => item.attachmentType === "VIDEO");
  const files = attachments.filter((item) => item.attachmentType === "FILE");

  return (
    <>
      {images.length > 0 && (
        <div
          className={`grid gap-1 rounded-xl overflow-hidden mb-4 ${
            images.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          {images.slice(0, 4).map((item, imageIndex) => (
            <button
              type="button"
              key={item.fileUrl}
              className={`relative bg-slate-100 overflow-hidden ${
                images.length === 3 && imageIndex === 0 ? "row-span-2" : ""
              } ${images.length === 1 ? "aspect-auto" : "aspect-square"}`}
              onClick={() => setIndex(imageIndex)}
            >
              <img
                src={item.fileUrl}
                className="w-full h-full object-cover hover:brightness-90 transition-all cursor-pointer"
                alt={`Post content ${imageIndex + 1}`}
              />

              {images.length > 4 && imageIndex === 3 && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center pointer-events-none">
                  <span className="text-white text-2xl font-bold">
                    +{images.length - 4}
                  </span>
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {videos.length > 0 && (
        <div className="space-y-3 mb-4">
          {videos.map((video) => (
            <div
              key={video.fileUrl}
              className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
            >
              <video controls className="w-full max-h-[500px] bg-black">
                <source src={video.fileUrl} />
                {t("common.videoNotSupported")}
              </video>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-2 mb-4">
          {files.map((file) => (
            <a
              key={file.fileUrl}
              href={file.fileUrl}
              download
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={18} className="text-slate-500 shrink-0" />
                <span className="text-sm truncate">
                  {file.fileName || t("common.attachmentFile")}
                </span>
              </div>

              <Download size={18} className="text-slate-500 shrink-0" />
            </a>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <Lightbox
          index={index}
          open={index >= 0}
          close={() => setIndex(-1)}
          slides={images.map((item) => ({ src: item.fileUrl }))}
        />
      )}
    </>
  );
}
