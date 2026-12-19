// One ordering rule for every screen: sort order (ascending), then name.
export function sortApplications(list = []) {
  return [...list].sort((a, b) => {
    const orderA = Number.isFinite(Number(a?.sort_order)) ? Number(a.sort_order) : 0;
    const orderB = Number.isFinite(Number(b?.sort_order)) ? Number(b.sort_order) : 0;

    if (orderA !== orderB) return orderA - orderB;

    return String(a?.name || "").localeCompare(String(b?.name || ""), undefined, {
      sensitivity: "base",
    });
  });
}
