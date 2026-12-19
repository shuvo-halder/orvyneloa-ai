/**
 * Trigger a browser download for a Blob (issue #38).
 *
 * The anchor is attached to the DOM before clicking and the object
 * URL is revoked asynchronously — revoking synchronously right
 * after `click()` raced the download in Firefox/Safari and
 * intermittently produced no-download.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
