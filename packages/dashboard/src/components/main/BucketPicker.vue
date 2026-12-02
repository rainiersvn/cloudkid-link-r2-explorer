<template>
  <q-select :model-value="selectedBucket" @update:model-value="changeBucket" color="primary"
            label-color="grey-5" stack-label dense filled emit-value map-options
            :options="mainStore.bucketOptions" label="Bucket" style="min-width: 100px"
            popup-content-style="max-height: min(60vh, 420px)">
    <template #option="scope">
      <q-item v-bind="scope.itemProps">
        <q-item-section>
          <q-item-label class="bucket-option-name">{{ scope.opt.label }}</q-item-label>
          <q-item-label v-if="scope.opt.caption" caption>{{ scope.opt.caption }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script>
import { useMainStore } from "stores/main-store";
import { defineComponent } from "vue";

export default defineComponent({
	name: "BucketPicker",
	methods: {
		changeBucket(value) {
			const option = this.mainStore.bucketOptions.find(
				(entry) => entry.value === value,
			);
			if (!option) return;

			if (option.alias) {
				this.mainStore.catalogueSelection = null;
				return this.$router.push({
					name: `${this.selectedApp}-home`,
					params: { bucket: option.alias },
				});
			}

			this.mainStore.catalogueSelection = option.value;
			return this.$router.push({ name: "bucket-catalogue" });
		},
	},
	computed: {
		selectedBucket() {
			return this.$route.params.bucket || this.mainStore.catalogueSelection;
		},
		selectedApp() {
			return this.$route.name?.startsWith("email-") ? "email" : "files";
		},
	},
	setup() {
		return { mainStore: useMainStore() };
	},
});
</script>

<style scoped>
.bucket-option-name { overflow-wrap: anywhere; }
</style>
