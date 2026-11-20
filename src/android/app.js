// Uplozo for Android: the whole screen. Opened from the file picker ("Choose file" on a form) or the home screen.
// 1. pick the file(s)  2. say what the form asks for (a preset, the form's own words pasted, or custom)
// 3. Uplozo fixes it on the phone  4. hand it back to the form (or save / share).
import { parseText } from '../lib/parse-text.js';
import { setLang, t as libT } from '../lib/i18n.js';
import './phone-words.js';
import { QUALITY_WARN } from '../lib/quality.js';
import { splitByField } from '../lib/sections.js';
// The converter (engine.js) is a separate, larger bundle loaded after the screen is up. On a phone whose WebView is
// too old to run it, the screen still works and photos are fixed by the app itself (NativeImage.kt).
const isPdf = (f) => f.mime === 'application/pdf' || /\.pdf$/i.test(f.name);
const isImage = (f) => /^image\//.test(f.mime || '') || /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(f.name);
const isOffice = (f) => /\.(docx|xlsx|pptx|odt|ods|odp)$/i.test(f.name);
const isWordOrExcel = (f) => /\.(docx|xlsx)$/i.test(f.name);
let E = null; // the engine, once loaded
let canConvert = typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';
const engineReady = new Promise((resolve) => {
  if (!canConvert) return resolve(null);
  const s = document.createElement('script');
  s.src = 'engine.js';
  s.onload = () => { E = window.UplozoEngine || null; if (!E || !E.canConvert) canConvert = false; resolve(E); };
  s.onerror = () => { canConvert = false; resolve(null); };
  document.head.appendChild(s);
});
const readInput = (f) => engineReady.then((e) => e && e.readInput(f));
const photoDate = (f) => engineReady.then((e) => (e ? e.photoDate(f) : null)).catch(() => null);
const pdfPreview = (b) => engineReady.then((e) => (e ? e.pdfPreview(b) : null)).catch(() => null);
const fix = async (files, rule, ask) => { const e = await engineReady; return e.fix(files, rule, ask); };

