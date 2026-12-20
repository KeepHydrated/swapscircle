// The text stored for a support message that carries only photos; the photos stand in for it.
const PHOTO_ONLY = /^Sent \d+ images?$/;

type WithPhotos = { message: string; image_urls?: string[] | null };

export const isPhotoOnly = (message: WithPhotos) =>
  (message.image_urls?.length ?? 0) > 0 && PHOTO_ONLY.test(message.message);

// Photos a person attached to a customer service message in the app; each opens full size in a new tab.
export function SupportMessagePhotos({ message, alignEnd }: { message: WithPhotos; alignEnd: boolean }) {
  const photos = message.image_urls ?? [];
  if (photos.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-1 ${alignEnd ? "justify-end" : "justify-start"}`}>
      {photos.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="Photo" loading="lazy" className="h-40 w-40 rounded-lg bg-muted object-cover" />
        </a>
      ))}
    </div>
  );
}
