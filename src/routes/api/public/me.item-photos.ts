import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { jpegBytes } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/me/item-photos")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "uploadItemPhoto",
        summary: "Stores one photo for a listing the signed-in person is posting or changing.",
        // A base64 JPEG, resized on the phone; one per request keeps each request small.
        input: z.object({ photo: z.string().min(1).max(950_000) }),
        output: z.object({ url: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const bytes = jpegBytes(input.photo);
          if (!bytes) throw apiError(400, "The photo must be a JPEG image");
          // The same bucket and per-person folder the website uploads listing photos to.
          const upload = await supabase.storage
            .from("item-images")
            .upload(`${userId}/${userId}-${crypto.randomUUID()}.jpg`, bytes, { contentType: "image/jpeg" });
          if (upload.error) throw upload.error;
          return { url: supabase.storage.from("item-images").getPublicUrl(upload.data.path).data.publicUrl };
        },
      }),
    ),
  },
});
