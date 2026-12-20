/**
 * Påhittad exempeldata för demon. Formatet motsvarar en export från svensk
 * Excel: semikolon som avgränsare, decimalkomma och mellanslag som
 * tusentalsavgränsare. Sista raden är en summarad, som importen ska känna
 * igen och hoppa över med en förklaring.
 */
export const SAMPLE_FILE_NAME = 'exempel-projektuppfoljning.csv'

export const SAMPLE_CSV = [
  'Projektnr;Projekt;Kund;Intäkt (kr);Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar',
  '2301;Badrumsrenovering Björkvägen 4;Privatkund;312 000;228 000;241 500;210;236',
  '2302;Takbyte Granstigen 12;Brf;1 480 000;1 125 000;1 302 400;980;1 160',
  '2303;Tillbyggnad villa Ekbacken;Privatkund;1 950 000;1 540 000;1 512 300;1 420;1 395',
  '2304;Stambyte etapp 1;Brf;3 260 000;2 610 000;2 968 750;2 650;3 120',
  '2305;Fönsterbyte förskola;Kommun;845 000;640 000;628 900;520;505',
  '2306;Kontorsanpassning plan 3;Fastighetsbolag;1 120 000;870 000;902 100;760;812',
  '2307;Fasadrenovering Lindgården;Brf;2 340 000;1 830 000;2 105 600;1 610;1 702',
  '2308;Köksrenovering Strandvägen;Privatkund;268 500;199 000;214 250;160;171',
  '2309;Altan och skärmtak;Privatkund;186 000;131 000;127 800;120;114',
  '2310;Lokalanpassning butik;Fastighetsbolag;690 000;532 000;604 300;480;566',
  '2311;Ombyggnad omklädningsrum;Kommun;1 410 000;1 090 000;1 074 500;940;928',
  '2312;Vindsinredning Kvarnbacken;Privatkund;925 000;702 000;781 200;690;802',
  ';Summa;;14 786 500;11 497 000;12 463 600;10 540;11 511',
].join('\r\n')
