import type { DefineComponent, ShallowRef } from 'vue';
import type { Editor, EditorEvents } from './index.js';

type Emits = { [E in keyof EditorEvents]: (data: EditorEvents[E]) => void };

export const RedaqEditor: DefineComponent<
  {
    /** The editors server, e.g. `https://docs.example.kz`. */
    server: { type: StringConstructor; required: true };
    /** The config JWT your server signed. A new token opens a new editor. */
    token: { type: StringConstructor; required: true };
  },
  { editor: ShallowRef<Editor | null> },
  {},
  {},
  {},
  {},
  {},
  Emits
>;
