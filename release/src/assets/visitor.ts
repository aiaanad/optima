import {
  R,
  G,
  box,
  rows,
  shape,
  drop,
  spark,
  ink,
  shadow,
  iron,
  steel,
  gold,
  light,
} from './pixels';

const skin = '4796af',
  lit = '83cccf',
  shade = '2e5977',
  hair = '143047',
  coat = 'a35232';
function face(happy: boolean, sad: boolean, client: string) {
  const ear =
    shape(ink, 'M-20 27H1V49H-7v-4h-5v-6h-4v-6h-4') +
    shape(skin, 'M-16 30H3v14h-9v-3h-5v-5h-3v-3h-2') +
    R(-10, 33, 11, 4, shade) +
    R(-5, 42, 3, 7, gold);
  const head =
    shape(ink, 'M6 4h49v7h9v10h5v28h-5v11h-7v6H46v5H25v-4H12v-8H6v-8H1V13h5') +
    shape(shade, 'M8 9h43v5h10v9h5v22h-4v11h-8v6H42v5H27v-3H16v-7H9v-9H4V20h4') +
    shape(skin, 'M14 14h41v5h7v7h3v18h-4v11h-6v5H43v4H31v-3H21v-6h-6V42h-5V23h4') +
    R(54, 22, 8, 7, lit) +
    R(61, 28, 4, 13, lit) +
    R(53, 56, 4, 3, lit) +
    R(38, 42, 6, 6, shade) +
    R(42, 40, 4, 6, lit) +
    rows(3, (i) => R(16 + i * 4, 47 + (i % 2) * 3, 2, 2, lit)) +
    R(53, 46, 5, 2, lit) +
    (happy
      ? shape(ink, 'M32 52h18v3h-4v3h-9v-2h-5') + R(35, 52, 13, 2, 'ffe0a2')
      : R(36, 54, 11, 2, shadow) + R(45, sad ? 56 : 53, 4, 2, shadow));
  const mane =
    shape(
      ink,
      'M-7 12H0V3h8v-9h9v-5h17v-6h13v6h11v5h8v6h5v10h4v11H61v-3H51v5H34v-4H24v-4H14v12H9v10H1V26h-8',
    ) +
    shape(
      hair,
      'M-4 14H3V5h8v-8h8v-5h18v-6h7v6h11v5h8v6h5v10h4v5H60v-4H49v5H35v-4H24v-4H11v12H7v6H4v-7h-8',
    ) +
    shape('275269', 'M4 13V6h9V0h9v-4h17v5H26v4H16v5H9v3') +
    R(39, -6, 9, 3, '397484') +
    R(48, -3, 8, 3, '397484') +
    R(4, 11, 7, 11, gold) +
    R(6, 12, 3, 6, light) +
    R(0, 20, 10, 5, '85543c');
  const spectacles =
    R(5, 29, 60, 4, ink) +
    rows(2, (i) =>
      G(
        13 + i * 33,
        25,
        shape(ink, 'M4 0h19v3h3v13h-4v4H4v-3H1V4h3') +
          R(4, 4, 19, 11, shade) +
          R(6, 15, 14, 2, 'ae7246') +
          R(5, 1, 16, 2, gold) +
          G(
            8,
            6,
            happy
              ? R(1, 2, 11, 2, ink) + R(3, 0, 7, 2, ink)
              : R(0, 0, 12, 7, 'fae5c1') + R(sad ? 4 : 7, 0, 5, 7, ink) + R(8, 1, 2, 2, 'ffffff'),
            'blink',
          ) +
          R(4, 4, 3, 6, '94cfc9') +
          R(7, 4, 3, 2, '94cfc9') +
          R(6, -5, 13, 3, ink) +
          R(i ? 5 : 17, sad ? -7 : -3, 5, 2, ink),
      ),
    );
  const tint: Record<string, string[]> = {
    Тар: ['57888b', '384865', '9cba98'],
    Кор: ['7676a3', '48436d', 'b099bb'],
    Эйра: ['559d99', '27666c', 'a5dcbc'],
    Нокс: ['5b789e', '364466', 'ab9cac'],
    Саэль: ['5081a1', '344867', 'b4bdda'],
  };
  const [main, dark, high] = tint[client] ?? [skin, shade, lit];
  const detail =
    client === 'Саэль'
      ? shape('bbc2b9', 'M15 49h7v7h7v4h20v-4h7v-6h5v12h-7v6h-8v6H28v-5H17')
      : client === 'Кор'
        ? R(25, 49, 26, 4, '352f43') + R(29, 60, 21, 5, '413b51')
        : client === 'Эйра'
          ? R(27, 48, 3, 3, light) + R(23, 51, 2, 2, gold)
          : '';
  return (ear + head + mane + spectacles + detail)
    .replaceAll(skin, main!)
    .replaceAll(shade, dark!)
    .replaceAll(lit, high!);
}
function item(wet: boolean, client: string) {
  if (client === 'Нокс')
    return (
      box(0, 0, 29, 35, iron, steel) +
      box(3, 3, 23, 20, '637975', light) +
      shape(ink, 'M19 3h4l-9 9 4 2-9 9h-3l8-8-4-3') +
      R(7, 26, 6, 5, 'cf6042')
    );
  if (client === 'Саэль')
    return (
      box(-4, 3, 39, 29, 'b38850', light) +
      box(-5, 0, 7, 35, '754c32', gold) +
      box(30, 0, 7, 35, '754c32', gold) +
      R(7, 10, 12, 5, '787047') +
      R(16, 14, 9, 9, '786545')
    );
  if (client === 'Кор')
    return (
      box(0, 30, 31, 6, iron, steel) +
      rows(4, (i) => box(1 + i * 8, (i % 2) * 4, 7, 31, '90623b', gold)) +
      R(0, 10, 31, 5, steel)
    );
  if (client === 'Эйра')
    return rows(
      2,
      (i) =>
        box(i * 16, 3, 13, 31, '2b5560', steel) +
        R(i * 16 + 2, 15 - i * 5, 9, 16 + i * 5, i ? 'a49153' : '866045') +
        box(i * 16, 1, 13, 6, '845134', gold),
    );
  if (client === 'Тар')
    return G(
      -6,
      5,
      box(0, 7, 40, 22, '965832', gold) +
        rows(4, (i) => box(3 + i * 10, 3, 6, 30, steel, light)) +
        R(13, 15, 12, 4, ink),
    );
  return (
    box(1, 6, 26, 29, '536453', '9b9768') +
    box(4, 11, 20, 19, shadow, steel) +
    rows(4, (i) => R(6 + i * 4, 13, 2, 15, '688883')) +
    box(0, 4, 29, 7, iron, steel) +
    box(0, 30, 29, 6, iron, steel) +
    box(10, 0, 10, 6, '9e6d3e', light) +
    box(25, 21, 10, 7, iron, steel) +
    R(30, 26, 5, 4, steel) +
    (wet
      ? G(32, 31, drop, 'drip') + R(5, 22, 18, 6, '3cc5d0')
      : shape('e5dfc2', 'M3 16H0V9h4V6h5V3h5v6h7V6h4v5h4v6h-6v-3h-7v6h-5v-6H6v2') +
        R(6, 7, 6, 4, 'fff7db') +
        R(20, 10, 5, 2, 'ffffff'))
  );
}
export function visitor(client: string, talk: boolean, happy: boolean, sad: boolean) {
  const body =
    shape(ink, 'M74 163v-41h5v-10h9v-7h15v-7h14V86h39v10h9v7h18v5h10v11h7v44') +
    shape('66372d', 'M77 160v-35h5v-10h8v-7h16v-6h14V91h33v9h9v7h18v5h10v10h7v38') +
    shape(coat, 'M81 148v-23h5v-9h9v-5h14v-7h9v7h10v7h23v-6h10v-4h15v6h10v17h-9v16') +
    shape('d07a3a', 'M84 128v-9h7v-7h14v-5h9v5h-5v4H95v5h-7v7') +
    R(119, 88, 35, 18, shade) +
    shape('cd7939', 'M110 97h9v6h11v4h20v-3h10v7h-9v5h-24v-5h-10v-5h-7') +
    R(131, 116, 22, 37, shadow) +
    R(134, 117, 16, 36, '34515b') +
    rows(
      2,
      (i) =>
        box(105 + i * 55, 116, 11, 32, '714838', gold) +
        box(104 + i * 55, 122, 13, 10, steel, light) +
        R(108 + i * 55, 125, 6, 4, ink),
    );
  const arms =
    box(174, 123, 25, 39, shade, skin) +
    box(79, 134, 48, 31, '633629', gold) +
    shape(ink, 'M102 137h30v6h20v-5h17v-5h14v28h-14v5h-61v-5h-6') +
    shape(shade, 'M105 140h24v6h27v-5h15v-4h10v21h-16v5h-54v-5h-6') +
    R(110, 141, 16, 5, skin) +
    R(142, 146, 17, 5, skin) +
    box(148, 140, 11, 24, iron, steel) +
    box(149, 144, 9, 7, 'd38745', light);
  const hands = G(
    0,
    talk ? 0 : 3,
    box(157, 137, 28, 20, skin, lit) +
      box(164, 132, 17, 9, skin, lit) +
      box(201, 136, 18, 21, skin, lit) +
      G(176, 132, item(happy, client)) +
      rows(
        3,
        (i) =>
          box(164 + (i % 2) * 2, 139 + i * 6, 17 - i * 2, 7, skin, lit) +
          box(199 + i, 139 + i * 6, 15 - i, 7, skin, lit),
      ) +
      (talk && !happy ? G(211, 127, spark) : ''),
    'gesture',
  );
  const pose = client === 'Тар' ? -2 : client === 'Эйра' ? 3 : client === 'Кор' ? 1 : 0;
  const jacket: Record<string, string> = {
    Тар: '91632b',
    Эйра: '6c4a71',
    Кор: '4a685d',
    Нокс: '514c63',
    Саэль: '537685',
  };
  return (
    body.replaceAll(coat, jacket[client] ?? coat) +
    G(
      109 + (talk ? 3 : 0),
      32 + (sad ? 4 : 0),
      face(happy, sad, client) +
        (client === 'Нокс'
          ? box(-10, 6, 87, 11, '60506b', steel) +
            box(-9, 20, 16, 30, iron, steel) +
            box(65, 20, 13, 28, iron, steel) +
            R(14, 26, 23, 17, ink) +
            R(20, 31, 9, 7, 'e17e48')
          : client === 'Саэль'
            ? G(
                -10,
                -19,
                box(4, 4, 70, 23, '557b85', lit) +
                  box(12, 0, 52, 10, '89a9a9', 'b7cfc9') +
                  R(1, 17, 76, 6, gold) +
                  R(3, 24, 10, 65, '637d8d') +
                  R(76, 24, 6, 50, '607b8b') +
                  box(29, 12, 15, 15, 'a67939', light),
              )
            : client === 'Кор'
              ? box(-9, -4, 82, 21, '46485e', steel) +
                box(0, -15, 64, 15, iron, steel) +
                R(11, -12, 7, 25, gold) +
                R(5, 41, 9, 29, '444050') +
                R(56, 42, 10, 30, '444050')
              : client === 'Эйра'
                ? G(
                    -10,
                    -19,
                    rows(5, (i) =>
                      box(4 + i * 13, Math.abs(2 - i) * 6, 12, 25, '725778', 'd29581'),
                    ) +
                      box(8, 19, 64, 11, '854451', 'df8663') +
                      R(9, 31, 9, 51, '725778') +
                      R(4, 64, 10, 34, 'a86370'),
                  )
                : client === 'Тар'
                  ? box(-5, -1, 77, 16, 'ae5c32', light) +
                    box(5, -11, 52, 15, '864129', gold) +
                    box(21, -10, 19, 20, iron, steel) +
                    R(25, -6, 11, 11, light) +
                    R(16, 54, 10, 14, iron) +
                    R(22, 63, 29, 12, iron)
                  : ''),
    ) +
    arms +
    G(pose, 0, hands, talk ? 'pose-' + client : '')
  );
}
