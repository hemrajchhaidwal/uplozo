// Exam form seasons, read by the daily SEO report (scripts/seo/season.mjs) and shown as "Forms usually open" on the
// exam guides (months only; `irregular: true` shows "dates vary" instead).
// The report warns about 3 weeks before a form window usually opens, so the matching guide can be re-checked and
// promoted while people are searching for it.
//
//   id        unique, stable
//   short     label next to the month on a guide shared by several exams ("PO: July · Clerk: August")
//   guide     slug in exams.mjs, or null when there is no guide yet (the report then suggests adding one)
//   usual     the usual window as MM-DD, taken from the latest cycle; past cycles are listed in `basis`
//             (dates from news reports of the official notices; they move from year to year)
//   confirmed optional, ONLY from the official notice: { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', source: '<official URL>' }
//             Overrides `usual` while it is in the future or open. Leave it in place afterwards; it is ignored once past.
export const SEASONS = [
  { id: 'ctet-sep', short: 'September session', name: 'CTET (September session)', guide: 'ctet', usual: { from: '05-11', to: '06-10' }, official: 'https://ctet.nic.in/',
    basis: '2026: 11 May – 10 Jun 2026 (CBSE information bulletin, CTET September 2026).' },
  { id: 'jee-main-1', short: 'Session 1', name: 'JEE Main (Session 1)', guide: 'jee-main', usual: { from: '10-31', to: '11-27' }, official: 'https://jeemain.nta.nic.in/',
    basis: '2026 cycle: 31 Oct – 27 Nov 2025; 2025 cycle: 28 Oct – 22 Nov 2024.' },
  { id: 'cuet-ug', name: 'CUET UG', guide: null, usual: { from: '01-03', to: '01-30' }, official: 'https://cuet.nta.nic.in/',
    basis: '2026: 3 – 30 Jan 2026; 2025: 1 – 24 Mar 2025 (moved earlier, so watch from December).' },
  { id: 'upsc-cse', name: 'UPSC Civil Services', guide: 'upsc-cse', usual: { from: '01-14', to: '02-03' }, official: 'https://upsconline.nic.in/',
    basis: '2026: 14 Jan – 3 Feb 2026; 2025: 22 Jan – 11 Feb 2025 (later extended).' },
  { id: 'jee-main-2', short: 'Session 2', name: 'JEE Main (Session 2)', guide: 'jee-main', usual: { from: '01-31', to: '02-25' }, official: 'https://jeemain.nta.nic.in/',
    basis: 'Usually opens around the end of January for about 3–4 weeks (2025: 31 Jan – 25 Feb).' },
  { id: 'neet-ug', name: 'NEET UG', guide: 'neet-ug', usual: { from: '02-08', to: '03-08' }, official: 'https://neet.nta.nic.in/',
    basis: '2026: early Feb – 8 Mar 2026; 2025: 7 Feb – 7 Mar 2025.' },
  { id: 'ssc-cgl', short: 'CGL', name: 'SSC CGL', guide: 'ssc-cgl', usual: { from: '06-09', to: '07-04' }, official: 'https://ssc.gov.in/',
    basis: '2025: 9 Jun – 4 Jul 2025; 2024: 24 Jun – 24 Jul 2024. SSC publishes a yearly calendar: confirm there.' },
  { id: 'ssc-chsl', short: 'CHSL', name: 'SSC CHSL', guide: 'ssc-cgl', usual: { from: '06-23', to: '07-18' }, official: 'https://ssc.gov.in/',
    basis: '2025: 23 Jun – 18 Jul 2025. Same uploads as CGL (shared guide).' },
  { id: 'sbi-po', irregular: true, name: 'SBI PO', guide: 'sbi-po', usual: { from: '06-24', to: '07-14' }, official: 'https://sbi.co.in/web/careers',
    basis: '2025: 24 Jun – 14 Jul 2025; the cycle before opened 27 Dec 2024. Irregular: the notice watch matters more here.' },
  { id: 'ibps-po', short: 'PO', name: 'IBPS PO', guide: 'ibps-po', usual: { from: '07-01', to: '07-21' }, official: 'https://www.ibps.in/',
    basis: '2025: 1 – 21 Jul 2025; 2024: 1 – 21 Aug 2024.' },
  { id: 'ibps-clerk', short: 'Clerk', name: 'IBPS Clerk', guide: 'ibps-po', usual: { from: '08-01', to: '08-21' }, official: 'https://www.ibps.in/',
    basis: '2025: 1 – 21 Aug 2025. Same four uploads as IBPS PO (shared guide).' },
  { id: 'ibps-rrb', short: 'RRB', name: 'IBPS RRB (PO and Office Assistant)', guide: 'ibps-po', usual: { from: '09-01', to: '09-21' }, official: 'https://www.ibps.in/',
    basis: '2025: 1 – 21 Sep 2025; 2024: 7 – 27 Jun 2024. Same uploads as IBPS PO (shared guide).' },
];
