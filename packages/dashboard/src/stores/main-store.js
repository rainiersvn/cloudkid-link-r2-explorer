import { api } from "boot/axios";
import { defineStore } from "pinia";
import { isDevtestHost, resolveServerUrl } from "src/apiBase";

export const useMainStore = defineStore("main", {
	state: () => ({
		// Config
		apiReadonly: true,
		auth: {},
		config: {},
		version: "",
		showHiddenFiles: false,

		// Frontend data
		buckets: [],
		bucketCatalogue: [],
		catalogueSelection: null,
	}),
	getters: {
		isOwnerReadOnly: (state) => (alias) =>
			state.buckets.some(
				(bucket) => bucket.name === alias && bucket.readonly === true,
			),
		bucketOptions(state) {
			const aliases = new Set(state.buckets.map(({ name }) => name));
			const options = state.bucketCatalogue.map(
				({ name, jurisdiction, alias }) => {
					const connected = alias && aliases.delete(alias);
					const ownerOnly = connected && this.isOwnerReadOnly(alias);
					return {
						value: connected ? alias : `catalogue:${jurisdiction}:${name}`,
						label: name,
						alias: connected ? alias : null,
						caption: connected
							? ownerOnly
								? "Private / Read only"
								: alias === name
									? ""
									: alias
							: jurisdiction === "default"
								? "Catalogue only"
								: `Catalogue only · ${jurisdiction}`,
					};
				},
			);
			for (const alias of aliases)
				options.push({ value: alias, label: alias, alias, caption: "" });
			return options;
		},
		selectedCatalogueBucket() {
			return (
				this.bucketOptions.find(
					(option) => !option.alias && option.value === this.catalogueSelection,
				) || null
			);
		},
		serverUrl() {
			return resolveServerUrl({
				hostname: window.location.hostname,
				origin: window.location.origin,
			});
		},
	},
	actions: {
		async loadServerConfigs(router, q, handleError = false) {
			// This is the initial requests to server, that also checks if user needs auth

			try {
				const response = await api.get("/server/config", {
					validateStatus: (status) => status >= 200 && status < 300,
				});

				this.apiReadonly = response.data.config.readonly;
				this.config = response.data.config;
				this.auth = response.data.auth;
				this.version = response.data.version;
				this.showHiddenFiles = response.data.config.showHiddenFiles;
				this.buckets = response.data.buckets;
				this.bucketCatalogue = response.data.bucketCatalogue || [];

				const url = new URL(window.location.href);
				// Strip the router base so the check also works when the app is
				// served from a sub-path (e.g. GitHub Pages project sites)
				const base = router.options?.history?.base || "";
				const path = url.pathname.startsWith(base)
					? url.pathname.slice(base.length) || "/"
					: url.pathname;
				if (url.searchParams.get("next")) {
					await router.replace(url.searchParams.get("next"));
				} else if (path === "/" || path === "/auth/login") {
					if (this.buckets[0]) {
						await router.push({
							name: "files-home",
							params: { bucket: this.buckets[0].name },
						});
					} else {
						await router.push({ name: "bucket-catalogue" });
					}
				}

				return true;
			} catch (error) {
				console.log(error);
				if (
					error.response?.data?.error === "google_sign_in_required" &&
					!isDevtestHost(window.location.hostname)
				) {
					window.location.assign("/auth/google/start");
					return false;
				}

				if (handleError) {
					const respText = error.response ? await error.response.data : "";
					if (respText === "Authentication error: Basic Auth required") {
						await router.push({
							name: "login",
							query: { next: router.currentRoute.value.fullPath },
						});
						return;
					}

					// Devtest previews (GitHub Pages) have no reachable API backend,
					// so show the login screen as a static UI preview instead of an
					// unreachable error state
					if (isDevtestHost(window.location.hostname)) {
						q.notify({
							type: "info",
							message:
								"Devtest preview: no API backend is connected. Use the production explorer for real data.",
							timeout: 10000,
						});
						await router.push({ name: "login" });
						return false;
					}

					// Error bodies can be full HTML pages (e.g. upstream errors
					// or GitHub Pages 404s) — never dump those into a toast
					const message =
						typeof respText === "string" &&
						respText.length > 0 &&
						respText.length <= 200 &&
						!respText.includes("<")
							? respText
							: `Unable to load the server config (${error.response?.status || "network error"})`;

					q.notify({
						type: "negative",
						message,
						timeout: 10000, // we will timeout it in 10s
					});
				} else {
					throw error;
				}
			}

			return false;
		},
	},
});
