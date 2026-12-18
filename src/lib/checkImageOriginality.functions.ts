import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const InputSchema = z.object({ imageUrl: z.string().url().max(2048) });

type WebEntity = { entityId?: string; score?: number; description?: string };

export type ImageOriginalityResult = {
  isOriginal: boolean;
  error?: string;
  matchCount?: number;
  webEntities?: WebEntity[];
  matchingPages?: { url: string; title: string }[];
  warning?: string | null;
};

export const checkImageOriginality = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<ImageOriginalityResult> => {
    try {
      const { imageUrl } = data;

      const apiKey = process.env["GOOGLE_CLOUD_VISION_API_KEY"];
      if (!apiKey) {
        console.error("GOOGLE_CLOUD_VISION_API_KEY not configured");
        throw new Error("API key not configured");
      }

      // Call Google Cloud Vision API - Web Detection
      const visionResponse = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: [
              {
                image: { source: { imageUri: imageUrl } },
                features: [{ type: "WEB_DETECTION", maxResults: 3 }],
              },
            ],
          }),
        },
      );

      if (!visionResponse.ok) {
        const errorText = await visionResponse.text();
        console.error("Google Vision API error:", errorText);
        // Fail open - allow image if API fails
        return { error: "Failed to check image", isOriginal: true };
      }

      const visionData = (await visionResponse.json()) as {
        responses?: {
          webDetection?: {
            webEntities?: WebEntity[];
            fullMatchingImages?: unknown[];
            pagesWithMatchingImages?: { url: string; pageTitle: string }[];
          };
        }[];
      };
      const webDetection = visionData.responses?.[0]?.webDetection;

      // Consider image as potentially non-original if it has multiple matches
      const matchCount =
        (webDetection?.fullMatchingImages?.length || 0) +
        (webDetection?.pagesWithMatchingImages?.length || 0);

      const isOriginal = matchCount < 3; // Allow up to 2 matches (could be legitimate duplicates)

      console.log("Image check result:", { imageUrl, isOriginal, matchCount });

      return {
        isOriginal,
        matchCount,
        webEntities: webDetection?.webEntities?.slice(0, 5) || [],
        matchingPages:
          webDetection?.pagesWithMatchingImages
            ?.slice(0, 3)
            ?.map((page) => ({ url: page.url, title: page.pageTitle })) || [],
        warning: !isOriginal
          ? "This image appears on multiple websites. Please ensure you own the rights to this photo."
          : null,
      };
    } catch (error) {
      if (error instanceof Error && error.message === "API key not configured") throw error;
      console.error("Error in check-image-originality:", error);
      // Fail open
      return { error: error instanceof Error ? error.message : String(error), isOriginal: true };
    }
  });
