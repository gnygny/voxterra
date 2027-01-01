import type { RegionId } from '../types/audio';

interface CountryLexicon {
  featured: string[];
  openings: string[];
  cores: string[];
  endings: string[];
}

const COUNTRY_LEXICONS: Record<RegionId, CountryLexicon> = {
  morocco: {
    featured: [
      'La ilaha, ah-ya-na, ooh-la-li, mmmh',
      'Ya layli, atlas-sa, a-ma-zigh, ah-oo',
      'Gna-wa, da-ri-ja, sah-ra-wi, mmmh',
      'Ah-ya-no, fes-la-ma, ooh-ra-hi, ah',
      'Ya si-di, mar-ra-kesh, noor-el-layl, ohh',
      'A-ya-lala, ber-ber-na, sa-la-mi, ah',
      'Oud-la-na, ze-li-ge, ah-ya-habib, mmmh',
      'Ri-f, tiz-nit, ha-wa-na, oh-la-ya',
    ],
    openings: ['Ya layli', 'Ah-ya-na', 'Ya sidi', 'A-ya-lala', 'La-la-ya', 'Oh-sah-ra', 'Ya-habibi', 'Da-ri-ja'],
    cores: ['at-las', 'gna-wa', 'sah-ra', 'fez-ma', 'rif-na', 'ta-ra-b', 'ou-da', 'noor-el'],
    endings: ['aah', 'mmmh', 'oh-la-li', 'sa-la-mi', 'oo-na', 'ya-layl'],
  },
  mideast: {
    featured: [
      'Ya layli, ah-oh-na, ya habibi, aah',
      'Ya ayni, sham-el-hawa, oo-la-li, mmmh',
      'Ya leyl, bay-rut-na, sa-ma-a, ohh',
      'Ah-ya-rooh, pe-tra-na, wa-di-rum, aah',
      'Ya qalbi, da-mas-cus, noor-al-ayn, mmmh',
      'Oh-lay-la, ce-dar-na, ha-la-la, oo-ah',
      'Ya noor, qa-nun-na, sa-la-am, ohh',
      'Ah-ya-ein, le-vant-na, ma-qam, mmmh',
    ],
    openings: ['Ya layli', 'Ya ayni', 'Ya rooh', 'Ah-ya-leyl', 'Ya qalbi', 'Oh-habibi', 'Ya noor', 'Sa-la-am'],
    cores: ['sha-ma', 'wa-di', 'pe-tra', 'ba-ya-ti', 'hi-jaz', 'qa-nun', 'ce-dar', 'da-mas'],
    endings: ['aah', 'mmmh', 'ya-leyl', 'oh-na', 'ha-bi-bi', 'oo-ah'],
  },
  egypt: {
    featured: [
      'Ya aini, aa-ha-le, ya noor, ohh',
      'Ya nil, cai-ro-na, ta-ra-ba, mmmh',
      'Ah-ya-leyl, lu-xor-na, sa-ha-ra, aah',
      'Ya habibi, as-wan-na, oo-ma-li, ohh',
      'Aa-ha-wa, si-wa-na, de-l-ta, mmmh',
      'Ya sidi, fa-youm-na, ra-ma-li, aah',
      'Oh-ya-rouh, ma-qa-ma, ney-la-ya, ohh',
      'Al-layl, sha-ms-na, sa-ma-ra, mmmh',
    ],
    openings: ['Ya aini', 'Ya nil', 'Ah-ya-leyl', 'Ya ta-rab', 'Aa-ha-wa', 'Ya noor', 'Oh-ya-ein', 'Al-layl'],
    cores: ['lu-xor', 'as-wan', 'si-wa', 'cai-ro', 'fa-youm', 'de-l-ta', 'sha-ms', 'ney-la'],
    endings: ['ohh', 'mmmh', 'ya-noor', 'aa-ha-le', 'oo-na', 'aah'],
  },
  anatolia: {
    featured: [
      'Hu, al-lah-hu, ya-re-man, ooh',
      'Ney-la-na, ko-nya-da, u-zun-hava, aah',
      'A-man, a-man-e, de-li-gönül, mmmh',
      'Ya-mev-la, se-ma-na, ooh-la-hu, ohh',
      'A-na-to-lia, sa-z-na, gök-yüzü, aah',
      'Hu-ya-hu, ka-pa-do-kya, a-teş, mmmh',
      'Oh-yarim, bos-pho-rus, ay-dı-n, ohh',
      'De-r-viş, ne-fe-si, sa-bah, aah',
    ],
    openings: ['Hu-ya-hu', 'A-man-e', 'Ya-mevla', 'Ney-la-na', 'Oh-yarim', 'De-r-viş', 'Al-lah-hu', 'Se-ma-ya'],
    cores: ['ko-nya', 'u-zun', 'ha-va', 'sa-z-la', 'gö-nül', 'e-fe-s', 'sa-bah', 'a-teş'],
    endings: ['ooh', 'aah', 'mmmh', 'hu-uu', 'a-man', 'ohh'],
  },
  persia: {
    featured: [
      'Aa-ha-ye, del-bar, oo-na, mmmh',
      'Ja-na-nam, is-fa-han, tah-rir, aah',
      'Ey-del, shi-raz-e, sa-ba-ye, ohh',
      'A-ya-na, dast-gah, ney-za-ar, mmmh',
      'Oo-del-e-man, ta-briz, gul-e-sorx, aah',
      'Ya-ra-ba, sa-fro-na, ma-htab, ohh',
      'Ah-ko-ja, cy-press, se-da-ye, mmmh',
      'Bi-ya-bi, a-va-az, pa-ri-za, aah',
    ],
    openings: ['Aa-ha-ye', 'Ja-na-nam', 'Ey-del-e', 'Bi-ya-bi', 'Oh-ya-ra', 'Ah-ko-ja', 'Se-da-ye', 'Gul-e-man'],
    cores: ['del-bar', 'shi-raz', 'tah-rir', 'dast-gah', 'ma-htab', 'a-va-az', 'sa-ba', 'ney-zar'],
    endings: ['mmmh', 'aah', 'oo-na', 'ohh', 'ja-nam', 'ah-ye'],
  },
  armenia: {
    featured: [
      'Ha-ye, ov-na, sa-ro-mi, aah',
      'A-ra-rat, ye-re-van, du-duk-na, mmmh',
      'Dle-ya-man, sar-va-ne, oo-la-ri, ohh',
      'Sha-ra-kan, se-van-e, a-ni-na, aah',
      'Oy-na-re, ga-r-ni, lo-ri-e, mmmh',
      'Ha-yo-va, tsit-se-r, a-ra-ma, ohh',
      'Ov-sir-un, di-li-jan, ka-ra-na, aah',
      'Ah-ye-re, sgh-mo-sa, nu-ri-e, mmmh',
    ],
    openings: ['Ha-ye', 'Dle-ya-man', 'Ov-sir-un', 'A-ra-rat', 'Oy-na-re', 'Ah-ye-re', 'Sha-ra-kan', 'Lo-ri-e'],
    cores: ['du-duk', 'se-van', 'ga-r-ni', 'sa-ro-mi', 'a-ni-na', 'nu-ri-e', 'tsit-ser', 'ka-ra'],
    endings: ['aah', 'mmmh', 'ohh', 'ov-na', 'oo-la', 'ya-man'],
  },
  sephardic: {
    featured: [
      'Mo-re-ni-ca, ay-de-mi, a-mor, ohh',
      'La-ro-sa, en-flo-re-ce, aah-mi, mmmh',
      'Av-ri-me, ga-la-ni-ca, oo-na, aah',
      'Cu-an-do, el-rey, ro-man-sa, ohh',
      'No-che, bu-e-na, lu-na-ra, mmmh',
      'Ay-ma-dre, de-mi-vi-da, a-mor, aah',
      'Pa-lo-mi-ca, se-fa-rad, oo-la, ohh',
      'Si-ve-ras, a-la-mar, co-ra-zon, mmmh',
    ],
    openings: ['Mo-re-ni-ca', 'La-ro-sa', 'Av-ri-me', 'No-che-na', 'Ay-ma-dre', 'Pa-lo-mi-ca', 'Oh-a-mor', 'Lu-na-ra'],
    cores: ['ro-man-sa', 'se-fa-rad', 'a-la-mar', 'co-ra-zon', 'o-li-vo', 'to-le-do', 'can-to', 'lu-men'],
    endings: ['ohh', 'mmmh', 'aah', 'a-mor', 'ay-de-mi', 'oo-na'],
  },
  africa: {
    featured: [
      'Oh-ye, ma-la-ko, hey-ya-na, ooh',
      'Sa-hel, ko-ra-na, bam-ba-ra, aah',
      'Ko-na-te, ma-nde-le, ye-la-ma, mmmh',
      'A-kan, sa-van-nah, ooh-ye-o, ohh',
      'Tim-buk-tu, du-ni-ya, ke-le-ba, aah',
      'Ey-la-le, ba-ma-ko, go-ma-na, mmmh',
      'Ka-la-ha-ri, to-re-ma, a-yi-ye, ooh',
      'O-ye-ma, a-shan-ti, no-ma-le, aah',
    ],
    openings: ['Oh-ye', 'Sa-hel', 'Ey-la-le', 'O-ye-ma', 'Ko-ra-na', 'Hey-ya-na', 'A-yi-ye', 'Ma-nde-le'],
    cores: ['ma-la-ko', 'bam-ba-ra', 'du-ni-ya', 'ke-le-ba', 'go-ma-na', 'a-shan-ti', 'to-re-ma', 'sa-van'],
    endings: ['ooh', 'aah', 'mmmh', 'ohh', 'ye-la', 'na-na'],
  },
  senegal: {
    featured: [
      'Yo-le, ba-ya-ma, ah-ye-oh, na-na',
      'Te-ran-ga, da-kar-na, wo-lo-fa, ooh',
      'Sa-bar, bao-bab-e, gri-o-ta, aah',
      'Go-ree, ca-sa-man-ce, ye-yo-le, mmmh',
      'Oh-ba-ya, sa-loum-na, ma-ndin-ka, ohh',
      'Si-ne-na, ja-ra-ma, a-la-le, aah',
      'Na-ga-def, ka-la-ma, oo-ye-na, ooh',
      'Ye-re-ma, se-ne-gal, du-ni-ya, mmmh',
    ],
    openings: ['Yo-le', 'Te-ran-ga', 'Oh-ba-ya', 'Na-ga-def', 'Ye-re-ma', 'Ja-ra-ma', 'Ah-ye-oh', 'Sa-loum-na'],
    cores: ['ba-ya-ma', 'wo-lo-fa', 'bao-bab', 'gri-o-ta', 'sa-bar', 'ka-la-ma', 'go-ree', 'si-ne'],
    endings: ['na-na', 'ooh', 'aah', 'mmmh', 'ohh', 'ye-yo'],
  },
  ethiopia: {
    featured: [
      'Ti-zi-ta, aa-ho-ye, me-na-le, mmmh',
      'La-li-be-la, gon-dar-e, te-ze-ta, aah',
      'Ad-dis, a-bay-na, se-lam-e, ohh',
      'Ba-ti-na, a-xum-e, ye-le-la, ooh',
      'Si-mi-en, fi-kir-e, oo-ha-ye, mmmh',
      'Aa-ti-zi, am-ha-ra, ma-le-da, aah',
      'Oh-na-ne, qe-ne-ya, ze-ma-na, ohh',
      'Sa-lam, de-bre-na, be-re-ket, mmmh',
    ],
    openings: ['Ti-zi-ta', 'Te-ze-ta', 'Aa-ho-ye', 'Se-lam-e', 'Oh-na-ne', 'Ba-ti-na', 'Ze-ma-na', 'Fi-kir-e'],
    cores: ['la-li-be', 'a-bay-na', 'gon-dar', 'a-xum-e', 'si-mi-en', 'ma-le-da', 'qe-ne-ya', 'be-re'],
    endings: ['mmmh', 'aah', 'ohh', 'ooh', 'me-na-le', 'ha-ye'],
  },
  nigeria: {
    featured: [
      'E-le-ya, ko-ko-re, o-lu-wa, aah',
      'Yo-ru-ba, o-sun-na, i-re-o, ohh',
      'O-ri-sha, a-wa-le, du-n-du-n, ooh',
      'Ig-bo-na, o-g-un-e, ke-le-le, mmmh',
      'A-wo-re, e-ko-na, o-ma-ye, aah',
      'I-fa-la, za-ri-a, o-lo-run, ohh',
      'Oh-i-re, e-du-ma, ba-ba-la, ooh',
      'Ko-ro-ko, a-du-pe, na-na-ye, mmmh',
    ],
    openings: ['E-le-ya', 'O-lu-wa', 'I-re-o', 'A-du-pe', 'O-ma-ye', 'Oh-i-re', 'Ba-ba-la', 'E-ko-na'],
    cores: ['ko-ko-re', 'o-sun-na', 'du-n-du-n', 'a-wa-le', 'o-lo-run', 'ke-le-le', 'za-ri-a', 'o-ri'],
    endings: ['aah', 'ohh', 'ooh', 'mmmh', 'i-re-o', 'na-ye'],
  },
  balkan: {
    featured: [
      'Le-le, ya-no, mo-ri-e, aah',
      'Rho-do-pe, so-fi-a, ma-ri-ke, ohh',
      'Oy-le-le, pi-rin-e, ka-va-la, mmmh',
      'De-vo-yko, var-dar-e, ga-y-da, aah',
      'Mo-ma-le, tra-ki-ya, zo-ri-ca, ooh',
      'Ya-ne-le, se-v-da, du-na-ve, mmmh',
      'Oh-mo-ri, ku-ke-ri, ve-se-la, aah',
      'Bi-lya-na, pla-ni-na, so-la-ri, ohh',
    ],
    openings: ['Le-le', 'Oy-le-le', 'Ya-ne-le', 'Mo-ma-le', 'Oh-mo-ri', 'De-vo-yko', 'Bi-lya-na', 'Zo-ri-ca'],
    cores: ['ya-no', 'mo-ri-e', 'rho-do-pe', 'pi-rin', 'ka-va-la', 'tra-ki-ya', 'du-na-ve', 'pla-ni'],
    endings: ['aah', 'ohh', 'mmmh', 'ooh', 'le-le', 'mo-ri'],
  },
  georgia: {
    featured: [
      'Che-mo, su-li-ko, o-ro-ve, ooh',
      'Cha-kru-lo, sva-ne-ti, ka-khe-ti, aah',
      'Si-m-di, tbi-li-si, mra-val-ja, mmmh',
      'O-ro-ve-la, kaz-be-gi, na-na-le, ohh',
      'She-ni, ga-li-ba, u-sh-gu-li, ooh',
      'A-ba-de-la, mts-khe-ta, sa-qa-r, aah',
      'Oh-che-mo, i-me-re-ti, ba-tu-mi, mmmh',
      'Di-li-la, la-za-re, ko-la-ri, ohh',
    ],
    openings: ['Che-mo', 'O-ro-ve', 'Cha-kru-lo', 'A-ba-de-la', 'Di-li-la', 'Oh-che-mo', 'Na-na-le', 'She-ni'],
    cores: ['su-li-ko', 'sva-ne-ti', 'ka-khe-ti', 'kaz-be-gi', 'la-za-re', 'tbi-li-si', 'ko-la-ri', 'sa-qar'],
    endings: ['ooh', 'aah', 'mmmh', 'ohh', 've-la', 'na-na'],
  },
  greece: {
    featured: [
      'A-mo-ni, ka-le-mu, oh-ye, aah',
      'Moi-ro-lo-gi, e-pi-rus, pe-la-go, mmmh',
      'A-man, ae-ge-an, tha-las-sa, ohh',
      'Cre-te-na, ly-ra-mu, o-ra-no, ooh',
      'Oh-ka-le, del-phi-na, he-li-o, aah',
      'An-ge-le, the-ssa-ly, si-o-pi, mmmh',
      'Na-xos-na, a-ga-pi, fe-nga-ri, ohh',
      'E-le-ni, an-e-mos, sa-nt-o, aah',
    ],
    openings: ['A-mo-ni', 'Oh-ka-le', 'A-man-e', 'An-ge-le', 'E-le-ni', 'Ka-le-mu', 'A-ga-pi', 'Si-o-pi'],
    cores: ['moi-ro', 'e-pi-rus', 'tha-las-sa', 'ly-ra-mu', 'he-li-o', 'fe-nga-ri', 'pe-la-go', 'an-e-mos'],
    endings: ['aah', 'mmmh', 'ohh', 'ooh', 'ka-le', 'oh-ye'],
  },
  slavic: {
    featured: [
      'Oy-u, ga-yu, ve-sni-a, ohh',
      'Kar-pa-ty, ki-ev-na, zo-ri-na, aah',
      'Oh-ve-sna, dni-pro-ve, lu-li-na, mmmh',
      'Oy-na-ne, ste-po-va, be-re-za, ooh',
      'Ko-ly-ba, l-viv-na, ti-kha-ya, aah',
      'Sve-t-la, po-lis-sya, o-ke-an, ohh',
      'Ly-u-li, ma-ko-va, vi-te-r, mmmh',
      'Za-ra-ya, du-bra-va, so-lo-vey, aah',
    ],
    openings: ['Oy-u', 'Oh-ve-sna', 'Oy-na-ne', 'Ly-u-li', 'Sve-t-la', 'Za-ra-ya', 'Ko-ly-ba', 'Zo-ri-na'],
    cores: ['ga-yu', 've-sni-a', 'be-re-za', 'dni-pro', 'du-bra-va', 'so-lo-vey', 'ti-kha-ya', 'vi-te-r'],
    endings: ['ohh', 'aah', 'mmmh', 'ooh', 'na-ne', 'lu-li'],
  },
  celtic: {
    featured: [
      'Mo-ro, an-na-ve, oo-la-ri, mmmh',
      'Sean-nos, ei-re-na, a-ra-in, aah',
      'He-bri-des, ta-ra-le, si-le-na, ohh',
      'Oh-mo-chroi, do-ne-gal, ga-e-lic, ooh',
      'An-u-la, ork-ney-na, ce-o-la, mmmh',
      'Ca-il-in, cla-re-na, si-dhe-an, aah',
      'A-va-lon, e-rin-na, lo-ch-na, ohh',
      'Su-an-trai, lu-a-na, ai-sle-an, mmmh',
    ],
    openings: ['Mo-ro', 'Oh-mo-chroi', 'Su-an-trai', 'An-u-la', 'Ca-il-in', 'A-ra-in', 'Lu-a-na', 'Ei-re-na'],
    cores: ['sean-nos', 'ta-ra-le', 'ce-o-la', 'si-dhe-an', 'he-bri-des', 'do-ne-gal', 'ai-sle', 'lo-ch'],
    endings: ['mmmh', 'aah', 'ohh', 'ooh', 'la-ri', 'an-na'],
  },
  nordic: {
    featured: [
      'Ho-i, lo-la-li, so-la-ve, aah',
      'Kul-ning, fjor-de-ne, li-li-o, ooh',
      'Ho-la-lo, ber-gen-na, vin-de-ne, mmmh',
      'Hu-l-dra, nord-ve-st, snø-en, ohh',
      'Lo-fo-ten, so-le-ia, skog-en, aah',
      'Oh-vi-sa, sval-bard, mi-st-en, mmmh',
      'Ko-me-na, fjell-e-ne, a-la-li, ooh',
      'Va-n-ja, nord-lys, bøl-ge-ne, ohh',
    ],
    openings: ['Ho-i', 'Kul-ning', 'Ho-la-lo', 'Oh-vi-sa', 'Ko-me-na', 'So-le-ia', 'A-la-li', 'Va-n-ja'],
    cores: ['lo-la-li', 'fjor-de', 'vin-de', 'hu-l-dra', 'skog-en', 'nord-lys', 'fjell-e', 'mi-st'],
    endings: ['aah', 'ooh', 'mmmh', 'ohh', 'la-ve', 'li-o'],
  },
  andalusia: {
    featured: [
      'Ay-ye-le, oh-so-le, a-la-ma, ayy',
      'Can-te, se-vi-lla, du-en-de, aah',
      'Ay-ay-ay, gra-na-da, so-le-a, ohh',
      'Al-ham-bra, vi-en-to, no-che, mmmh',
      'Oh-ma-re, je-rez-na, ca-la-la, aah',
      'Si-er-ra, a-le-gri, lu-na-ra, ayy',
      'Ay-pena, gi-ta-na, fl-a-menco, ohh',
      'A-mor-e, so-la-na, cie-lo-ra, mmmh',
    ],
    openings: ['Ay-ye-le', 'Ay-ay-ay', 'Oh-ma-re', 'Ay-pena', 'Can-te', 'Oh-so-le', 'A-mor-e', 'Lu-na-ra'],
    cores: ['du-en-de', 'so-le-a', 'gra-na-da', 'se-vi-lla', 'vi-en-to', 'si-er-ra', 'cie-lo', 'a-la-ma'],
    endings: ['ayy', 'aah', 'ohh', 'mmmh', 'so-le', 'la-ma'],
  },
  india: {
    featured: [
      'Sa-ri-ga, aa-na, re-ma-ga, om',
      'Al-a-ap, va-ra-na-si, pa-dha-ni, aah',
      'Om-na-mah, gan-ga-ma, sa-r-gam, mmmh',
      'Ra-ga-na, jai-pur-e, ma-dha-va, ohh',
      'Bha-i-rav, kai-lash, dha-ni-sa, ooh',
      'Ta-n-sen, tan-pu-ra, bha-k-ti, aah',
      'Aa-re-na, car-na-tic, me-e-nd, mmmh',
      'Sh-a-nti, yo-ga-na, su-rya-ya, om',
    ],
    openings: ['Sa-ri-ga', 'Al-a-ap', 'Om-na-mah', 'Sh-a-nti', 'Aa-re-na', 'Pa-dha-ni', 'Ra-ga-na', 'Su-rya-ya'],
    cores: ['re-ma-ga', 'gan-ga', 'sa-r-gam', 'bha-k-ti', 'tan-pu-ra', 'me-e-nd', 'ma-dha-va', 'kai-lash'],
    endings: ['om', 'aah', 'mmmh', 'ohh', 'ooh', 'aa-na'],
  },
  mongolia: {
    featured: [
      'Ho-oo-me, ta-la-ri, mmmh, ooh',
      'Khö-ö-mii, go-bi-na, u-laan-ba, aah',
      'Oh-al-tai, mo-rin-e, se-l-en-ge, ohh',
      'Ba-yar-na, or-khon, te-n-gri, mmmh',
      'St-ep-pe, kh-an-gai, oo-ri-ya, ooh',
      'Ho-vd-na, a-ma-ra, sa-l-khi, aah',
      'Aa-ho-me, nu-tu-ga, bu-r-ged, mmmh',
      'Ma-na-i, ta-la-ya, khö-ö-ri, ohh',
    ],
    openings: ['Ho-oo-me', 'Khö-ö-mii', 'Oh-al-tai', 'Aa-ho-me', 'Ba-yar-na', 'Ma-na-i', 'Te-n-gri', 'Oo-ri-ya'],
    cores: ['ta-la-ri', 'go-bi-na', 'mo-rin-e', 'or-khon', 'sa-l-khi', 'nu-tu-ga', 'kh-an-gai', 'bu-r-ged'],
    endings: ['ooh', 'mmmh', 'aah', 'ohh', 'oo-me', 'ta-la'],
  },
  tuva: {
    featured: [
      'Oo-mm, kh-oo-r, ha-ra-oo, mmmh',
      'Kar-gy-raa, sy-gyt-e, ky-zyl-na, ooh',
      'Al-tai-na, te-n-gri, bo-rang-e, aah',
      'Ub-su-nur, yu-rt-na, e-zen-e, mmmh',
      'Kho-o-mei, s-to-ne, a-la-sha, ohh',
      'Ch-a-dan, ye-ni-sei, o-or-jak, ooh',
      'Oo-ha-ra, ta-n-du, ma-dy-na, mmmh',
      'Kh-oy-lu, se-r-gi, te-ve-ne, aah',
    ],
    openings: ['Oo-mm', 'Kar-gy-raa', 'Sy-gyt-e', 'Kho-o-mei', 'Oo-ha-ra', 'Te-n-gri', 'Kh-oy-lu', 'E-zen-e'],
    cores: ['kh-oo-r', 'ky-zyl', 'bo-rang', 'a-la-sha', 'ye-ni-sei', 'ub-su-nur', 'ta-n-du', 'se-r-gi'],
    endings: ['mmmh', 'ooh', 'aah', 'ohh', 'ha-ra', 'oo-mm'],
  },
  tibet: {
    featured: [
      'Om-ma-ni, pad-me, hu-uum, ooh',
      'Gyu-to-na, lha-sa-e, po-ta-la, mmmh',
      'Ta-shi-de, le-k-pa, dhar-ma, aah',
      'Kai-lash, lo-tus-e, ma-nt-ra, ohh',
      'Mu-stang, him-a-la, a-mi-ta, ooh',
      'Om-a-ra, pa-ca-na, dhi-i-h, mmmh',
      'Oh-ta-ra, tu-ta-re, tu-re-so, aah',
      'So-ha-um, bo-dhi-na, na-mo-ta, ohh',
    ],
    openings: ['Om-ma-ni', 'Om-a-ra', 'Oh-ta-ra', 'Ta-shi-de', 'So-ha-um', 'Na-mo-ta', 'Gyu-to-na', 'Hu-uum'],
    cores: ['pad-me', 'po-ta-la', 'lha-sa-e', 'dhar-ma', 'a-mi-ta', 'bo-dhi-na', 'tu-ta-re', 'kai-lash'],
    endings: ['hu-uum', 'ooh', 'mmmh', 'aah', 'ohh', 'so-ha'],
  },
  japan: {
    featured: [
      'So-re, ha-a-yo, ko-ko-ro, aah',
      'Min-yo-na, kyo-to-e, sa-ku-ra, mmmh',
      'Ko-bu-shi, ha-ko-ne, ya-ma-na, ohh',
      'So-ra-yo, na-ra-no, a-oi-e, ooh',
      'Ka-ze-no, ko-to-ba, hi-ka-ri, aah',
      'Ha-ru-no, u-mi-ni, ki-ri-na, mmmh',
      'Yo-i-sha, ma-tsu-ri, ta-ke-no, ohh',
      'Shu-re-i, mo-ri-no, tsu-ki-yo, ooh',
    ],
    openings: ['So-re', 'Ha-a-yo', 'So-ra-yo', 'Ka-ze-no', 'Ha-ru-no', 'Yo-i-sha', 'Ko-ko-ro', 'Tsu-ki-yo'],
    cores: ['sa-ku-ra', 'ko-bu-shi', 'hi-ka-ri', 'ko-to-ba', 'ya-ma-na', 'ta-ke-no', 'mo-ri-no', 'ki-ri-na'],
    endings: ['aah', 'mmmh', 'ohh', 'ooh', 'ha-yo', 'so-re'],
  },
  cambodia: {
    featured: [
      'So-ma, ne-a-ri, ah-la-oo, mmmh',
      'Ang-kor, me-kong-e, ap-sa-ra, aah',
      'Kh-mer-na, pin-peat, ton-le-sa, ohh',
      'Ba-yon-e, lo-tus-a, kam-po-t, ooh',
      'Oh-chan, da-ra-na, so-va-na, mmmh',
      'Srei-na, ko-ma-ra, boph-a-ya, aah',
      'Ph-nom, pe-nh-na, me-as-e, ohh',
      'Ve-a-sa, na-ri-a, ra-t-na, mmmh',
    ],
    openings: ['So-ma', 'Oh-chan', 'Srei-na', 'Ve-a-sa', 'Ah-la-oo', 'Ang-kor', 'So-va-na', 'Boph-a-ya'],
    cores: ['ne-a-ri', 'ap-sa-ra', 'me-kong', 'ba-yon-e', 'kam-pot', 'da-ra-na', 'ra-t-na', 'me-as-e'],
    endings: ['mmmh', 'aah', 'ohh', 'ooh', 'la-oo', 'so-ma'],
  },
  indonesia: {
    featured: [
      'Le-lo, se-kar, ma-ni-se, ooh',
      'Si-n-dhen, ja-va-na, pe-lo-ga, aah',
      'Ba-li-na, u-bud-e, ga-me-lan, mmmh',
      'Yo-gya, bo-ro-bu, me-ra-pi, ohh',
      'La-ras-e, se-pa-tu, bi-n-tang, ooh',
      'Oh-gusta, sa-nt-osa, wa-ya-ng, aah',
      'Ke-mo-ja, de-wi-na, a-ri-na, mmmh',
      'Se-lo-ra, ma-lang-e, ti-r-ta, ohh',
    ],
    openings: ['Le-lo', 'Oh-gusta', 'La-ras-e', 'Se-lo-ra', 'De-wi-na', 'Se-kar', 'Ma-ni-se', 'Ti-r-ta'],
    cores: ['pe-lo-ga', 'ga-me-lan', 'si-n-dhen', 'bi-n-tang', 'wa-ya-ng', 'sa-nt-osa', 'me-ra-pi', 'a-ri-na'],
    endings: ['ooh', 'aah', 'mmmh', 'ohh', 'ni-se', 'le-lo'],
  },
  andes: {
    featured: [
      'A-pu, pa-cha-ma-ma, way-ra, aah',
      'Cuz-co, al-ti-pla, in-ti-na, ooh',
      'Con-dor, que-chua, ti-ti-ca, mmmh',
      'Ay-ma-ra, ma-chu-pi, la-y-la, ohh',
      'Way-nu, ko-lla-su, si-ku-ri, aah',
      'Oh-apu, su-maq-na, qui-ll-a, mmmh',
      'Kuy-a-ku, ur-pi-cha, pa-ra-na, ooh',
      'Sa-qsa, ma-y-ta, a-ma-ru, ohh',
    ],
    openings: ['A-pu', 'Oh-apu', 'Su-maq-na', 'Kuy-a-ku', 'Way-nu', 'In-ti-na', 'Qui-ll-a', 'Ur-pi-cha'],
    cores: ['pa-cha', 'way-ra', 'con-dor', 'si-ku-ri', 'que-chua', 'ma-y-ta', 'a-ma-ru', 'ay-ma-ra'],
    endings: ['aah', 'ooh', 'mmmh', 'ohh', 'ma-ma', 'a-pu'],
  },
  amazon: {
    featured: [
      'He-ya, na-na-i, o-ma-ya, mmmh',
      'I-ca-ro, ori-no-co, xin-gu-na, aah',
      'Ca-no-py, ta-pa-jos, ve-ri-di, ohh',
      'Oh-ye-ma, sol-sti-ce, ya-no-ma, ooh',
      'A-ra-ra, tu-pi-na, ma-na-us, mmmh',
      'Ju-ru-a, ka-ya-po, ri-o-ma, aah',
      'Na-i-ya, se-l-va, ci-ra-na, ohh',
      'Lu-a-ra, ca-pi-ba, bo-ta-na, mmmh',
    ],
    openings: ['He-ya', 'I-ca-ro', 'Oh-ye-ma', 'Na-i-ya', 'Lu-a-ra', 'O-ma-ya', 'Se-l-va', 'A-ra-ra'],
    cores: ['na-na-i', 'ori-no-co', 'xin-gu', 'ta-pa-jos', 've-ri-di', 'ma-na-us', 'ka-ya-po', 'ci-ra-na'],
    endings: ['mmmh', 'aah', 'ohh', 'ooh', 'he-ya', 'ma-ya'],
  },
  mexico: {
    featured: [
      'A-ma-ne, yo-lo-tl, oh-so-le, aah',
      'Oa-xa-ca, za-po-tec, mi-x-tec, mmmh',
      'Co-pal-e, ce-no-te, al-ba-na, ohh',
      'Oh-lu-na, si-er-ra, yo-lox-na, ooh',
      'Ton-a-ti, me-zt-li, xoch-i-tl, aah',
      'So-la-ra, mon-te-al, cie-lo-na, mmmh',
      'Qu-et-za, ma-ya-na, ka-n-la, ohh',
      'A-la-ba, na-hua-tl, ti-e-rra, ooh',
    ],
    openings: ['A-ma-ne', 'Oh-lu-na', 'So-la-ra', 'A-la-ba', 'Yo-lo-tl', 'Al-ba-na', 'Me-zt-li', 'Qu-et-za'],
    cores: ['oa-xa-ca', 'co-pal-e', 'ce-no-te', 'si-er-ra', 'xoch-i-tl', 'mon-te', 'cie-lo', 'na-hua-tl'],
    endings: ['aah', 'mmmh', 'ohh', 'ooh', 'so-le', 'yo-lo'],
  },
  polynesia: {
    featured: [
      'Ka-ma, mo-a-na, ha-e-ra, ohh',
      'Sa-mo-a, ma-na-va, a-ro-ha, aah',
      'Va-ka-na, la-go-on, to-n-ga, mmmh',
      'Oh-mo-a, ma-r-que, fi-ji-na, ooh',
      'Ta-hi-ti, le-i-na, u-la-ni, aah',
      'Kai-ma-na, po-na-pe, ho-o-na, ohh',
      'Ma-hi-na, na-lu-na, a-lo-ha, mmmh',
      'Fa-a-ma, sa-va-ii, lo-tu-na, ooh',
    ],
    openings: ['Ka-ma', 'Oh-mo-a', 'Ma-hi-na', 'Kai-ma-na', 'Fa-a-ma', 'A-lo-ha', 'A-ro-ha', 'Mo-a-na'],
    cores: ['ha-e-ra', 'ma-na-va', 'va-ka-na', 'la-go-on', 'u-la-ni', 'na-lu-na', 'sa-va-ii', 'lo-tu-na'],
    endings: ['ohh', 'aah', 'mmmh', 'ooh', 'mo-a-na', 'ma-na'],
  },
  maori: {
    featured: [
      'A-ro-ha, ta-nga-ta, mo-a-na, aah',
      'Ao-te-a, ro-to-ru, wai-a-ta, ooh',
      'Ka-ra-nga, kau-ri-na, tu-i-na, mmmh',
      'Pou-na-mu, wai-to-mo, ko-hu-na, ohh',
      'Oh-a-ro, ta-ng-aro, ma-na-ki, aah',
      'Te-re-o, hi-ne-mo, ra-ngi-na, mmmh',
      'Po-ka-re, ka-re-a, a-tu-a, ooh',
      'Ki-a-ora, wha-nau, ao-ra-ngi, ohh',
    ],
    openings: ['A-ro-ha', 'Oh-a-ro', 'Ki-a-ora', 'Ka-ra-nga', 'Wai-a-ta', 'Po-ka-re', 'Te-re-o', 'Ra-ngi-na'],
    cores: ['ta-nga-ta', 'mo-a-na', 'kau-ri', 'pou-na-mu', 'ma-na-ki', 'hi-ne-mo', 'ao-ra-ngi', 'wha-nau'],
    endings: ['aah', 'ooh', 'mmmh', 'ohh', 'ro-ha', 'ma-na'],
  },
};

