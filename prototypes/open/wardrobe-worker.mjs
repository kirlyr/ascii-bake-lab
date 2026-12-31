import { compose } from './wardrobe-compose.mjs';
onmessage = ({ data }) => compose(data).then((r) => postMessage(r, [r.data.buffer, ...r.spots.flatMap((s) => [s.at.buffer, s.count.buffer])]), () => postMessage(null));
