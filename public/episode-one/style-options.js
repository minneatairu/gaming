// Print colors are linear-light highlights, applied to the existing fur texture.
export const options = {
  // An optional texture URL replaces the base map, retaining each rig’s UV settings.
  print: [
    { id: 'classic', label: 'Classic' },
    { id: 'red', label: 'Red', tint: [1.25, .035, .025] },
    { id: 'cream', label: 'Cream', tint: [1.7, 1.59, 1.39] },
    { id: 'black', label: 'Black', tint: [.085, .08, .08] },
  ],
  metal: [
    { id: 'silver', label: 'Silver', color: '#d8dce2', roughness: .04 },
    { id: 'gold', label: 'Gold', color: '#ffbd47', roughness: .16 },
  ],
  shoes: [
    { id: 'original', label: 'Original', models: {} },
    // Supply shoe-only GLBs per rig, e.g. { B: '/shoes/b.glb', Q: '/shoes/q.glb' }.
    // Export with matching mesh names, local space, bind pose and joint order.
    { id: 'alternate', label: 'Style 02', models: {} },
  ],
};
