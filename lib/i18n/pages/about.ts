import type { Lang } from "../dict";

const ru = {
  metaTitle: "О проекте",
  metaDescription: "Исследовательский проект SoilPlus: портативная система анализа почвы для малых и средних хозяйств Казахстана.",
  crumb: "О проекте",
  title: "SoilPlus 2.0",
  subtitle: "Портативная система анализа почвы и рекомендаций по орошению для малых и средних хозяйств.",
  intro:
    "Казахстан — аграрная страна: около 70% сельского населения занято в сельском хозяйстве, а до 40% оросительной воды расходуется впустую. SoilPlus — прибор дешевле 50 долларов, который одновременно измеряет четыре параметра почвы и превращает данные в конкретные действия: сколько воды и когда.",
  buy: "Купить прибор",
  ask: "Спросить ИИ-агронома",
  photoAlt: "Прототип прибора SoilPlus",
  photoCaption: "Прототип № 2",
  stats: [
    { v: "$43", l: "себестоимость прототипа" },
    { v: "5–6×", l: "дешевле аналогов" },
    { v: "35%", l: "экономия воды в поле" },
    { v: "5,4%", l: "прирост урожая пшеницы" },
  ],
  problem: "Проблема",
  problemP1:
    "Полив «по расписанию» или «на глаз» ведёт либо к переувлажнению, которое вымывает питание, либо к водному стрессу. Агрохимические лаборатории точны, но дороги, медленны и недоступны малым фермерам.",
  problemP2:
    "Коммерческие решения (Trimble GreenSeeker, Agritech SoilSense Pro) стоят от $300 до $5000 — не по карману малым хозяйствам. Бытовые датчики (Xiaomi Mi Flora) меряют только влажность.",
  hypothesis: "Гипотеза",
  hypothesisP:
    "Четыре почвенных датчика и алгоритм на нормах КазНИИЗ и FAO-56 позволят рассчитывать объём полива с погрешностью не более 10% относительно рекомендаций агрономов.",
  formulaNote:
    "где ΔW — дефицит влажности в долях наименьшей влагоёмкости, НВ — наименьшая влагоёмкость (0,24 для суглинка), D — глубина активного слоя, ρ — плотность почвы, S — площадь, K_pH и K_EC — поправочные коэффициенты.",
  hwTitle: "Аппаратная платформа",
  hardware: [
    ["ESP32-WROOM-32", "Двухъядерный 240 МГц, Wi-Fi и BLE"],
    ["Capacitive Moisture v1.2", "Объёмная влажность 0–100%"],
    ["PH-4502C", "pH почвенного раствора 0–14"],
    ["TDS-метр (аналоговый)", "Электропроводность, мкСм/см"],
    ["DS18B20", "Температура почвы −55…+125 °C, 1-Wire"],
    ["Li-Ion 18650", "Автономная работа до 12 часов"],
  ] as [string, string][],
  hwNote:
    "ESP32 (240 МГц, 12-битный АЦП, Wi-Fi и BLE) обрабатывает показания, усредняет 10 замеров с отбросом выбросов по правилу ±2σ и выводит результат на OLED-дисплей. Параллельно отправляет JSON по WebSocket на панель сайта.",
  algoTitle: "От показаний к действию",
  algo: [
    "Измерение и усреднение 10 замеров с отбросом выбросов ±2σ.",
    "Дефицит влажности ΔW = W_opt − W_meas.",
    "Поправка по pH: при pH < 5,5 или > 7,5 — K_pH = 0,85.",
    "Поправка по EC: при EC > 2000 мкСм/см — промывной режим, K_EC = 1,3.",
    "Объём воды V = ΔW × НВ × D × ρ × S × K_pH × K_EC.",
    "Рекомендация на OLED и JSON по Bluetooth / Wi-Fi.",
  ],
  accTitle: "Лабораторные испытания",
  accCols: ["Параметр", "Погрешность SoilPlus", "Допустимая (ISEF)"],
  accuracy: [
    ["Влажность", "±3,2%", "±5%"],
    ["pH", "±0,15 ед.", "±0,2"],
    ["EC", "±4,8%", "±5%"],
    ["Температура", "±0,4 °C", "±0,5 °C"],
  ] as [string, string, string][],
  accNote:
    "150 измерений на трёх типах почв (чернозём, каштановая, солонцеватая) при пяти уровнях влажности. Калибровка pH — буферные растворы 4,0 / 7,0 / 10,0 (ГОСТ 8.135-2004), R² = 0,998.",
  fieldTitle: "120 дней в Западном Казахстане",
  field: [
    ["Регион", "Западно-Казахстанская обл."],
    ["Длительность", "120 дней (май–август 2025)"],
    ["Площадь участков", "0,5 га × 3"],
    ["Типы почв", "Чернозём, каштановая, солонцеватая"],
    ["Культуры", "Пшеница, подсолнечник, картофель"],
    ["Контроль", "Полив по расписанию"],
  ] as [string, string][],
  outcomes: [
    { v: "2 850 м³/га", l: "расход воды на участке SoilPlus", s: "против 4 390 м³/га у контроля — экономия 35%" },
    { v: "28 поливов", l: "за сезон", s: "вместо 42 при поливе по расписанию" },
    { v: "+5,4%", l: "урожайность пшеницы", s: "31,4 ц/га против 29,8 ц/га" },
  ],
  econTitle: "Себестоимость и окупаемость",
  proto: "Прототип",
  protoList: [
    "ESP32, датчики и корпус ≈ $35–40",
    "Сборка вручную в Уральске",
    "Розничная цена комплекта — $70",
    "В 5–6 раз дешевле ближайшего аналога",
  ],
  effect: "Эффект для фермера (0,5 га, пшеница)",
  effectList: [
    "Экономия воды ≈ 770 м³ за сезон",
    "Прирост урожая ≈ 80 кг с 0,5 га",
    "Прибор окупается за 1 сезон",
    "ROI ≈ 395% за 3 сезона",
  ],
  teamTitle: "Кто стоит за SoilPlus",
  cofounder: "Сооснователь",
  team: [
    { name: "Беккалиев Султан", note: "Аппаратная часть, схемотехника, прошивка ESP32, полевые испытания." },
    { name: "Мураткали Ерсултан", note: "Алгоритм принятия решений, веб-платформа SoilPlus 2.0, интеграция ИИ." },
  ],
  teamFoot: "Уральск, Казахстан · 2026",
  ctaTitle: "Хотите попробовать SoilPlus на своём поле?",
  ctaBody: "Приборы собираются небольшими партиями вручную в Уральске. После заказа открывается закрытая панель на сайте.",
  ctaBuy: "Купить за $70",
};

