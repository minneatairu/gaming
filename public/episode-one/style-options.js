// Classic keeps the rig’s original map. The other prints come from V51.
export const options = {
  // `shoes` are put on with an outfit, and can be changed afterwards. See venus-capri.js.
  outfit: [
    { id: 'bodysuit', label: 'Full bodysuit', shoes: 'original' },
    { id: 'capri', label: 'Capri set', capri: true, shoes: 'mule' },
  ],
  // An optional texture URL replaces the base map, retaining each rig’s UV settings.
  print: [
    { id: 'classic', label: 'Classic leopard print' },
    { id: 'red', label: 'Red leopard print', texture: '/venus/red.webp' },
    { id: 'cream', label: 'Cream leopard print', texture: '/venus/cream.webp' },
    { id: 'green', label: 'Green leopard print', texture: '/venus/green.webp' },
  ],
  metal: [
    { id: 'silver', label: 'Silver metal' },
    { id: 'gold', label: 'Gold metal' },
  ],
  // Polish, or a metal with `chrome`. The first is what she is given in venus-hands.js.
  nails: [
    { id: 'nails-red', label: 'Red nails', color: '#b00020' },
    { id: 'nails-pink', label: 'Hot pink nails', color: '#ff2f92' },
    { id: 'nails-turquoise', label: 'Turquoise blue nails', color: '#00a9c0' },
    { id: 'nails-green', label: 'Green nails', color: '#0c7a3c' },
    { id: 'nails-silver', label: 'Silver chrome nails', color: '#dfe3ea', chrome: true },
    { id: 'nails-gold', label: 'Gold chrome nails', color: '#f0b94a', chrome: true },
  ],
  shoes: [
    { id: 'original', label: 'Original sandals', models: {} },
    // Made for her own feet when first chosen; see venus-heels.js.
    { id: 'thong', label: 'Thong heels', models: {}, made: 'thong' },
    { id: 'slingback', label: 'Leopard slingbacks', models: {}, made: 'slingback' }, // See venus-slingbacks.js.
    { id: 'mule', label: 'Leopard mules', models: {}, made: 'mule' }, // See venus-mules.js.
    // Supply shoe-only GLBs per rig, e.g. { B: '/shoes/b.glb', Q: '/shoes/q.glb' }.
    // Export with matching mesh names, local space, bind pose and joint order.
  ],
  // Finishes for one style of shoe each; see `finishes` below.
  heels: [
    { id: 'heels-red', label: 'Red heels', color: '#9c0018' },
    { id: 'heels-pink', label: 'Hot pink heels', color: '#f0207f' },
    { id: 'heels-turquoise', label: 'Turquoise blue heels', color: '#0098ae' },
    { id: 'heels-green', label: 'Green heels', color: '#08602e' },
    { id: 'heels-silver', label: 'Silver chrome heels', color: '#dfe3ea', chrome: true },
    { id: 'heels-gold', label: 'Gold chrome heels', color: '#f0b94a', chrome: true },
  ],
  slingbacks: [
    { id: 'slingbacks-green', label: 'Green leopard slingbacks', texture: '/venus/green.webp' },
    { id: 'slingbacks-classic', label: 'Classic leopard slingbacks', texture: '/leopard-fur.png' },
    { id: 'slingbacks-red', label: 'Red leopard slingbacks', texture: '/venus/red.webp' },
    { id: 'slingbacks-cream', label: 'Cream leopard slingbacks', texture: '/venus/cream.webp' },
  ],
};

// Which shoes each of those rows is for, and what the row is called. It is only shown while she wears them.
export const finishes = {
  heels: { shoes: 'thong', label: 'Shoe color' },
  slingbacks: { shoes: 'slingback', label: 'Shoe print' },
};

export const jewelryOptions = [
  { id: 'necklace', label: 'Necklace' },
  { id: 'earrings', label: 'Earrings' },
  { id: 'bracelet', label: 'Bracelet' },
];
