/** "Palm Jumeirah" -> "palm-jumeirah", cut at a word when longer than maxLength. */
export const slugify = (text: string, maxLength = 60) => {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length <= maxLength) return slug;
  const cut = slug.slice(0, maxLength + 1);
  return cut.slice(0, cut.includes("-") ? cut.lastIndexOf("-") : maxLength);
};
