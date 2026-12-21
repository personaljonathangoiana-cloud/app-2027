/** Pix "copia e cola" (BR Code estático) com valor. */
const noAccent = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 .\-]/g, "").trim();
const f = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;
function crc16(str: string) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
export function pixPayload({ key, name, city, amount, txid = "***" }: { key: string; name: string; city: string; amount?: number; txid?: string }) {
  const merchant = f("00", "br.gov.bcb.pix") + f("01", key.trim());
  let p = f("00", "01") + f("01", "12") + f("26", merchant) + f("52", "0000") + f("53", "986");
  if (amount && amount > 0) p += f("54", amount.toFixed(2));
  p += f("58", "BR") + f("59", noAccent(name).toUpperCase().slice(0, 25) || "PERSONAL") + f("60", noAccent(city).toUpperCase().slice(0, 15) || "SAO PAULO");
  p += f("62", f("05", (txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25)) || "***"));
  p += "6304";
  return p + crc16(p);
}