const en: typeof ru = {
  metaTitle: "About",
  metaDescription: "The SoilPlus research project: a portable soil-analysis system for small and medium farms in Kazakhstan.",
  crumb: "About",
  title: "SoilPlus 2.0",
  subtitle: "A portable soil-analysis and irrigation-advice system for small and medium farms.",
  intro:
    "Kazakhstan is a farming country: about 70% of the rural population works in agriculture, and up to 40% of irrigation water is wasted. SoilPlus is a device under 50 dollars that measures four soil parameters at once and turns the data into concrete actions: how much water, and when.",
  buy: "Buy the device",
  ask: "Ask the AI agronomist",
  photoAlt: "SoilPlus device prototype",
  photoCaption: "Prototype № 2",
  stats: [
    { v: "$43", l: "prototype cost" },
    { v: "5–6×", l: "cheaper than alternatives" },
    { v: "35%", l: "water saved in the field" },
    { v: "5.4%", l: "wheat yield gain" },
  ],
  problem: "The problem",
  problemP1:
    "Watering “on schedule” or “by eye” leads either to waterlogging that washes out nutrients or to water stress. Soil labs are accurate but expensive, slow and out of reach for small farmers.",
  problemP2:
    "Commercial systems (Trimble GreenSeeker, Agritech SoilSense Pro) cost $300 to $5000 — beyond a small farm's budget. Consumer sensors (Xiaomi Mi Flora) only measure moisture.",
  hypothesis: "Hypothesis",
  hypothesisP:
    "Four soil sensors plus an algorithm built on KazNIIZ and FAO-56 norms can work out irrigation volume within 10% of an agronomist's recommendation.",
  formulaNote:
    "where ΔW is the moisture deficit as a share of field capacity, FC the field capacity (0.24 for loam), D the active layer depth, ρ soil density, S area, and K_pH, K_EC correction coefficients.",
  hwTitle: "Hardware platform",
  hardware: [
    ["ESP32-WROOM-32", "Dual-core 240 MHz, Wi-Fi and BLE"],
    ["Capacitive Moisture v1.2", "Volumetric moisture 0–100%"],
    ["PH-4502C", "Soil solution pH 0–14"],
    ["TDS meter (analog)", "Electrical conductivity, µS/cm"],
    ["DS18B20", "Soil temperature −55…+125 °C, 1-Wire"],
    ["Li-Ion 18650", "Up to 12 hours on battery"],
  ],
  hwNote:
    "The ESP32 (240 MHz, 12-bit ADC, Wi-Fi and BLE) processes readings, averages 10 samples while rejecting ±2σ outliers, and shows the result on an OLED display. In parallel it streams JSON over WebSocket to the site's dashboard.",
  algoTitle: "From readings to action",
  algo: [
    "Measure and average 10 samples, rejecting ±2σ outliers.",
    "Moisture deficit ΔW = W_opt − W_meas.",
    "pH correction: if pH < 5.5 or > 7.5, K_pH = 0.85.",
    "EC correction: if EC > 2000 µS/cm, flushing mode, K_EC = 1.3.",
    "Water volume V = ΔW × FC × D × ρ × S × K_pH × K_EC.",
    "Advice on the OLED, JSON over Bluetooth / Wi-Fi.",
  ],
  accTitle: "Lab tests",
  accCols: ["Parameter", "SoilPlus error", "Allowed (ISEF)"],
  accuracy: [
    ["Moisture", "±3.2%", "±5%"],
    ["pH", "±0.15 units", "±0.2"],
    ["EC", "±4.8%", "±5%"],
    ["Temperature", "±0.4 °C", "±0.5 °C"],
  ],
  accNote:
    "150 measurements on three soil types (chernozem, chestnut, solonetzic) at five moisture levels. pH calibrated with 4.0 / 7.0 / 10.0 buffers (GOST 8.135-2004), R² = 0.998.",
  fieldTitle: "120 days in West Kazakhstan",
  field: [
    ["Region", "West Kazakhstan region"],
    ["Duration", "120 days (May–August 2025)"],
    ["Plot size", "0.5 ha × 3"],
    ["Soil types", "Chernozem, chestnut, solonetzic"],
    ["Crops", "Wheat, sunflower, potato"],
    ["Control", "Scheduled watering"],
  ],
  outcomes: [
    { v: "2,850 m³/ha", l: "water used on the SoilPlus plot", s: "vs 4,390 m³/ha on the control — 35% saved" },
    { v: "28 waterings", l: "per season", s: "instead of 42 on a fixed schedule" },
    { v: "+5.4%", l: "wheat yield", s: "31.4 c/ha vs 29.8 c/ha" },
  ],
  econTitle: "Cost and payback",
  proto: "Prototype",
  protoList: [
    "ESP32, sensors and enclosure ≈ $35–40",
    "Hand-assembled in Uralsk",
    "Retail price per kit — $70",
    "5–6× cheaper than the nearest alternative",
  ],
  effect: "Effect for a farmer (0.5 ha, wheat)",
  effectList: [
    "≈ 770 m³ of water saved per season",
    "≈ 80 kg more grain per 0.5 ha",
    "The device pays for itself in 1 season",
    "ROI ≈ 395% over 3 seasons",
  ],
  teamTitle: "Who's behind SoilPlus",
  cofounder: "Co-founder",
  team: [
    { name: "Sultan Bekkaliev", note: "Hardware, circuit design, ESP32 firmware, field trials." },
    { name: "Ersultan Muratkali", note: "Decision algorithm, the SoilPlus 2.0 web platform, AI integration." },
  ],
  teamFoot: "Uralsk, Kazakhstan · 2026",
  ctaTitle: "Want to try SoilPlus on your field?",
  ctaBody: "Devices are hand-built in small batches in Uralsk. Ordering unlocks the private dashboard on the site.",
  ctaBuy: "Buy for $70",
};

export const ABOUT: Record<Lang, typeof ru> = { ru, en };