const A = window.UplozoAndroid || null; // the app's bridge (absent when this page is opened in a desktop browser for tests)
const info = (() => { try { return JSON.parse(A ? A.launchInfo() : (window.__launchInfo || '{}')); } catch { return {}; } })();
const store = { get(k, d) { try { const v = localStorage.getItem('uz.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('uz.' + k, JSON.stringify(v)); } catch { /* private */ } } };

// ---- language ------------------------------------------------------------------------------------------------
const langSetting = store.get('lang', 'auto');
const lang = langSetting === 'auto' ? (/^hi/.test(info.lang || navigator.language || '') ? 'hi' : 'en') : langSetting;
setLang(lang);
document.documentElement.lang = lang;
const S = {
  en: {
    titlePicker: 'Fix a file for this form', titleApp: 'Fix any file for an online form',
    subPicker: 'Choose your file, say what the form asks for, and it goes back to the form fixed.',
    subApp: 'Fixed on your phone. Nothing is uploaded anywhere.',
    step1: 'Your file', choose: 'Choose file', chooseMore: 'Add more files', change: 'Change', remove: 'Remove',
    step2: 'What does the form ask for?', paste: 'Or paste the form’s instructions', pasteHint: 'For example: JPG, 20 KB to 50 KB, 200 × 230 pixels',
    understood: 'Understood', nothingFound: 'No limits found in this text yet.',
    p_photo: 'Photo', p_photo_s: 'JPG · 20–50 KB · 200 × 230', p_sig: 'Signature', p_sig_s: 'JPG · 10–20 KB · 140 × 60',
    p_pdf: 'PDF', p_pdf_s: 'under 500 KB', p_jpg: 'Picture', p_jpg_s: 'JPG under 200 KB', p_small: 'Just smaller', p_small_s: 'same type, under 500 KB', p_custom: 'Custom', p_custom_s: 'type your own',
    fmt: 'File type', any: 'Same as now', minKB: 'Smallest (KB)', maxKB: 'Largest (KB)', width: 'Width (px)', height: 'Height (px)', pages: 'Max pages',
    fixIt: 'Fix it', working: 'Fixing your file…', onPhone: 'On your phone. Nothing is uploaded.',
    done: 'Ready for the form', useThis: 'Use this file', useOriginal: 'Use my original', save: 'Save', share: 'Share', again: 'Fix another file',
    failed: 'Couldn’t fit this file', tryOther: 'Try different limits', originalKept: 'Your original file is unchanged.',
    pwTitle: 'Enter the PDF password', pwLabel: 'Password', pwHint: 'e-Aadhaar: the first 4 letters of your name in CAPITALS and your birth year, e.g. ASHA1999.', pwWrong: 'That password didn’t work. Check capitals and try again.', pwOk: 'Unlock', cancel: 'Cancel', pwSafe: 'Used only on this phone, never saved or sent.',
    pageTitle: 'Which page should be the picture?', keepTitle: 'Keep up to {n} pages', keepBtn: 'Keep these pages', useBtn: 'Use this page', pageN: 'Page {i}',
    stampTitle: 'Add your name and the photo date?', stampWhy: 'The instructions ask for the name and the date the photo was taken, below the photo.', stampName: 'Name (as on the form)', stampDate: 'Date the photo was taken', stampDateFound: 'Read from the photo. Change it if it is wrong.', stampDateMissing: 'This photo doesn’t say when it was taken. Enter the date.', stampAdd: 'Add and fix', stampSkip: 'Without name and date',
    settings: 'Settings', language: 'Language', auto: 'Phone’s language', cleanup: 'Clean up photos and signatures', cleanupWhy: 'Signatures become dark ink on white; photos are centred on the face.', privacy: 'Privacy policy', close: 'Close',
    already: 'This file already fits. Nothing needed changing.', saved: 'Saved',
    p_page: 'From the page', p_saved: 'Saved for this site', pageFrom: 'Limits read from {host}', pageNone: '{host} doesn’t say its limits for this field. Choose them below.',
    openTitle: 'Open the form’s website in Uplozo', openWhy: 'Every Choose file on it is then fixed to that field’s limits automatically.', openGo: 'Open', openHint: 'Website, e.g. ssc.gov.in', recentSitesT: 'Opened before',
    clearSites: 'Sign out of websites opened in Uplozo', clearSitesWhy: 'Deletes their logins, saved pages and the limits remembered for each site.', cleared: 'Done',
    takePhoto: 'Take photo', addPhoto: 'Add a photo',
    fromShot: 'Read limits from a screenshot', shotTip: 'Take a screenshot of the form’s upload instructions first.', reading: 'Reading the screenshot…',
    shotNone: 'No upload limits found in this picture. Try a screenshot of just the instructions, or type them.', shotFail: 'Couldn’t read this picture. Try another screenshot, or type the instructions.',
    whichField: 'Which upload is this for?', k_photo: 'Photo', k_signature: 'Signature', k_thumb: 'Thumb impression', k_document: 'Document', k_null: 'Upload',
    clipAsk: 'Use the limits you copied?', clipUse: 'Use', clipNo: 'No thanks',
    clipSet: 'Check copied text for upload limits', clipSetWhy: 'When you open Uplozo within 5 minutes of copying a form’s instructions, it offers their limits. Android may show “Uplozo pasted from your clipboard”. Nothing is kept or sent.',
    savePreset: 'Save as my preset', presetName: 'Name for these limits', presetNameHint: 'For example: SSC photo', presetSave: 'Save', myPresets: 'My presets', noMyPresets: 'None yet. Choose Custom or paste instructions, then “Save as my preset”.',
    oneOrPdf: 'Several files can be fixed together only when they are pictures. Choose one file, or choose PDF to put them all in one PDF.',
    doneN: '{n} files ready for the form', useTheseN: 'Use these {n} files', notRight: 'Not right? Tell us',
    recentTitle: 'Recently fixed', clear: 'Clear', use: 'Use', today: 'today', yesterday: 'yesterday', daysAgo: '{n} days ago',
    recentWhy: 'Kept only inside Uplozo for 30 days, so you can use them in the next form.',
    recentSet: 'Remember recently fixed files', recentSetWhy: 'Up to 12 files for 30 days, inside Uplozo only. Off: they are deleted now.',
    optWhite: 'White background', optStamp: 'Name and date below the photo',
    keeping: 'Saving a copy…', keptPic: 'Saved in Pictures › Uplozo.', keptDoc: 'Saved in Download › Uplozo.',
    backForm: 'Back to the form', tileNextPic: 'Saved. In the form, tap Choose file: it is the newest photo, at the top.', tileNextDoc: 'Saved. In the form, tap Choose file: it is first under Recent.',
    tileT: 'Add Uplozo to quick settings', tileWhy: 'Filling a form in Chrome? Swipe down from the top of the screen and tap Uplozo. Fix the file, come back, and it is the first one when you tap Choose file.', tileAdd: 'Add', tileLater: 'Not now',
    tileDone: 'Added. Swipe down from the top to find Uplozo.', tileNo: 'Not added. You can add it any time from here.', tileOld: 'Swipe down twice from the top, tap the pencil (Edit), and drag Uplozo up.', tileOk: 'Got it',
    shareTip: 'Already in a form in Chrome? Tap ⋮ › Share › Open form in Uplozo.',
    nextPic: 'Now open your form and tap Choose file: this is the newest photo, at the top.', nextDoc: 'Now open your form and tap Choose file: it is first under Recent.',
    keepFail: 'Couldn’t save a copy. Use Save or Share instead.', keepDenied: 'Without storage access the copy can’t be saved. Use Save or Share instead.',
    saveElse: 'Save somewhere else', howForm: 'How to use Uplozo in a form',
    keepSet: 'Keep a copy of files fixed for a form', keepSetWhy: 'Also saves them in Pictures or Download › Uplozo. Off: the file only goes to the form.',
    g_title: 'Ways to use Uplozo', g_c: 'Easiest: open the form in Uplozo', g_c1: 'On Uplozo’s home screen, type the form’s website and tap Open (or share the link from Chrome to Uplozo).', g_c2: 'Log in and fill the form as usual. Every Choose file is fixed to that field’s limits by itself.', g_a: 'From the form', g_a1: 'In the form, tap Choose file (or Upload).', g_a2: 'In the list that opens, tap Uplozo – fix file.',
    g_a3: 'Seeing your photos instead? Tap Browse (or ⋮ › Browse), then ☰ and Uplozo.', g_a4: 'Fix it, tap Use this file, and it goes into the form.',
    g_b: 'Fix first, then pick', g_b1: 'Open Uplozo (or Gallery › Share › Uplozo) and fix your file.', g_b2: 'It’s saved in Pictures or Download › Uplozo.',
    g_b3: 'In the form, tap Choose file: your fixed file is the newest, at the top.', g_tip: 'Tip: before tapping Choose file, take a screenshot of the form’s upload instructions. In Uplozo, tap “Read limits from a screenshot” and it sets the limits for you.', practice: 'Practice on a test form', gotIt: 'Got it',
    i_form: 'Application form', i_choose: 'Choose file', i_camera: 'Camera', i_files: 'Files', i_browse: 'Browse', i_recent: 'Recent', i_photos: 'Photos', oldWebview: 'This phone’s Android System WebView is old, so only photos and signatures can be fixed. Update it from the Play Store for PDFs and documents.',
    noPdfHere: 'Update Android System WebView from the Play Store to fix PDFs and documents on this phone.',
    from: 'From', to: 'to', pagesN: '{n} pages',
  },
  hi: {
    titlePicker: 'इस फ़ॉर्म के लिए फ़ाइल ठीक करें', titleApp: 'ऑनलाइन फ़ॉर्म के लिए कोई भी फ़ाइल ठीक करें',
    subPicker: 'फ़ाइल चुनें, बताएँ फ़ॉर्म क्या माँगता है, और ठीक फ़ाइल फ़ॉर्म में चली जाएगी।',
    subApp: 'आपके फ़ोन पर ही ठीक होती है। कहीं अपलोड नहीं होती।',
    step1: 'आपकी फ़ाइल', choose: 'फ़ाइल चुनें', chooseMore: 'और फ़ाइलें जोड़ें', change: 'बदलें', remove: 'हटाएँ',
    step2: 'फ़ॉर्म क्या माँगता है?', paste: 'या फ़ॉर्म के निर्देश यहाँ चिपकाएँ', pasteHint: 'जैसे: JPG, 20 KB से 50 KB, 200 × 230 पिक्सेल',
    understood: 'समझा गया', nothingFound: 'इस टेक्स्ट में अभी कोई सीमा नहीं मिली।',
    p_photo: 'फ़ोटो', p_photo_s: 'JPG · 20–50 KB · 200 × 230', p_sig: 'हस्ताक्षर', p_sig_s: 'JPG · 10–20 KB · 140 × 60',
    p_pdf: 'PDF', p_pdf_s: '500 KB से कम', p_jpg: 'तस्वीर', p_jpg_s: 'JPG, 200 KB से कम', p_small: 'बस छोटी', p_small_s: 'वही टाइप, 500 KB से कम', p_custom: 'अपनी सीमा', p_custom_s: 'ख़ुद भरें',
    fmt: 'फ़ाइल टाइप', any: 'जैसी अभी है', minKB: 'कम से कम (KB)', maxKB: 'ज़्यादा से ज़्यादा (KB)', width: 'चौड़ाई (px)', height: 'ऊँचाई (px)', pages: 'ज़्यादा से ज़्यादा पेज',
    fixIt: 'ठीक करें', working: 'फ़ाइल ठीक हो रही है…', onPhone: 'आपके फ़ोन पर। कुछ अपलोड नहीं होता।',
    done: 'फ़ॉर्म के लिए तैयार', useThis: 'यह फ़ाइल इस्तेमाल करें', useOriginal: 'मूल फ़ाइल इस्तेमाल करें', save: 'सेव करें', share: 'शेयर करें', again: 'दूसरी फ़ाइल ठीक करें',
    failed: 'यह फ़ाइल सीमा में नहीं आ सकी', tryOther: 'दूसरी सीमा आज़माएँ', originalKept: 'आपकी मूल फ़ाइल नहीं बदली।',
    pwTitle: 'PDF का पासवर्ड भरें', pwLabel: 'पासवर्ड', pwHint: 'ई-आधार: आपके नाम के पहले 4 अक्षर CAPITAL में और जन्म का साल, जैसे ASHA1999।', pwWrong: 'यह पासवर्ड नहीं चला। CAPITAL अक्षर देखकर फिर कोशिश करें।', pwOk: 'खोलें', cancel: 'रद्द करें', pwSafe: 'सिर्फ़ इसी फ़ोन पर इस्तेमाल, कभी सेव या भेजा नहीं जाता।',
    pageTitle: 'कौन-सा पेज फ़ोटो बने?', keepTitle: 'ज़्यादा से ज़्यादा {n} पेज रखें', keepBtn: 'ये पेज रखें', useBtn: 'यह पेज इस्तेमाल करें', pageN: 'पेज {i}',
    stampTitle: 'अपना नाम और फ़ोटो की तारीख़ जोड़ें?', stampWhy: 'निर्देशों में फ़ोटो के नीचे नाम और फ़ोटो खिंचने की तारीख़ माँगी गई है।', stampName: 'नाम (जैसा फ़ॉर्म में है)', stampDate: 'फ़ोटो खिंचने की तारीख़', stampDateFound: 'फ़ोटो से ली गई। ग़लत हो तो बदलें।', stampDateMissing: 'इस फ़ोटो में तारीख़ नहीं है। तारीख़ भरें।', stampAdd: 'जोड़ें और ठीक करें', stampSkip: 'नाम और तारीख़ के बिना',
    settings: 'सेटिंग्स', language: 'भाषा', auto: 'फ़ोन की भाषा', cleanup: 'फ़ोटो और हस्ताक्षर साफ़ करें', cleanupWhy: 'हस्ताक्षर सफ़ेद पर गहरी स्याही; फ़ोटो चेहरे पर केंद्रित।', privacy: 'प्राइवेसी पॉलिसी', close: 'बंद करें',
    already: 'यह फ़ाइल पहले से सीमा में है। कुछ बदलना नहीं पड़ा।', saved: 'सेव हो गई',
    p_page: 'पेज से', p_saved: 'इस साइट के लिए सेव', pageFrom: '{host} से पढ़ी गई सीमाएँ', pageNone: '{host} इस फ़ील्ड की सीमाएँ नहीं बताता। नीचे चुनें।',
    openTitle: 'फ़ॉर्म की वेबसाइट Uplozo में खोलें', openWhy: 'फिर उस पर हर Choose file, फ़ील्ड की सीमाओं के हिसाब से अपने-आप ठीक होगा।', openGo: 'खोलें', openHint: 'वेबसाइट, जैसे ssc.gov.in', recentSitesT: 'पहले खोली गई',
    clearSites: 'Uplozo में खोली गई वेबसाइटों से साइन-आउट करें', clearSitesWhy: 'उनके लॉगिन, सेव पेज और हर साइट के लिए याद रखी गई सीमाएँ मिटा देता है।', cleared: 'हो गया',
    takePhoto: 'फ़ोटो लें', addPhoto: 'फ़ोटो जोड़ें',
    fromShot: 'स्क्रीनशॉट से सीमाएँ पढ़ें', shotTip: 'पहले फ़ॉर्म के अपलोड निर्देशों का स्क्रीनशॉट लें।', reading: 'स्क्रीनशॉट पढ़ा जा रहा है…',
    shotNone: 'इस तस्वीर में अपलोड की सीमाएँ नहीं मिलीं। सिर्फ़ निर्देशों का स्क्रीनशॉट लें, या उन्हें लिखें।', shotFail: 'यह तस्वीर पढ़ी नहीं जा सकी। दूसरा स्क्रीनशॉट आज़माएँ, या निर्देश लिख दें।',
    whichField: 'यह किस अपलोड के लिए है?', k_photo: 'फ़ोटो', k_signature: 'हस्ताक्षर', k_thumb: 'अंगूठे का निशान', k_document: 'दस्तावेज़', k_null: 'अपलोड',
    clipAsk: 'कॉपी की गई सीमाएँ इस्तेमाल करें?', clipUse: 'इस्तेमाल करें', clipNo: 'नहीं',
    clipSet: 'कॉपी किए गए टेक्स्ट में अपलोड की सीमाएँ देखें', clipSetWhy: 'फ़ॉर्म के निर्देश कॉपी करने के 5 मिनट के अंदर Uplozo खोलें, तो वह उनकी सीमाएँ सुझाता है। Android “Uplozo pasted from your clipboard” दिखा सकता है। कुछ भी रखा या भेजा नहीं जाता।',
    savePreset: 'मेरे प्रीसेट में सेव करें', presetName: 'इन सीमाओं का नाम', presetNameHint: 'जैसे: SSC फ़ोटो', presetSave: 'सेव करें', myPresets: 'मेरे प्रीसेट', noMyPresets: 'अभी कोई नहीं। “अपनी सीमा” चुनें या निर्देश चिपकाएँ, फिर “मेरे प्रीसेट में सेव करें”।',
    oneOrPdf: 'कई फ़ाइलें साथ में तभी ठीक हो सकती हैं जब वे तस्वीरें हों। एक फ़ाइल चुनें, या सबको एक PDF में रखने के लिए PDF चुनें।',
    doneN: '{n} फ़ाइलें फ़ॉर्म के लिए तैयार', useTheseN: 'ये {n} फ़ाइलें इस्तेमाल करें', notRight: 'सही नहीं हुआ? हमें बताएँ',
    recentTitle: 'हाल में ठीक की गई', clear: 'हटाएँ', use: 'इस्तेमाल करें', today: 'आज', yesterday: 'कल', daysAgo: '{n} दिन पहले',
    recentWhy: 'सिर्फ़ Uplozo के अंदर 30 दिन तक रखी जाती हैं, ताकि अगले फ़ॉर्म में काम आएँ।',
    recentSet: 'हाल में ठीक की गई फ़ाइलें याद रखें', recentSetWhy: '30 दिन तक ज़्यादा से ज़्यादा 12 फ़ाइलें, सिर्फ़ Uplozo के अंदर। बंद: अभी हटा दी जाएँगी।',
    optWhite: 'सफ़ेद बैकग्राउंड', optStamp: 'फ़ोटो के नीचे नाम और तारीख़',
    keeping: 'कॉपी सेव हो रही है…', keptPic: 'Pictures › Uplozo में सेव हो गई।', keptDoc: 'Download › Uplozo में सेव हो गई।',
    backForm: 'फ़ॉर्म पर वापस जाएँ', tileNextPic: 'सेव हो गई। फ़ॉर्म में Choose file दबाएँ: यह सबसे नई फ़ोटो है, सबसे ऊपर।', tileNextDoc: 'सेव हो गई। फ़ॉर्म में Choose file दबाएँ: यह Recent में सबसे पहले है।',
    tileT: 'Uplozo को क्विक सेटिंग्स में जोड़ें', tileWhy: 'Chrome में फ़ॉर्म भर रहे हैं? स्क्रीन के ऊपर से नीचे स्वाइप करें और Uplozo दबाएँ। फ़ाइल ठीक करें, वापस आएँ, और Choose file दबाने पर वही सबसे पहले मिलेगी।', tileAdd: 'जोड़ें', tileLater: 'अभी नहीं',
    tileDone: 'जुड़ गया। ऊपर से नीचे स्वाइप करके Uplozo ढूँढें।', tileNo: 'नहीं जुड़ा। आप यहीं से कभी भी जोड़ सकते हैं।', tileOld: 'ऊपर से दो बार नीचे स्वाइप करें, पेंसिल (Edit) दबाएँ, और Uplozo को ऊपर खींचें।', tileOk: 'समझ गया',
    shareTip: 'Chrome में फ़ॉर्म खुला है? ⋮ › Share › फ़ॉर्म Uplozo में खोलें दबाएँ।',
    nextPic: 'अब अपना फ़ॉर्म खोलें और Choose file दबाएँ: यह सबसे नई फ़ोटो है, सबसे ऊपर।', nextDoc: 'अब अपना फ़ॉर्म खोलें और Choose file दबाएँ: यह Recent में सबसे पहले है।',
    keepFail: 'कॉपी सेव नहीं हो सकी। सेव करें या शेयर करें इस्तेमाल करें।', keepDenied: 'स्टोरेज की अनुमति के बिना कॉपी सेव नहीं हो सकती। सेव करें या शेयर करें इस्तेमाल करें।',
    saveElse: 'कहीं और सेव करें', howForm: 'फ़ॉर्म में Uplozo कैसे इस्तेमाल करें',
    keepSet: 'फ़ॉर्म के लिए ठीक की गई फ़ाइलों की कॉपी रखें', keepSetWhy: 'उन्हें Pictures या Download › Uplozo में भी सेव करता है। बंद: फ़ाइल सिर्फ़ फ़ॉर्म में जाती है।',
    g_title: 'Uplozo इस्तेमाल करने के तरीके', g_c: 'सबसे आसान: फ़ॉर्म Uplozo में खोलें', g_c1: 'Uplozo की होम स्क्रीन पर फ़ॉर्म की वेबसाइट लिखें और खोलें दबाएँ (या Chrome से लिंक Uplozo पर शेयर करें)।', g_c2: 'हमेशा की तरह लॉगिन करें और फ़ॉर्म भरें। हर Choose file उस फ़ील्ड की सीमाओं के हिसाब से अपने-आप ठीक होगा।', g_a: 'फ़ॉर्म से', g_a1: 'फ़ॉर्म में Choose file (या Upload) दबाएँ।', g_a2: 'जो सूची खुले, उसमें Uplozo – फ़ाइल ठीक करें दबाएँ।',
    g_a3: 'सूची की जगह फ़ोटो दिख रही हैं? Browse (या ⋮ › Browse) दबाएँ, फिर ☰ और Uplozo।', g_a4: 'फ़ाइल ठीक करें, यह फ़ाइल इस्तेमाल करें दबाएँ, और वह फ़ॉर्म में चली जाएगी।',
    g_b: 'पहले ठीक करें, फिर चुनें', g_b1: 'Uplozo खोलें (या Gallery › Share › Uplozo) और फ़ाइल ठीक करें।', g_b2: 'वह Pictures या Download › Uplozo में सेव हो जाती है।',
    g_b3: 'फ़ॉर्म में Choose file दबाएँ: ठीक की गई फ़ाइल सबसे नई है, सबसे ऊपर।', g_tip: 'सुझाव: Choose file दबाने से पहले फ़ॉर्म के अपलोड निर्देशों का स्क्रीनशॉट लें। Uplozo में “स्क्रीनशॉट से सीमाएँ पढ़ें” दबाएँ, सीमाएँ अपने-आप भर जाएँगी।', practice: 'टेस्ट फ़ॉर्म पर आज़माएँ', gotIt: 'समझ गया',
    i_form: 'आवेदन फ़ॉर्म', i_choose: 'Choose file', i_camera: 'कैमरा', i_files: 'फ़ाइलें', i_browse: 'Browse', i_recent: 'Recent', i_photos: 'फ़ोटो', oldWebview: 'इस फ़ोन का Android System WebView पुराना है, इसलिए सिर्फ़ फ़ोटो और हस्ताक्षर ठीक हो सकते हैं। PDF और दस्तावेज़ों के लिए Play Store से अपडेट करें।',
    noPdfHere: 'PDF और दस्तावेज़ ठीक करने के लिए Play Store से Android System WebView अपडेट करें।',
    from: '', to: 'से', pagesN: '{n} पेज',
  },
}[lang];
const T = (k, v = {}) => (S[k] || libT(k, v) || k).replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''));

// ---- presets ---------------------------------------------------------------------------------------------------
const JPG = ['image/jpeg'], PDF = ['application/pdf'];
const PRESETS = {
  photo: { types: JPG, sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' }, kind: 'photo' },
  sig: { types: JPG, sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' },
  pdf: { types: PDF, sizeKB: { max: 500 }, kind: 'document' },
  jpg: { types: JPG, sizeKB: { max: 200 }, pixels: { width: 1600, height: 1600, mode: 'max' }, kind: 'document' },
  small: { sizeKB: { max: 500 }, pixels: { width: 2000, height: 2000, mode: 'max' } },
};
const accept = (info.accept || []).filter(Boolean);
// The person's own named presets ("SSC photo"), kept on the phone.
const myPresets = () => store.get('myPresets', []);
const myPreset = (key) => myPresets().find((p) => 'my:' + p.id === key);
const fitsForm = (rule) => !accept.length || !(rule.types || []).length || rule.types.some((m) => accept.some((a) => a === m || (a.endsWith('/*') && m.startsWith(a.slice(0, -1)))));
const formWantsImages = accept.length > 0 && accept.every((m) => m.startsWith('image/'));
const formWantsPdf = accept.length > 0 && accept.every((m) => m === 'application/pdf');

// ---- state and rendering -----------------------------------------------------------------------------------------
// Opened by Uplozo's browser for a file field: the limits the page states (read like the Chrome extension does),
// or the limits the person chose for this field before.
const hasLimitsR = (r) => !!(r && (r.sizeKB || r.pixels || r.pages));
const field = info.field || null;
const pageRule = info.saved && hasLimitsR(info.saved) ? info.saved : field && hasLimitsR(field.rule) ? field.rule : null;
const pageSource = info.saved && hasLimitsR(info.saved) ? 'saved' : 'page';
const state = { files: [], preset: store.get('preset', formWantsPdf ? 'pdf' : 'photo'), pasted: '', custom: store.get('custom', { fmt: '', min: '', max: '', w: '', h: '', pages: '' }), result: null, busy: false, error: null };
state.opt = { white: null, stamp: null }; // null: not touched yet (pasted instructions, then the last choice, decide)
if (info.preset && PRESETS[info.preset]) state.preset = info.preset; // home-screen shortcut
if (pageRule) state.preset = 'page';
else if (state.preset === 'page') state.preset = formWantsPdf ? 'pdf' : 'photo';
if (formWantsImages && state.preset === 'pdf') state.preset = 'photo';
if (formWantsPdf && !['pdf', 'custom', 'page'].includes(state.preset) && !state.preset.startsWith('my:')) state.preset = 'pdf';
if (state.preset.startsWith('my:') && (!myPreset(state.preset) || !fitsForm(myPreset(state.preset).rule))) state.preset = formWantsPdf ? 'pdf' : 'photo';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kb = (n) => (n >= 1024 * 1024 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const fileType = (f) => (isPdf(f) ? 'PDF' : isOffice(f) ? (f.name.split('.').pop() || '').toUpperCase() : (f.name.split('.').pop() || 'IMG').toUpperCase().slice(0, 4));

/** The rule from what the person chose; pasted instructions win over the preset when they say something. */
function currentRule() {
  let rule;
  const p = state.pasted.trim() ? parseText(state.pasted) : null;
  if (p && (p.sizeKB || p.pixels || p.types.length)) {
    rule = { types: p.types, sizeKB: p.sizeKB, pixels: p.pixels, pages: p.pages, kind: p.kind, dpi: p.dpi, look: p.look || {} };
  } else if (state.preset === 'custom') {
    const c = state.custom, n = (v) => (v === '' || v == null ? null : Number(v));
    rule = { types: c.fmt ? [c.fmt] : [], sizeKB: n(c.min) != null || n(c.max) != null ? { ...(n(c.min) != null && { min: n(c.min) }), ...(n(c.max) != null && { max: n(c.max) }) } : null };
    if (n(c.w) && n(c.h)) rule.pixels = { width: n(c.w), height: n(c.h), mode: 'exact' };
    if (n(c.pages)) rule.pages = n(c.pages);
  } else if (state.preset === 'page' && pageRule) rule = JSON.parse(JSON.stringify(pageRule));
  else if (state.preset.startsWith('my:') && myPreset(state.preset)) rule = JSON.parse(JSON.stringify(myPreset(state.preset).rule));
  else rule = JSON.parse(JSON.stringify(PRESETS[state.preset] || PRESETS.small));
  // The form's own accepted types (from the picker request) narrow the result type when the rule says nothing.
  if ((!rule.types || !rule.types.length) && accept.length && !accept.includes('*/*')) rule.types = accept.filter((m) => m !== 'image/*').length ? accept.filter((m) => !m.endsWith('/*')) : [];
  if ((!rule.types || !rule.types.length) && formWantsImages) rule.types = JPG;
  rule.clean = store.get('cleanup', true);
  // The Photo switches (white background, name and date). Pasted instructions that ask for them turn them on.
  if (rule.kind === 'photo') {
    const look = { ...(rule.look || {}) };
    const white = state.opt.white != null ? state.opt.white : look.background === 'white' || store.get('optWhite', false);
    const stamp = state.opt.stamp != null ? state.opt.stamp : !!look.nameDate || store.get('optStamp', false);
    if (white) look.background = 'white'; else delete look.background;
    if (stamp) look.nameDate = true; else delete look.nameDate;
    rule.look = look;
  }
  return rule;
}

function describeRule(r) {
  const bits = [];
  if (r.types && r.types.length) bits.push([...new Set(r.types.map((m) => ({ 'image/jpeg': 'JPG', 'image/png': 'PNG', 'application/pdf': 'PDF', 'image/webp': 'WebP' }[m] || m.split('/')[1].toUpperCase())))].join('/'));
  if (r.sizeKB) bits.push(r.sizeKB.min != null && r.sizeKB.max != null ? r.sizeKB.min + '–' + r.sizeKB.max + ' KB' : r.sizeKB.max != null ? '≤ ' + r.sizeKB.max + ' KB' : '≥ ' + r.sizeKB.min + ' KB');
  if (r.pixels) bits.push((r.pixels.mode === 'max' ? '≤ ' : r.pixels.mode === 'min' ? '≥ ' : '') + r.pixels.width + ' × ' + r.pixels.height + (r.pixels.square ? ' □' : ''));
  if (r.pages) bits.push(T('pagesN', { n: r.pages }));
  if (r.dpi) bits.push(r.dpi + ' DPI');
  return bits.join(' · ');
}

const LOGO = '<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F2A93B"/></svg>';

function render() {
  const root = $('#app');
  if (state.busy) { root.innerHTML = head() + '<section class="card center" aria-live="polite"><div class="spin" aria-hidden="true"></div><h2>' + esc(T('working')) + '</h2><p class="muted">' + esc(T('onPhone')) + '</p></section>'; return; }
  if (state.result) return renderResult();
  const r = currentRule();
  const presets = ['photo', 'sig', 'pdf', 'jpg', 'small', 'custom'].filter((k) => !(formWantsImages && k === 'pdf') && !(formWantsPdf && ['photo', 'sig', 'jpg'].includes(k)));
  const parsed = state.pasted.trim() ? parseText(state.pasted) : null;
  const pastedRule = parsed && (parsed.sizeKB || parsed.pixels || parsed.types.length);
  root.innerHTML = head() +
    (!canConvert ? '<p class="note warn" role="note">' + esc(T('oldWebview')) + '</p>' : '') +
    (info.mode === 'app' && A && A.openBrowser && !state.files.length ? openHtml() : '') +
    (info.mode === 'app' && !info.tile && !state.files.length && !store.get('tileHidden', false) ? tileHtml() : '') +
    '<section class="card"><h2><span class="n">1</span>' + esc(T('step1')) + '</h2>' +
    (state.files.length ? '<ul class="files">' + state.files.map((f, i) => '<li><span class="tile">' + esc(fileType(f)) + '</span><span class="fn"><b>' + esc(f.name) + '</b><small>' + (f.size >= 0 ? kb(f.size) : '') + '</small></span><button class="link" data-rm="' + i + '" aria-label="' + esc(T('remove') + ' ' + f.name) + '">' + esc(T('remove')) + '</button></li>').join('') + '</ul>' : '') +
    '<div class="row"><button class="btn ' + (state.files.length ? 'sec' : 'pri') + '" id="pick">' + esc(state.files.length ? (wantsPdf(r) ? T('chooseMore') : T('change')) : T('choose')) + '</button>' +
    (canCamera() && (!state.files.length || wantsPdf(r)) ? '<button class="btn sec" id="cam">' + CAM_ICON + esc(state.files.length ? T('addPhoto') : T('takePhoto')) + '</button>' : '') +
    '</div>' + recentHtml() + '</section>' +
    '<section class="card"><h2><span class="n">2</span>' + esc(T('step2')) + '</h2>' +
    (state.clip ? clipHtml() : '') +
    (info.site && field ? '<p class="pagefrom' + (pageRule ? '' : ' muted') + '">' + esc(pageRule ? T('pageFrom', { host: info.site }) : T('pageNone', { host: info.site })) + '</p>' : '') +
    '<div class="chips" role="radiogroup" aria-label="' + esc(T('step2')) + '">' +
    (pageRule ? '<button role="radio" aria-checked="' + (!pastedRule && state.preset === 'page') + '" class="chip page" data-p="page"><b>' + esc(T(pageSource === 'saved' ? 'p_saved' : 'p_page')) + '</b><small>' + esc(describeRule(pageRule)) + '</small></button>' : '') +
    presets.map((k) => '<button role="radio" aria-checked="' + (!pastedRule && state.preset === k) + '" class="chip" data-p="' + k + '"><b>' + esc(T('p_' + k)) + '</b><small>' + esc(T('p_' + k + '_s')) + '</small></button>').join('') +
    myPresets().filter((p) => fitsForm(p.rule)).map((p) => '<button role="radio" aria-checked="' + (!pastedRule && state.preset === 'my:' + p.id) + '" class="chip mine" data-p="my:' + esc(p.id) + '"><b>' + esc(p.name) + '</b><small>' + esc(describeRule(p.rule)) + '</small></button>').join('') + '</div>' +
    (!pastedRule && state.preset === 'custom' ? customForm() : '') +
    (A && A.readScreenshot ? '<div class="row shotrow"><button class="btn sec" id="shot"' + (state.reading ? ' disabled' : '') + '>' + SHOT_ICON + esc(state.reading ? T('reading') : T('fromShot')) + '</button></div><p class="muted sm" id="shotmsg" aria-live="polite">' + esc(state.shotMsg || T('shotTip')) + '</p>' : '') +
    (state.choices ? choicesHtml(state.choices, 'ch') : '') +
    '<label class="fld" for="paste">' + esc(T('paste')) + '</label><textarea id="paste" rows="2" placeholder="' + esc(T('pasteHint')) + '">' + esc(state.pasted) + '</textarea>' +
    (state.pasted.trim() ? '<p class="parsed" aria-live="polite">' + (pastedRule ? '<b>' + esc(T('understood')) + ':</b> ' + esc(describeRule(r)) : esc(T('nothingFound'))) + '</p>' : '') +
    ((pastedRule || state.preset === 'custom') && !state.preset.startsWith('my:') ? '<p><button class="link" id="savep">' + esc(T('savePreset')) + '</button></p>' : '') +
    (r.kind === 'photo' && canConvert ? '<div class="opts"><label class="sw"><input type="checkbox" id="ow"' + (r.look && r.look.background === 'white' ? ' checked' : '') + '><span><b>' + esc(T('optWhite')) + '</b></span></label>' +
      '<label class="sw"><input type="checkbox" id="os"' + (r.look && r.look.nameDate ? ' checked' : '') + '><span><b>' + esc(T('optStamp')) + '</b></span></label></div>' : '') +
    '</section>' +
    (info.mode === 'app' && !state.files.length ? '<button class="link how" id="how">' + esc(T('howForm')) + '</button>' : '') +
    (state.error ? '<section class="card err" role="alert"><h2>' + esc(T('failed')) + '</h2><p>' + esc(state.error.reason || '') + '</p>' + (state.error.steps ? '<ol>' + state.error.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>' : '') + '<p class="muted">' + esc(T('originalKept')) + '</p><p><a href="' + esc(reportLink(state.error)) + '">' + esc(T('notRight')) + '</a></p></section>' : '') +
    '<div class="bottom"><p class="sum">' + esc(describeRule(r)) + '</p><button class="btn pri big" id="go"' + (state.files.length ? '' : ' disabled') + '>' + esc(T('fixIt')) + '</button>' +
    (info.mode === 'picker' && state.files.length ? '<button class="btn ghost" id="orig">' + esc(T('useOriginal')) + '</button>' : '') + '</div>';
  bind();
}

const wantsPdf = (r) => (r.types || []).length > 0 && r.types.every((m) => m === 'application/pdf');

function customForm() {
  const c = state.custom;
  const opt = (v, l) => '<option value="' + v + '"' + (c.fmt === v ? ' selected' : '') + '>' + esc(l) + '</option>';
  const num = (k, l) => '<label class="fld sm">' + esc(T(l)) + '<input inputmode="numeric" pattern="[0-9]*" data-c="' + k + '" value="' + esc(c[k]) + '"></label>';
  return '<div class="grid2"><label class="fld sm">' + esc(T('fmt')) + '<select data-c="fmt">' + opt('', T('any')) + opt('image/jpeg', 'JPG') + opt('image/png', 'PNG') + opt('application/pdf', 'PDF') + '</select></label>' +
    num('min', 'minKB') + num('max', 'maxKB') + num('w', 'width') + num('h', 'height') + num('pages', 'pages') + '</div>';
}

function head() {
  return '<header><span class="logo">' + LOGO + 'Uplozo</span><button class="icon" id="gear" aria-label="' + esc(T('settings')) + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></header>' +
    '<h1>' + esc(info.mode === 'picker' ? T('titlePicker') : T('titleApp')) + '</h1><p class="muted lead">' + esc(info.mode === 'picker' ? T('subPicker') : T('subApp')) + '</p>';
}

function bind() {
  $('#gear').onclick = openSettings;
  const pick = $('#pick'); if (pick) pick.onclick = () => choose(wantsPdf(currentRule()) && state.files.length > 0);
  const cam = $('#cam'); if (cam) cam.onclick = () => choose(wantsPdf(currentRule()) && state.files.length > 0, true);
  document.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { state.files.splice(+b.dataset.rm, 1); state.error = null; render(); }));
  document.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { state.preset = b.dataset.p; state.pasted = ''; state.choices = null; state.error = null; if (state.preset !== 'page') store.set('preset', state.preset); render(); }));
  document.querySelectorAll('[data-c]').forEach((el) => (el.oninput = el.onchange = () => { state.custom[el.dataset.c] = el.value.trim(); store.set('custom', state.custom); updateSum(); }));
  const paste = $('#paste'); if (paste) { paste.oninput = () => { state.pasted = paste.value; state.choices = null; clearTimeout(paste._t); paste._t = setTimeout(() => { const pos = paste.selectionStart; render(); const p2 = $('#paste'); p2.focus(); p2.setSelectionRange(pos, pos); }, 450); }; }
  const go = $('#go'); if (go) go.onclick = run;
  const how = $('#how'); if (how) how.onclick = openGuide;
  const ow = $('#ow'); if (ow) ow.onchange = () => { state.opt.white = ow.checked; store.set('optWhite', ow.checked); updateSum(); };
  const os = $('#os'); if (os) os.onchange = () => { state.opt.stamp = os.checked; store.set('optStamp', os.checked); updateSum(); };
  bindRecent();
  const shot = $('#shot'); if (shot) shot.onclick = readShot;
  bindTile();
  const og = $('#opengo'); if (og) og.onclick = () => { const v = $('#openurl').value.trim(); if (v) A.openBrowser(v); else $('#openurl').focus(); };
  const ou = $('#openurl'); if (ou) ou.onkeydown = (e) => { if (e.key === 'Enter') og.onclick(); };
  document.querySelectorAll('[data-site]').forEach((b) => (b.onclick = () => A.openBrowser(b.dataset.site)));
  const savep = $('#savep'); if (savep) savep.onclick = savePreset;
  document.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => { setPasted(state.choices[+b.dataset.ch].text); state.choices = null; render(); }));
  document.querySelectorAll('[data-cl]').forEach((b) => (b.onclick = () => { setPasted(state.clip.parts[+b.dataset.cl].text); state.clip = null; render(); }));
  const cn = $('#clipno'); if (cn) cn.onclick = () => { state.clip = null; render(); };
  const orig = $('#orig'); if (orig) orig.onclick = () => A && A.deliverOriginals(JSON.stringify(state.files.map((f) => f.id)));
}
// The quick settings button (Android 13+ adds it with one question; older phones get the steps).
function tileHtml() {
  const can = !!(info.canAddTile && A && A.addTile);
  return '<section class="card tilecard"><h2>' + esc(T('tileT')) + '</h2><p class="muted sm">' + esc(T('tileWhy')) + '</p>' +
    (can ? '' : '<p class="sm">' + esc(T('tileOld')) + '</p>') +
    (state.tileMsg ? '<p class="sm" role="status">' + esc(state.tileMsg) + '</p>' : '') +
    '<div class="row">' + (can ? '<button class="btn pri" id="tileadd">' + esc(T('tileAdd')) + '</button><button class="btn ghost" id="tilelater">' + esc(T('tileLater')) + '</button>'
      : '<button class="btn sec" id="tilelater">' + esc(T('tileOk')) + '</button>') + '</div></section>';
}
function bindTile() {
  const add = $('#tileadd'); if (add) add.onclick = async () => {
    add.disabled = true;
    const done = call('tileAdded', '');
    A.addTile();
    const r = await done;
    if (r.ok) { store.set('tileHidden', true); if (A.toast) A.toast(T('tileDone')); state.tileMsg = ''; } else state.tileMsg = T('tileNo');
    render();
  };
  const later = $('#tilelater'); if (later) later.onclick = () => { store.set('tileHidden', true); render(); };
}

function openHtml() {
  let sites = [];
  try { sites = JSON.parse(A.recentSites() || '[]'); } catch { /* none */ }
  return '<section class="card open"><h2>' + esc(T('openTitle')) + '</h2><p class="muted sm">' + esc(T('openWhy')) + '</p><p class="muted sm">' + esc(T('shareTip')) + '</p>' +
    '<div class="urlrow"><input id="openurl" type="url" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck="false" placeholder="' + esc(T('openHint')) + '" aria-label="' + esc(T('openHint')) + '"><button class="btn pri" id="opengo">' + esc(T('openGo')) + '</button></div>' +
    (sites.length ? '<p class="muted sm">' + esc(T('recentSitesT')) + '</p><div class="sites">' + sites.slice(0, 6).map((x) => '<button class="btn sec sm" data-site="' + esc(x.url) + '">' + esc(x.host.replace(/^www\./, '')) + '</button>').join('') + '</div>' : '') + '</section>';
}
const SHOT_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px;margin-right:8px"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h6M7 13h10M7 16h4"/></svg>';
const partLabel = (p) => T('k_' + p.kind) + ': ' + describeRule(p.rule);
function choicesHtml(parts, attr) {
  return '<div class="choices" role="group" aria-label="' + esc(T('whichField')) + '"><p><b>' + esc(T('whichField')) + '</b></p>' +
    parts.map((p, i) => '<button class="btn sec choice" data-' + attr + '="' + i + '">' + esc(partLabel(p)) + '</button>').join('') + '</div>';
}
function clipHtml() {
  const parts = state.clip.parts;
  return '<div class="clip" role="region" aria-label="' + esc(T('clipAsk')) + '"><p><b>' + esc(T('clipAsk')) + '</b></p>' +
    (parts.length === 1 ? '<p>' + esc(describeRule(parts[0].rule)) + '</p><div class="row"><button class="btn pri" data-cl="0">' + esc(T('clipUse')) + '</button><button class="btn ghost" id="clipno">' + esc(T('clipNo')) + '</button></div>'
      : parts.map((p, i) => '<button class="btn sec choice" data-cl="' + i + '">' + esc(partLabel(p)) + '</button>').join('') + '<button class="btn ghost" id="clipno">' + esc(T('clipNo')) + '</button>') + '</div>';
}
function setPasted(text) { state.pasted = text; state.error = null; state.shotMsg = ''; }

/** Instructions found in a screenshot or copied text: one upload is used straight away, several are offered. */
function offerText(text, from) {
  const parts = splitByField(text);
  // From a form that only takes PDFs (or only pictures), leave out the parts for the other kind.
  const fit = parts.filter((p) => fitsForm(p.rule));
  const use = fit.length ? fit : parts;
  if (from === 'clip') { if (use.length && !state.pasted.trim() && !state.result && !state.busy) { state.clip = { parts: use }; render(); } return; }
  if (!use.length) { state.shotMsg = T('shotNone'); return render(); }
  if (use.length === 1) setPasted(use[0].text);
  else { state.choices = use; state.shotMsg = ''; }
  render();
}
async function readShot() {
  if (!A) return;
  const id = 's' + (++reqSeq);
  const done = call('ocrDone', id);
  A.readScreenshot(id);
  state.reading = true; state.shotMsg = ''; render();
  const r = await done;
  state.reading = false;
  if (r.cancelled) return render();
  if (!r.ok) { state.shotMsg = T('shotFail'); return render(); }
  offerText(r.text, 'shot');
}
function savePreset() {
  const rule = currentRule();
  if (!rule.sizeKB && !rule.pixels && !(rule.types || []).length && !rule.pages) return; // nothing to save yet
  const d = sheet('<h2>' + esc(T('savePreset')) + '</h2><p class="muted">' + esc(describeRule(rule)) + '</p><label class="fld" for="pn">' + esc(T('presetName')) + '</label><input id="pn" maxlength="30" placeholder="' + esc(T('presetNameHint')) + '">' +
    '<div class="row"><button class="btn pri" id="ok">' + esc(T('presetSave')) + '</button><button class="btn ghost" id="no">' + esc(T('cancel')) + '</button></div>', '#pn');
  const go = () => {
    const name = $('#pn', d).value.trim(); if (!name) return $('#pn', d).focus();
    const keep = { types: rule.types, sizeKB: rule.sizeKB, pixels: rule.pixels, pages: rule.pages, kind: rule.kind, dpi: rule.dpi, look: rule.look };
    const id = Date.now().toString(36);
    store.set('myPresets', [{ id, name, rule: keep }, ...myPresets()].slice(0, 12));
    state.preset = 'my:' + id; state.pasted = ''; store.set('preset', state.preset);
    d.remove(); render();
  };
  $('#ok', d).onclick = go; $('#pn', d).onkeydown = (e) => { if (e.key === 'Enter') go(); };
  $('#no', d).onclick = () => d.remove();
}
const updateSum = () => { const s = $('.sum'); if (s) s.textContent = describeRule(currentRule()); };

// ---- talking to Android -----------------------------------------------------------------------------------------
const waiting = new Map();
window.uz = {
  native(event, data) { const w = waiting.get(event + ':' + (data.requestId || '')); if (w) { waiting.delete(event + ':' + (data.requestId || '')); w(data); } else if (event === 'saved' && data.ok && A) A.toast(T('saved')); else if (event === 'kept') onKept(data); else if (event === 'clip') offerText(data.text || '', 'clip'); },
  back() { if ($('.sheet')) { closeSheet(); return true; } if (state.result) { state.result = null; render(); return true; } return false; },
};
const call = (event, requestId) => new Promise((r) => waiting.set(event + ':' + requestId, r));
let reqSeq = 0;

// "Take photo" when the phone has a camera and the form takes pictures (or a PDF, which a photo can become).
const canCamera = () => !!(info.camera && A && A.takePhoto) && (!accept.length || accept.some((m) => m.startsWith('image/') || m === 'application/pdf'));
const CAM_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px;margin-right:8px"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

// What the phone's picker may offer. Uplozo converts, so a field that says "JPG only" still lets the person pick a
// PNG, HEIC or a PDF page (it becomes a JPG), and a PDF field also takes photos and Word or Excel files (they become
// a PDF). Without this the picker greys out exactly the files people need fixed.
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function pickTypes(acc, rule) {
  if (wantsPdf(rule)) return ['application/pdf', 'image/*', DOCX, XLSX];
  if (acc.length && acc.every((m) => m.startsWith('image/'))) return acc.some((m) => m !== 'image/*') ? ['image/*', 'application/pdf'] : ['image/*'];
  return acc.length ? acc : ['image/*', 'application/pdf', DOCX, XLSX];
}

async function choose(addMore, camera) {
  if (!A) return;
  const id = 'p' + (++reqSeq);
  if (camera && canCamera()) {
    const done = call('picked', id);
    A.takePhoto(id);
    return gotFiles(await done, addMore);
  }
  const types = pickTypes(accept, currentRule());
  const done = call('picked', id);
  A.pick(id, JSON.stringify(types), wantsPdf(currentRule()) || !!info.multiple || info.mode === 'app');
  gotFiles(await done, addMore);
}

function gotFiles(res, addMore) {
  if (!res.files || !res.files.length) return;
  state.files = addMore ? [...state.files, ...res.files] : res.files;
  state.error = null; state.result = null;
  // A Word/Excel file can only become a PDF; a PDF into a photo preset most likely means "make it smaller".
  const f = state.files[0];
  if (!state.pasted && f && isWordOrExcel(f) && !['pdf', 'custom', 'page'].includes(state.preset)) state.preset = 'pdf';
  render();
  // From Uplozo's browser with the field's limits known: fix straight away, like the Chrome extension.
  if (state.preset === 'page' && pageRule && !state.pasted.trim() && !state.autoRan) { state.autoRan = true; run(); }
}

// ---- questions during a fix (bottom sheets) ------------------------------------------------------------------------
function sheet(html, focusSel) {
  closeSheet();
  const d = document.createElement('div');
  d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.innerHTML = '<div class="panel">' + html + '</div>';
  document.body.appendChild(d);
  const f = focusSel && d.querySelector(focusSel); if (f) f.focus();
  return d;
}
function closeSheet() { const s = $('.sheet'); if (s) { s.dispatchEvent(new Event('cancel')); s.remove(); } }

const ask = {
  password: ({ name, wrong }) => new Promise((resolve) => {
    const d = sheet('<h2 id="sh">' + esc(T('pwTitle')) + '</h2><p class="muted">' + esc(name) + '</p><label class="fld" for="pw">' + esc(T('pwLabel')) + '</label><input id="pw" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false"' + (wrong ? ' aria-invalid="true" aria-describedby="pwe"' : '') + '>' +
      (wrong ? '<p class="errtxt" id="pwe" role="alert">' + esc(T('pwWrong')) + '</p>' : '') + '<p class="muted sm">' + esc(T('pwHint')) + '</p><div class="row"><button class="btn pri" id="ok">' + esc(T('pwOk')) + '</button><button class="btn ghost" id="no">' + esc(T('cancel')) + '</button></div><p class="muted sm">' + esc(T('pwSafe')) + '</p>', '#pw');
    d.setAttribute('aria-labelledby', 'sh');
    const done = (v) => { d.removeEventListener('cancel', onCancel); d.remove(); resolve(v); };
    const onCancel = () => resolve(null); d.addEventListener('cancel', onCancel);
    const go = () => { const v = $('#pw', d).value; if (v) done(v); };
    $('#ok', d).onclick = go; $('#pw', d).onkeydown = (e) => { if (e.key === 'Enter') go(); };
    $('#no', d).onclick = () => done(null);
  }),
  page: ({ thumbs, pages }) => pagesSheet({ thumbs, pages, max: 1, pick: true }).then((k) => (k ? k[0] : null)),
  keep: ({ thumbs, pages, maxPages }) => pagesSheet({ thumbs, pages, max: maxPages, pick: false }),
  stamp: ({ name, date }) => new Promise((resolve) => {
    const today = new Date().toISOString().slice(0, 10);
    const d = sheet('<h2>' + esc(T('stampTitle')) + '</h2><p class="muted">' + esc(T('stampWhy')) + '</p><label class="fld" for="sn">' + esc(T('stampName')) + '</label><input id="sn" autocomplete="name" maxlength="40" value="' + esc(name || '') + '">' +
      '<label class="fld" for="sd">' + esc(T('stampDate')) + '</label><input id="sd" type="date" max="' + today + '" value="' + esc(date || '') + '"><p class="muted sm">' + esc(date ? T('stampDateFound') : T('stampDateMissing')) + '</p>' +
      '<div class="row"><button class="btn pri" id="ok">' + esc(T('stampAdd')) + '</button><button class="btn ghost" id="no">' + esc(T('stampSkip')) + '</button></div>', name ? '#sd' : '#sn');
    const done = (v) => { d.remove(); resolve(v); };
    d.addEventListener('cancel', () => resolve(null));
    $('#ok', d).onclick = () => { const n = $('#sn', d).value.trim(), dt = $('#sd', d).value; if (!n) return $('#sn', d).focus(); if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || dt > today) return $('#sd', d).focus(); store.set('photoName', n); done({ name: n, date: dt }); };
    $('#no', d).onclick = () => done(null);
  }),
};

