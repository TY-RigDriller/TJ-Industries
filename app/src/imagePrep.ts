import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { MAX_PHOTO_BYTES, MAX_PHOTO_SIDE } from './config';

export type Picked = { key: string; uri: string; name: string; size?: number; width?: number; height?: number; mimeType?: string };

export class PrepError extends Error {
  code: 'too_large' | 'unsupported_type';
  constructor(code: PrepError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

const bytesOf = (b64: string) => Math.floor((b64.length * 3) / 4);

function mimeOf(p: Picked) {
  if (p.mimeType) return p.mimeType.toLowerCase();
  const ext = (p.name.split('.').pop() || '').toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'heic' || ext === 'heif' ? 'image/heic' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
}

/**
 * Returns base64 photo data no larger than 3 MB.
 * JPG/PNG photos up to 3 MB are sent as they are. Larger photos (and HEIC etc.) are resized to
 * max 1600 px on the long side and saved as JPEG at quality 85, then 70, then 50 until they fit.
 */
export async function preparePhoto(p: Picked): Promise<{ data: string; mime: string; name: string }> {
  const mime = mimeOf(p);
  const standard = mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/png';

  if (standard && p.size && p.size <= MAX_PHOTO_BYTES) {
    try {
      const data = await new File(p.uri).base64();
      if (bytesOf(data) <= MAX_PHOTO_BYTES) return { data, mime: mime === 'image/png' ? 'image/png' : 'image/jpeg', name: p.name };
    } catch {
      // fall through to re-encoding
    }
  }

  let rendered;
  try {
    let w = p.width || 0;
    let h = p.height || 0;
    if (!w || !h) {
      const probe = await ImageManipulator.manipulate(p.uri).renderAsync();
      w = probe.width;
      h = probe.height;
    }
    let ctx = ImageManipulator.manipulate(p.uri);
    if (Math.max(w, h) > MAX_PHOTO_SIDE) ctx = ctx.resize(w >= h ? { width: MAX_PHOTO_SIDE } : { height: MAX_PHOTO_SIDE });
    rendered = await ctx.renderAsync();
  } catch {
    throw new PrepError('unsupported_type', '“' + p.name + '” is not a supported photo format. Please use JPG or PNG photos.');
  }

  for (const q of [0.85, 0.7, 0.5]) {
    const out = await rendered.saveAsync({ compress: q, format: SaveFormat.JPEG, base64: true });
    if (out.base64 && bytesOf(out.base64) <= MAX_PHOTO_BYTES) {
      return { data: out.base64, mime: 'image/jpeg', name: p.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg' };
    }
  }
  throw new PrepError('too_large', '“' + p.name + '” is still larger than 3 MB after shrinking. Please choose a smaller photo.');
}
