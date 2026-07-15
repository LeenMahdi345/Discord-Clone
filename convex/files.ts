import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Intentionally public (no auth check): needed to upload an avatar during
// sign-up, before a session exists. The returned upload URL is single-use
// and the resulting storage id is opaque, so this carries no more risk than
// any other unauthenticated file-drop endpoint.
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const getFileUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    return await ctx.storage.getUrl(storageId);
  },
});
