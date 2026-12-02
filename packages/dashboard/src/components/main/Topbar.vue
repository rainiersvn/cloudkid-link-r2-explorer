<template>
  <q-btn flat round icon="menu" class="workspace-menu" aria-label="Toggle navigation" @click="$emit('toggle')" />

  <q-toolbar-title class="workspace-brand">
    <q-avatar square size="36px" class="workspace-brand-mark">
      <img src="/explorer-logo.svg" alt="">
    </q-avatar>
    <span>R2-Explorer</span>
  </q-toolbar-title>
  <form v-if="mainStore.auth?.type === 'google'" method="post" action="/auth/logout" class="sign-out-form">
    <q-btn flat no-caps type="submit" label="Sign out" class="sign-out-button" />
  </form>
  <div v-if="mainStore.bucketOptions.length > 1" class="workspace-bucket-control">
    <bucket-picker/>
  </div>
</template>

<script>
import BucketPicker from "components/main/BucketPicker.vue";
import { useMainStore } from "stores/main-store";
import { defineComponent } from "vue";

export default defineComponent({
	name: "TopBar",
	emits: ["toggle"],
	components: { BucketPicker },
	setup() {
		const mainStore = useMainStore();
		return { mainStore };
	},
});
</script>
