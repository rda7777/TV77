// Sound Shore Management's (Harry Burn) holdings, in portfolio weight order, from its Q3 2026 13F
// (dataroma.com/m/holdings.php?m=SSHFX, portfolio date 30 Sep 2026). Symbols are Yahoo tickers
// (Berkshire's class B is BRK-B). Each entry carries a short sector/description that is seeded as
// the symbol's watchlist note when it has none (symbols without one already have a note elsewhere).
const SOUND_SHORE_HOLDINGS: [symbol: string, note?: string][] = [
  ["TEVA", "Salud — Teva: mayor fabricante de medicamentos genéricos del mundo (Israel)."],
  ["QCOM"],
  ["TEL", "Tecnología — TE Connectivity: conectores y sensores para autos, industria y redes."],
  ["BRK-B"],
  ["DIS"],
  ["REGN", "Salud — Regeneron: biotecnológica; anticuerpos (Eylea, Dupixent)."],
  ["NXPI", "Semiconductores — NXP: chips para autos, industria e IoT (Países Bajos)."],
  ["BP", "Energía — BP: petrolera integrada británica."],
  ["OMC", "Comunicaciones — Omnicom: grupo global de agencias de publicidad y marketing."],
  ["IQV", "Salud — IQVIA: investigación clínica tercerizada y datos de salud."],
  ["BAC", "Financiero — Bank of America: segundo mayor banco de EE.UU."],
  ["AMZN"],
  ["QXO", "Industrial — QXO: distribución de materiales de construcción (Brad Jacobs)."],
  ["LUV", "Industrial — Southwest Airlines: aerolínea low cost de vuelos domésticos en EE.UU."],
  ["TMO", "Salud — Thermo Fisher: instrumental científico, reactivos y servicios para laboratorios."],
  ["BA"],
  ["VTRS", "Salud — Viatris: medicamentos genéricos y de marca (fusión de Mylan y Upjohn)."],
  ["SW", "Materiales — Smurfit Westrock: envases de cartón y papel."],
  ["GOOGL"],
  ["C", "Financiero — Citigroup: banco global con fuerte presencia internacional."],
  ["GM", "Consumo discrecional — General Motors: autos (Chevrolet, GMC, Cadillac)."],
  ["AAL", "Industrial — American Airlines: mayor aerolínea del mundo por flota."],
  ["ORCL"],
  ["GEHC", "Salud — GE HealthCare: equipos de diagnóstico por imágenes (resonancia, tomografía)."],
  ["EQT", "Energía — EQT: mayor productor de gas natural de EE.UU. (Apalaches)."],
  ["UPS", "Industrial — UPS: paquetería y logística global."],
  ["INCY", "Salud — Incyte: biotecnológica; oncología e inflamación (Jakafi, Opzelura)."],
  ["OSK", "Industrial — Oshkosh: vehículos especiales (militares, bomberos, plataformas JLG)."],
  ["UBER"],
  ["NFG", "Energía — National Fuel Gas: gas natural integrado (producción, transporte y distribución)."],
  ["WFC", "Financiero — Wells Fargo: banco comercial y minorista de EE.UU."],
  ["ZBH", "Salud — Zimmer Biomet: implantes ortopédicos (rodilla, cadera)."],
  ["OC", "Materiales — Owens Corning: techos, aislantes y fibra de vidrio."],
  ["CNH", "Industrial — CNH: maquinaria agrícola y de construcción (Case IH, New Holland)."],
  ["MHK", "Consumo discrecional — Mohawk: pisos, alfombras y cerámicos."],
  ["ELV", "Salud — Elevance Health: aseguradora médica (planes Anthem Blue Cross)."],
  ["PEG", "Utilities — PSEG: electricidad y gas en Nueva Jersey, generación nuclear."],
  ["VST", "Utilities — Vistra: generación eléctrica (gas y nuclear) y venta minorista de energía."],
  ["PKG", "Materiales — Packaging Corp. of America: cajas de cartón corrugado."],
  ["CVX", "Energía — Chevron: petrolera integrada de EE.UU."],
];

export const SOUND_SHORE_SECTION_ID = "sound-shore";
export const SOUND_SHORE_SECTION_NAME = "Sound Shore (Harry Burn)";
export const SOUND_SHORE_SYMBOLS = SOUND_SHORE_HOLDINGS.map(([symbol]) => symbol);
export const SOUND_SHORE_NOTES: Record<string, string> = Object.fromEntries(
  SOUND_SHORE_HOLDINGS.filter((e): e is [string, string] => !!e[1]),
);
