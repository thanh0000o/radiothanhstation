import './style.css';
import { pickPalette } from './palette';

// Same random display colour as the stereo, for the little "on air" light.
const palette = pickPalette();
document.documentElement.dataset.palette = palette.name;
document.documentElement.style.setProperty('--highlight', palette.highlight);
