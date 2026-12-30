"use client";

import { useEffect, useSyncExternalStore } from "react";

/*
  "New chat" and the conversation it clears sit in different branches of the
  Ask Celpare layout: the button is in the history panel, passed to the shell
  as `asideStart`, and the conversation is the page, passed as `children`.

  A link to /ask cannot clear the chat on its own, because a new chat already
  lives at /ask and its id never reaches the URL. Clicking the button while a
  conversation is open there navigates to the page you are already on, React
  keeps the mounted chat exactly as it was, and the next question appends to
  the conversation you thought you had left.

  So the button says so out loud, and the chat listens. One counter is enough:
  there is only ever one conversation on screen, which is a weaker thing to
  rely on than threading a provider through a layout that renders the two as
  sibling props.
*/

let token = 0;
const listeners = new Set<() => void>();

/** Tell the open conversation to start again from empty. */
export function startNewChat() {
  token += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return token;
}

/* The server renders a chat nobody has cleared yet, by definition. */
function getServerSnapshot() {
  return 0;
}

export function useNewChatToken() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/*
  Chats saved since the server last sent the history list. The list is rendered
  by the layout, which does not run again when a new chat takes its URL, so
  without this the panel said "Your chats will appear here" beside an answered
  question (founder, 2026-12-30).
*/
export type SavedChat = { id: string; title: string; updated_at: string };

const NONE: SavedChat[] = [];
let saved: SavedChat[] = NONE;
let owner: string | null = null;
const savedListeners = new Set<() => void>();

export function chatSaved(id: string, title: string) {
  if (saved.some((c) => c.id === id)) return;
  saved = [{ id, title: title.trim().slice(0, 80), updated_at: new Date().toISOString() }, ...saved];
  for (const listener of savedListeners) listener();
}

function subscribeSaved(listener: () => void) {
  savedListeners.add(listener);
  return () => {
    savedListeners.delete(listener);
  };
}

/* Emptied when a different account opens the panel in the same tab, so nobody
   sees the title of somebody else's chat. */
export function useSavedChats(account: string | null) {
  useEffect(() => {
    if (owner === account) return;
    owner = account;
    if (saved.length === 0) return;
    saved = NONE;
    for (const listener of savedListeners) listener();
  }, [account]);
  return useSyncExternalStore(subscribeSaved, () => saved, () => NONE);
}
