// The worker that looks at a photo, so that the page does not stand still for it: { data, width, height, how } in, what
// cutout.js found out.
import { read } from './cutout.js';

onmessage = ({ data }) => { try { postMessage(read(data, data.how)); } catch (e) { postMessage({ failed: String(e) }); } };
