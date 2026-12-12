export const fontDescriptors = {
  bricolage: { family: 'Bricolage Grotesque', descriptors: { weight: '200 800', stretch: '75% 100%' } },
  geist: { family: 'Geist Mono', descriptors: { weight: '100 900' } },
}

type Sources = Record<keyof typeof fontDescriptors, ArrayBuffer | URL | string>

let headlineFace: FontFace | undefined

export async function loadFonts(sources?: Sources): Promise<void> {
  if (!sources && headlineFace) return
  sources ??= {
    bricolage: new URL('./fonts/bricolage/BricolageGrotesque.woff2', import.meta.url),
    geist: new URL('./fonts/geist/GeistMono.woff2', import.meta.url),
  }
  const faces = await Promise.all((['bricolage', 'geist'] as const).map(key => {
    const { family, descriptors } = fontDescriptors[key]
    const source = sources[key]
    const data = source instanceof ArrayBuffer ? source : `url("${source}")`
    return new FontFace(family, data, descriptors).load()
  }))
  for (const face of faces) document.fonts.add(face)
  headlineFace = faces[0]
}

// Canvas fontStretch only exposes a few named stops. Set the continuous
// variable axis on the registered face in browsers that expose it.
export function headlineWidth(width: number) {
  if (!headlineFace || !('variationSettings' in headlineFace)) return false
  const setting = `"wdth" ${Number(width.toFixed(2))}`
  if (headlineFace.variationSettings !== setting) headlineFace.variationSettings = setting
  return true
}
