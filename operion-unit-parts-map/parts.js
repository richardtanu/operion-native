// Sample data for the mockup. Replace with the API response later.
// id         unique id of the installed part
// inside     id of the assembly this part is installed in (absent = directly on the unit)
// layer      'x' external or 'i' internal (parts directly on the unit only)
// x, y       pin position in % of the photo width and height
// rail       0 = photo box above the image, 1 = below
// photo      file name, or absent when there is no photo yet
// days/life  days installed / expected life in days (life 0 = not set)
const UNIT = { name: 'AK-47', code: 'AK-01', photo: 'unit.webp', asOf: '2026-12-23' };
const ASSEMBLY = { gearbox: { photo: 'gearbox.svg', note: 'Diagram until the opened gearbox photo arrives' } };
const PARTS = [
  { id: 'receiver', layer: 'x', name: 'Receiver', x: 34, y: 34, rail: 0, photo: 'receiver.webp', sku: 'SMP-RCV-01', days: 410, life: 0 },
  { id: 'optic', layer: 'x', name: 'Optic', x: 53, y: 11, rail: 0, photo: 'optic.webp', sku: 'SMP-OPT-04', days: 120, life: 0 },
  { id: 'handguard', layer: 'x', name: 'Handguard', x: 63, y: 35, rail: 0, photo: 'handguard.webp', sku: 'SMP-HGD-02', days: 410, life: 0 },
  { id: 'barrel', layer: 'x', name: 'Outer barrel', x: 86, y: 35.5, rail: 0, photo: 'barrel.webp', sku: 'SMP-OBR-02', days: 410, life: 0 },
  { id: 'stock', layer: 'x', name: 'Stock', x: 12, y: 46, rail: 1, photo: 'stock.webp', sku: 'SMP-STK-03', days: 410, life: 0 },
  { id: 'grip', layer: 'x', name: 'Grip', x: 27.5, y: 57, rail: 1, photo: 'grip.webp', sku: 'SMP-GRP-01', days: 200, life: 0 },
  { id: 'magazine', layer: 'x', name: 'Magazine', x: 46, y: 70, rail: 1, photo: 'magazine.webp', sku: 'SMP-MAG-07', days: 330, life: 365 },
  { id: 'muzzle', layer: 'x', name: 'Muzzle device', x: 97, y: 37, rail: 1, photo: 'muzzle.webp', sku: 'SMP-MZL-02', days: 90, life: 0 },

  { id: 'gearbox', layer: 'i', name: 'Gearbox', x: 35, y: 35, rail: 0, sku: 'SMP-GBX-02', days: 410, life: 0 },
  { id: 'hopup', layer: 'i', name: 'Hop-up rubber', x: 55, y: 35, rail: 0, sku: 'SMP-HOP-05', days: 165, life: 180 },
  { id: 'inner', layer: 'i', name: 'Inner barrel', x: 78, y: 35.5, rail: 0, sku: 'SMP-IBR-03', days: 210, life: 720 },
  { id: 'battery', layer: 'i', name: 'Battery', x: 14, y: 46, rail: 1, sku: 'SMP-BAT-09', days: 60, life: 300 },
  { id: 'motor', layer: 'i', name: 'Motor', x: 27.5, y: 57, rail: 1, sku: 'SMP-MTR-02', days: 200, life: 365 },

  { id: 'spring', inside: 'gearbox', name: 'Spring and guide', x: 29, y: 38, rail: 0, sku: 'SMP-SPR-04', days: 150, life: 365 },
  { id: 'piston', inside: 'gearbox', name: 'Piston and head', x: 46, y: 38, rail: 0, sku: 'SMP-PST-03', days: 320, life: 365 },
  { id: 'cylinder', inside: 'gearbox', name: 'Cylinder and nozzle', x: 64, y: 38, rail: 0, sku: 'SMP-CYL-02', days: 150, life: 720 },
  { id: 'gears', inside: 'gearbox', name: 'Gear set', x: 39.4, y: 69, rail: 1, sku: 'SMP-GRS-01', days: 380, life: 365 },
  { id: 'bushings', inside: 'gearbox', name: 'Bushings', x: 49, y: 69, rail: 1, sku: 'SMP-BSH-02', days: 380, life: 720 },
  { id: 'trigger', inside: 'gearbox', name: 'Trigger contacts', x: 63, y: 68, rail: 1, sku: 'SMP-TRG-01', days: 95, life: 365 },
];
