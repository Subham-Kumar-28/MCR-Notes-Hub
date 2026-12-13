import React, { useEffect } from 'react';
import { Download, FileText, X } from 'lucide-react';
import type { NoteRecord } from '../types';

interface PdfPreviewModalProps {
  note: NoteRecord | null;
  blobUrl: string | null;
  onClose: () => void;
  onDownload: (note: NoteRecord) => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  note,
  blobUrl,
  onClose,
  onDownload,
}) => {
  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  if (!note || !blobUrl) return null;

  const isImage = note.fileType === 'JPG' || note.fileType === 'PNG';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl glass-surface-elevated shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="h-5 w-5 shrink-0 text-cyan-500" />
            <div className="min-w-0">
              <h2
                id="preview-modal-title"
                className="truncate font-display text-base font-bold text-slate-900 dark:text-white"
              >
                {note.title}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {note.departmentName} · Semester {note.semester} · {note.subject}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(note)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 dark:bg-slate-950 p-2 sm:p-4 overflow-auto">
          {isImage ? (
            <div className="flex h-full items-center justify-center">
              <img
                src={blobUrl}
                alt={note.title}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>
          ) : (
            <iframe
              src={blobUrl}
              title={`Preview of ${note.title}`}
              className="h-full w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
};
