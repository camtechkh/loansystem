import * as OTPAuth from "otpauth";
import QRCode from "qrcode";

export function newSecret() {
  return new OTPAuth.Secret({ size: 20 }).base32;
}
const make = (secret: string, label = "user") =>
  new OTPAuth.TOTP({ issuer: "Loan System", label, algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret) });

export function verifyCode(secret: string, code: string) {
  if (!secret || !/^\d{6}$/.test(code || "")) return false;
  return make(secret).validate({ token: code, window: 1 }) !== null;
}
export async function qrFor(secret: string, label: string) {
  return QRCode.toDataURL(make(secret, label).toString(), { margin: 1, width: 220 });
}
