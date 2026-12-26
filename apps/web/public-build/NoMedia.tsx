/**
 * The film and the run records of the home, left out of the public export (an alias of `next.config.public.mjs` for `StudioOutputs`,
 * `LandingFilm`, `LandingRecords` and `PhoneSection`): their files were on the CDN under the retired code name, their figures are
 * amounts, and the phone's sentence says « Sign in »: the shared guard refuses each of them in a public export. They come back once
 * their files answer under `sites/sovkora/` (krizaka-internal#7455) and the figures carry an « example » label. The screen recordings
 * are not here: `Clip` shows those that `content/media-registry.json` allows (krizaka-internal#4635).
 */
export const StudioOutputs = () => null;
export const LandingFilm = () => null;
export const LandingRecords = () => null;
export const PhoneSection = () => null;
