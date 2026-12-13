import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
gsap.registerPlugin(ScrollTrigger, useGSAP);
export { gsap, ScrollTrigger, useGSAP };
export const ease = {
  entrance: 'power3.out',
  settle: 'power2.inOut',
  editorial: 'expo.out',
} as const;
