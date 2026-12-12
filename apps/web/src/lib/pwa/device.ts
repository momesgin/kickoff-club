/**
 * True on an Android phone or tablet, where the install banner's button is shown (#145). Desktop
 * Chrome and Edge (Windows, Mac, Chromebook) can install too, but there the address bar already
 * offers it and a banner only gets in the way. A Chromebook says "Android" in some apps, so it is
 * left out by name. `mobile` is Chrome's own answer (`navigator.userAgentData.mobile`), when the
 * browser gives one.
 */
export const isPhoneOrTablet = (userAgent: string, mobile?: boolean): boolean => {
  if (userAgent.includes('CrOS')) return false;
  return mobile === true || userAgent.includes('Android');
};
