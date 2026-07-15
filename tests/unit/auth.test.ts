import { convexTest } from "convex-test";
import { test, expect } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";

const modules = import.meta.glob("../../convex/**/*.ts");

// FR-004: every Convex function must authenticate before touching a resource.
// listMyServers is used here as a representative query — it requires nothing
// but a resolved identity, so it isolates the auth helper's own behavior.
test("rejects a call with no resolved Convex Auth session", async () => {
  const t = convexTest(schema, modules);
  await expect(t.query(api.servers.listMyServers, {})).rejects.toThrow(
    "Unauthenticated",
  );
});
