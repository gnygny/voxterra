import type { RegionId, VoiceGender } from '../types/audio';

const PORTRAIT_MENA_WOMAN = '/src/assets/images/portrait_mena_woman_1798820156371.jpg';
const PORTRAIT_EUROPE_WOMAN = '/src/assets/images/portrait_europe_woman_1798820157456.jpg';
const PORTRAIT_ASIA_WOMAN = '/src/assets/images/portrait_asia_woman_1798820157039.jpg';
const PORTRAIT_AFRICA_MAN = '/src/assets/images/portrait_africa_man_1798820157244.jpg';
const PORTRAIT_ASIA_MAN = '/src/assets/images/portrait_asia_man_1798820156960.jpg';
const PORTRAIT_ANDES_MAN = '/src/assets/images/portrait_andes_man_1798820158209.jpg';

const FEMALE_PORTRAIT_BY_REGION: Record<RegionId, string> = {
  morocco: PORTRAIT_MENA_WOMAN,
  mideast: PORTRAIT_MENA_WOMAN,
  egypt: PORTRAIT_MENA_WOMAN,
  anatolia: PORTRAIT_MENA_WOMAN,
  persia: PORTRAIT_MENA_WOMAN,
  sephardic: PORTRAIT_MENA_WOMAN,
  andalusia: PORTRAIT_MENA_WOMAN,
  armenia: PORTRAIT_EUROPE_WOMAN,
  georgia: PORTRAIT_EUROPE_WOMAN,
  balkan: PORTRAIT_EUROPE_WOMAN,
  greece: PORTRAIT_EUROPE_WOMAN,
  slavic: PORTRAIT_EUROPE_WOMAN,
  celtic: PORTRAIT_EUROPE_WOMAN,
  nordic: PORTRAIT_EUROPE_WOMAN,
  africa: PORTRAIT_MENA_WOMAN,
  senegal: PORTRAIT_MENA_WOMAN,
  ethiopia: PORTRAIT_MENA_WOMAN,
  nigeria: PORTRAIT_MENA_WOMAN,
  india: PORTRAIT_ASIA_WOMAN,
  mongolia: PORTRAIT_ASIA_WOMAN,
  tuva: PORTRAIT_ASIA_WOMAN,
  tibet: PORTRAIT_ASIA_WOMAN,
  japan: PORTRAIT_ASIA_WOMAN,
  cambodia: PORTRAIT_ASIA_WOMAN,
  indonesia: PORTRAIT_ASIA_WOMAN,
  andes: PORTRAIT_ASIA_WOMAN,
  amazon: PORTRAIT_ASIA_WOMAN,
  mexico: PORTRAIT_MENA_WOMAN,
  polynesia: PORTRAIT_ASIA_WOMAN,
  maori: PORTRAIT_ASIA_WOMAN,
};

const MALE_PORTRAIT_BY_REGION: Record<RegionId, string> = {
  morocco: PORTRAIT_ANDES_MAN,
  mideast: PORTRAIT_ANDES_MAN,
  egypt: PORTRAIT_AFRICA_MAN,
  anatolia: PORTRAIT_ANDES_MAN,
  persia: PORTRAIT_ANDES_MAN,
  sephardic: PORTRAIT_ANDES_MAN,
  andalusia: PORTRAIT_ANDES_MAN,
  armenia: PORTRAIT_ANDES_MAN,
  georgia: PORTRAIT_ANDES_MAN,
  balkan: PORTRAIT_ANDES_MAN,
  greece: PORTRAIT_ANDES_MAN,
  slavic: PORTRAIT_ANDES_MAN,
  celtic: PORTRAIT_ANDES_MAN,
  nordic: PORTRAIT_ANDES_MAN,
  africa: PORTRAIT_AFRICA_MAN,
  senegal: PORTRAIT_AFRICA_MAN,
  ethiopia: PORTRAIT_AFRICA_MAN,
  nigeria: PORTRAIT_AFRICA_MAN,
  india: PORTRAIT_ASIA_MAN,
  mongolia: PORTRAIT_ASIA_MAN,
  tuva: PORTRAIT_ASIA_MAN,
  tibet: PORTRAIT_ASIA_MAN,
  japan: PORTRAIT_ASIA_MAN,
  cambodia: PORTRAIT_ASIA_MAN,
  indonesia: PORTRAIT_ASIA_MAN,
  andes: PORTRAIT_ANDES_MAN,
  amazon: PORTRAIT_ANDES_MAN,
  mexico: PORTRAIT_ANDES_MAN,
  polynesia: PORTRAIT_ANDES_MAN,
  maori: PORTRAIT_ANDES_MAN,
};

/**
 * Returns the authentic regional editorial singer portrait matching country & voice gender.
 */
export function getSingerPortrait(region: RegionId, gender: VoiceGender): string {
  if (gender === 'male') {
    return MALE_PORTRAIT_BY_REGION[region];
  }
  return FEMALE_PORTRAIT_BY_REGION[region];
}