function pagesSheet({ thumbs, pages, max, pick }) {
  return new Promise((resolve) => {
    const kind = pick ? 'radio' : 'checkbox';
    const d = sheet('<h2>' + esc(pick ? T('pageTitle') : T('keepTitle', { n: max })) + '</h2><div class="pages">' + thumbs.map((_, i) => '<label class="pg"><canvas data-i="' + i + '" aria-hidden="true"></canvas><span><input type="' + kind + '" name="pg" value="' + i + '"' + (i < max ? ' checked' : '') + '> ' + esc(T('pageN', { i: i + 1 })) + '</span></label>').join('') + '</div>' +
      '<div class="row"><button class="btn pri" id="ok">' + esc(pick ? T('useBtn') : T('keepBtn')) + '</button><button class="btn ghost" id="no">' + esc(T('cancel')) + '</button></div>', '#ok');
    thumbs.forEach(async (b, i) => { try { const bm = await createImageBitmap(new Blob([b], { type: 'image/jpeg' })); const c = d.querySelector('canvas[data-i="' + i + '"]'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); } catch { /* thumbnail only */ } });
    d.addEventListener('cancel', () => resolve(null));
    $('#ok', d).onclick = () => { const k = [...d.querySelectorAll('input:checked')].map((x) => +x.value); if (!k.length || k.length > max) return; d.remove(); resolve(k); };
    $('#no', d).onclick = () => { d.remove(); resolve(null); };
  });
}

