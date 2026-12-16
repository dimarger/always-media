/**
 * Central GSAP entry point: registers the plugins once and defines the project
 * easing vocabulary (physical curves from the motion-3d-art-director standard).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { CustomEase } from 'gsap/CustomEase';

let registered = false;

function register(): void {
  if (registered) return;
  registered = true;
  gsap.registerPlugin(ScrollTrigger, SplitText, Flip, CustomEase);

  // cubic-bezier(0.16, 1, 0.3, 1) — expo-style out, the house curve
  if (!CustomEase.get('amOut')) {
    CustomEase.create('amOut', 'M0,0 C0.16,1 0.3,1 1,1');
  }
  // cubic-bezier(0.77, 0, 0.175, 1) — heavy in-out for masks and curtains
  if (!CustomEase.get('amInOut')) {
    CustomEase.create('amInOut', 'M0,0 C0.77,0 0.175,1 1,1');
  }
  // cubic-bezier(0.34, 1.56, 0.64, 1) — subtle overshoot for micro-interactions
  if (!CustomEase.get('amBack')) {
    CustomEase.create('amBack', 'M0,0 C0.34,1.56 0.64,1 1,1');
  }

  gsap.defaults({ ease: 'amOut', duration: 0.9 });
  ScrollTrigger.config({ ignoreMobileResize: true });
}

register();

export { gsap, ScrollTrigger, SplitText, Flip, CustomEase };
