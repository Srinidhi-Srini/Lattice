"use client";

import { createClient, type User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { commentPageSize, emptyProfile, readerInterests, type ReaderComment, type ReaderProfile } from "@/lib/reader";

const demoKey = "lattice-reader-demo:v1";
const demoEvent = "lattice:reader-demo";
type DemoReader = { active: boolean; profile: ReaderProfile; likes: string[]; threads: Record<string, ReaderComment[]> };
const emptyDemo: DemoReader = { active: false, profile: emptyProfile, likes: [], threads: {} };
let demoMemory: string | undefined;

function readDemo() {
  try { return demoMemory ?? localStorage.getItem(demoKey) ?? ""; } catch { return demoMemory ?? ""; }
}

function subscribeDemo(change: () => void) {
  window.addEventListener(demoEvent, change);
  window.addEventListener("storage", change);
  return () => {
    window.removeEventListener(demoEvent, change);
    window.removeEventListener("storage", change);
  };
}

function parseDemo(raw: string): DemoReader {
  try {
    const data = JSON.parse(raw);
    if (typeof data.active === "boolean" && typeof data.profile?.name === "string"
      && Array.isArray(data.likes) && data.threads && typeof data.threads === "object") {
      return { ...data, profile: { name: data.profile.name, interests: readerInterests(data.profile.interests) } };
    }
  } catch {
    // Missing or invalid local state starts an empty demo.
  }
  return emptyDemo;
}

function updateDemo(change: (previous: DemoReader) => DemoReader) {
  const raw = JSON.stringify(change(parseDemo(readDemo())));
  try {
    localStorage.setItem(demoKey, raw);
    demoMemory = undefined;
  } catch {
    demoMemory = raw;
  }
  window.dispatchEvent(new Event(demoEvent));
}

type LiveData = { userId: string; profile: ReaderProfile; likes: string[]; error: boolean };

function useReaderState(connection: { url: string; key: string } | null) {
  const url = connection?.url;
  const key = connection?.key;
  const client = useMemo(() => url && key ? createClient(url, key, {
    auth: { detectSessionInUrl: false },
  }) : null, [url, key]);
  const [user, setUser] = useState<User | null | undefined>();
  const [liveData, setLiveData] = useState<LiveData | null>(null);
  const raw = useSyncExternalStore(subscribeDemo, readDemo, () => "");
  const demo = useMemo(() => parseDemo(raw), [raw]);
  const userId = user?.id;
  const visibleData = liveData?.userId === userId ? liveData : null;

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !userId) return;
    const controller = new AbortController();
    const signal = controller.signal;
    void (async () => {
      try {
        const [profile, likes] = await Promise.all([
          client.from("lattice_reader_profiles").select("display_name, interests").eq("user_id", userId).abortSignal(signal).maybeSingle(),
          client.from("lattice_reader_likes").select("paper_id").eq("user_id", userId).abortSignal(signal),
        ]);
        if (signal.aborted) return;
        setLiveData({
          userId,
          profile: { name: profile.data?.display_name ?? "", interests: readerInterests(profile.data?.interests) },
          likes: (likes.data ?? []).map(({ paper_id }) => paper_id),
          error: !!(profile.error || likes.error),
        });
      } catch {
        if (!signal.aborted) setLiveData({ userId, profile: emptyProfile, likes: [], error: true });
      }
    })();
    return () => controller.abort();
  }, [client, userId]);

  async function saveProfile(profile: ReaderProfile) {
    const next = { name: profile.name.trim(), interests: readerInterests(profile.interests) };
    if (!next.name || next.name.length > 40) throw new Error("Choose a display name up to 40 characters.");
    if (!client) {
      updateDemo((record) => ({ ...record, active: true, profile: next }));
    } else if (userId) {
      const { error } = await client.from("lattice_reader_profiles").upsert({
        user_id: userId, display_name: next.name, interests: next.interests,
      });
      if (error) throw error;
      setLiveData((current) => ({
        userId, profile: next, likes: current?.userId === userId ? current.likes : [], error: current?.error ?? false,
      }));
    }
  }

  async function signOut() {
    if (!client) {
      updateDemo((record) => ({ ...record, active: false }));
      return;
    }
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw error;
    setLiveData(null);
  }

  async function setLike(paperId: string, liked: boolean) {
    function change(likes: string[]) {
      return liked ? [...new Set([...likes, paperId])] : likes.filter((id) => id !== paperId);
    }
    if (!client) {
      updateDemo((record) => ({ ...record, likes: change(record.likes) }));
    } else if (userId) {
      const table = client.from("lattice_reader_likes");
      const result = liked
        ? await table.upsert({ paper_id: paperId }, { onConflict: "user_id,paper_id", ignoreDuplicates: true })
        : await table.delete().eq("paper_id", paperId);
      if (result.error) throw result.error;
      setLiveData((current) => current?.userId === userId ? { ...current, likes: change(current.likes) } : current);
    }
  }

  async function readComments(paperId: string, before?: ReaderComment) {
    if (!client) {
      const comments = parseDemo(readDemo()).threads[paperId] ?? [];
      const start = before ? comments.findIndex(({ id }) => id === before.id) + 1 : 0;
      return comments.slice(start, start + commentPageSize + 1);
    }
    const { data, error } = await client.rpc("read_lattice_comments", {
      p_paper_id: paperId, p_before_date: before?.created_at ?? null, p_before_id: before?.id ?? null,
    });
    if (error) throw error;
    return data as ReaderComment[];
  }

  async function postComment(paperId: string, body: string) {
    if (!client) {
      const comment: ReaderComment = {
        id: crypto.randomUUID(), body, display_name: demo.profile.name || "Reader",
        created_at: new Date().toISOString(), mine: true,
      };
      updateDemo((record) => ({
        ...record, threads: { ...record.threads, [paperId]: [comment, ...(record.threads[paperId] ?? [])] },
      }));
      return;
    }
    const { error } = await client.rpc("post_lattice_comment", { p_paper_id: paperId, p_body: body });
    if (error) throw error;
  }

  async function deleteComment(paperId: string, id: string) {
    if (!client) {
      updateDemo((record) => ({
        ...record, threads: { ...record.threads, [paperId]: (record.threads[paperId] ?? []).filter((comment) => comment.id !== id) },
      }));
      return;
    }
    const { error } = await client.rpc("delete_lattice_comment", { p_comment_id: id });
    if (error) throw error;
  }

  return {
    client, user, active: client ? !!user : demo.active,
    loading: !!client && (user === undefined || (!!user && !visibleData)),
    profile: client ? visibleData?.profile ?? emptyProfile : demo.profile,
    likes: client ? visibleData?.likes ?? [] : demo.active ? demo.likes : [],
    loadError: visibleData?.error ?? false,
    saveProfile, signOut, setLike, readComments, postComment, deleteComment,
  };
}

const ReaderContext = createContext<ReturnType<typeof useReaderState> | null>(null);

export function ReaderProvider({ connection, children }: { connection: { url: string; key: string } | null; children: ReactNode }) {
  const reader = useReaderState(connection);
  return <ReaderContext.Provider value={reader}>{children}</ReaderContext.Provider>;
}

export function useReader() {
  const reader = useContext(ReaderContext);
  if (!reader) throw new Error("ReaderProvider is missing.");
  return reader;
}
