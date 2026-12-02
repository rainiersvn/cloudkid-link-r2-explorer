<template>
  <q-layout view="hHh LpR lFr" class="explorer-workspace">
    <q-header class="bg-brand-header workspace-header">
      <q-toolbar class="workspace-header-row">
        <top-bar @toggle="toggleLeftDrawer"/>
      </q-toolbar>
    </q-header>

    <q-drawer :width="176" show-if-above v-model="leftDrawerOpen" side="left" bordered class="workspace-drawer">
      <left-sidebar/>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script>
import LeftSidebar from "components/main/LeftSidebar.vue";
import TopBar from "components/main/Topbar.vue";
import { ref } from "vue";

export default {
	name: "MainLayout",
	components: { TopBar, LeftSidebar },
	setup() {
		const leftDrawerOpen = ref(false);

		return {
			leftDrawerOpen,
			toggleLeftDrawer() {
				leftDrawerOpen.value = !leftDrawerOpen.value;
			},
		};
	},
};
</script>
