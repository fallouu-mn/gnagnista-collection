/* global Request, Response */
/** Chargé avant le serveur de la recette : ce qu'il demande à Cloudinary reste sur cet ordinateur. Le reste passe normalement. */
const vrai = globalThis.fetch;
const VIDEO = { duration: 12, bytes: 900_000, width: 720, height: 1280, format: 'mp4', codec: 'h264', pix_format: 'yuv420p', audio_codec: 'aac' };

globalThis.fetch = async (adresse, options) => {
  const url = String(adresse instanceof Request ? adresse.url : adresse);
  if (url.startsWith('https://res.cloudinary.com/essai-recette/')) return new Response('');
  if (!url.startsWith('https://api.cloudinary.com/')) return vrai(adresse, options);
  if (url.endsWith('/usage')) return Response.json({ credits: { used_percent: 3 } });
  if (url.endsWith('/destroy')) return Response.json({ result: 'ok' });
  if (url.endsWith('/video/explicit')) return Response.json(VIDEO);
  return Response.json({}, { status: 404 });
};
