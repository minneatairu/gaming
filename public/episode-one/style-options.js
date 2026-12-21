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
  shoes: [
    { id: 'original', label: 'Original shoes', models: {} },
    // Supply shoe-only GLBs per rig, e.g. { B: '/shoes/b.glb', Q: '/shoes/q.glb' }.
    // Export with matching mesh names, local space, bind pose and joint order.
    { id: 'alternate', label: 'Alternate shoes', models: {} },
  ],
};

export const jewelryOptions = [
  { id: 'necklace', label: 'Necklace' },
  { id: 'earrings', label: 'Earrings' },
  { id: 'bracelet', label: 'Bracelet' },
];
