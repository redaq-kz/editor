/** Someone in the document. */
export interface Person {
  id: string;
  name: string;
}

export interface EditorEvents {
  /** The document is open and shown. */
  ready: void;
  /** It did not open (`invalid_config_signature`, `document_download_failed`, `not_licensed`, …),
   *  or your server ended the session (`session_ended`). */
  error: { code: string };
  connection: 'online' | 'offline';
  /** Who is in the document, the current user first. */
  users: Person[];
  /** A version reached your callbackUrl. `at`: unix time, ms. */
  saved: { at: number; reason: 'auto' | 'closed' | 'forced' };
  /** People were mentioned in a comment (ids from `setMentions`) or a thread got a reply. */
  mention: { comment: string; anchor: string | null; text: string; users: string[]; replies: string[] };
  /** The user renamed the document (with `permissions.rename`). */
  rename: { title: string };
  /** `customization.imagePicker` was chosen: show your picker, then `insertImage`. */
  pickImage: void;
}

export type EditorEvent = keyof EditorEvents;

/** Template fields of a document. */
export interface Fields {
  variables: { path: string; [k: string]: unknown }[];
  tags: string[];
  errors: { [k: string]: unknown }[];
}

/** A command that failed: `err.message` is the code (`read_only`, `offline`, `save_failed`, …). */
export interface EditorError extends Error {
  /** `fill` with bad data: what is wrong where. */
  issues?: { path: string; code: string }[];
}

export interface Editor {
  /** The iframe the editor lives in. */
  readonly frame: HTMLIFrameElement;
  /** Resolves when the document is shown; rejects with the `error` code. */
  readonly ready: Promise<void>;
  /** `ready`, `error`, `connection` and `users` replay their last value to a late subscriber.
   *  Returns the unsubscribe function. */
  on<E extends EditorEvent>(name: E, fn: (data: EditorEvents[E]) => void): () => void;
  /** The document as it is now to your callbackUrl; resolves once you answered 2xx. */
  save(): Promise<{ at: number }>;
  /** Who `@` offers in comments; call again whenever the list changes. */
  setMentions(people: (Person & { email?: string })[]): Promise<void>;
  /** A picture at the cursor (documents). */
  insertImage(image: Blob): Promise<void>;
  /** Template fields (documents). */
  fields(): Promise<Fields>;
  /** `{{path}}` at the cursor (documents). */
  insertField(path: string): Promise<void>;
  /** Fills the template with your data; the result becomes the document (documents). */
  fill(data: unknown): Promise<void>;
  /** Removes the editor. */
  destroy(): void;
}

export interface RedaqApi {
  Editor: new (target: string | HTMLElement, token: string) => Editor;
}

/** Loads `<server>/api.js` once (`api_not_loaded` if it can't). */
export function loadApi(server: string): Promise<RedaqApi>;

/** The editor in `target` (an element or its id) with a config JWT your server signed. */
export function openEditor(server: string, target: string | HTMLElement, token: string): Promise<Editor>;

export const EVENTS: readonly EditorEvent[];
