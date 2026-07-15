"use client";

import { useRef, useState } from "react";
import { useConvex } from "convex/react";
import { api } from "@/convex/_generated/api";

interface AvatarUploadProps {
  value: string | undefined;
  onChange: (avatarUrl: string | undefined) => void;
  /** Used to render a stable placeholder preview before anything is uploaded. */
  fallbackSeed: string;
}

export function AvatarUpload({ value, onChange, fallbackSeed }: AvatarUploadProps) {
  const convex = useConvex();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSrc =
    value ||
    `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(fallbackSeed || "user")}`;

  async function handleFile(file: File) {
    setError(null);
    setUploading(true);
    try {
      const uploadUrl = await convex.mutation(api.files.generateUploadUrl, {});
      const result = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!result.ok) {
        throw new Error("Upload failed");
      }
      const { storageId } = await result.json();
      const url = await convex.query(api.files.getFileUrl, { storageId });
      if (!url) {
        throw new Error("Could not resolve uploaded file URL");
      }
      onChange(url);
    } catch {
      setError("Could not upload that image. Try a different file.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={previewSrc}
        alt="Avatar preview"
        width={64}
        height={64}
        className="h-16 w-16 shrink-0 rounded-full bg-[#1e1f22] object-cover"
      />
      <div className="flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="rounded bg-[#4e5058] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#6d6f78] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? "Uploading…" : value ? "Change avatar" : "Upload avatar"}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="text-xs text-gray-400 underline hover:text-gray-300"
          >
            Remove
          </button>
        )}
        {error && <p className="text-xs text-red-400">{error}</p>}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
