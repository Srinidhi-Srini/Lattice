"use client";

import { Bookmark } from "lucide-react";
import { useState } from "react";
import { toggleBookmark, useBookmarks } from "@/lib/bookmarks";

export function BookmarkButton({ id }: { id: string }) {
  const bookmarks = useBookmarks();
  const [notice, setNotice] = useState("");
  const saved = !!bookmarks?.includes(id);

  function toggle() {
    const result = toggleBookmark(id);
    setNotice(
      !result.persisted && result.saved
        ? "Browser storage is unavailable. Saved for this visit."
        : "",
    );
  }

  return (
    <>
      <button type="button" className="card-action" onClick={toggle} aria-pressed={saved}
        aria-label={saved ? "Remove bookmark" : "Bookmark paper"}>
        <Bookmark size={16} fill={saved ? "currentColor" : "none"} aria-hidden />
        <span>{saved ? "Saved" : "Save"}</span>
      </button>
      {notice && <span role="status" className="bookmark-notice">{notice}</span>}
    </>
  );
}
