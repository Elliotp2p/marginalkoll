/**
 * Påhittad exempeldata för demon. Formatet motsvarar en export från svensk
 * Excel: semikolon som avgränsare, decimalkomma och mellanslag som
 * tusentalsavgränsare. Kostnaderna är också uppdelade på kostnadsslag
 * (material, arbete, UE, övrigt) som summerar till totalen. Sista raden är en
 * summarad, som importen ska känna igen och hoppa över med en förklaring.
 */
export const SAMPLE_FILE_NAME = 'exempel-projektuppfoljning.csv'

export const SAMPLE_CSV = [
  'Projektnr;Projekt;Kund;Intäkt (kr);Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar;Budget material;Utfall material;Budget arbete;Utfall arbete;Budget UE;Utfall UE;Budget övrigt;Utfall övrigt',
  '2301;Badrumsrenovering Björkvägen 4;Privatkund;312 000;228 000;241 500;210;236;82 100;83 100;95 800;107 700;31 900;32 200;18 200;18 500',
  '2302;Takbyte Granstigen 12;Brf;1 480 000;1 125 000;1 302 400;980;1 160;450 000;525 800;450 000;532 700;135 000;144 500;90 000;99 400',
  '2303;Tillbyggnad villa Ekbacken;Privatkund;1 950 000;1 540 000;1 512 300;1 420;1 395;554 400;544 600;646 800;635 400;215 600;212 300;123 200;120 000',
  '2304;Stambyte etapp 1;Brf;3 260 000;2 610 000;2 968 750;2 650;3 120;652 500;682 000;913 500;1 075 500;835 200;982 800;208 800;228 450',
  '2305;Fönsterbyte förskola;Kommun;845 000;640 000;628 900;520;505;230 400;228 400;268 800;261 000;89 600;88 900;51 200;50 600',
  '2306;Kontorsanpassning plan 3;Fastighetsbolag;1 120 000;870 000;902 100;760;812;313 200;317 500;365 400;390 400;121 800;123 200;69 600;71 000',
  '2307;Fasadrenovering Lindgården;Brf;2 340 000;1 830 000;2 105 600;1 610;1 702;549 000;619 100;732 000;773 800;402 600;542 900;146 400;169 800',
  '2308;Köksrenovering Strandvägen;Privatkund;268 500;199 000;214 250;160;171;71 600;77 300;83 600;89 300;27 900;29 800;15 900;17 850',
  '2309;Altan och skärmtak;Privatkund;186 000;131 000;127 800;120;114;47 200;47 000;55 000;52 200;18 300;18 200;10 500;10 400',
  '2310;Lokalanpassning butik;Fastighetsbolag;690 000;532 000;604 300;480;566;159 600;177 200;239 400;282 300;79 800;85 700;53 200;59 100',
  '2311;Ombyggnad omklädningsrum;Kommun;1 410 000;1 090 000;1 074 500;940;928;392 400;386 600;457 800;452 000;152 600;150 700;87 200;85 200',
  '2312;Vindsinredning Kvarnbacken;Privatkund;925 000;702 000;781 200;690;802;252 700;271 500;294 800;342 700;98 300;104 600;56 200;62 400',
  ';Summa;;14 786 500;11 497 000;12 463 600;10 540;11 511;3 755 100;3 960 100;4 602 900;4 995 000;2 208 600;2 515 800;930 400;992 700',
].join('\r\n')
