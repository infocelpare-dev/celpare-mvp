import { createClient } from "@/lib/supabase/server";
import type { ToolCitation } from "./types";
import type { ModelCardData } from "@/components/ask/tool-cards";

/*
  Conversation persistence, for signed in people only.

  Anonymous chats are never written (D36), which is why every function here
  starts by needing a user. That is not a limitation to work around later: it is
  the reason the anonymous path has no RLS surface and no retention question.

  Writes go through the caller's own session, so RLS is what enforces ownership.
  The service role is not used here on purpose: a conversation is user shaped
  data and D21 says the service role never touches a user shaped request.
*/

export type ConversationSummary = {
  id: string;
  title: string | null;
  updated_at: string;
};

export async function listConversations(limit = 100): Promise<ConversationSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[ai] listing conversations failed", error.code, error.message);
    return [];
  }
  return data ?? [];
}

/* Models share messages.citations with tools, marked kind "model" (2026-10-07). */
export type StoredModel = ModelCardData & { kind: "model" };

/*
  What an answer was built from, kept in messages.tool_calls (always [] before
  2026-11-04): the web sources shown under it, and for deep research a summary
  of the work and the figures the fact check could not confirm. Without it a
  reopened deep research chat showed [n] markers with nothing behind them and
  read as a catalogue only answer (founder, D231).
*/
export type ResearchMeta = { kind: "choose" | "build"; searches: number; pagesRead: number; compared: number };
export type AnswerRecord = {
  type: "answer";
  sources: { title: string; url: string; snippet: string }[];
  research: ResearchMeta | null;
  unconfirmed: string[];
  /* Deep research only: every activity line, shown under View research. */
  trail?: string[];
};

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: ToolCitation[];
  models: ModelCardData[];
  sources: AnswerRecord["sources"];
  research: ResearchMeta | null;
  unconfirmed: string[];
  trail: string[];
};

function recordOf(raw: unknown): AnswerRecord | null {
  if (!Array.isArray(raw)) return null;
  const r = raw.find((x) => x && typeof x === "object" && (x as { type?: unknown }).type === "answer") as AnswerRecord | undefined;
  return r ?? null;
}

export async function loadConversation(
  id: string,
): Promise<{ title: string | null; messages: StoredMessage[] } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS restricts both of these to the caller's own rows, so a guessed id
  // returns nothing rather than somebody else's chat.
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, title")
    .eq("id", id)
    .maybeSingle();

  if (!conversation) return null;

  const { data: messages, error } = await supabase
    .from("messages")
    .select("id, role, content, citations, tool_calls")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true })
    /* A question and its answer are saved in one insert, so they share a time
       to the microsecond and the database may return either first. A reopened
       chat then began with the answer and the question looked lost (founder,
       2026-12-30). "user" sorts after "assistant", so descending puts it first. */
    .order("role", { ascending: false });

  if (error) {
    console.error("[ai] loading messages failed", error.code, error.message);
    return null;
  }

  return {
    title: conversation.title,
    messages: (messages ?? []).map((m) => {
      const record = recordOf(m.tool_calls);
      return {
      id: m.id,
      sources: record?.sources ?? [],
      research: record?.research ?? null,
      unconfirmed: record?.unconfirmed ?? [],
      trail: Array.isArray(record?.trail) ? record.trail.filter((x): x is string => typeof x === "string").slice(0, 60) : [],
      role: m.role,
      content: m.content,
      citations: ((m.citations ?? []) as (ToolCitation | StoredModel)[]).filter(
        (c): c is ToolCitation => (c as StoredModel).kind !== "model",
      ),
      models: ((m.citations ?? []) as (ToolCitation | StoredModel)[])
        .filter((c): c is StoredModel => (c as StoredModel).kind === "model")
        .map((c): ModelCardData => {
          const { kind, ...card } = c;
          void kind;
          return card;
        }),
      };
    }),
  };
}

/* One line for the sidebar, from the message that earned it. */
function titleFor(message: string): string {
  const trimmed = message.trim();
  return trimmed.length > 57 ? `${trimmed.slice(0, 57)}...` : trimmed;
}

/*
  Has this conversation only ever been small talk?

  Read from the messages rather than stored on the row. Small talk is answered
  locally with no model call and saved with `model = 'local'`, so a chat with
  no model written answer has never been about anything yet. That beats a
  column that would need a migration and then need keeping true.

  A user row carries `model` null, and in SQL `null <> 'local'` is null rather
  than true, so those rows cannot satisfy this filter. The role check is there
  anyway, because relying on that would be a trick rather than a rule.
*/
async function titleIsProvisional(
  supabase: Awaited<ReturnType<typeof createClient>>,
  conversationId: string,
  title: string | null,
): Promise<boolean> {
  if (!title) return true;
  const { data } = await supabase
    .from("messages")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("role", "assistant")
    .neq("model", "local")
    .limit(1)
    .maybeSingle();
  return !data;
}

