<template>
  <q-page class="catalogue-page">
    <header>
      <p class="eyebrow">Cloudflare R2</p>
      <h1>Buckets</h1>
      <p v-if="mainStore.bucketCatalogue.length">
        {{ mainStore.bucketCatalogue.length }} buckets · {{ linkedCount }} available to browse
      </p>
      <p v-else>No bucket catalogue is available for this workspace.</p>
    </header>
    <section v-if="mainStore.selectedCatalogueBucket" class="catalogue-selection" aria-label="Selected bucket">
      <h2>{{ mainStore.selectedCatalogueBucket.label }}</h2>
      <p>Catalogue only. File access hasn’t been enabled for this bucket.</p>
      <button type="button" @click="mainStore.catalogueSelection = null">Show all buckets</button>
    </section>
    <ul v-else-if="mainStore.bucketCatalogue.length" class="catalogue-list">
      <li v-for="bucket in mainStore.bucketCatalogue" :key="bucket.jurisdiction + ':' + bucket.name">
        <div class="bucket-detail">
          <span class="bucket-name">{{ bucket.name }}</span>
          <small v-if="bucket.jurisdiction !== 'default'">{{ bucket.jurisdiction }}</small>
        </div>
        <router-link v-if="bucket.alias" :to="{ name: 'files-home', params: { bucket: bucket.alias } }"
          :aria-label="'Browse ' + bucket.name">Browse <span aria-hidden="true">↗</span></router-link>
        <span v-else class="catalogue-only">Catalogue only</span>
      </li>
    </ul>
    <p v-if="!mainStore.selectedCatalogueBucket && linkedCount < mainStore.bucketCatalogue.length" class="catalogue-note">
      Catalogue-only buckets are listed here without access to their files.
    </p>
  </q-page>
</template>

<script setup>
import { useMainStore } from "stores/main-store";
import { computed } from "vue";

const mainStore = useMainStore();
const linkedCount = computed(
	() => mainStore.bucketCatalogue.filter((bucket) => bucket.alias).length,
);
</script>

<style scoped>
.catalogue-page { width: min(100%, 68rem); margin-inline: auto; padding: clamp(1rem, 4vw, 3rem); }
.catalogue-page header { margin-block-end: 1.5rem; }
.catalogue-page h1 { font: 500 clamp(2rem, 4vw, 3.25rem)/1.1 Georgia, serif; margin: .25rem 0 .5rem; }
.catalogue-page header p, .catalogue-note { color: #c7bacf; }
.eyebrow { color: #e1c789 !important; font-size: .875rem; letter-spacing: .09em; text-transform: uppercase; margin: 0; }
.catalogue-list { list-style: none; padding: 0; margin: 0; border: 1px solid #50425d; border-radius: 16px; background: #211927; }
.catalogue-list li { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .25rem 1rem; padding: .5rem 1rem; min-height: 54px; }
.catalogue-list li + li { border-top: 1px solid #463950; }
.bucket-detail { display: grid; min-width: 0; }
.bucket-name { font-size: 1rem; overflow-wrap: anywhere; }
.catalogue-only, .bucket-detail small { color: #c7bacf; font-size: .875rem; }
.catalogue-list a { display: inline-flex; align-items: center; gap: .4rem; min-height: 44px; color: #e6ccff; text-underline-offset: .2em; }
.catalogue-list a:focus-visible { outline: 2px solid #e1c789; outline-offset: 3px; border-radius: 3px; }
.catalogue-note { margin-top: 1rem; }
.catalogue-selection { background: #211927; border: 1px solid #50425d; border-radius: 16px; padding: 1.25rem; }
.catalogue-selection h2 { font-weight: 600; font-size: 1.25rem; line-height: 1.3; margin: 0 0 .5rem; overflow-wrap: anywhere; }
.catalogue-selection p { color: #c7bacf; margin: 0 0 .5rem; }
.catalogue-selection button { min-height: 44px; border: none; background: transparent; padding: 0; color: #e6ccff; cursor: pointer; text-decoration: underline; }
.catalogue-selection button:focus-visible { outline: 2px solid #e1c789; outline-offset: 3px; }
</style>