// ---- fixing ----------------------------------------------------------------------------------------------------
const toB64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function run() {
  if (!state.files.length) return;
  let rule = currentRule();
  state.error = null;
  const images = state.files.every(isImage);
  // Several files that aren't going into one PDF: each is fixed on its own (only pictures can do that).
  if (state.files.length > 1 && !wantsPdf(rule) && !images) { state.error = { reason: T('oneOrPdf') }; return render(); }
  // Name and date below the photo (the Photo switch, or the pasted instructions): ask first.
  if (rule.look && rule.look.nameDate && images && rule.clean !== false) {
    const st = await ask.stamp({ name: store.get('photoName', ''), date: await photoDate(state.files[0]) });
    if (st) rule = { ...rule, stamp: st };
  }
  state.busy = true; render();
  const groups = state.files.length > 1 && !wantsPdf(rule) ? state.files.map((f) => [f]) : [state.files];
  const items = [];
  for (const g of groups) {
    let res;
    try {
      await engineReady;
      if (!canConvert) res = await nativeFix(g[0], rule);
      else res = await fix(g, rule, ask);
    } catch (e) { res = { ok: false, reason: String((e && e.message) || e) }; }
    if (res && res.cancelled) { state.busy = false; return render(); }
    if (!res || !res.ok || !res.bytes) { state.busy = false; state.error = { ...(res || { reason: '' }), file: groups.length > 1 ? g[0].name : null }; return render(); }
    const mime = res.mime || 'application/octet-stream';
    const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' };
    // One file in, one file out: keep the person's own file name (only the extension may change).
    const name = g.length === 1 && EXT[mime] ? g[0].name.replace(/\.[^.]+$/, '') + EXT[mime] : res.name || g[0].name;
    const out = { bytes: res.bytes, mime, name, report: res.report || {}, unchanged: !!res.unchanged };
    out.preview = /^image\//.test(out.mime) ? out.bytes : out.mime === 'application/pdf' ? await pdfPreview(out.bytes) : res.thumb || null;
    items.push(out);
  }
  state.busy = false;
  state.result = { items, rule, kept: null };
  // Remember it for the next form (app-private, 30 days). Files that already fitted are the person's own originals.
  if (A && store.get('recent', true)) items.filter((o) => !o.unchanged).forEach((o) => { try { A.recentAdd(o.name, toB64(o.bytes)); } catch { /* best effort */ } });
  render();
}