/* Creates the conversation on the first message and titles it from that
   message. Returns null when nothing should be saved, which is the anonymous
   case and the "history off in settings" case.

   `provisional` marks a title that is only standing in until there is a better
   one. A greeting names the chat "hi", which is true and is not a topic, so
   the first real question takes the name over. Founder instruction
   2026-09-18: every chat carries a topic, and the list never shows a row
   called "New chat". */
export async function ensureConversation(
  userId: string,
  firstMessage: string,
  existingId?: string | null,
  provisional = false,
): Promise<string | null> {
  const supabase = await createClient();

  if (existingId) {
    const { data } = await supabase
      .from("conversations")
      .select("id, title")
      .eq("id", existingId)
      .maybeSingle();
    if (data) {
      /* A real question claims the name off a greeting, and off any row that
         reached the database without a title. */
      if (!provisional && (await titleIsProvisional(supabase, data.id, data.title))) {
        const { error } = await supabase
          .from("conversations")
          .update({ title: titleFor(firstMessage) })
          .eq("id", data.id);
        if (error) {
          // A chat keeping the wrong name is a smaller loss than a turn that
          // never gets written, so this is logged, not thrown.
          console.error("[ai] titling the conversation failed", error.code, error.message);
        }
      }
      return data.id;
    }
    // An id that does not resolve is treated as absent rather than as an
    // error: the likeliest cause is a stale tab pointing at a deleted chat.
  }

  const { data, error } = await supabase
    .from("conversations")
    .insert({
      user_id: userId,
      title: titleFor(firstMessage),
      feature: "ask",
    })
    .select("id")
    .single();

  if (error) {
    console.error("[ai] creating conversation failed", error.code, error.message);
    return null;
  }
  return data.id;
}

export async function saveTurn(opts: {
  conversationId: string;
  question: string;
  answer: string;
  citations: (ToolCitation | StoredModel)[];
  record?: AnswerRecord | null;
  model: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
}): Promise<void> {
  const supabase = await createClient();

  /*
    Both rows must carry the same keys.

    PostgREST builds one INSERT from the union of the keys across the array and
    sends an explicit NULL for any key an object is missing, rather than letting
    the column default apply. So omitting input_tokens on the user row does not
    give it 0, it gives it NULL and the not-null constraint rejects the whole
    insert. This failed exactly that way the first time it ran.
  */
  const { error } = await supabase.from("messages").insert([
    {
      conversation_id: opts.conversationId,
      role: "user",
      content: opts.question,
      citations: [],
      tool_calls: [],
      model: null,
      provider: null,
      input_tokens: 0,
      output_tokens: 0,
    },
    {
      conversation_id: opts.conversationId,
      role: "assistant",
      content: opts.answer,
      citations: opts.citations,
      tool_calls: opts.record ? [opts.record] : [],
      model: opts.model,
      provider: opts.provider,
      input_tokens: opts.inputTokens,
      output_tokens: opts.outputTokens,
    },
  ]);

  if (error) {
    console.error("[ai] saving turn failed", error.code, error.message);
    return;
  }

  // Touch the conversation so the sidebar orders by real activity. The trigger
  // only fires on update, and inserting a message is not one.
  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", opts.conversationId);
}

export async function deleteConversation(id: string): Promise<boolean> {
  const supabase = await createClient();

  /*
    Soft delete, per 03-data-model.md: user generated content is never hard
    deleted, and the RLS policy already hides a row once `deleted_at` is set.

    Through an RPC rather than an UPDATE, and not by choice. On an UPDATE
    PostgreSQL applies the table's SELECT policy to the new row as well, so the
    row has to stay visible to whoever changed it. `conversations_own` requires
    `deleted_at is null` to see a row at all, which means stamping `deleted_at`
    makes the new row fail that read check: Postgres rejects it with 42501 and
    no policy on the write side can help. `delete_conversation` runs as the
    table owner and carries the ownership predicate in its own body, so the
    read policy stays exactly as strict as it was.

    This is why the function returns false where it used to return true: the
    RPC reports whether a row was actually stamped, so a chat that was already
    deleted, or was never yours, comes back as false rather than as a silent
    success.
  */
  const { data, error } = await supabase.rpc("delete_conversation", { p_id: id });

  if (error) {
    console.error("[ai] deleting conversation failed", error.code, error.message);
    return false;
  }
  return data === true;
}