function build40Phrases(lex: CountryLexicon): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const line of lex.featured) {
    if (!seen.has(line)) {
      seen.add(line);
      result.push(line);
    }
  }

  let idx = 0;
  while (result.length < 40) {
    const o = lex.openings[idx % lex.openings.length];
    const c = lex.cores[Math.floor(idx / 2 + (idx % 3)) % lex.cores.length];
    const c2 = lex.cores[(idx * 3 + 1) % lex.cores.length];
    const e = lex.endings[(idx * 5 + 2) % lex.endings.length];
    const pattern =
      idx % 4 === 0
        ? `${o}, ${c}-la, ${e}`
        : idx % 4 === 1
          ? `${o}, ${c}, ${c2}, ${e}`
          : idx % 4 === 2
            ? `${c}-a, ${o}, ${e}`
            : `${o}, ${c}-na, ${e}-oo`;
    if (!seen.has(pattern)) {
      seen.add(pattern);
      result.push(pattern);
    }
    idx++;
    if (idx > 600) break;
  }

  return result.slice(0, 40);
}

/**
 * Exactly 40 culturally rooted, singable vocal phrases for each of the 30 nations (1,200 total).
 */
export const COUNTRY_PHRASES: Record<RegionId, string[]> = Object.fromEntries(
  (Object.keys(COUNTRY_LEXICONS) as RegionId[]).map((id) => [
    id,
    build40Phrases(COUNTRY_LEXICONS[id]),
  ]),
) as Record<RegionId, string[]>;

export function getCountryPhrases(region: RegionId): string[] {
  return COUNTRY_PHRASES[region] ?? COUNTRY_PHRASES.morocco;
}