async function nativeFix(f, rule) {
  if (!isImage(f)) return { ok: false, reason: T('noPdfHere') };
  const id = 'n' + (++reqSeq);
  const done = call('nativeDone', id);
  A.nativeFix(id, f.id, JSON.stringify(rule));
  const r = await done;
  if (!r.ok) return { ok: false, reason: libT(r.code === 'tooBig' ? 'couldntFit' : 'convFailed') };
  const bytes = fromB64(r.b64);
  return { ok: true, bytes, mime: r.mime, name: f.name.replace(/\.[^.]+$/, '') + (r.mime === 'image/png' ? '.png' : '.jpg'), report: { fromType: fileType(f), toType: r.mime === 'image/png' ? 'PNG' : 'JPG', fromBytes: f.size, toBytes: bytes.length, toW: r.w, toH: r.h, quality: r.quality } };
}

const typeName = (m) => ({ 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'application/pdf': 'PDF' }[m] || (m.split('/')[1] || '').toUpperCase());

/** Like the Chrome extension: say so when a picture had to lose detail, or came out very small, to fit. */
function qualityWarning(o) {
  const r = o.report || {};
  if (o.unchanged || !/^image\//.test(o.mime)) return '';
  const softer = r.ssim != null && r.ssim < QUALITY_WARN;
  const tiny = (r.quality != null && r.quality < 0.35) || (r.shrunk && Math.min(r.toW || 999, r.toH || 999) < 200);
  if (!softer && !tiny) return '';
  return '<div class="note warn" role="note"><b>' + esc(softer ? libT('worseTitle') : libT('smallTitle')) + '</b><br>' +
    esc(softer ? libT('worseWhy', { s: r.ssim.toFixed(2) }) : libT('smallWhy', { kb: kb(o.bytes.length), w: r.toW, h: r.toH })) + '</div>';
}

function itemHtml(o, i, many) {
  const r = o.report || {};
  const lines = [];
  if (o.unchanged) lines.push(esc(T('already')), '<b>' + esc(typeName(o.mime)) + ' ' + kb(o.bytes.length) + '</b>');
  else lines.push(esc(r.fromType || '') + ' ' + (r.fromBytes ? kb(r.fromBytes) : '') + ' → <b>' + esc(typeName(o.mime)) + ' ' + kb(o.bytes.length) + '</b>');
  if (r.toW && r.toH) lines.push(r.toW + ' × ' + r.toH + ' px');
  if (r.toPages) lines.push(esc(T('pagesN', { n: r.toPages })));
  const cleaned = (r.cleaned || []).map((k) => libT(k === 'thumb' ? 'cleanedThumb' : k === 'ink' ? 'cleanedInk' : 'cleaned_' + k, { n: r.merged || 0 }));
  return '<div class="item' + (many ? ' many' : '') + '">' + (o.preview ? '<div class="pv"><canvas data-pv="' + i + '" role="img" aria-label="' + esc(o.name) + '"></canvas></div>' : '') +
    '<div><p class="facts">' + lines.join('<br>') + '</p>' + (cleaned.length ? '<p class="cl">' + cleaned.map(esc).join('<br>') + '</p>' : '') + '<p class="muted sm">' + esc(o.name) + '</p></div>' + qualityWarning(o) + '</div>';
}

function renderResult() {
  const R = state.result, items = R.items, many = items.length > 1;
  const changed = items.filter((o) => !o.unchanged);
  $('#app').innerHTML = head() + '<section class="card done" aria-live="polite"><h2><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1E7F4F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' + esc(many ? T('doneN', { n: items.length }) : T('done')) + '</h2>' +
    (info.mode === 'app' && changed.length ? '<div class="kept" id="kept" role="status" aria-live="polite">' + keptHtml() + '</div>' : '') +
    items.map((o, i) => itemHtml(o, i, many)).join('') + '</section>' +
    '<p class="center-link"><a href="' + esc(reportLink()) + '">' + esc(T('notRight')) + '</a></p>' +
    '<div class="bottom">' + (info.mode === 'picker'
      ? '<button class="btn pri big" id="use">' + esc(many ? T('useTheseN', { n: items.length }) : T('useThis')) + '</button><button class="btn ghost" id="orig">' + esc(T('useOriginal')) + '</button>'
      : (info.tile ? '<button class="btn pri big" id="back">' + esc(T('backForm')) + '</button><button class="btn sec" id="share">' + esc(T('share')) + '</button>'
        : '<button class="btn pri big" id="share">' + esc(T('share')) + '</button>' + (many ? '' : '<button class="btn sec" id="save">' + esc(changed.length ? T('saveElse') : T('save')) + '</button>'))) +
    '<button class="btn ghost" id="again">' + esc(T('again')) + '</button></div>';
  items.forEach((o, i) => { if (o.preview) createImageBitmap(new Blob([o.preview], { type: 'image/jpeg' })).then((bm) => { const c = $('canvas[data-pv="' + i + '"]'); if (!c) return; const s = Math.min(1, (many ? 240 : 640) / bm.width); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); }).catch(() => {}); });
  $('#gear').onclick = openSettings;
  const arr = (f) => JSON.stringify(items.map(f));
  const use = $('#use'); if (use) use.onclick = async () => {
    if (!A) return;
    use.disabled = true;
    // "Keep a copy" (Settings, off by default for forms): save first, then hand the file(s) to the form.
    if (store.get('keepPicker', false)) for (const o of changed) { const k = call('kept', ''); A.keep(o.name, o.mime, toB64(o.bytes)); await Promise.race([k, new Promise((r) => setTimeout(r, 8000))]); }
    // The person chose other limits than the page's: remember them for this site's field next time.
    if (info.site && field && field.key && A.rememberSiteRule && state.preset !== 'page') {
      const r0 = R.rule || {};
      A.rememberSiteRule(info.site, field.key, JSON.stringify({ types: r0.types, sizeKB: r0.sizeKB, pixels: r0.pixels, pages: r0.pages, kind: r0.kind, dpi: r0.dpi, look: r0.look }));
    }
    A.deliver(arr((o) => o.name), arr((o) => o.mime), arr((o) => toB64(o.bytes)));
  };
  const orig = $('#orig'); if (orig) orig.onclick = () => A && A.deliverOriginals(JSON.stringify(state.files.map((f) => f.id)));
  const save = $('#save'); if (save) save.onclick = () => A && A.save(items[0].name, items[0].mime, toB64(items[0].bytes));
  const share = $('#share'); if (share) share.onclick = () => A && (many ? A.shareMany(arr((o) => o.name), arr((o) => o.mime), arr((o) => toB64(o.bytes))) : A.share(items[0].name, items[0].mime, toB64(items[0].bytes)));
  $('#again').onclick = () => { state.result = null; state.files = []; state.pasted = ''; render(); };
  // From the quick settings button: back to the browser once the copy is saved (it is what the form will pick).
  const back = $('#back'); if (back) back.onclick = async () => {
    back.disabled = true;
    for (let i = 0; i < 50 && R.kept && R.kept.pending; i++) await new Promise((r) => setTimeout(r, 100));
    if (A.backToForm) A.backToForm();
  };
  const first = $('#back') || $('#use') || $('#share'); if (first) first.focus();
  // Opened from the home screen: keep a copy where every file picker looks first, so the form finds it.
  if (info.mode === 'app' && changed.length && !R.kept && A) { R.kept = { pending: changed.length, ok: 0 }; changed.forEach((o) => A.keep(o.name, o.mime, toB64(o.bytes))); }
  const how = $('#how2'); if (how) how.onclick = openGuide;
}

