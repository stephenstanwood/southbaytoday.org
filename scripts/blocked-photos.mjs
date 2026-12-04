/**
 * blocked-photos.mjs
 * Canonical blocklist of photo IDs that must never appear in curated output.
 * Used by photo-review.mjs (fetch/review) and build-curated-photos.mjs (curation).
 */

export const BLOCKED_IDS = new Set([
  "wm-60300988",  // HP Pavilion rooftop aerial (Bill Abbott)
  "wm-98942442",  // HP Pavilion dv6 laptop (TAKA@P.P.R.S) — not even local
  "wm-185754300", // Apple Park aerial — deleted from Commons (404), 2026-11-17
  "flickr-16733057242", // "Overlooking the Valley" — removed from Flickr (410), 2026-11-17

  // Removed in the December 2026 scenic photo review.
  "flickr-1245765559", "flickr-15200564368", "flickr-16894806303", "flickr-16944055170",
  "flickr-19051579648", "flickr-19051635498", "flickr-20226924808", "flickr-21280855953",
  "flickr-22059803524", "flickr-25851957691", "flickr-26672397372", "flickr-27080905710",
  "flickr-27350473100", "flickr-27395253502", "flickr-28099157510", "flickr-29111226715",
  "flickr-30035272154", "flickr-31209633975", "flickr-32356109110", "flickr-35086605934",
  "flickr-35086613364", "flickr-35117291853", "flickr-35117295083", "flickr-35367520154",
  "flickr-35367520574", "flickr-35398982343", "flickr-35399537073", "flickr-35794622641",
  "flickr-35794685971", "flickr-35926390415", "flickr-35926396045", "flickr-35926402195",
  "flickr-35932294964", "flickr-36069118241", "flickr-36069345491", "flickr-36144570396",
  "flickr-40537223381", "flickr-44518210524", "flickr-44518234134", "flickr-46829899941",
  "flickr-51993082452", "flickr-52194596768", "flickr-52194840794", "flickr-52194841054",
  "flickr-53422400187", "flickr-53423751545", "flickr-5812904563", "flickr-5812904861",
  "flickr-5812904953", "flickr-5812905231", "flickr-5813473448", "flickr-5813473908",
  "flickr-5954528379", "flickr-6374355225", "flickr-6374450819", "flickr-6374455593",
  "flickr-6374460095", "flickr-6376933387", "flickr-6852521215", "flickr-7441150930",
  "inat-172785857", "inat-30952870", "inat-33572722", "inat-355385789",
  "inat-66383455", "inat-78362189",
  "wm-106223217", "wm-109735022", "wm-111899510", "wm-117279140",
  "wm-117577535", "wm-117727390", "wm-118099062", "wm-118108945",
  "wm-125836734", "wm-126277168", "wm-12681090", "wm-130930189",
  "wm-13339476", "wm-140777377", "wm-1453948", "wm-146402002",
  "wm-146402042", "wm-147421452", "wm-147421458", "wm-148303937",
  "wm-148303958", "wm-149818066", "wm-149818073", "wm-149818074",
  "wm-149818075", "wm-149818078", "wm-172044311", "wm-179572483",
  "wm-21703933", "wm-21765356", "wm-23296872", "wm-33434868",
  "wm-33602708", "wm-34548354", "wm-34823855", "wm-34823917",
  "wm-39305852", "wm-49678601", "wm-54294877", "wm-54965640",
  "wm-56900785", "wm-56900786", "wm-57941391", "wm-59167344",
  "wm-63285784", "wm-66619285", "wm-68044499", "wm-68048719",
  "wm-68989534", "wm-68989539", "wm-69169787", "wm-69547781",
  "wm-69710505", "wm-69710522", "wm-69842901", "wm-70341748",
  "wm-73380024", "wm-80138313", "wm-91870478", "wm-9441872",
]);
