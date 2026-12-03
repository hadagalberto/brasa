/**
 * Per-page Open Graph images for the docs manual, prerendered at build time.
 * File names come from docOgFile() — the same function the pages use for
 * their og:image — so a page can never advertise a card that is not built.
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

import { docOgFile } from '../../../lib/docs';
import { renderDocsOg } from '../../../lib/og';
import { ui } from '../../../i18n';
import { brasa } from '../../../brasa.config';

export async function getStaticPaths() {
  if (!brasa.features.docs) return [];
  const docs = await getCollection('docs');
  return docs.map((doc) => ({ params: { slug: docOgFile(doc) } }));
}

export const GET: APIRoute = async ({ params }) => {
  const docs = await getCollection('docs');
  const doc = docs.find((entry) => docOgFile(entry) === params.slug);
  if (!doc) return new Response('Doc not found', { status: 404 });

  const png = await renderDocsOg({
    title: doc.data.title,
    description: doc.data.description,
    groupLabel: doc.data.group,
    sectionLabel: ui(doc.data.lang).docs.title,
  });

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