function keptHtml() {
  const k = state.result.kept;
  if (!k || k.pending) return '<p>' + esc(T('keeping')) + '</p>';
  if (!k.ok) return '<p class="errtxt">' + esc(k.why === 'denied' ? T('keepDenied') : T('keepFail')) + '</p>';
  const pic = k.where === 'pictures';
  if (info.tile) return '<p><b>' + esc(pic ? T('tileNextPic') : T('tileNextDoc')) + '</b></p>';
  return '<p><b>' + esc(pic ? T('keptPic') : T('keptDoc')) + '</b><br>' + esc(pic ? T('nextPic') : T('nextDoc')) + '</p><button class="link" id="how2">' + esc(T('howForm')) + '</button>';
}
function onKept(data) {
  const k = state.result && state.result.kept;
  if (!k) return;
  k.pending = Math.max(0, (k.pending || 0) - 1);
  if (data.ok) { k.ok++; k.where = k.where || data.where; } else if (!k.ok) k.why = data.why;
  const box = $('#kept');
  if (box) { box.innerHTML = keptHtml(); const how = $('#how2'); if (how) how.onclick = openGuide; }
}

/** "Not right?": an email to us with the limits and sizes, never the file or its name (no internet in the app). */
function reportLink(error) {
  const R = state.result, rule = (R && R.rule) || currentRule();
  const lines = ['What went wrong?', '', '', '---- details (no file or file name is included) ----', 'App: Uplozo for Android ' + (info.app || '') + ', Android API ' + (info.sdk || '?') + ', opened ' + (info.mode === 'picker' ? 'from a form' : 'from the home screen'),
    'Asked for: ' + (describeRule(rule) || 'no limits') + (state.pasted.trim() ? ' (from pasted instructions)' : ' (preset ' + state.preset + ')'),
    'Files: ' + state.files.map((f) => fileType(f) + ' ' + kb(Math.max(0, f.size))).join(', ')];
  if (R) R.items.forEach((o) => { const r = o.report || {}; lines.push('Result: ' + typeName(o.mime) + ' ' + kb(o.bytes.length) + (r.toW ? ', ' + r.toW + ' × ' + r.toH + ' px' : '') + (r.ssim != null ? ', quality ' + r.ssim.toFixed(2) : '') + (o.unchanged ? ', unchanged' : '')); });
  if (error) lines.push('Error: ' + (error.code || '') + ' ' + (error.reason || ''));
  return 'mailto:uplozo@globlly.com?subject=' + encodeURIComponent('Uplozo Android: not right') + '&body=' + encodeURIComponent(lines.join('\n'));
}

