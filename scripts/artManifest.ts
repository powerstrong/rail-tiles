import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_DEPLOY_LIMIT, ART_ROOT, artFormats, artPath, type ArtFormat } from '../src/ui/art/manifest';

const densities = [1, 2] as const;
type Density = `${(typeof densities)[number]}x`;

interface Entry {
  id: string;
  src1x: string;
  src2x: string;
  width: number;
  height: number;
  byteSize: Record<Density, number>;
  sha256: Record<Density, string>;
}

function formatOf(id: string): ArtFormat | undefined {
  if (id.startsWith('home/title-')) return 'title';
  if (id.startsWith('map/')) return 'map';
  if (id.startsWith('lab/')) return 'lab';
  if (id.startsWith('memory/postcards/')) return 'postcard';
  if (id === 'memory/atlas') return 'atlas';
  if (id === 'shared/clear-vignette') return 'vignette';
  if (id.startsWith('shared/guide-') || id.endsWith('/host')) return 'host';
  if (id.startsWith('shared/')) return 'header';
  if (id.endsWith('/gift')) return 'gift';
  if (/\/cover-(light|dark)$/.test(id)) return 'cover';
  if (/\/scene-(light|dark)$/.test(id)) return 'scene';
}

function webpSize(data: Buffer): readonly [number, number] | undefined {
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WEBP') return;
  switch (data.toString('ascii', 12, 16)) {
    case 'VP8X': return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
    case 'VP8L': {
      const bits = data.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    case 'VP8 ': return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  }
}

export function inspectArt(publicDir: string, files: string[]) {
  const manifest = ART_ROOT + 'manifest.json';
  const entries: Entry[] = JSON.parse(readFileSync(join(publicDir, manifest), 'utf8'));
  const unlisted = new Set(files.filter(file => file.startsWith(ART_ROOT) && file !== manifest));
  const sizes: [string, number][] = [];
  const hash = createHash('sha256');
  let bytes = 0;
  for (const entry of entries) {
    const format = formatOf(entry.id);
    if (!format) throw new Error(`Unknown art format: ${entry.id}`);
    const { width, height, cap } = artFormats[format];
    if (entry.width !== width || entry.height !== height) throw new Error(`Unexpected art size: ${entry.id}`);
    for (const scale of densities) {
      const density = `${scale}x` as const;
      const path = entry[`src${density}`];
      if (path !== artPath(entry.id, scale) || !unlisted.delete(path)) throw new Error(`Missing or duplicate art: ${path}`);
      const data = readFileSync(join(publicDir, path));
      const size = webpSize(data);
      const digest = createHash('sha256').update(data).digest('hex');
      if (size?.[0] !== width * scale || size[1] !== height * scale ||
          data.length !== entry.byteSize[density] || data.length > cap[scale - 1] * 1024 || digest !== entry.sha256[density]) {
        throw new Error(`Invalid dimensions, size or hash: ${path}`);
      }
      sizes.push([path, data.length]);
      hash.update(path).update(digest);
      bytes += data.length;
    }
  }
  if (unlisted.size) throw new Error(`Art missing from manifest: ${[...unlisted].join(', ')}`);
  if (bytes > ART_DEPLOY_LIMIT) throw new Error(`Art exceeds deployment budget: ${bytes} bytes`);
  return { sizes, bytes, version: hash.digest('hex').slice(0, 12) };
}
