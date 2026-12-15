// The painted pictures (Midjourney's, cut by tools/brand/midjourney.py), for the levels with "art": true in data/levels*.json.
import acUrl from '../assets/art/roof-ac.webp';
import asphaltUrl from '../assets/art/asphalt.webp';
import busUrl from '../assets/art/bus.webp';
import carPaintUrl from '../assets/art/car-paint.webp';
import carUrl from '../assets/art/car.webp';
import chimneyUrl from '../assets/art/roof-chimney.webp';
import fireUrl from '../assets/art/fire.webp';
import gardenUrl from '../assets/art/roof-garden.webp';
import roofUrl from '../assets/art/roof.webp';
import skylightUrl from '../assets/art/roof-skylight.webp';
import solarUrl from '../assets/art/roof-solar.webp';
import tankUrl from '../assets/art/roof-tank.webp';
import tankerUrl from '../assets/art/tanker.webp';
import taxiUrl from '../assets/art/taxi.webp';
import ambulanceUrl from '../assets/art/ambulance.webp';
import motoUrl from '../assets/art/moto.webp';
import pavementUrl from '../assets/art/pavement.webp';
import policeUrl from '../assets/art/police.webp';
import sportUrl from '../assets/art/sport.webp';
import sportPaintUrl from '../assets/art/sport-paint.webp';
import tractorUrl from '../assets/art/tractor.webp';
import tractorPaintUrl from '../assets/art/tractor-paint.webp';
import trailerUrl from '../assets/art/trailer.webp';
import truckUrl from '../assets/art/truck.webp';
import truckPaintUrl from '../assets/art/truck-paint.webp';
import vanUrl from '../assets/art/van.webp';
import vanPaintUrl from '../assets/art/van-paint.webp';
import gearBullbarUrl from '../assets/art/gear-bullbar.webp';
import gearArmorUrl from '../assets/art/gear-armor.webp';
import gearDynamiteUrl from '../assets/art/gear-dynamite.webp';
import gearRocketUrl from '../assets/art/gear-rocket.webp';
import windowShuttersUrl from '../assets/art/window-shutters.webp';
import windowBalconyUrl from '../assets/art/window-balcony.webp';
import windowWideUrl from '../assets/art/window-wide.webp';
import windowFlowersUrl from '../assets/art/window-flowers.webp';
import convoyUrl from '../assets/art/convoy.webp';
import farmtractorUrl from '../assets/art/farmtractor.webp';
import farmtractorPaintUrl from '../assets/art/farmtractor-paint.webp';
import trexUrl from '../assets/art/trex.webp';
import trexFootUrl from '../assets/art/trex-foot.webp';
import propPointsUrl from '../assets/art/prop-points.webp';
import propBoostUrl from '../assets/art/prop-boost.webp';
import propMultUrl from '../assets/art/prop-mult.webp';
import propRocketUrl from '../assets/art/prop-rocket.webp';
import propHayUrl from '../assets/art/prop-hay.webp';
import propCartUrl from '../assets/art/prop-cart.webp';
import propBarrierUrl from '../assets/art/prop-barrier.webp';
import propRampUrl from '../assets/art/prop-ramp.webp';

const URLS = {
  car: carUrl, 'car-paint': carPaintUrl, taxi: taxiUrl, bus: busUrl, tanker: tankerUrl, fire: fireUrl, asphalt: asphaltUrl, roof: roofUrl,
  'roof-tank': tankUrl, 'roof-ac': acUrl, 'roof-solar': solarUrl, 'roof-garden': gardenUrl, 'roof-skylight': skylightUrl, 'roof-chimney': chimneyUrl,
  convoy: convoyUrl,
  farmtractor: farmtractorUrl,
  'farmtractor-paint': farmtractorPaintUrl,
  trex: trexUrl,
  'trex-foot': trexFootUrl,
  'prop-points': propPointsUrl,
  'prop-boost': propBoostUrl,
  'prop-mult': propMultUrl,
  'prop-rocket': propRocketUrl,
  'prop-hay': propHayUrl,
  'prop-cart': propCartUrl,
  'prop-barrier': propBarrierUrl,
  'prop-ramp': propRampUrl,
  ambulance: ambulanceUrl,
  moto: motoUrl,
  pavement: pavementUrl,
  police: policeUrl,
  sport: sportUrl,
  'sport-paint': sportPaintUrl,
  tractor: tractorUrl,
  'tractor-paint': tractorPaintUrl,
  trailer: trailerUrl,
  truck: truckUrl,
  'truck-paint': truckPaintUrl,
  van: vanUrl,
  'van-paint': vanPaintUrl,
  'gear-bullbar': gearBullbarUrl,
  'gear-armor': gearArmorUrl,
  'gear-dynamite': gearDynamiteUrl,
  'gear-rocket': gearRocketUrl,
  'window-shutters': windowShuttersUrl,
  'window-balcony': windowBalconyUrl,
  'window-wide': windowWideUrl,
  'window-flowers': windowFlowersUrl,
};
/** A picture's name. */
export type ArtName = keyof typeof URLS;
/** The pictures by name, loading from the start. */
export const ART = Object.fromEntries(Object.entries(URLS).map(([k, url]) => { const im = new Image(); im.src = url; return [k, im]; })) as Record<ArtName, HTMLImageElement>;
let ready = false;
/** True once every picture can be drawn; until then (or if one fails to load) the game draws its own shapes. */
export const artReady = (): boolean => ready || (ready = Object.values(ART).every(im => im.complete && im.naturalWidth > 0));

const sheets: Partial<Record<ArtName, HTMLCanvasElement>> = {};
/** Covers a rectangle with a picture repeated every `size` units from (0, 0), by copies cut at its edges: a canvas pattern
 * looks the same but made a frame up to six times slower to draw. The sheet holds 2 x 2 repeats, for fewer copies. */
export function artFill(g: CanvasRenderingContext2D, name: ArtName, size: number, x0: number, y0: number, x1: number, y1: number): void {
  const im = ART[name], T = size * 2, k = im.width / size;
  let cv = sheets[name];
  if (!cv) { // once: a canvas copies faster than the picture itself
    cv = sheets[name] = document.createElement('canvas'); cv.width = cv.height = im.width * 2;
    const c = cv.getContext('2d')!; for (const x of [0, 1]) for (const y of [0, 1]) c.drawImage(im, x * im.width, y * im.width);
  }
  for (let tx = Math.floor(x0 / T) * T; tx < x1; tx += T) for (let ty = Math.floor(y0 / T) * T; ty < y1; ty += T) {
    const ax = Math.max(x0, tx), ay = Math.max(y0, ty), w = Math.min(x1, tx + T) - ax, h = Math.min(y1, ty + T) - ay;
    if (w > 0 && h > 0) g.drawImage(cv, (ax - tx) * k, (ay - ty) * k, w * k, h * k, ax, ay, w, h);
  }
}
