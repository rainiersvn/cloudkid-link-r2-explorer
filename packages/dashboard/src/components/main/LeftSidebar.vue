<template>
  <nav aria-label="Workspace" class="workspace-nav">
    <div class="workspace-nav-items">
      <div v-if="mainStore.apiReadonly || mainStore.isOwnerReadOnly(selectedBucket)" class="nav-readonly"><q-icon name="lock" aria-hidden="true" /> Read only</div>
      <q-btn v-else-if="$route.params.bucket" unelevated no-caps icon="add" class="btn-cta nav-create" label="New">
        <q-menu>
          <q-list>
            <q-item clickable v-close-popup @click="$refs.createFile.open()">
              <q-item-section>
                <q-item-label>
                  <q-icon name="note_add" size="sm" />
                  New File
                </q-item-label>
              </q-item-section>
            </q-item>
            <q-item clickable v-close-popup @click="$refs.createFolder.open()">
              <q-item-section>
                <q-item-label>
                  <q-icon name="create_new_folder" size="sm" />
                  New Folder
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-item clickable v-close-popup @click="$bus.emit('openFilesUploader')">
              <q-item-section>
                <q-item-label>
                  <q-icon name="upload_file" size="sm" />
                  Upload Files
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-item clickable v-close-popup @click="$bus.emit('openFoldersUploader')">
              <q-item-section>
                <q-item-label>
                  <q-icon name="folder" size="sm" />
                  Upload Folders
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </q-btn>

      <q-btn flat no-caps class="nav-action" :disable="!selectedBucket" :class="{ 'nav-action--active': selectedApp === 'files' }"
             :aria-current="selectedApp === 'files' ? 'page' : undefined" @click="gotoFiles" icon="folder_copy" label="Files" />
      <q-btn v-if="mainStore.bucketCatalogue?.length" flat no-caps class="nav-action"
             :class="{ 'nav-action--active': $route.name === 'bucket-catalogue' }"
             :aria-current="$route.name === 'bucket-catalogue' ? 'page' : undefined"
             :to="{ name: 'bucket-catalogue' }" icon="storage" label="Buckets" />
      <q-btn v-if="mainStore.config && mainStore.config.emailRouting !== false && !mainStore.isOwnerReadOnly(selectedBucket)" flat no-caps class="nav-action"
             :class="{ 'nav-action--active': selectedApp === 'email' }"
             :disable="!selectedBucket" :aria-current="selectedApp === 'email' ? 'page' : undefined" @click="gotoEmail" icon="email" label="Email" />
      <q-btn flat no-caps class="nav-action nav-help" @click="infoPopup=true" icon="info_outline" label="Info" />
    </div>
  </nav>

  <q-dialog v-model="infoPopup" persistent no-route-dismiss>
    <q-card>
      <q-card-section>
        <div class="text-h6">About Explorer</div>
      </q-card-section>

      <q-card-section class="q-pt-none">
        You are running version <b>{{ mainStore.version }}</b><br>
        <template v-if="updateAvailable">
          Latest version is <b>{{latestVersion}}</b>, learn how to <a href="https://r2explorer.com/getting-started/updating-your-project/" target="_blank">update your instance here</a>.<br>
        </template>
        <br>
        <template v-if="mainStore.auth">
          <b>Authentication</b><br>
          Method: {{ mainStore.auth.type }}<br>
          Username: {{ mainStore.auth.username }}
        </template>
        <template v-else>
          Not authenticated
        </template>
        <br><br>
        <b>Server Configuration</b><br>
        {{ JSON.stringify(mainStore.config, null, 2) }}
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="OK" color="primary" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <create-folder ref="createFolder" />
  <create-file ref="createFile" />
</template>

<script>
import CreateFile from "components/files/CreateFile.vue";
import CreateFolder from "components/files/CreateFolder.vue";
import { useMainStore } from "stores/main-store";
import { defineComponent } from "vue";

export default defineComponent({
	name: "LeftSidebar",
	data: () => ({
		infoPopup: false,
		updateAvailable: false,
		latestVersion: "",
	}),
	components: { CreateFolder, CreateFile },
	methods: {
		gotoEmail: function () {
			if (this.selectedApp !== "email") this.changeApp("email");
		},
		gotoFiles: function () {
			if (this.selectedApp !== "files") this.changeApp("files");
		},
		changeApp: function (app) {
			this.$router.push({
				name: `${app}-home`,
				params: { bucket: this.selectedBucket },
			});
		},
		isUpdateAvailable: (currentVersion, latestVersion) => {
			// Split versions into parts and convert to numbers
			const current = currentVersion.split(".").map(Number);
			const latest = latestVersion.split(".").map(Number);

			// Compare major version
			if (latest[0] > current[0]) return true;
			if (latest[0] < current[0]) return false;

			// Compare minor version
			if (latest[1] > current[1]) return true;
			if (latest[1] < current[1]) return false;

			// Compare patch version
			if (latest[2] > current[2]) return true;

			return false;
		},
	},
	computed: {
		selectedBucket: function () {
			return this.$route.params.bucket || this.mainStore.buckets[0]?.name;
		},
		selectedApp: function () {
			return this.$route.name?.split("-")[0] || "files";
		},
	},
	async mounted() {
		const resp = await fetch(
			"https://api.github.com/repos/G4brym/R2-Explorer/releases/latest",
		);
		if (!resp.ok) {
			console.log("Unable to retrieve latest r2-explorer updates :(");
			console.log(
				"Manually check them here: https://github.com/G4brym/R2-Explorer/releases",
			);
		} else {
			const parsed = await resp.json();
			const latestVersion = parsed.tag_name.replace("v", "");
			if (this.isUpdateAvailable(this.mainStore.version, latestVersion)) {
				this.latestVersion = latestVersion;
				this.updateAvailable = true;
			}
		}
	},
	setup() {
		const mainStore = useMainStore();

		return {
			mainStore,
		};
	},
});
</script>
