/** What the editor opens and for whom (signed by `signConfig`). */
export interface EditorConfig {
  document: {
    /** Content id, up to 256 chars: everyone on one key edits together. */
    key: string;
    /** Where the Redaq server downloads the file (GET, on the key's first open and when `sha256` changes). */
    url: string;
    fileType: 'docx' | 'odt' | 'xlsx' | 'ods' | 'pptx' | 'csv' | 'txt' | 'md';
    title?: string;
    /**
     * SHA-256 (hex) of the file at `url` now (for a file the Redaq server saved: the callback's
     * `sha256`). A hash the key's room does not know means the file was replaced under the key:
     * the Redaq server hands the old room's unsaved edits over (`superseded`) and imports the file.
     */
    sha256?: string;
    permissions?: {
      edit?: boolean;
      comment?: boolean;
      review?: boolean;
      download?: boolean;
      print?: boolean;
      copy?: boolean;
      rename?: boolean;
    };
  };
  editor: {
    user: { id: string; name?: string };
    lang?: 'ru' | 'kk' | 'en';
    mode?: 'edit' | 'view';
    /** Where saved versions go; without it edits never come back. */
    callbackUrl?: string;
    /** A thread to open at once (from a `mention` event). */
    comment?: string;
    customization?: {
      hide?: ('menu' | 'toolbar' | 'statusbar')[];
      imagePicker?: string;
      logo?: { url: string };
      accent?: string;
    };
  };
}

/** What the server's callback JWT says. */
export interface CallbackClaims {
  key: string;
  /**
   * `saved`: the file is the body. `closed`: no body, nobody changed anything.
   * `superseded`: edits to the previous file under this key (you replaced the file): keep them
   * as a copy or a side version, never as the current file.
   */
  status: 'saved' | 'closed' | 'superseded';
  reason: 'auto' | 'closed' | 'forced' | 'replaced';
  /**
   * With `saved`: SHA-256s of your files this content stems from. Your current file's hash
   * not among them — you replaced the file under the key meanwhile: keep the body as a copy.
   */
  base?: string[];
  /** The body's format (`saved` and `superseded`). */
  fileType?: string;
  sha256?: string;
  /** Who changed it since you last got it, the last one last. */
  authors: { id: string; name: string }[];
  iat: number;
  exp: number;
}

export interface SessionState {
  key: string;
  title: string;
  users: { id: string; name: string }[];
  saved_at_ms: number | null;
  ended_at_ms: number | null;
}

/** HS256 JWT of `claims`. */
export function sign(claims: object, secret: string): string;
/** The claims of an HS256 JWT signed with `secret` and not expired, else null. */
export function verify(token: string, secret: string): Record<string, unknown> | null;

/** The config JWT for the editor, valid `ttl` seconds (default 600). */
export function signConfig(config: EditorConfig, secret: string, options?: { ttl?: number }): string;

/** The server's callback checked (signature, expiry, `key`, body hash), or null: answer 403. */
export function verifyCallback(request: {
  /** The `Authorization` header. */
  authorization: string | null | undefined;
  body: Uint8Array;
  secret: string;
  /** The key you expect for this document. */
  key?: string;
}): CallbackClaims | null;

/** A failed session call: `message` is the server's code (`unknown_key`, `session_ended`, …). */
export interface SessionError extends Error {
  status: number;
}

/** The server's session API for one document key. */
export function sessionApi(options: { server: string; key: string; secret: string }): {
  /** Who is in, when you last got the file, whether it ended. */
  get(): Promise<SessionState>;
  /** The document to your callbackUrl now. */
  save(): Promise<{ saved_at_ms: number }>;
  /** Closes it for everyone (`save: true` saves first; nothing ends if that fails). */
  end(options?: { save?: boolean }): Promise<{ ended_at_ms: number; saved_at_ms: number | null }>;
};
