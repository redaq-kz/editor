<script setup>
import { ref, watch } from 'vue';
import { RedaqEditor } from '@redaq/editor/vue';

// `/api/redaq-token` is your endpoint: it checks access to the file and returns signConfig(…) as text.
const props = defineProps({ fileId: { type: String, required: true } });
const doc = ref(null);
const token = ref(null);
const status = ref('');

watch(
  () => props.fileId,
  async (id) => {
    token.value = null;
    const res = await fetch(`/api/redaq-token?file=${encodeURIComponent(id)}`);
    const text = await res.text();
    if (id !== props.fileId) return; // another file was chosen meanwhile
    if (res.ok) token.value = text;
    else status.value = `http_${res.status}`;
  },
  { immediate: true },
);

const save = () => doc.value?.editor?.save().catch((err) => (status.value = err.message));
</script>

<template>
  <div style="height: 100vh; display: flex; flex-direction: column">
    <header><button @click="save">Save now</button> {{ status }}</header>
    <div style="flex: 1; min-height: 0">
      <RedaqEditor
        v-if="token"
        ref="doc"
        server="https://docs.example.com"
        :token="token"
        @saved="({ at }) => (status = `Saved at ${new Date(at).toLocaleTimeString()}`)"
        @error="({ code }) => (status = code)"
      />
    </div>
  </div>
</template>
