// How many pixels of the drawing buffer make one pixel of the delivered picture: 1 in normal play. The film
// renderer (film.js) draws supersampled and sets it, so that anything sized in screen pixels keeps its size.
import { g } from '../lib/globals.js';

export const captureScale = g(1);
