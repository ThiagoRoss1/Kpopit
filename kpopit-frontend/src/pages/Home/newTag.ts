/** InkIt's NEW tag on the home page shows through this day (New York time), like a notice's `until`. */
export const INKIT_NEW_UNTIL = "2027-01-31";

/** Inline in the head: the tag is in the prerendered HTML, so after its last day it is hidden before
 *  the first paint instead of disappearing once the page hydrates. */
export const newTagInitScript = (until: string = INKIT_NEW_UNTIL): string =>
    `try{if(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())>"${until}")`
    + `document.documentElement.dataset.inkitNew="off"}catch(e){}`;
