/** Site details filled in at build time (see deploy/.env.example). Empty ones are simply not shown. */
export const SITE_CONTACT: string = import.meta.env.VITE_SITE_CONTACT ?? '';
export const SITE_ICP: string = import.meta.env.VITE_SITE_ICP ?? '';
export const SITE_POLICE: string = import.meta.env.VITE_SITE_POLICE ?? '';
