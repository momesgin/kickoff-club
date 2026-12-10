import { toString as renderQr } from 'qrcode';

/**
 * The invite link as a QR code, in SVG. Always black on white with a quiet zone: phone cameras
 * read that best, whatever the app's theme.
 */
export const inviteQrSvg = (link: string): Promise<string> =>
  renderQr(link, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: { dark: '#000000', light: '#ffffff' },
  });
