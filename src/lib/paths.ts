// The paths typed into a form field, separated by commas or new lines. The server
// checks them. Spaces do not separate, since a file name may contain them.
export function parsePaths(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map((p) => p.trim())
    .filter(Boolean);
}
