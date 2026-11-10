// Makes a Hindi (Devanagari) line speakable for the free voice: numbers become Hindi words and units are spelt out,
// so "355 KB से 20 KB, 746 × 358 px" is read "तीन सौ पचपन केबी से बीस केबी, सात सौ छियालीस बाय तीन सौ अट्ठावन पिक्सेल".
const W = ('शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस ' +
  'इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस ' +
  'इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ ' +
  'इकसठ बासठ तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी ' +
  'इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानबे बानबे तिरानबे चौरानबे पंचानबे छियानबे सत्तानबे अट्ठानबे निन्यानबे').split(' ');

export function hindiNumber(n) {
  n = Math.floor(Math.abs(Number(n)));
  if (!Number.isFinite(n)) return '';
  if (n < 100) return W[n];
  const parts = [];
  for (const [size, word] of [[10000000, 'करोड़'], [100000, 'लाख'], [1000, 'हज़ार'], [100, 'सौ']]) {
    if (n >= size) { parts.push(hindiNumber(Math.floor(n / size)) + ' ' + word); n %= size; }
  }
  if (n) parts.push(W[n]);
  return parts.join(' ');
}

const say = (num) => {
  const [a, b] = String(num).replace(/,/g, '').split('.');
  return hindiNumber(a) + (b ? ' दशमलव ' + [...b].map((d) => W[+d]).join(' ') : '');
};

export const hasDevanagari = (t) => /[ऀ-ॿ]/.test(String(t));

export function speakable(text) {
  return String(text)
    .replace(/(\d)\s*[–-]\s*(\d)/g, '$1 से $2')
    .replace(/(\d)\s*[×x]\s*(\d)/g, '$1 बाय $2')
    .replace(/\d[\d,]*(?:\.\d+)?/g, (m) => say(m))
    .replace(/\bKB\b/g, 'केबी').replace(/\bMB\b/g, 'एमबी').replace(/\bpx\b/g, 'पिक्सेल').replace(/%/g, ' प्रतिशत')
    .replace(/\s{2,}/g, ' ').trim();
}
