// Photos on the tool and exam pages. All from Pexels (https://www.pexels.com/license/): free for commercial use,
// no credit required (we credit them on the About page anyway). Not allowed: suggesting the people shown endorse
// Uplozo, so photos are never captioned as customers or reviews.
//   site/media/photos/<id>.webp    760 × 950 crop shown on the page
//   site/content/photos/<id>.webp  1000 px wide, used only to draw the share images
// To add one: pick a photo on pexels.com, save both sizes under its number, add it here.
export const PHOTOS = {
  '3037727': { en: 'Person holding up a phone showing a selfie', hi: 'सेल्फ़ी दिखाता हुआ फ़ोन पकड़े व्यक्ति' },
  '261621': { en: 'Hand signing a paper with a pen', hi: 'पेन से काग़ज़ पर हस्ताक्षर करता हाथ' },
  '8382613': { en: 'A thick stack of printed documents', hi: 'छपे हुए दस्तावेज़ों का ढेर' },
  '4307663': { en: 'Smiling man using his phone', hi: 'फ़ोन चलाते हुए मुस्कुराता व्यक्ति' },
  '8441815': { en: 'Hand filling in a printed form', hi: 'छपा हुआ फ़ॉर्म भरता हाथ' },
  '17603742': { en: 'Student holding a phone over a book', hi: 'किताब के ऊपर फ़ोन पकड़े विद्यार्थी' },
  '4307970': { en: 'Young woman working on a laptop at home', hi: 'घर पर लैपटॉप पर काम करती युवती' },
  '6392977': { en: 'Smiling student at a table with a laptop and notebook', hi: 'लैपटॉप और नोटबुक के साथ मुस्कुराती विद्यार्थी' },
  '16461275': { en: 'Student reading a book in a library', hi: 'पुस्तकालय में किताब पढ़ती विद्यार्थी' },
  '4622108': { en: 'Three students studying with a laptop on a college lawn', hi: 'कॉलेज के मैदान में लैपटॉप के साथ पढ़ते तीन विद्यार्थी' },
  '16504587': { en: 'Student reading between library shelves', hi: 'पुस्तकालय की अलमारियों के बीच पढ़ती विद्यार्थी' },
  '7054505': { en: 'Hand writing on a sheet of paper', hi: 'काग़ज़ पर लिखता हाथ' },
};
export const pexelsUrl = (id) => 'https://www.pexels.com/photo/' + id + '/';

export const TOOL_PHOTO = { 'resize-photo-in-kb': '3037727', 'signature-resize': '261621', 'compress-pdf': '8382613', 'unlock-aadhaar-pdf': '4307663', 'merge-pdf': '8441815', 'jpg-to-pdf': '17603742', 'word-to-pdf': '4307970' };
export const EXAM_PHOTO = { 'ibps-po': '6392977', 'sbi-po': '4307970', 'neet-ug': '16461275', 'jee-main': '4622108', 'upsc-cse': '16504587', 'ssc-cgl': '7054505' };
export const HOME_HI_PHOTO = '6392977';
// The real Uplozo extension card for each tool (screenshots in site/media/).
export const TOOL_SHOT = { 'resize-photo-in-kb': 'card-photo', 'signature-resize': 'card-signature', 'compress-pdf': 'card-pdf', 'unlock-aadhaar-pdf': 'card-aadhaar', 'merge-pdf': 'card-pdf', 'jpg-to-pdf': 'card-pdf', 'word-to-pdf': 'card-word' };
