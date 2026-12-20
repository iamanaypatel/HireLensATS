/**
 * Computes the lowercase hexadecimal SHA-256 digest of a File or Blob
 * directly in the browser using the Web Crypto API.
 */
export async function computeFileSha256(file: File | Blob): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error(
      "Web Crypto API is unavailable in this environment. Use HTTPS or localhost."
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", arrayBuffer);
  const hashArray = Array.from(new Uint8Array(digest));
  return hashArray.map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
