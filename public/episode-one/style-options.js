// Classic keeps the rig’s original map. The other prints come from V51.
export const options = {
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
    { id: 'nails-nude', label: 'Nude nails', color: '#c98d70' },
    { id: 'nails-white', label: 'White nails', color: '#f2efe9' },
    { id: 'nails-black', label: 'Black nails', color: '#0b0a0c' },
    { id: 'nails-green', label: 'Green nails', color: '#0c7a3c' },
    { id: 'nails-silver', label: 'Silver chrome nails', color: '#dfe3ea', chrome: true },
    { id: 'nails-gold', label: 'Gold chrome nails', color: '#f0b94a', chrome: true },
  ],
  shoes: [
    { id: 'original', label: 'Original sandals', models: {} },
    // Made for her own feet when first chosen; see venus-heels.js.
    { id: 'thong', label: 'Black thong heels', models: {}, made: 'thong' },
    { id: 'slingback', label: 'Green leopard slingbacks', models: {}, made: 'slingback' }, // See venus-slingbacks.js.
    // Supply shoe-only GLBs per rig, e.g. { B: '/shoes/b.glb', Q: '/shoes/q.glb' }.
    // Export with matching mesh names, local space, bind pose and joint order.
  ],
};

export const jewelryOptions = [
  { id: 'necklace', label: 'Necklace' },
  { id: 'earrings', label: 'Earrings' },
  { id: 'bracelet', label: 'Bracelet' },
];
