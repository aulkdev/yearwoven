export const fontDescriptors = {
  bricolage: { family: 'Bricolage Grotesque', descriptors: { weight: '200 800', stretch: '75% 100%' } },
  geist: { family: 'Geist Mono', descriptors: { weight: '100 900' } },
}

type Sources = Record<keyof typeof fontDescriptors, ArrayBuffer | URL | string>

export async function loadFonts(sources: Sources = {
  bricolage: new URL('./fonts/bricolage/BricolageGrotesque.woff2', import.meta.url),
  geist: new URL('./fonts/geist/GeistMono.woff2', import.meta.url),
}): Promise<void> {
  const faces = await Promise.all((['bricolage', 'geist'] as const).map(key => {
    const { family, descriptors } = fontDescriptors[key]
    const source = sources[key]
    const data = source instanceof ArrayBuffer ? source : `url("${source}")`
    return new FontFace(family, data, descriptors).load()
  }))
  for (const face of faces) document.fonts.add(face)
}
