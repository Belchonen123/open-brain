import { v } from "convex/values";
import { mutation } from "./_generated/server";

export const submit = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    const email = args.email.trim().toLowerCase();
    const message = args.message.trim();

    if (!name || !email || !message) {
      throw new Error("Name, email, and message are required.");
    }

    const contactSubmissionId = await ctx.db.insert("contactSubmissions", {
      name,
      email,
      message,
      createdAt: Date.now(),
    });

    console.log("Portfolio contact submission received", {
      contactSubmissionId,
      email,
    });

    return {
      ok: true,
      contactSubmissionId,
    };
  },
});
