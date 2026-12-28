// The script inside a report.
import { scale, wire } from './wire.ts';

wire(document);
const p = document.querySelector<HTMLElement>('.pinned');
if (p) scale(p, Number(p.dataset.w));
