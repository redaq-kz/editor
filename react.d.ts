import type { CSSProperties, ForwardRefExoticComponent, RefAttributes } from 'react';
import type { Editor, EditorEvents } from './index.js';

type Handlers = {
  [E in keyof EditorEvents as `on${Capitalize<E>}`]?: (data: EditorEvents[E]) => void;
};

export interface RedaqEditorProps extends Handlers {
  /** The editors server, e.g. `https://docs.example.kz`. */
  server: string;
  /** The config JWT your server signed. A new token opens a new editor. */
  token: string;
  className?: string;
  /** The box fills its parent's height unless you say otherwise. */
  style?: CSSProperties;
}

export const RedaqEditor: ForwardRefExoticComponent<RedaqEditorProps & RefAttributes<Editor | null>>;
