"use client";

import { Heart, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { accountHref, commentPageSize, type ReaderComment } from "@/lib/reader";
import { BookmarkButton } from "./BookmarkButton";
import { useReader } from "./ReaderProvider";
import { ShareButton } from "./ShareButton";

const commentDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export function PostActions({ id, href, slide, demo }: { id: string; href: string; slide: number; demo: boolean }) {
  const reader = useReader();
  const { active, client } = reader;
  const available = !demo || !client;
  const liked = reader.likes.includes(id);
  const [liking, setLiking] = useState(false);
  const [likeNotice, setLikeNotice] = useState("");
  const [comments, setComments] = useState<ReaderComment[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [readFailed, setReadFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const slideHref = `${href}?slide=${slide}`;
  const signInHref = accountHref(slideHref);

  async function like() {
    if (liking) return;
    setLiking(true);
    setLikeNotice("");
    try {
      await reader.setLike(id, !liked);
    } catch {
      setLikeNotice("Couldn’t update your like. Try again.");
    } finally {
      setLiking(false);
    }
  }

  async function loadComments(before?: ReaderComment) {
    setReadFailed(false);
    try {
      const page = await reader.readComments(id, before);
      setComments((previous) => before
        ? [...previous, ...page.slice(0, commentPageSize).filter((comment) => !previous.some((item) => item.id === comment.id))]
        : page.slice(0, commentPageSize));
      setHasMore(page.length > commentPageSize);
    } catch {
      setReadFailed(true);
    }
  }

  async function refresh(before?: ReaderComment) {
    setBusy(true);
    await loadComments(before);
    setBusy(false);
  }

  function openComments() {
    dialog.current?.showModal();
    if (active && available && !busy) {
      setNotice("");
      void refresh();
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    setBusy(true);
    setNotice("");
    try {
      await reader.postComment(id, draft.trim());
      setDraft("");
      await loadComments();
    } catch {
      setNotice("Couldn’t post your comment. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(commentId: string) {
    setBusy(true);
    setNotice("");
    try {
      await reader.deleteComment(id, commentId);
      setComments((previous) => previous.filter((comment) => comment.id !== commentId));
    } catch {
      setNotice("Couldn’t delete your comment. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="post-actions" role="group" aria-label="Post actions">
        {available && (active || reader.loading
          ? <button type="button" className="card-action like-action" aria-pressed={liked} aria-label={liked ? "Unlike paper" : "Like paper"}
              disabled={liking || reader.loading || reader.loadError} onClick={() => void like()}>
              <Heart size={20} fill={liked ? "currentColor" : "none"} aria-hidden /><span>Like</span>
            </button>
          : <Link className="card-action" href={signInHref} aria-label="Sign in to like paper">
              <Heart size={20} aria-hidden /><span>Like</span>
            </Link>)}
        {available && <button type="button" className="card-action" onClick={openComments}>
          <MessageCircle size={20} aria-hidden /><span>Comments</span>
        </button>}
        <ShareButton href={slideHref} kind="slide" />
        <div className="post-bookmark"><BookmarkButton id={id} /></div>
        {likeNotice && <span role="status" className="post-action-notice">{likeNotice}</span>}
      </div>
      {available && <dialog ref={dialog} className="visual-dialog comment-dialog" aria-labelledby={titleId}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="visual-dialog-inner">
          <div className="visual-dialog-header">
            <h3 id={titleId}>Comments</h3>
            <button type="button" className="card-action" aria-label="Close comments" onClick={() => dialog.current?.close()}>
              <X size={20} aria-hidden />
            </button>
          </div>
          {active ? <>
            <p className="discussion-scope">{client ? "Visible to signed-in readers." : "Demo discussion stored in this browser."}</p>
            <form className="reader-form comment-form" onSubmit={submit}>
              <label><span className="sr-only">Write a comment</span>
                <textarea name="comment" rows={3} maxLength={1200} required placeholder="Write a comment…"
                  value={draft} onChange={(event) => setDraft(event.target.value)} />
              </label>
              <button className="primary-button" type="submit" disabled={busy || !draft.trim()}>Post comment</button>
            </form>
            {notice && <p className="discussion-scope" role="status">{notice}</p>}
            {readFailed && <p className="discussion-scope" role="status">Couldn’t load comments.{" "}
              <button type="button" className="card-action" disabled={busy} onClick={() => void refresh()}>Try again</button></p>}
            {!comments.length && !readFailed && <p className="discussion-scope" role="status">{busy ? "Loading comments…" : "No comments yet."}</p>}
            <ul className="comment-list">
              {comments.map((comment) => <li key={comment.id}>
                <div className="comment-meta">
                  <strong>{comment.display_name}</strong>
                  <time dateTime={comment.created_at}>{commentDate.format(new Date(comment.created_at))}</time>
                  {comment.mine && <button type="button" className="card-action" disabled={busy} onClick={() => void remove(comment.id)}>Delete</button>}
                </div>
                <p>{comment.body}</p>
              </li>)}
            </ul>
            {hasMore && <button type="button" className="card-action" disabled={busy} onClick={() => void refresh(comments.at(-1))}>Load older comments</button>}
          </> : <p className="discussion-scope"><Link href={signInHref} onClick={() => dialog.current?.close()}>Sign in</Link> to join the discussion.</p>}
        </div>
      </dialog>}
    </>
  );
}
