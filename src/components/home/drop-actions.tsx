"use client";
import { useTranslations } from "next-intl";
import { ModalSurface } from "@/components/ui/modal-surface";
import { UseIn } from "@/components/workspace/use-in";
import { destinations } from "@/lib/workspace/handoff";
import { useState } from "react";
export default function DropActions({ files, close }: { files: File[]; close: () => void }) {
  const t = useTranslations("common");
  const [error, setError] = useState(false);
  return (
    <ModalSurface
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={t("files") + " · " + files.length}
      closeLabel={t("close")}
    >
      <p className="mb-4 truncate">{files[0].name}</p>
      {destinations(files).length ? (
        <UseIn
          files={files.map((blob) => ({ blob, name: blob.name }))}
          disabled={false}
          onError={() => setError(true)}
        />
      ) : (
        <p>{t("unsupported")}</p>
      )}
      {error && <p role="alert">{t("error")}</p>}
    </ModalSurface>
  );
}
