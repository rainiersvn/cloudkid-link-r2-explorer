import { describe, it, expect, vi, beforeEach } from "vitest";
import BucketPicker from "components/main/BucketPicker.vue";
import { useMainStore } from "stores/main-store";
import { mountWithContext } from "../helpers";

describe("BucketPicker", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("computes selectedBucket from route params", async () => {
		const wrapper = await mountWithContext(BucketPicker, {
			initialRoute: "/my-bucket/files",
		});

		expect(wrapper.vm.selectedBucket).toBe("my-bucket");
	});

	it("computes selectedApp from route name", async () => {
		const wrapper = await mountWithContext(BucketPicker, {
			initialRoute: "/my-bucket/files",
		});

		expect(wrapper.vm.selectedApp).toBe("files");
	});

	it("changeBucket navigates to the new bucket", async () => {
		const wrapper = await mountWithContext(BucketPicker, {
			initialRoute: "/my-bucket/files",
		});
		const store = useMainStore();
		store.buckets = [{ name: "bucket-a" }, { name: "bucket-b" }] as any;

		const routerPush = vi.spyOn(wrapper.vm.$router, "push");

		wrapper.vm.changeBucket("bucket-b");

		expect(routerPush).toHaveBeenCalledWith({
			name: "files-home",
			params: { bucket: "bucket-b" },
		});
	});

	it("renders the bucket select stub", async () => {
		const wrapper = await mountWithContext(BucketPicker, {
			initialRoute: "/my-bucket/files",
		});
		const store = useMainStore();
		store.buckets = [{ name: "bucket-a" }, { name: "bucket-b" }] as any;

		// QSelect stub should exist in the rendered output
		expect(wrapper.findComponent({ name: "QSelect" }).exists()).toBe(true);
	});

	it("includes all catalogue buckets once and retains the access boundaries", async () => {
		const wrapper = await mountWithContext(BucketPicker, {
			initialRoute: "/bound-0/files",
		});
		const store = useMainStore();
		store.buckets = Array.from({ length: 5 }, (_, i) => ({ name: `bound-${i}` })) as any;
		store.bucketCatalogue = Array.from({ length: 18 }, (_, i) => ({
			name: `example-${i}`,
			jurisdiction: "default",
			alias: i < 5 ? `bound-${i}` : null,
		})) as any;
		expect(store.bucketOptions).toHaveLength(18);
		expect(store.bucketOptions.filter((option) => option.alias)).toHaveLength(5);
		expect(store.bucketOptions[0]).toMatchObject({ value: "bound-0", label: "example-0", caption: "bound-0" });
		const routerPush = vi.spyOn(wrapper.vm.$router, "push");
		wrapper.vm.changeBucket("catalogue:default:example-5");
		expect(routerPush).toHaveBeenCalledWith({ name: "bucket-catalogue" });
		expect(store.selectedCatalogueBucket).toMatchObject({ label: "example-5", alias: null });
		wrapper.vm.changeBucket("bound-0");
		expect(routerPush).toHaveBeenLastCalledWith({ name: "files-home", params: { bucket: "bound-0" } });
		expect(store.catalogueSelection).toBeNull();
	});
});
