// Rules for leaving the website's add/edit item page with work in progress.

// Everything a person can change on the form, as one comparable value.
export function itemFormSnapshot(form: unknown, keptPhotos: readonly string[], newPhotoCount: number): string {
  return JSON.stringify([form, keptPhotos, newPhotoCount]);
}

// Leaving asks first only when something differs from what was last saved or loaded.
export function hasUnsavedChanges(saved: string | null, current: string): boolean {
  return saved !== null && saved !== current;
}

// A draft needs only a title or a photo; every other part may still be empty.
export function canSaveAsDraft(title: string, photoCount: number): boolean {
  return title.trim() !== "" || photoCount > 0;
}

// Only a new item or an existing draft can be saved as a draft; a posted listing is never pulled back into one.
export function draftOffered(isEditing: boolean, status: string | null): boolean {
  return !isEditing || status === "draft";
}