// ---- recently fixed files ----------------------------------------------------------------------------------------
function recentList() {
  if (!A || !A.recentList || !store.get('recent', true)) return [];
  let list = [];
  try { list = JSON.parse(A.recentList()); } catch { return []; }
  // From a form: only what that form accepts.
  if (accept.length) list = list.filter((f) => accept.some((m) => m === f.mime || (m.endsWith('/*') && f.mime.startsWith(m.slice(0, -1)))));
  return list.slice(0, 6);
}
function ago(t) {
  const d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? T('today') : d === 1 ? T('yesterday') : T('daysAgo', { n: d });
}
function recentHtml() {
  const list = recentList();
  if (!list.length || state.files.length) return '';
  return '<div class="rec"><div class="rh"><h3>' + esc(T('recentTitle')) + '</h3><button class="link" id="rclear">' + esc(T('clear')) + '</button></div><ul class="files recent">' +
    list.map((f) => '<li>' + (/^image\//.test(f.mime) ? '<img class="tile" alt="" src="/recent/' + esc(f.id) + '">' : '<span class="tile">' + esc(typeName(f.mime)) + '</span>') +
      '<span class="fn"><b>' + esc(f.name) + '</b><small>' + kb(f.size) + ' · ' + esc(ago(f.time)) + '</small></span>' +
      '<button class="btn sec sm" data-ru="' + esc(f.id) + '" aria-label="' + esc((info.mode === 'picker' ? T('use') : T('share')) + ' ' + f.name) + '">' + esc(info.mode === 'picker' ? T('use') : T('share')) + '</button></li>').join('') +
    '</ul><p class="muted sm">' + esc(T('recentWhy')) + '</p></div>';
}
function bindRecent() {
  document.querySelectorAll('[data-ru]').forEach((b) => (b.onclick = () => { if (!A) return; const ids = JSON.stringify([b.dataset.ru]); if (info.mode === 'picker') A.recentUse(ids); else A.recentShare(ids); }));
  const c = $('#rclear'); if (c) c.onclick = () => { if (A) A.recentDelete('all'); render(); };
}

// ---- the guide: where Uplozo is in a form's file picker ---------------------------------------------------------
const phone = (body) => '<svg viewBox="0 0 120 200" width="104" height="173" aria-hidden="true" class="ph"><rect x="2" y="2" width="116" height="196" rx="16" class="ph-b"/><rect x="8" y="14" width="104" height="172" rx="6" class="ph-s"/>' + body + '</svg>';
const hand = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="9" class="ph-tap"/><circle cx="' + x + '" cy="' + y + '" r="3.5" class="ph-dot"/>';
const row = (y, label, hi, icon) => '<rect x="14" y="' + y + '" width="92" height="20" rx="5" class="' + (hi ? 'ph-hi' : 'ph-row') + '"/>' + (icon || '<rect x="18" y="' + (y + 5) + '" width="10" height="10" rx="2" class="ph-ic"/>') + '<text x="32" y="' + (y + 13.5) + '" class="ph-t' + (hi ? ' ph-tb' : '') + '">' + esc(label) + '</text>';
const miniLogo = (y) => '<rect x="18" y="' + (y + 5) + '" width="10" height="10" rx="2.5" fill="#0B6E63"/><circle cx="26.5" cy="' + (y + 6.5) + '" r="1.6" fill="#F2A93B"/>';
function guideArt() {
  const a1 = phone('<text x="16" y="32" class="ph-t ph-tb">' + esc(T('i_form')) + '</text><rect x="16" y="40" width="70" height="5" rx="2" class="ph-l"/><rect x="16" y="50" width="56" height="5" rx="2" class="ph-l"/><rect x="16" y="66" width="56" height="18" rx="4" class="ph-btn"/><text x="22" y="78" class="ph-t">' + esc(T('i_choose')) + '</text><rect x="16" y="96" width="76" height="5" rx="2" class="ph-l"/><rect x="16" y="106" width="60" height="5" rx="2" class="ph-l"/>' + hand(68, 82));
  const a2 = phone('<rect x="8" y="96" width="104" height="90" rx="8" class="ph-sheet"/>' + row(108, T('i_camera')) + row(132, T('i_files')) + row(156, 'Uplozo – fix file', true, miniLogo(156)) + hand(99, 172));
  const a3 = phone('<text x="16" y="32" class="ph-t ph-tb">' + esc(T('i_photos')) + '</text><rect x="74" y="22" width="32" height="14" rx="7" class="ph-hi"/><text x="78" y="32" class="ph-t ph-tb">' + esc(T('i_browse')) + '</text>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => '<rect x="' + (16 + (i % 3) * 30) + '" y="' + (44 + Math.floor(i / 3) * 30) + '" width="27" height="27" rx="3" class="ph-pic"/>').join('') + hand(104, 40));
  const a4 = phone('<rect x="8" y="14" width="74" height="172" class="ph-sheet"/><text x="14" y="32" class="ph-t ph-tb">☰</text>' + row(44, T('i_recent')).replace(/width="92"/, 'width="62"') + row(68, 'Downloads').replace(/width="92"/, 'width="62"') + row(92, 'Uplozo', true, miniLogo(92)).replace(/width="92"/, 'width="62"') + hand(71, 108));
  return { a1, a2, a3, a4 };
}
function openGuide() {
  const g = guideArt();
  const step = (n, text, art) => '<li><span class="n">' + n + '</span><div><p>' + esc(text) + '</p>' + (art ? '<div class="arts">' + art + '</div>' : '') + '</div></li>';
  const d = sheet('<h2 id="gt" tabindex="-1">' + esc(T('g_title')) + '</h2>' +
    '<h3>' + esc(T('g_c')) + '</h3><ol class="steps">' + step(1, T('g_c1')) + step(2, T('g_c2')) + '</ol>' +
    '<h3>' + esc(T('g_a')) + '</h3><ol class="steps">' + step(1, T('g_a1'), g.a1) + step(2, T('g_a2'), g.a2) + step(3, T('g_a3'), g.a3 + g.a4) + step(4, T('g_a4')) + '</ol>' +
    '<p class="kept">' + esc(T('g_tip')) + '</p>' +
    '<h3>' + esc(T('g_b')) + '</h3><ol class="steps">' + step(1, T('g_b1')) + step(2, T('g_b2')) + step(3, T('g_b3')) + '</ol>' +
    '<div class="row"><a class="btn pri" id="gpr" href="https://uplozo.globlly.com/try">' + esc(T('practice')) + '</a><button class="btn sec" id="gx">' + esc(T('gotIt')) + '</button></div>', '#gt');
  d.setAttribute('aria-labelledby', 'gt');
  store.set('guideSeen', true);
  $('#gx', d).onclick = () => d.remove();
  // The practice form opens in Uplozo's own browser, so the automatic fixing can be tried right away.
  const pr = $('#gpr', d); if (pr && A && A.openBrowser) pr.onclick = (e) => { e.preventDefault(); d.remove(); A.openBrowser('https://uplozo.globlly.com/try'); };
}

function openSettings() {
  const cur = store.get('lang', 'auto'), clean = store.get('cleanup', true);
  const d = sheet('<h2>' + esc(T('settings')) + '</h2><label class="fld" for="lg">' + esc(T('language')) + '</label><select id="lg"><option value="auto"' + (cur === 'auto' ? ' selected' : '') + '>' + esc(T('auto')) + '</option><option value="en" lang="en"' + (cur === 'en' ? ' selected' : '') + '>English</option><option value="hi" lang="hi"' + (cur === 'hi' ? ' selected' : '') + '>हिन्दी</option></select>' +
    '<label class="sw"><input type="checkbox" id="cl"' + (clean ? ' checked' : '') + '><span><b>' + esc(T('cleanup')) + '</b><small>' + esc(T('cleanupWhy')) + '</small></span></label>' +
    '<label class="sw"><input type="checkbox" id="kp"' + (store.get('keepPicker', false) ? ' checked' : '') + '><span><b>' + esc(T('keepSet')) + '</b><small>' + esc(T('keepSetWhy')) + '</small></span></label>' +
    '<label class="sw"><input type="checkbox" id="rc"' + (store.get('recent', true) ? ' checked' : '') + '><span><b>' + esc(T('recentSet')) + '</b><small>' + esc(T('recentSetWhy')) + '</small></span></label>' +
    '<label class="sw"><input type="checkbox" id="cb"' + (store.get('clipCheck', true) ? ' checked' : '') + '><span><b>' + esc(T('clipSet')) + '</b><small>' + esc(T('clipSetWhy')) + '</small></span></label>' +
    (A && A.clearBrowsing ? '<p><button class="btn sec" id="clrs">' + esc(T('clearSites')) + '</button></p><p class="muted sm">' + esc(T('clearSitesWhy')) + '</p>' : '') +
    '<h3>' + esc(T('myPresets')) + '</h3>' + (myPresets().length ? '<ul class="files">' + myPresets().map((p) => '<li><span class="fn"><b>' + esc(p.name) + '</b><small>' + esc(describeRule(p.rule)) + '</small></span><button class="link" data-mp="' + esc(p.id) + '" aria-label="' + esc(T('remove') + ' ' + p.name) + '">' + esc(T('remove')) + '</button></li>').join('') + '</ul>' : '<p class="muted sm">' + esc(T('noMyPresets')) + '</p>') +
    '<p><button class="link" id="sg">' + esc(T('howForm')) + '</button></p>' +
    '<p><a href="https://uplozo.globlly.com/privacy">' + esc(T('privacy')) + '</a> · v' + esc(info.app || '') + '</p><div class="row"><button class="btn sec" id="cx">' + esc(T('close')) + '</button></div>', '#lg');
  $('#lg', d).onchange = (e) => { store.set('lang', e.target.value); try { sessionStorage.setItem('uz.reloaded', '1'); } catch {} location.reload(); };
  $('#cl', d).onchange = (e) => store.set('cleanup', e.target.checked);
  $('#kp', d).onchange = (e) => store.set('keepPicker', e.target.checked);
  $('#rc', d).onchange = (e) => { store.set('recent', e.target.checked); if (!e.target.checked && A) A.recentDelete('all'); };
  d.addEventListener('cancel', () => render());
  $('#sg', d).onclick = openGuide;
  const clrs = $('#clrs', d); if (clrs) clrs.onclick = () => { A.clearBrowsing(); clrs.textContent = T('cleared'); clrs.disabled = true; };
  $('#cb', d).onchange = (e) => { store.set('clipCheck', e.target.checked); if (A && A.setClipboardCheck) A.setClipboardCheck(e.target.checked); };
  d.querySelectorAll('[data-mp]').forEach((b) => (b.onclick = () => { store.set('myPresets', myPresets().filter((p) => p.id !== b.dataset.mp)); if (state.preset === 'my:' + b.dataset.mp) state.preset = 'photo'; b.closest('li').remove(); }));
  $('#cx', d).onclick = () => { d.remove(); render(); };
}

// Opened by "Share → Uplozo": start with that file.
if (info.shared) state.files = [info.shared];
render();
// First time opened from the home screen: show where Uplozo is in a form's file picker.
if (A && A.setClipboardCheck) { A.setClipboardCheck(store.get('clipCheck', true)); A.pageReady(); }
// A form field that asks for the camera opens it straight away; a shortcut or a form field opens the picker.
// Not again after the page reloads itself (a language change): the person is in Settings, not picking a file.
let reloaded = false;
try { reloaded = sessionStorage.getItem('uz.reloaded') === '1'; sessionStorage.removeItem('uz.reloaded'); } catch {}
if (reloaded) { /* stay on the screen */ }
else if (info.capture && canCamera()) choose(false, true);
else if (info.preset || info.tile || (info.site && field)) choose(false);
else if (info.mode === 'app' && !info.shared && !store.get('guideSeen', false)) openGuide();
// (Opened from the quick settings button the guide waits: the person is in the middle of a form.)
// Warm up reading the first file in the background so "Fix it" starts faster.
window.addEventListener('load', () => { if (state.files[0]) readInput(state.files[0]).catch(() => {}); });
// If the engine turns out not to run on this WebView, show the note about it.
engineReady.then(() => { if (!canConvert && !state.busy && !state.result) render(); });
