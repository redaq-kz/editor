/**
 * `<RedaqEditor :server="…" :token="…" @saved="…" />` — the editor as a Vue 3 component.
 * Events are the editor's (`ready`, `error`, `users`, `saved`, `pick-image`, …); the component
 * exposes `editor` (a ref) for commands. A new `server` or `token` opens a new editor.
 */
import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { EVENTS, loadApi } from './index.js';

export const RedaqEditor = defineComponent({
  name: 'RedaqEditor',
  props: {
    server: { type: String, required: true },
    token: { type: String, required: true },
  },
  emits: EVENTS,
  setup(props, { emit, expose }) {
    const box = ref(null);
    const editor = shallowRef(null);
    // Only the latest open may land: a slow api.js load must not revive a replaced editor.
    let seq = 0;
    const close = () => {
      seq++;
      editor.value?.destroy();
      editor.value = null;
    };
    async function open() {
      close();
      const mine = seq;
      try {
        const { Editor } = await loadApi(props.server);
        if (mine !== seq) return;
        const ed = new Editor(box.value, props.token);
        for (const event of EVENTS) ed.on(event, (data) => emit(event, data));
        editor.value = ed;
      } catch (err) {
        if (mine === seq) emit('error', { code: err.message });
      }
    }
    onMounted(open);
    watch(() => [props.server, props.token], open);
    onBeforeUnmount(close);
    expose({ editor });
    return () => h('div', { ref: box, style: { height: '100%' } });
  },
});
